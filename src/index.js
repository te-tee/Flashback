import Resolver from '@forge/resolver';
import { releaseGate } from './engine/gate.js';
import { runCheck, publicResult, fixFinding, acknowledgeFinding, markBuiltIn, markReleased, getLedger, assertIssueKey, linkCause, causeSuggestions, reviewPlan } from './service.js';
import { runNextStep, seedStatus } from './seed/seed.js';
import { getConfig } from './store.js';
import { radarChanges, radarLedger, radarReplay, pageTextAt, radarSignoff, publishSignoff } from './radar.js';
import { runAsApp, runAsUser, jiraApp, route } from './data/http.js';
import { VERDICT_PROP, lozengeFromRecord } from './engine/glance.js';
import { runbookByline, getSettings, saveSettings, areaCoverage } from './settings.js';
import { saveLessons, lessonDryRun } from './lessons.js';
import { ciStatus, ciCreateToken, ciRevoke } from './ci.js';
import { draftLessonsAi, aiStatus } from './ai.js';
import { siteCheck, siteChecks } from './siteCheck.js';
import { linkedCode } from './devGraph.js';
import { gadgetProjects } from './gadget.js';

// Resolver functions called from the Custom UI via @forge/bridge invoke().
const resolver = new Resolver();

/** Issue key comes from the module context (issue panel) or, for project/admin pages, from the payload. */
function issueKeyOf(req) {
  const fromContext = req.context?.extension?.issue?.key;
  return assertIssueKey(fromContext ?? req.payload?.issueKey);
}

/** Project key from the project page context (Release Radar), validated. */
function projectKeyOf(req) {
  const key = req.context?.extension?.project?.key ?? req.payload?.projectKey;
  if (typeof key !== 'string' || !/^[A-Z][A-Z0-9_]{0,19}$/.test(key)) throw new Error('Invalid project key');
  return key;
}

// Wrap so the UI always receives { ok, data | error } instead of opaque bridge errors.
const safe = (fn) => async (req) => {
  runAsUser();
  try {
    return { ok: true, data: await fn(req) };
  } catch (e) {
    console.error(e);
    // `user`: the person can fix it (bad input, stale state); the panel shows the sentence instead of "Jira may be slow"
    return { ok: false, error: e.message ?? String(e), ...(e.user ? { user: true } : {}) };
  }
};

resolver.define('getCheck', safe(async (req) => publicResult(await runCheck(issueKeyOf(req)))));
resolver.define('fixFinding', safe(async (req) => fixFinding(issueKeyOf(req), String(req.payload.findingId), req.context.accountId)));
resolver.define('acknowledgeFinding', safe(async (req) => acknowledgeFinding(issueKeyOf(req), String(req.payload.findingId), req.payload.reason, req.context.accountId, { premortem: req.payload.premortem ?? null, planFor: req.payload.planFor ?? null, plan: req.payload.plan ?? null })));
// R48: the work item's pull requests and deployments from the Teamwork Graph, as the person looking; empty when unavailable
resolver.define('linkedCode', safe(async (req) => linkedCode(req.context?.cloudId, req.context?.extension?.issue?.id)));
resolver.define('causeSuggestions', safe(async () => causeSuggestions()));
resolver.define('linkCause', safe(async (req) => linkCause(issueKeyOf(req), req.payload?.changeKey)));
resolver.define('reviewPlan', safe(async (req) => reviewPlan(issueKeyOf(req), req.payload?.changeKey, req.payload?.findingId, req.payload?.result, req.payload?.note, req.context.accountId)));
resolver.define('markBuiltIn', safe(async (req) => markBuiltIn(issueKeyOf(req), String(req.payload.findingId), req.payload.changeKey, req.payload.items, req.context.accountId)));
resolver.define('markReleased', safe(async (req) => markReleased(issueKeyOf(req), req.context.accountId)));
resolver.define('aiStatus', safe(async () => aiStatus()));
resolver.define('draftLessonsAi', safe(async (req) => draftLessonsAi(issueKeyOf(req))));
resolver.define('lessonDryRun', safe(async (req) => lessonDryRun(issueKeyOf(req), req.payload?.items)));
resolver.define('saveLessons', safe(async (req) => saveLessons(issueKeyOf(req), req.payload?.items, req.context.accountId)));
resolver.define('getLedger', safe(async (req) => getLedger(req.payload?.issueKey ? assertIssueKey(req.payload.issueKey) : issueKeyOf(req))));
resolver.define('seedStatus', safe(async () => seedStatus()));
resolver.define('seedNext', safe(async (req) => runNextStep({ restart: !!req.payload?.restart })));
resolver.define('radarChanges', safe(async (req) => radarChanges(projectKeyOf(req))));
resolver.define('radarLedger', safe(async (req) => radarLedger(projectKeyOf(req))));
resolver.define('radarReplay', safe(async (req) => radarReplay(projectKeyOf(req), { refresh: !!req.payload?.refresh })));
// R50 dashboard gadget's settings: the projects the person can browse (asUser), for the project picker
resolver.define('gadgetProjects', safe(async () => gadgetProjects()));
resolver.define('radarSignoff', safe(async (req) => radarSignoff(projectKeyOf(req), { version: req.payload?.version ?? null, cloudId: req.context?.cloudId ?? null })));
resolver.define('publishSignoff', safe(async (req) => publishSignoff(projectKeyOf(req), { version: req.payload?.version ?? null, cloudId: req.context?.cloudId ?? null }, req.context.accountId)));
resolver.define('pageTextAt', safe(async (req) => pageTextAt(req.payload?.pageIds, req.payload?.at)));
resolver.define('getConfig', safe(async () => getConfig()));
resolver.define('runbookByline', safe(async (req) => runbookByline(req.context?.extension?.content?.id)));
// Admin-only resolvers: jira:adminPage is only rendered for Jira admins; refuse calls from any other module.
const adminOnly = (fn) => async (req) => {
  if (req.context?.extension?.type !== 'jira:adminPage') throw new Error('Settings can only be changed from the Flashback admin page');
  return fn(req);
};
resolver.define('getSettings', safe(adminOnly(async () => getSettings())));
resolver.define('saveSettings', safe(adminOnly(async (req) => saveSettings(req.payload?.settings))));
resolver.define('areaCoverage', safe(adminOnly(async () => areaCoverage())));
// R30 CI gate: the token is shown once to the admin who creates it; only its hash is kept
resolver.define('ciStatus', safe(adminOnly(async () => ciStatus())));
resolver.define('ciCreateToken', safe(adminOnly(async (req) => ciCreateToken(req.payload?.projects, req.context?.accountId))));
resolver.define('ciRevoke', safe(adminOnly(async () => ciRevoke())));
// R45: the admin's one-button check that the install works, one check per call
resolver.define('siteChecks', safe(adminOnly(async () => siteChecks())));
resolver.define('siteCheck', safe(adminOnly(async (req) => siteCheck(String(req.payload?.id ?? '')))));

