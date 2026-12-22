import { gatherContext, searchJql, jqlQuote, SYNTH, hiddenIncidentCount } from './data/gather.js';
import { checkChange } from './engine/checkChange.js';
import { basisOf } from './engine/basis.js';
import { getVerifiedAcks, addAck, appendLedger, getLedger, clearReplayCache, verifiedLedger, getConfig } from './store.js';
import { LEDGER_PROP, withLastFixes } from './engine/ledger.js';
import { lastRelease } from './engine/trend.js';
import { acceptedBefore, acceptedOutcomes, releaseDateOf } from './engine/eval.js';
import { pastReceipt } from './engine/outcomes.js';
import { withIntegrity } from './engine/integrity.js';
import { applyFix, releaseIssue } from './fixes.js';
import { jira, jiraApp, route } from './data/http.js';
import { VERDICT_PROP, verdictRecord, needsVerdictWrite, uncausedIncidents } from './engine/glance.js';
import { causingChangeKeys, summariseLedger, isIncident } from './engine/backlink.js';
import { planReviewEntry } from './engine/planReview.js';
import { isChangeRequest, workKeys, changeRequestView } from './engine/changeRequest.js';

/** An error the person can fix (bad input, stale state): the panel shows its sentence as is. */
const userError = (message) => Object.assign(new Error(message), { user: true });
import { incidentLessons, checkBuiltIn } from './engine/learn.js';
import { withSnippet } from './engine/diff.js';
import { receiptView } from './engine/receipt.js';
import { postedReceipts } from './receipt.js';
import { acceptedOf, badgesOf, offeredFixes, suspects, usualLag } from './engine/suspects.js';
import { premortemPlan } from './engine/premortem.js';
import { expectedReport } from './engine/expected.js';
import { rulesHash } from './engine/proof.js';

// Service layer: the single entry point used by the issue panel, Release Radar, workflow validator,
// Rovo actions and MCP tools. Everything goes through runCheck → checkChange.

export const ISSUE_KEY_RE = /^[A-Z][A-Z0-9_]{0,19}-\d{1,9}$/;
export function assertIssueKey(key) {
  if (typeof key !== 'string' || !ISSUE_KEY_RE.test(key.trim().toUpperCase())) throw new Error('Invalid issue key');
  return key.trim().toUpperCase();
}

/** When an incident started and, once it's over, ended. */
const whenOf = (i) => ({ occurredAt: i?.occurredAt ?? null, resolvedAt: i?.resolved ? i.resolvedAt ?? null : null });

/** Compact view of the context for the blast map and explanations (no raw bodies). */
function mapData(ctx) {
  return {
    area: ctx.area,
    incidents: ctx.incidents.map(({ key, summary, serious, resolved, occurredAt, resolvedAt, synthetic, status }) => ({ key, summary, serious, resolved, occurredAt, resolvedAt, synthetic, status })),
    pages: ctx.pages.map(({ id, title, url, kind, lastReviewedAt, incidentKey }) => ({ id, title, url, kind, lastReviewedAt, incidentKey })),
    people: [ctx.area?.lead, ctx.issue.assignee].filter(Boolean),
    related: ctx.related ?? [],
    links: ctx.issue.links.map(({ key, summary, relation, statusCategory }) => ({ key, summary, relation, statusCategory })),
  };
}

/** On an incident: what Flashback recorded on the change(s) that caused it, before they shipped. */
async function incidentHistory(issue) {
  const keys = causingChangeKeys(issue.links).slice(0, 5);
  if (!keys.length) return [];
  const posted = await postedReceipts(issue.key);
  const out = await Promise.all(
    keys.map(async (key) => {
      const summary = issue.links.find((l) => l.key === key)?.summary ?? null;
      const [entries, change] = await Promise.all([getLedger(key), jira.get(route`/rest/api/3/issue/${key}?fields=resolutiondate&properties=${SYNTH}`).catch(() => null)]);
      const h = summariseLedger(key, entries, summary);
      if (!h) return null;
      // R10: the same receipt the trigger posts as an internal comment, plus when (if) it was posted
      const releasedAt = change?.properties?.[SYNTH]?.releasedAt ?? change?.fields?.resolutiondate ?? null;
      const p = posted[key];
      return { ...h, receipt: { ...receiptView(key, entries, summary, { releasedAt }), postedAt: p?.commentId ? p.at : null } };
    }),
  );
  return out.filter(Boolean);
}

