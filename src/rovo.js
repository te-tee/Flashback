import { runCheck, acknowledgeFinding, markBuiltIn, assertIssueKey, publicResult } from './service.js';
import { replayOne, radarReplay, radarSignoff } from './radar.js';
import { jira, route, runAsApp, runAsUser } from './data/http.js';
import { checkOut, explainOut, findFinding, evaluationOut, diffOut } from './engine/toolResult.js';
import { snippetValues } from './engine/diff.js';
import { lessonsMaterial, saveLessons, lessonDryRun } from './lessons.js';
import { pathToGo } from './engine/pathToGo.js';

// Rovo agent actions = MCP tools (the same action modules are listed by rovo:agent and rovo:mcp).
// Every tool goes through runCheck → checkChange, so the panel, Rovo and Claude Code give the same verdict.
//
// Access: tools run asUser, so Jira/Confluence permissions apply to whoever asks. Known Preview issue: calls from
// external MCP clients can fail asUser until the user has consented to the app. Then we fall back to asApp, but only
// after Jira confirms that the calling account (from the platform context, never from tool input) can browse the issue.

const accountIdOf = (payload, context) =>
  context?.principal?.accountId ?? context?.accountId ?? payload?.context?.principal?.accountId ?? payload?.context?.accountId ?? null;

const issueKeyOf = (payload, name = 'issueKey') => assertIssueKey(payload?.[name] || payload?.context?.jira?.issueKey);

const needsAuth = (e) => e?.status === 401 || /NEEDS_AUTHENTICATION|Authentication Required/i.test(e?.message ?? '');

async function canBrowse(accountId, issueKey) {
  const issue = await jira.get(route`/rest/api/3/issue/${issueKey}?fields=project`);
  const res = await jira.post(route`/rest/api/3/permissions/check`, {
    accountId,
    projectPermissions: [{ permissions: ['BROWSE_PROJECTS'], issues: [Number(issue.id)] }],
  });
  return (res.projectPermissions ?? []).some((p) => p.permission === 'BROWSE_PROJECTS' && (p.issues ?? []).map(String).includes(String(issue.id)));
}

/** Run fn asUser; on the consent gap, retry asApp gated by an explicit permission check for the caller. */
async function withAccess(payload, context, issueKey, fn) {
  runAsUser();
  try {
    return await fn();
  } catch (e) {
    if (!needsAuth(e)) throw e;
    const accountId = accountIdOf(payload, context);
    if (!accountId) return { error: 'Flashback could not identify who is asking, so it will not read this issue on their behalf.' };
    runAsApp();
    if (!(await canBrowse(accountId, issueKey))) return { error: `You don't have permission to see ${issueKey}.` };
    console.log('rovo tool: asUser unavailable, used asApp after permission check');
    return await fn();
  } finally {
    runAsUser();
  }
}

/** Never throw at the agent: return a readable error object instead. */
const tool = (name, fn) => async (payload, context) => {
  try {
    console.log(`rovo tool ${name}`, { inputs: Object.keys(payload ?? {}), hasAccount: !!accountIdOf(payload, context), install: context?.installContext ?? payload?.context?.installContext ?? null });
    return await fn(payload ?? {}, context);
  } catch (e) {
    console.error(`rovo tool ${name} failed`, e);
    return { error: e.message ?? String(e) };
  }
};

export const checkChangeTool = tool('check-change', async (payload, context) => {
  const key = issueKeyOf(payload);
  return withAccess(payload, context, key, async () => checkOut(await runCheck(key)));
});

// R9: a coding agent passes the config change or diff it is about to ship; same engine, the snippet's values count.
export const checkDiffTool = tool('check-diff', async (payload, context) => {
  const key = issueKeyOf(payload);
  const snippet = String(payload.snippet ?? payload.diff ?? '');
  if (!snippet.trim()) return { error: 'Pass the config change or diff as "snippet" (lines like seat_hold_minutes = 3).' };
  return withAccess(payload, context, key, async () => diffOut(await runCheck(key, { snippet }), snippetValues(snippet)));
});

export const explainFindingTool = tool('explain-finding', async (payload, context) => {
  const key = issueKeyOf(payload);
  return withAccess(payload, context, key, async () => explainOut(await runCheck(key), payload.finding));
});

export const replayIncidentTool = tool('replay-incident', async (payload, context) => {
  const key = issueKeyOf(payload, 'incidentKey');
  return withAccess(payload, context, key, () => replayOne(key));
});

export const acknowledgeFindingTool = tool('acknowledge-finding', async (payload, context) => {
  const key = issueKeyOf(payload);
  const accountId = accountIdOf(payload, context);
  if (!accountId) return { error: 'Flashback could not identify who is accepting this risk, so nothing was recorded.' };
  return withAccess(payload, context, key, async () => {
    const before = await runCheck(key);
    const f = findFinding(before.findings ?? [], payload.finding);
    if (!f) return { error: `No finding matches "${payload.finding}" on ${key}.` };
    const after = publicResult(await acknowledgeFinding(key, f.id, payload.reason, accountId, { via: 'AI assistant' }));
    return { recorded: `Accepted "${f.title}" on ${key}. Saved as a signed decision record with your reason.`, ...checkOut(after) };
  });
});

