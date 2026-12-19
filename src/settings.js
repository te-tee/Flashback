import { gatherPage, searchJql, jqlQuote } from './data/gather.js';
import { LEDGER_PROP } from './engine/ledger.js';
import { lessonScore, lessonScoreText } from './engine/outcomes.js';
import { jira, route } from './data/http.js';
import { runbookStatus } from './engine/runbook.js';
import { validateSettings, coverageSummary } from './engine/settings.js';
import { CHECK_META } from './engine/checks.js';
import { getConfig, setConfig, verifiedLedger } from './store.js';
import { NOT_STALE_JQL } from './engine/labels.js';
import { ledgerHmac } from './integrityKey.js';

// Admin settings + Confluence byline. Same rules as the panel; only the entry points differ.

/** Byline: is this runbook stale versus incidents in its area? null = not an area runbook (byline stays quiet). */
export async function runbookByline(contentId, { onlyVisibleTo } = {}) {
  if (!/^\d{1,20}$/.test(String(contentId))) throw new Error('Invalid page id');
  const ctx = await gatherPage(String(contentId));
  if (!ctx) return null;
  if (onlyVisibleTo) ctx.incidents = await visibleTo(onlyVisibleTo, ctx.incidents);
  if (ctx.page.kind === 'postmortem') return postmortemByline(ctx, { onlyVisibleTo });
  const now = new Date().toISOString();
  const s = runbookStatus(ctx.page, ctx.incidents, ctx.config, now);
  return {
    type: 'runbook',
    area: ctx.area,
    stale: s.stale,
    age: s.age,
    beforeIncident: s.beforeIncident,
    staleDays: ctx.config.staleDays,
    lastReviewedAt: ctx.page.lastReviewedAt,
    reviewedFromText: ctx.page.reviewedFromText,
    lastIncident: s.lastIncident && { key: s.lastIncident.key, summary: s.lastIncident.summary, occurredAt: s.lastIncident.occurredAt, synthetic: s.lastIncident.synthetic },
    incidentCount: ctx.incidents.length,
  };
}

/**
 * R18 byline on a postmortem (or Flashback lessons) page: what this incident's lessons did since, from the area's
 * change ledgers. Counts changes, never people; says "flagged" and "fixed", never "prevented".
 */
async function postmortemByline(ctx, { onlyVisibleTo } = {}) {
  const { page, area, incidents } = ctx;
  const incident = incidents.find((i) => i.key === page.incidentKey);
  if (!incident) return null; // the viewer can't see the incident (or it isn't in this area): stay quiet
  const jql = `(component = ${jqlQuote(area)} OR labels = ${jqlQuote(`area:${area}`)}) AND flashbackLedgerTs > 0 ORDER BY updated DESC`;
  let issues = await searchJql(jql, ['summary'], [LEDGER_PROP], 100).catch(() => []);
  if (onlyVisibleTo) issues = await visibleTo(onlyVisibleTo, issues);
  const changes = issues.map((i) => ({ key: i.key, entries: verifiedLedger(i.key, i.properties?.[LEDGER_PROP]).entries }));
  const since = page.createdAt ?? incident.occurredAt;
  const score = lessonScore(incident.key, { changes, incidents, since });
  return { type: 'postmortem', area, incident: { key: incident.key, summary: incident.summary, synthetic: incident.synthetic }, since, score, text: lessonScoreText(score, area) };
}

/** asApp fallback: keep only incidents this user may browse, so the byline never reflects issues they can't see. */
async function visibleTo(accountId, incidents) {
  if (!incidents.length) return incidents;
  const ids = incidents.map((i) => Number(i.id));
  const res = await jira.post(route`/rest/api/3/permissions/check`, { accountId, projectPermissions: [{ permissions: ['BROWSE_PROJECTS'], issues: ids }] });
  const ok = new Set((res.projectPermissions ?? []).filter((p) => p.permission === 'BROWSE_PROJECTS').flatMap((p) => (p.issues ?? []).map(String)));
  return incidents.filter((i) => ok.has(String(i.id)));
}

export async function getSettings() {
  // R27: say plainly whether decision records are signed, so an admin never assumes tamper evidence that isn't on
  return { config: await getConfig(), checks: Object.entries(CHECK_META).map(([id, m]) => ({ id, name: m.name, defaultLevel: m.defaultLevel })), signing: !!ledgerHmac() };
}

/** Validate, check incident JQL against Jira, then store. */
export async function saveSettings(input) {
  const patch = validateSettings(input);
  if (patch.incidentJql) {
    const res = await jira.post(route`/rest/api/3/jql/parse?validation=strict`, { queries: [patch.incidentJql] });
    const errors = res?.queries?.[0]?.errors ?? [];
    if (errors.length) throw new Error(`Incident JQL: ${errors[0]}`);
  }
  await setConfig(patch);
  return getSettings();
}

const MAX_PROJECTS = 10;
const SAMPLE = 25;

/** Coverage hint: for software projects, how many open issues resolve to an area, and how. */
export async function areaCoverage() {
  const { areaMapping = {} } = await getConfig();
  const res = await jira.get(route`/rest/api/3/project/search?typeKey=software&maxResults=${MAX_PROJECTS}&orderBy=-lastIssueUpdatedTime`);
  const projects = (res?.values ?? []).filter((p) => /^[A-Z][A-Z0-9_]{0,19}$/.test(p.key));
  return Promise.all(
    projects.map(async (p) => {
      const issues = await searchJql(`project = ${p.key} AND statusCategory != Done AND ${NOT_STALE_JQL} ORDER BY updated DESC`, ['components', 'labels'], [], SAMPLE).catch(() => []);
      return { ...coverageSummary(p.key, issues, areaMapping), name: p.name };
    }),
  );
}