/**
 * On an incident (M13): risks accepted on changes in the same area that shipped in the 30 days before it. Correlation,
 * not cause: the panel says which one caused it when the incident is linked. Only issues with a ledger are searched.
 */
async function riskBeforeIncident(ctx) {
  const self = ctx.incidents.find((i) => i.key === ctx.issue.key);
  if (!ctx.area || !self?.occurredAt) return [];
  const name = ctx.area.name;
  const jql = `(component = ${jqlQuote(name)} OR labels = ${jqlQuote(`area:${name}`)}) AND statusCategory = Done AND flashbackLedgerTs > 0 ORDER BY updated DESC`;
  const issues = await searchJql(jql, ['summary', 'resolutiondate', 'labels', 'issuetype'], [SYNTH, LEDGER_PROP], 50);
  const changes = issues
    .filter((i) => !isIncident({ labels: i.fields?.labels, issueType: i.fields?.issuetype?.name }))
    .map((i) => {
      const entries = verifiedLedger(i.key, i.properties?.[LEDGER_PROP]).entries;
      return {
        key: i.key,
        summary: i.fields?.summary ?? null,
        area: name,
        releasedAt: releaseDateOf({ recordedAt: lastRelease(entries)?.at, synthReleasedAt: i.properties?.[SYNTH]?.releasedAt, resolutiondate: i.fields?.resolutiondate }),
        ackEntries: entries.filter((e) => e.kind === 'ack'),
        areaIncidents: [self],
      };
    });
  return acceptedBefore(self, changes);
}

/**
 * R20 first screen: the past decision record in this area worth showing above the findings (a risk that bit back
 * first). Same join as the Outcomes tab; searched as the viewer, so only changes they can browse count.
 */
async function areaReceipt(ctx) {
  const name = ctx.area.name;
  const jql = `(component = ${jqlQuote(name)} OR labels = ${jqlQuote(`area:${name}`)}) AND statusCategory = Done AND flashbackLedgerTs > 0 ORDER BY updated DESC`;
  const issues = await searchJql(jql, ['summary', 'resolutiondate', 'labels', 'issuetype'], [SYNTH, LEDGER_PROP], 50);
  const changes = issues
    .filter((i) => i.key !== ctx.issue.key && !isIncident({ labels: i.fields?.labels, issueType: i.fields?.issuetype?.name }))
    .map((i) => {
      const entries = verifiedLedger(i.key, i.properties?.[LEDGER_PROP]).entries;
      return {
        key: i.key,
        summary: i.fields?.summary ?? null,
        area: name,
        releasedAt: releaseDateOf({ recordedAt: lastRelease(entries)?.at, synthReleasedAt: i.properties?.[SYNTH]?.releasedAt, resolutiondate: i.fields?.resolutiondate }),
        ackEntries: entries.filter((e) => e.kind === 'ack'),
        areaIncidents: ctx.incidents,
      };
    });
  return pastReceipt(acceptedOutcomes(changes), { exclude: ctx.issue.key });
}

/**
 * R14: an incident with no cause link yet gets ≤ 3 suspect changes: shipped in its area within the area's usual
 * ship → incident lag, ranked only by component match and timing (see engine/suspects.js). The search runs as the
 * viewer, so a change they can't browse never appears.
 */