export const markBuiltInTool = tool('mark-built-in', async (payload, context) => {
  const key = issueKeyOf(payload);
  const accountId = accountIdOf(payload, context);
  if (!accountId) return { error: 'Flashback could not identify who is marking this, so nothing was recorded.' };
  return withAccess(payload, context, key, async () => {
    const before = await runCheck(key);
    const f = findFinding((before.findings ?? []).filter((x) => x.lessonLines?.length), payload.finding);
    if (!f) return { error: `No lessons finding matches "${payload.finding}" on ${key}.` };
    const after = await markBuiltIn(key, f.id, payload.changeKey, null, accountId, { via: 'AI assistant' });
    return { recorded: after.builtIn, ...checkOut(publicResult(after)) };
  });
});

export const draftLessonsTool = tool('draft-lessons', async (payload, context) => {
  const key = issueKeyOf(payload, 'incidentKey');
  return withAccess(payload, context, key, () => lessonsMaterial(key));
});

/**
 * Writes a Confluence page in the caller's name, so it runs asUser only: no asApp fallback here. If the platform
 * can't act as the user yet (consent gap), the panel on the incident is the way to save.
 */
/** A dry-run result for an AI client: the sentence plus the keys behind it. */
const dryRunOut = (d) => (d.guardError ? { lesson: d.line, error: d.guardError } : { lesson: d.line, guard: d.guard, result: d.text, wouldHaveFlagged: d.flagged.map((f) => ({ key: f.key, causedIncident: f.caused })), heldOut: d.heldOut });

export const saveLessonsTool = tool('save-lessons', async (payload, context) => {
  const key = issueKeyOf(payload, 'incidentKey');
  const accountId = accountIdOf(payload, context);
  if (!accountId) return { error: 'Flashback could not identify who is approving these lessons, so nothing was saved.' };
  runAsUser();
  try {
    const r = await saveLessons(key, payload.lessons, accountId, { via: 'AI assistant' });
    return {
      saved: `Saved ${r.items.length} lesson${r.items.length === 1 ? '' : 's'} for ${key} to "${r.page.title}", approved under your name and recorded in the ledger. The next change in ${r.area} will be checked against them.`,
      lessons: r.items,
      page: r.page.url ?? r.page.title,
      // R17: what each guard would have done to past changes (same sentence as the panel); best effort
      ...(await lessonDryRun(key, r.items).then((d) => (d.results.length ? { guardDryRun: d.results.map(dryRunOut) } : {})).catch(() => ({}))),
    };
  } catch (e) {
    if (needsAuth(e)) return { error: `Flashback can't write to Confluence as you from here yet. Open ${key} in Jira and save the lessons from the Flashback panel.` };
    throw e;
  }
});

const PROJECT_KEY_RE = /^[A-Z][A-Z0-9_]{0,19}$/;

/**
 * How accurate is Flashback on a project: the same cached scorecard as the Hindsight tab. asUser only: the scorecard
 * spans many issues, so there is no per-issue permission check that could stand in for the caller (no asApp fallback).
 */
export const evaluateProjectTool = tool('evaluate-project', async (payload) => {
  const raw = payload.projectKey || payload.context?.jira?.projectKey || String(payload.context?.jira?.issueKey ?? '').split('-')[0];
  const key = String(raw ?? '').trim().toUpperCase();
  if (!PROJECT_KEY_RE.test(key)) return { error: 'Which project? Give a Jira project key, for example TIX.' };
  runAsUser();
  try {
    return evaluationOut(key, await radarReplay(key));
  } catch (e) {
    if (needsAuth(e)) return { error: `Flashback can't read ${key} as you from here yet. Open Release Radar → Replay in ${key} to see the scorecard.` };
    throw e;
  }
});

/**
 * R34: the release sign-off for a project (or one unreleased fix version): decision, blockers, accepted risks with their
 * owners and signed plans, and the areas' track record. Same view as Release Radar → Sign-off. asUser only.
 */
export const signoffTool = tool('release-signoff-summary', async (payload) => {
  const raw = payload.projectKey || payload.context?.jira?.projectKey || String(payload.context?.jira?.issueKey ?? '').split('-')[0];
  const key = String(raw ?? '').trim().toUpperCase();
  if (!PROJECT_KEY_RE.test(key)) return { error: 'Which project? Give a Jira project key, for example TIX.' };
  runAsUser();
  try {
    const v = await radarSignoff(key, { version: typeof payload.version === 'string' ? payload.version : null, cloudId: payload.context?.cloudId ?? null });
    return {
      decision: v.decision,
      headline: v.headline,
      scope: v.scope,
      counts: v.counts,
      changes: v.changes.map((c) => ({ key: c.key, summary: c.summary, verdict: c.verdict, blockers: c.blockers, toReview: c.toReview, alreadyInProduction: c.live })),
      acceptedRisks: v.risks.map((r) => ({ change: r.key, risk: r.title, acceptedBy: r.byName, plan: r.plan, reason: r.plan ? null : r.reason })),
      trackRecord: v.record.map((t) => (t.plans ? `${t.sentence} ${t.plans}.` : t.sentence)),
      pathToGo: pathToGo(v)?.sentence ?? null,
      note: 'Rules decide every verdict. Report the decision and headline exactly as given. Counts are per change and per area, never per person.',
    };
  } catch (e) {
    if (needsAuth(e)) return { error: `Flashback can't read ${key} as you from here yet. Open Release Radar → Sign-off in ${key}.` };
    throw e;
  }
});