export const handler = resolver.getDefinitions();

/**
 * jira:workflowValidator — blocks a transition into a done status while must-fix findings are open.
 * Runs without a user, so reads go asApp. Only the verdict leaves this function.
 */
export async function validateRelease(args) {
  runAsApp();
  try {
    const key = assertIssueKey(args.issue?.key);
    // Admins attach this validator to the transition(s) that ship work (e.g. "Released"), so every call is a release.
    return releaseGate(await runCheck(key));
  } catch (e) {
    console.error('validator error', e);
    // Fail open: a bug in Flashback must never lock a team out of their workflow.
    return { result: true };
  } finally {
    runAsUser();
  }
}

// icons/stale.svg inlined: dynamicProperties ignored the resource: path on the dev site
const STALE_ICON = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSI+PHBhdGggZD0iTTEyIDMgMiAyMGgyMEwxMiAzWiIgc3Ryb2tlPSIjQzkzNzJDIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48cGF0aCBkPSJNMTIgMTB2NC41IiBzdHJva2U9IiNDOTM3MkMiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+PGNpcmNsZSBjeD0iMTIiIGN5PSIxNy4yIiByPSIxLjEiIGZpbGw9IiNDOTM3MkMiLz48L3N2Zz4=';

/**
 * confluence:contentBylineItem dynamicProperties — sets the byline text itself ("Stale runbook") so the warning is
 * visible without opening it. Empty object = keep the manifest title (non-runbooks, errors).
 */
export async function bylineProperties(payload, context) {
  // dynamicProperties gets no user token (asUser → 401). The viewer can already see this page (the byline renders on
  // it), so read it asApp and count only incidents the viewer may browse. Only a title/tooltip leaves this function.
  const accountId = context?.principal?.accountId;
  if (!accountId) return {};
  runAsApp();
  try {
    const b = await runbookByline(payload?.extension?.content?.id, { onlyVisibleTo: accountId });
    if (!b) return {};
    // R18: a postmortem's byline counts what its lessons did since (changes only, never people)
    if (b.type === 'postmortem') return { title: `Lessons flagged ${b.score.flagged}`, tooltip: `Flashback: ${b.text}` };
    return b.stale
      ? { title: 'Stale runbook', icon: STALE_ICON, tooltip: b.beforeIncident ? 'Flashback: last reviewed before the latest incident in this area' : `Flashback: not reviewed in ${b.age} days` }
      : { title: 'Runbook current', tooltip: 'Flashback: reviewed after the latest incident in this area' };
  } catch (e) {
    console.error('byline properties', e);
    return {};
  } finally {
    runAsUser();
  }
}

/**
 * R19 jira:issueContext dynamicProperties: the collapsed glance's lozenge ("Blocked · 2 must-fix"). Reads only the
 * verdict property Flashback indexed at the last check (the app's own data, no user token here); nothing stored → the
 * manifest label. Opening the glance runs a fresh check as the viewer.
 */
export async function glanceProperties(payload) {
  try {
    const key = assertIssueKey(payload?.extension?.issue?.key ?? '');
    const prop = await jiraApp.get(route`/rest/api/3/issue/${key}/properties/${VERDICT_PROP}`).catch(() => null);
    const status = lozengeFromRecord(prop?.value);
    return status ? { status } : {};
  } catch (e) {
    console.error('glance properties', e);
    return {};
  }
}

export { ciCheck } from './ci.js';
export { onIssueChanged } from './autocheck.js';