async function incidentSuspects(ctx) {
  const self = ctx.incidents.find((i) => i.key === ctx.issue.key);
  if (!ctx.area || !self?.occurredAt) return null;
  const name = ctx.area.name;
  const jql = `(component = ${jqlQuote(name)} OR labels = ${jqlQuote(`area:${name}`)}) AND statusCategory = Done ORDER BY resolutiondate DESC`;
  const issues = await searchJql(jql, ['summary', 'resolutiondate', 'labels', 'issuetype', 'components'], [SYNTH, LEDGER_PROP], 50);
  const changes = issues
    .filter((i) => !isIncident({ labels: i.fields?.labels, issueType: i.fields?.issuetype?.name }))
    .map((i) => {
      const entries = verifiedLedger(i.key, i.properties?.[LEDGER_PROP]).entries;
      return {
        key: i.key,
        summary: i.fields?.summary ?? null,
        releasedAt: releaseDateOf({ recordedAt: lastRelease(entries)?.at, synthReleasedAt: i.properties?.[SYNTH]?.releasedAt, resolutiondate: i.fields?.resolutiondate }),
        match: (i.fields?.components ?? []).some((c) => c.name === name) ? 'component' : 'label',
        badges: badgesOf(entries),
        accepted: acceptedOf(entries), // R20: quoted on the row, never ranked
      };
    });
  const lag = usualLag(ctx.incidents, changes);
  return { area: name, lag, ...suspects(self, changes, { lagDays: lag.days }) };
}

/** `snippet` (R9 check-diff): a config change or diff whose `key = N` lines count as part of the change. */
export async function runCheck(issueKey, { cache, snippet, nested = false } = {}) {
  // acks only need the key: fetch them alongside the context instead of after it
  const acksP = getVerifiedAcks(issueKey);
  acksP.catch(() => {}); // incidents/no-area return early without awaiting it
  const gathered = await gatherContext(issueKey, { cache });
  const ctx = snippet ? withSnippet(gathered, snippet) : gathered;
  const history = await incidentHistory(ctx.issue).catch((e) => (console.warn('incident history failed', e.message), []));
  if (isIncident(ctx.issue)) {
    return {
      issueKey,
      incident: true,
      history,
      causes: causingChangeKeys(ctx.issue.links),
      suspects: history.length || causingChangeKeys(ctx.issue.links).length ? null : await incidentSuspects(ctx).catch((e) => (console.warn('suspects failed', e.message), null)),
      riskBefore: await riskBeforeIncident(ctx).catch((e) => (console.warn('accepted risk lookup failed', e.message), [])),
      lessons: incidentLessons(ctx), // M12: write the lessons once it's resolved
      issue: { key: ctx.issue.key, summary: ctx.issue.summary, status: ctx.issue.status, ...whenOf(ctx.incidents.find((i) => i.key === ctx.issue.key)), area: ctx.area?.name ?? null },
      verdict: 'ready',
      findings: [],
      searched: ctx.searched,
      _ctx: ctx,
    };
  }
  // R35: a JSM change request shows the work behind it, each item checked as usual (one level deep, never recursive)
  if (!nested && !snippet && isChangeRequest(ctx.issue)) {
    const shared = cache ?? new Map();
    const results = (await Promise.all(workKeys(ctx.issue.links, issueKey).map((k) => runCheck(k, { cache: shared, nested: true }).catch(() => null)))).filter((r) => r && !r.incident && !r.noArea && !r.changeRequest);
    const cr = changeRequestView({ key: issueKey, results });
    return { issueKey, changeRequest: cr, history, issue: { key: ctx.issue.key, summary: ctx.issue.summary, status: ctx.issue.status }, verdict: cr.verdict, findings: [], searched: ctx.searched };
  }
  if (!ctx.area) {
    return { issueKey, noArea: true, history, issue: { key: ctx.issue.key, summary: ctx.issue.summary, status: ctx.issue.status }, verdict: 'ready', findings: [], searched: ctx.searched };
  }
  // Only acks with a valid signature reach the verdict; the rest are shown as ignored, never silently dropped.
  // R17: incidents in the area the viewer can't open, as a count (best effort: the map just says nothing on failure)
  const [acks, ledger, hidden, receipt] = await Promise.all([
    acksP,
    getLedger(issueKey).catch(() => []),
    hiddenIncidentCount(ctx.area, ctx.config, ctx.incidents.map((i) => i.key), cache).catch((e) => (console.warn('hidden count failed', e.message), 0)),
    // the panel's first screen only (Radar checks many changes with a shared cache and never shows it)
    cache || snippet ? null : areaReceipt(ctx).catch((e) => (console.warn('area receipt failed', e.message), null)),
  ]);
  const checked = withIntegrity(checkChange(ctx, acks.trusted), acks);
  const result = { ...checked, findings: withLastFixes(checked.findings, ledger) }; // "Pinged Robin · 11 Dec
  // R19: keep the JQL-searchable verdict current (flashbackVerdict = blocked). Never for a what-if diff check.
  if (!snippet) await indexVerdict(issueKey, gathered.issue.verdictProp, { ...result, issue: ctx.issue, rules: rulesHash(ctx.config) });
  return {
    issueKey,
    history,
    issue: { key: ctx.issue.key, summary: ctx.issue.summary, status: ctx.issue.status, statusCategory: ctx.issue.statusCategory },
    ...result,
    rules: rulesHash(ctx.config), // R15: which rules decided this verdict
    pastReceipt: receipt, // R20: the area's most telling past decision record (bit back first)
    map: { ...mapData(ctx), hidden },
    _ctx: ctx, // stripped before returning to clients
  };
}

