import { runCheck, me } from './service.js';
import { signoffView, signoffStorage, signoffTitle } from './engine/signoff.js';
import { gatherContext, searchJql, jqlQuote, SYNTH, findIncidents } from './data/gather.js';
import { jira, confluence, route } from './data/http.js';
import { versionAt } from './engine/flashback.js';
import { extractLessons } from './engine/lessons.js';
import { getConfig, getReplayCache, setReplayCache, verifiedLedger } from './store.js';
import { LEDGER_PROP } from './engine/ledger.js';
import { replayIncident } from './engine/replay.js';
import { byRisk, changeRow, ledgerForProject, replayRow } from './engine/radar.js';
import { lastRelease } from './engine/trend.js';
import { acceptedOutcomes, releaseDateOf } from './engine/eval.js';
import { builtInOutcome, lagRange } from './engine/outcomes.js';
import { NOT_STALE_JQL } from './engine/labels.js';
import { fitResult } from './engine/flashback.js';
import { linkedCode } from './devGraph.js';
import { shipPoint, replayRows, assembleReplay } from './engine/replayModel.js';

// Release Radar (project page): every open change by risk, the project's ledger, and Hindsight replay.
// All of it goes through the same runCheck/checkChange as the issue panel.

const MAX_CHANGES = 15; // ~6–8 REST calls per check, run in parallel: stays well inside the 25 s resolver limit
const MAX_SHIPS = 25; // risk trend: most recently resolved changes; recorded ones cost no extra calls

export async function radarChanges(projectKey) {
  const jql = `project = ${jqlQuote(projectKey)} AND statusCategory != Done AND issuetype not in subTaskIssueTypes() AND ${NOT_STALE_JQL} ORDER BY updated DESC`;
  const issues = await searchJql(jql, ['summary'], [], MAX_CHANGES);
  const cache = new Map(); // shared area lookups across the batch
  const rows = await Promise.all(
    issues.map((i) =>
      runCheck(i.key, { cache })
        .then((r) => (r.incident ? null : changeRow(r)))
        .catch((e) => ({ key: i.key, summary: i.fields?.summary, verdict: null, mustCount: 0, openCount: 0, error: e.message })),
    ),
  );
  return { changes: byRisk(rows.filter(Boolean)), limit: MAX_CHANGES };
}

/**
 * Every ledger in the project via the indexed lastTs (jira:entityProperty). Runs asUser: only browsable issues.
 * Accepted risks on shipped changes carry their outcome (M13): incidents in the same area within 30 days of release.
 */
export async function radarLedger(projectKey) {
  const jql = `project = ${jqlQuote(projectKey)} AND flashbackLedgerTs > 0 ORDER BY updated DESC`;
  const issues = await searchJql(jql, ['summary', 'resolutiondate', 'components', 'labels', 'status'], [LEDGER_PROP, SYNTH], 100);
  const perIssue = issues.map((i) => ({ issue: i, entries: verifiedLedger(i.key, i.properties?.[LEDGER_PROP]).entries }));
  const builtIns = await builtInEntries(projectKey).catch((e) => (console.warn('built-in records failed', e.message), []));
  const { outcomes, areaFacts } = await ledgerOutcomes(perIssue, builtIns).catch((e) => (console.warn('ledger outcomes failed', e.message), { outcomes: new Map(), areaFacts: new Map() }));
  const entries = perIssue
    .flatMap(({ issue, entries: es }) => es.map((e) => ({ ...e, issueSummary: issue.fields?.summary ?? null })))
    .map((e) => (e.kind === 'ack' && outcomes.has(outcomeKey(e)) ? { ...e, outcome: outcomes.get(outcomeKey(e)) } : e));
  // R18: lessons marked built in by a change in this project (the record lives on the incident), with their outcome
  const builtInRows = builtIns.map(({ entry, area, incidentSummary }) => {
    const f = areaFacts.get(area);
    return { ...entry, issueSummary: incidentSummary, outcome: { ...builtInOutcome(entry, { area, incidents: f?.incidents ?? [] }), lag: f?.lag ?? null } };
  });
  return ledgerForProject([...entries, ...builtInRows].sort((a, b) => (a.at < b.at ? 1 : -1)), projectKey).slice(0, 200);
}

const outcomeKey = (e) => `${e.issueKey}|${e.findingId}|${e.at}`;
const areaOfFields = (f) => f?.components?.[0]?.name ?? f?.labels?.find((l) => l.startsWith('area:'))?.slice(5) ?? null;