export const publicResult = ({ _ctx, ...rest }) => rest;

/** Writes the verdict property as the app, only when the verdict, must-fix count or rules changed. Best effort. */
async function indexVerdict(issueKey, prev, result) {
  const next = verdictRecord(result);
  if (!needsVerdictWrite(prev, next)) return;
  await jiraApp.put(route`/rest/api/3/issue/${issueKey}/properties/${VERDICT_PROP}`, next).catch((e) => console.warn('verdict index failed', e.message));
}

export async function me(accountId) {
  try {
    // by accountId, not /myself: AI callers may run asApp (see rovo.js), where /myself would be the app
    const u = accountId ? await jira.get(route`/rest/api/3/user?accountId=${accountId}`) : await jira.get(route`/rest/api/3/myself`);
    return { accountId: u.accountId, displayName: u.displayName };
  } catch {
    return { accountId, displayName: 'Unknown user' };
  }
}

export async function fixFinding(issueKey, findingId, accountId) {
  const r = await runCheck(issueKey);
  const finding = r.findings?.find((f) => f.id === findingId);
  if (!finding) throw userError('That finding no longer applies. Refresh to see the current state.');
  if (!finding.fix) throw userError('This finding has no automatic fix');
  const done = await applyFix(r._ctx, finding);
  const user = await me(accountId);
  await appendLedger(issueKey, { kind: 'fix', findingId, title: finding.title, level: finding.level, detail: done, by: user.accountId, byName: user.displayName });
  return { ...publicResult(await runCheck(issueKey)), fixed: done }; // `fixed` feeds the panel's confirmation
}

export async function acknowledgeFinding(issueKey, findingId, reason, accountId, { via = null, premortem = null, planFor = null, plan = null } = {}) {
  const text = String(reason ?? '').trim();
  if (text.length < 5) throw userError('Please give a reason (at least 5 characters). It is recorded in the risk ledger.');
  if (text.length > 500) throw userError('Reason is too long (max 500 characters).');
  const r = await runCheck(issueKey);
  const finding = r.findings?.find((f) => f.id === findingId);
  if (!finding) throw userError('That finding no longer applies. Refresh to see the current state.');
  if (!finding.canAcknowledge) throw userError('Blockers cannot be accepted. Fix them, or ask an admin to change the check level.');
  // R7 → live in R14: a signed pre-mortem ("plan if INC-19 happens again") travels with the ack into the receipt
  const checkedPlan = typeof plan === 'string' && plan.trim() ? premortemPlan(plan) : null;
  if (checkedPlan?.error) throw userError(checkedPlan.error);
  const pm = checkedPlan && typeof planFor === 'string' && ISSUE_KEY_RE.test(planFor) ? { planFor, plan: checkedPlan.text, ...(typeof premortem === 'string' && premortem.trim() ? { premortem: premortem.trim().slice(0, 1000) } : {}) } : {};
  // R53: the report they are signing for, written here from the app's own reading and never from what the browser sent
  const expected = pm.planFor ? expectedReport({ finding, incidents: r._ctx?.incidents ?? [], area: r._ctx?.area?.name ?? null, changeKey: issueKey }) : null;
  const user = await me(accountId);
  await addAck(issueKey, findingId, { by: user.accountId, byName: user.displayName, at: new Date().toISOString(), reason: text, title: finding.title, level: finding.level, quotes: finding.quotes ?? null, basis: basisOf(finding), ...pm, ...(expected?.incidentKey === pm.planFor ? { expected } : {}), ...(via ? { via } : {}) });
  return publicResult(await runCheck(issueKey));
}