/** R18: built-in records on incidents whose fixing change is in this project. */
async function builtInEntries(projectKey) {
  const { incidentJql } = await getConfig();
  const issues = await searchJql(`(${incidentJql || 'labels = incident'}) AND flashbackLedgerTs > 0 ORDER BY updated DESC`, ['summary', 'components', 'labels'], [LEDGER_PROP], 50);
  return issues.flatMap((i) =>
    verifiedLedger(i.key, i.properties?.[LEDGER_PROP])
      .entries.filter((e) => e.kind === 'builtin' && typeof e.changeKey === 'string' && e.changeKey.startsWith(`${projectKey}-`))
      .map((entry) => ({ entry, area: areaOfFields(i.fields), incidentSummary: i.fields?.summary ?? null })),
  );
}

/**
 * For acks on shipped changes: one incident search per area, then the pure join from engine/eval.js. Also per area:
 * the incidents (for built-in outcomes) and the real ship → incident gaps (R18 "Watching" quotes them).
 */
async function ledgerOutcomes(perIssue, builtIns = []) {
  const shipped = perIssue
    .filter(({ issue: i, entries }) => entries.some((e) => e.kind === 'ack') && (i.fields?.status?.statusCategory?.key === 'done' || lastRelease(entries)))
    .map(({ issue: i, entries }) => ({
      key: i.key,
      summary: i.fields?.summary ?? null,
      area: areaOfFields(i.fields),
      releasedAt: releaseDateOf({ recordedAt: lastRelease(entries)?.at, synthReleasedAt: i.properties?.[SYNTH]?.releasedAt, resolutiondate: i.fields?.resolutiondate }),
      ackEntries: entries.filter((e) => e.kind === 'ack'),
    }))
    .filter((c) => c.area && c.releasedAt);
  const areas = [...new Set([...shipped.map((c) => c.area), ...builtIns.map((b) => b.area)].filter(Boolean))];
  if (!areas.length) return { outcomes: new Map(), areaFacts: new Map() };
  const config = await getConfig();
  const known = new Map(shipped.map((c) => [c.key, c.releasedAt]));
  const areaFacts = new Map(
    await Promise.all(
      areas.map(async (a) => {
        const incidents = await findIncidents({ name: a }, config);
        // release dates of the changes that caused them (few: bounded per area), for the lag range
        const causes = [...new Set(incidents.flatMap((i) => i.causedBy ?? []))].slice(0, 10);
        const dated = await Promise.all(causes.map(async (k) => ({ key: k, releasedAt: known.get(k) ?? (await releasedAtOf(k).catch(() => null)) })));
        return [a, { incidents, lag: lagRange(incidents, dated) }];
      }),
    ),
  );
  const out = new Map();
  for (const r of acceptedOutcomes(shipped.map((c) => ({ ...c, areaIncidents: areaFacts.get(c.area)?.incidents ?? [] })))) {
    out.set(outcomeKey({ issueKey: r.changeKey, ...r.ack }), { releasedAt: r.releasedAt, followedBy: r.followedBy, area: r.area, lag: areaFacts.get(r.area)?.lag ?? null });
  }
  return { outcomes: out, areaFacts };
}

/** When the change shipped: the labelled synthetic date on demo data, else Jira's resolution date. */
async function releasedAtOf(key) {
  const res = await jira.get(route`/rest/api/3/issue/${key}?fields=resolutiondate&properties=${SYNTH}`);
  return res.properties?.[SYNTH]?.releasedAt ?? res.fields?.resolutiondate ?? null;
}

/** Changes an incident was caused by: "caus…" issue links plus the labelled synthetic property. */
function causesOf(issue) {
  const linked = (issue.fields?.issuelinks ?? []).filter((l) => /caus/i.test(l.type?.name ?? '')).map((l) => (l.inwardIssue ?? l.outwardIssue)?.key);
  return [...new Set([...linked, ...(issue.properties?.[SYNTH]?.causedBy ?? [])])].filter(Boolean);
}

/** Incidents whose cause is a change in this project. */
async function causedIncidents(projectKey) {
  const { incidentJql } = await getConfig();
  const issues = await searchJql(`(${incidentJql || 'labels = incident'}) ORDER BY created ASC`, ['summary', 'issuelinks', 'created'], [SYNTH], 100);
  const out = [];
  for (const i of issues) {
    const causes = causesOf(i).filter((k) => k.startsWith(`${projectKey}-`));
    const synth = i.properties?.[SYNTH];
    if (causes.length) out.push({ incidentKey: i.key, changeKey: causes[0], summary: i.fields?.summary ?? null, occurredAt: synth?.occurredAt ?? i.fields?.created ?? null, synthetic: !!synth });
  }
  return out;
}

/** Hindsight for one incident (Rovo / MCP): would Flashback have flagged the change that caused it? */
export async function replayOne(incidentKey) {
  const issue = await jira.get(route`/rest/api/3/issue/${incidentKey}?fields=summary,issuelinks&properties=${SYNTH}`);
  const changeKey = causesOf(issue)[0];
  if (!changeKey) return { incidentKey, error: `${incidentKey} is not linked to the change that caused it ("is caused by"), so there is nothing to replay.` };
  const [ctx, releasedAt] = await Promise.all([gatherContext(changeKey), releasedAtOf(changeKey)]);
  const incident = ctx.incidents.find((i) => i.key === incidentKey);
  if (!ctx.area || !incident) return { incidentKey, changeKey, error: 'The incident and the change that caused it are not in the same area, so the replay has nothing to compare.' };
  if (!releasedAt) return { incidentKey, changeKey, error: `${changeKey} has no release date.` };
  return replayRow(replayIncident(ctx, incident, releasedAt));
}

/**
 * Every recently shipped change, with the verdict it had when it shipped. A signed release entry in the ledger is the
 * real verdict ("recorded"); otherwise re-check the change as of its release date ("reconstructed", like Hindsight).
 * Feeds the risk trend (M11) and the scorecard (M13): per-check data always comes from the as-of reconstruction,
 * because release entries from before M13 don't store findings.
 */
async function shippedPoints(projectKey, ctxOf) {
  const jql = `project = ${jqlQuote(projectKey)} AND statusCategory = Done AND issuetype not in subTaskIssueTypes() AND ${NOT_STALE_JQL} ORDER BY resolutiondate DESC`;
  const issues = await searchJql(jql, ['summary', 'resolutiondate'], [SYNTH, LEDGER_PROP], MAX_SHIPS);
  const points = await Promise.all(
    issues.map(async (i) => {
      const entries = verifiedLedger(i.key, i.properties?.[LEDGER_PROP]).entries;
      const releasedAt = releaseDateOf({ recordedAt: lastRelease(entries)?.at, synthReleasedAt: i.properties?.[SYNTH]?.releasedAt, resolutiondate: i.fields?.resolutiondate });
      if (!releasedAt) return null;
      const ctx = await ctxOf(i.key).catch(() => null);
      return shipPoint({ key: i.key, summary: i.fields?.summary ?? null, releasedAt, entries, ctx, synthetic: !!i.properties?.[SYNTH] });
    }),
  );
  return points.filter(Boolean);
}

/** Hindsight: for each incident caused by a change here, would Flashback have flagged that change when it shipped? */
export async function radarReplay(projectKey, { refresh = false } = {}) {
  if (!refresh) {
    const cached = await getReplayCache(projectKey);
    if (cached?.evaluation?.proof && cached?.timeline?.lessonGuards) return cached; // older caches lack the R15 proof / R11 knowledge: rebuild once
  }
  // one gatherContext per change, shared by the replay and the trend
  const ctxs = new Map();
  const cache = new Map();
  const ctxOf = (key) => {
    if (!ctxs.has(key)) ctxs.set(key, gatherContext(key, { cache }));
    return ctxs.get(key);
  };
  const [pairs, ships, config] = await Promise.all([causedIncidents(projectKey), shippedPoints(projectKey, ctxOf), getConfig()]);
  const changeKeys = [...new Set(pairs.map((p) => p.changeKey))];
  const gathered = new Map(await Promise.all(changeKeys.map(async (k) => [k, await Promise.all([ctxOf(k), releasedAtOf(k)])])));
  const { replays, skipped } = replayRows(pairs, (k) => gathered.get(k)?.[0], (k) => gathered.get(k)?.[1]);
  const result = fitResult(assembleReplay({ pairs, ships, replays, skipped, config, limit: MAX_SHIPS }));
  await setReplayCache(projectKey, result);
  return result;
}

const MAX_PAGES_AT = 6;

/**
 * R11: how each page read at `at` (the scrubber's cursor). Confluence v2 versions API; asUser, so only pages the viewer
 * can read. A page with no version from that date comes back as "today" and the UI labels its text that way.
 */