/**
 * R8: mark lessons a finding quotes as built in by a Done change in the same project. Written as a signed entry on the
 * incident's ledger (the same record approvals live in), so every change in the area stops being flagged for them,
 * until the area breaks again. Reads the named change asUser: you can only cite a change you can see.
 */
export async function markBuiltIn(issueKey, findingId, changeKey, items, accountId, { via = null } = {}) {
  const r = await runCheck(issueKey);
  const finding = r.findings?.find((f) => f.id === findingId);
  if (!finding?.lessonLines?.length || !finding.instance) throw userError('Only a lessons finding can be marked built in. Refresh to see the current state.');
  const key = String(changeKey ?? '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9]*-\d+$/.test(key)) throw userError('Name the change as an issue key, for example TIX-12.');
  const issue = await jira.get(route`/rest/api/3/issue/${key}?fields=status,project`).catch(() => null);
  const change = issue ? { key: issue.key, done: issue.fields?.status?.statusCategory?.key === 'done', project: issue.fields?.project?.key } : null;
  const { items: chosen, error } = checkBuiltIn({ lines: finding.lessonLines, pick: Array.isArray(items) ? items.map(String) : null, change, project: issueKey.split('-')[0] });
  if (error) throw userError(error);
  const user = await me(accountId);
  await appendLedger(finding.instance, { kind: 'builtin', items: chosen, changeKey: change.key, by: user.accountId, byName: user.displayName, ...(via ? { via } : {}) });
  await clearReplayCache(issueKey.split('-')[0]).catch(() => {}); // replays and the trend read lessons too
  const n = chosen.length;
  return { ...publicResult(await runCheck(issueKey)), builtIn: `Marked ${n} lesson${n > 1 ? 's' : ''} from ${finding.instance} as built in by ${change.key}. Flashback stops flagging ${n > 1 ? 'them' : 'it'} unless ${r._ctx?.area?.name ?? 'the area'} breaks again.` };
}

export async function markReleased(issueKey, accountId) {
  const r = await runCheck(issueKey);
  if (r.verdict === 'blocked') {
    const must = r.findings.filter((f) => f.level === 'must' && !f.acknowledged).map((f) => f.title);
    return { released: false, reason: `Blocked by ${must.length} blocker${must.length > 1 ? 's' : ''}: ${must.join('; ')}`, result: publicResult(r) };
  }
  const status = await releaseIssue(issueKey);
  const user = await me(accountId);
  await appendLedger(issueKey, {
    kind: 'release',
    title: `Released with verdict "${r.verdict}"`,
    detail: r.acceptedRisks.length ? `${r.acceptedRisks.length} accepted risk(s): ${r.acceptedRisks.map((a) => a.title).join('; ')}` : 'No open risks',
    verdict: r.verdict,
    checks: [...new Set(r.findings.map((f) => f.checkId))], // M13 scorecard: which checks fired at ship time (signed with the entry)
    rules: r.rules, // R15: rules hash, signed with the entry
    offered: offeredFixes(r.findings), // R14: one-click fixes on the table at ship time, not taken (quoted in the receipt)
    flagged: r.findings.map((f) => f.id), // R18: findings still there at ship time (the postmortem byline counts them)
    by: user.accountId,
    byName: user.displayName,
    status,
  });
  await clearReplayCache(issueKey.split('-')[0]).catch(() => {}); // the release is a new risk-trend point
  return { released: true, status, result: publicResult(await runCheck(issueKey)) };
}

/**
 * R14: "Link as cause" from the incident's suspect list. Only a change the panel suggested (so the click can't link an
 * arbitrary issue), created as the user; the existing R10 trigger then posts the receipt on the incident.
 */
export async function linkCause(incidentKey, changeKey) {
  const key = assertIssueKey(changeKey);
  const r = await runCheck(incidentKey);
  if (!r.incident) throw userError('Causes can only be linked from an incident.');
  if (!r.suspects?.list?.some((s) => s.key === key)) throw userError(`${key} is no longer a suggested cause. Refresh to see the current list.`);
  const { issueLinkTypes } = await jira.get(route`/rest/api/3/issueLinkType`);
  const type = issueLinkTypes.find((t) => /caus/i.test(`${t.name} ${t.inward} ${t.outward}`));
  if (!type) throw userError('This site has no "causes" link type. Ask a Jira admin to add one (Problem/Incident).');
  // Jira's API is inverted: inwardIssue gets the outward phrase, so the incident reads "is caused by <change>" (as in the seed)
  await jira.post(route`/rest/api/3/issueLink`, { type: { name: type.name }, inwardIssue: { key }, outwardIssue: { key: incidentKey } });
  return { ...publicResult(await runCheck(incidentKey)), linked: key };
}

/**
 * R19 cold start (admin page): recent resolved incidents with no "is caused by" link, each with its top suspect from
 * the same R14 ranking (component match, then timing), so a new site can close its first loops in a few clicks.
 * Runs as the admin; "Link as cause" goes through linkCause (only a suggested change can be linked).
 */
export async function causeSuggestions({ max = 5 } = {}) {
  const config = await getConfig();
  const base = config.incidentJql || 'labels = incident';
  const issues = await searchJql(`(${base}) AND statusCategory = Done ORDER BY resolutiondate DESC`, ['summary', 'issuelinks', 'created'], [SYNTH], 30);
  const incidents = issues.map((i) => ({
    key: i.key,
    summary: i.fields?.summary ?? null,
    resolved: true,
    occurredAt: i.properties?.[SYNTH]?.occurredAt ?? i.fields?.created ?? null,
    // same rule as the incident panel: any cause-type link counts (direction varies by site)
    linkedCauses: causingChangeKeys((i.fields?.issuelinks ?? []).map((l) => ({ key: (l.inwardIssue ?? l.outwardIssue)?.key, type: l.type?.name, relation: l.inwardIssue ? l.type?.inward : l.type?.outward }))),
  }));
  const linked = incidents.filter((i) => i.linkedCauses.length).length;
  const picks = uncausedIncidents(incidents, max);
  const rows = await Promise.all(
    picks.map(async (inc) => {
      const r = await runCheck(inc.key).catch(() => null);
      const top = r?.suspects?.list?.[0] ?? null;
      return { incident: { key: inc.key, summary: inc.summary, occurredAt: inc.occurredAt }, suspect: top && { key: top.key, summary: top.summary, reason: top.reason, badges: top.badges } };
    }),
  );
  return { checked: incidents.length, linked, unlinked: incidents.length - linked, suggestions: rows.filter((x) => x.suspect), noSuspect: rows.filter((x) => !x.suspect).map((x) => x.incident) };
}

/**
 * R41: from an incident, grade the signed plan on a decision record of the change that caused it. Written as a signed
 * entry on the change's ledger, next to the decision it grades. Only a linked cause, and only a record with a plan.
 */
export async function reviewPlan(incidentKey, changeKey, findingId, result, note, accountId) {
  const key = assertIssueKey(changeKey);
  const r = await runCheck(incidentKey);
  if (!r.incident) throw userError('Plans are reviewed from the incident the change caused.');
  const entries = await getLedger(key);
  let entry;
  try {
    entry = planReviewEntry({ incidentKey, changeKey: key, findingId: String(findingId ?? ''), result, note, causedBy: (r.history ?? []).map((h) => h.key), acks: entries.filter((e) => e.kind === 'ack') });
  } catch (e) {
    throw userError(e.message);
  }
  const user = await me(accountId);
  await appendLedger(key, { ...entry, by: user.accountId, byName: user.displayName });
  return { ...publicResult(await runCheck(incidentKey)), reviewed: entry.title };
}

export { getLedger };