export async function pageTextAt(pageIds, at) {
  const t = new Date(at);
  if (Number.isNaN(t.getTime())) throw new Error('Invalid date');
  const iso = t.toISOString();
  const ids = [...new Set((Array.isArray(pageIds) ? pageIds : []).map(String))].filter((id) => /^\d{1,20}$/.test(id)).slice(0, MAX_PAGES_AT);
  const out = await Promise.all(
    ids.map(async (id) => {
      try {
        const res = await confluence.get(route`/wiki/api/v2/pages/${id}/versions?limit=50&sort=-modified-date`);
        const versions = (res?.results ?? []).map((v) => ({ number: v.number, createdAt: v.createdAt }));
        const v = versionAt(versions, iso);
        if (!v) return [id, { status: 'today' }];
        const latest = Math.max(...versions.map((x) => x.number));
        if (v.number === latest) return [id, { status: 'current', number: v.number, createdAt: v.createdAt }];
        const page = await confluence.get(route`/wiki/api/v2/pages/${id}?version=${v.number}&body-format=storage`);
        return [id, { status: 'version', number: v.number, createdAt: v.createdAt, lessons: extractLessons(page?.body?.storage?.value ?? '') }];
      } catch (e) {
        console.warn('page version lookup failed', id, e.message);
        return [id, { status: 'today' }];
      }
    }),
  );
  return Object.fromEntries(out);
}

/**
 * R34 Release sign-off: the changes going out (all open changes, or one unreleased fix version), each with its verdict,
 * every accepted risk with its owner and signed plan, and how risks accepted in those areas turned out before.
 * Read as the user, like the rest of the Radar. For blocked changes the Teamwork Graph says whether they are already in
 * production (R48): those can't move to the next release. Without a cloudId or graph access nothing is marked live.
 */
export async function radarSignoff(projectKey, { version = null, cloudId = null } = {}) {
  const v = typeof version === 'string' && version.trim() ? version.trim().slice(0, 100) : null;
  const jql = `project = ${jqlQuote(projectKey)} AND statusCategory != Done${v ? ` AND fixVersion = ${jqlQuote(v)}` : ''} AND issuetype not in subTaskIssueTypes() AND ${NOT_STALE_JQL} ORDER BY updated DESC`;
  const [issues, ledger, versions] = await Promise.all([
    searchJql(jql, ['summary'], [], MAX_CHANGES),
    radarLedger(projectKey).catch((e) => (console.warn('sign-off ledger failed', e.message), [])),
    jira
      .get(route`/rest/api/3/project/${projectKey}/versions`)
      .then((vs) => (Array.isArray(vs) ? vs : []).filter((x) => !x.released && !x.archived).map((x) => x.name).slice(0, 20))
      .catch(() => []),
  ]);
  const cache = new Map();
  const results = (await Promise.all(issues.map((i) => runCheck(i.key, { cache }).catch(() => null)))).filter(Boolean);
  const idOf = new Map(issues.map((i) => [i.key, i.id]));
  const blocked = cloudId ? results.filter((r) => r.verdict === 'blocked' && !r.incident).map((r) => r.issueKey) : [];
  const code = Object.fromEntries(await Promise.all(blocked.map(async (k) => [k, await linkedCode(cloudId, idOf.get(k))])));
  const view = signoffView({ projectKey, scope: v ? `fix version ${v}` : 'all open changes', results, ledger, code });
  const spaceKey = results.flatMap((r) => r._ctx?.pages ?? []).find((p) => p.spaceKey)?.spaceKey ?? (await getConfig()).demo?.spaceKey ?? null;
  return { ...view, versions, version: v, spaceKey };
}

/** R34: publish the sign-off as a Confluence page for the change board, as the user, in the areas' space. */
export async function publishSignoff(projectKey, { version = null, cloudId = null } = {}, accountId) {
  const view = await radarSignoff(projectKey, { version, cloudId });
  if (!view.spaceKey) throw Object.assign(new Error('No Confluence space found for these areas: add a runbook or postmortem labelled with the area first.'), { user: true });
  const space = (await confluence.get(route`/wiki/api/v2/spaces?keys=${view.spaceKey}`)).results?.[0];
  if (!space) throw Object.assign(new Error(`You can't see the Confluence space ${view.spaceKey}, so the sign-off can't be published there.`), { user: true });
  const user = await me(accountId);
  const at = new Date().toISOString();
  const page = await confluence.post(route`/wiki/api/v2/pages`, { spaceId: space.id, status: 'current', title: signoffTitle(view, at), body: { representation: 'storage', value: signoffStorage(view, { byName: user.displayName, at }) } });
  const url = page._links?.base && page._links?.webui ? `${page._links.base}${page._links.webui}` : null;
  return { published: true, page: { id: String(page.id), title: page.title, url }, headline: view.headline };
}
