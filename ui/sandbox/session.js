// The sandbox's one in-memory session: the world, its resolvers and the current page. Shared by the mock bridge
// (what the UI components call) and the shell (what renders around them).
import { createWorld, createResolvers, runCheck } from './world.js';

let world = createWorld();
let resolvers = createResolvers(world);
let issueKey = 'TIX-61';
let prRuns = []; // R30 sandbox pull request: each push's value and whether the Flashback check passed
const listeners = new Set();
const changeListeners = new Set();

export const session = {
  get issueKey() {
    return issueKey;
  },
  setIssue(key) {
    issueKey = key;
  },
  resolvers: () => resolvers,
  reset() {
    world = createWorld();
    resolvers = createResolvers(world);
    prRuns = [];
    listeners.forEach((fn) => fn());
  },
  onReset(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  // view.refresh() from the panel: the issue page re-reads the world (Jira reloading its own issue view)
  changed() {
    changeListeners.forEach((fn) => fn());
  },
  onChange(fn) {
    changeListeners.add(fn);
    return () => changeListeners.delete(fn);
  },
  /** Where a change stands, for the tour card: verdict, accepted risks, released. */
  progress(key) {
    const r = runCheck(world, key);
    return { verdict: r.verdict, accepted: (r.acceptedRisks ?? []).length, released: !!world.issues.get(key)?.done, freshLesson: r.findings.some((f) => f.fresh), lessonBroken: r.findings.some((f) => f.checkId === 'lesson-broken' && !f.acknowledged), ownerMissing: r.findings.some((f) => f.checkId === 'owner-not-involved' && !f.acknowledged) };
  },
  has: (key) => world.issues.has(key),
  markPrRun(value, checked, result) {
    prRuns.push({ value, checked, pass: !!result.pass });
    changeListeners.forEach((fn) => fn());
  },
  /** What was last pushed, so the pull request looks the same when a judge comes back to it. */
  lastPr: () => ({ value: 3, checked: false, ...prRuns.at(-1), runs: prRuns.length + 1 }),
  /** The tour's pull request step is done once a push turned the failing check green. */
  prFixed: () => prRuns.some((r) => r.pass),
  /** R14: the incident simulated after the hero shipped (null until then), and whether its cause is linked. */
  bite() {
    const i = [...world.issues.values()].find((x) => x.simulatedFrom === 'TIX-61');
    return i ? { key: i.key, linked: (i.causedBy ?? []).includes('TIX-61') } : null;
  },
  /** R23: tour step 2 is never a blank page. Ship TIX-61 the way a teammate would: both fixes, the INC-17 load-test lesson
   *  accepted with a plan (Friday won't wait for a load test), then released. Same resolvers the panel calls. */
  fastForward(key = 'TIX-61') {
    for (let i = 0; i < 4; i++) {
      const r = runCheck(world, key);
      const must = r.findings.find((f) => f.level === 'must' && !f.acknowledged && !f.resolved && f.fix);
      if (!must) break;
      resolvers.fixFinding({ issueKey: key, findingId: must.id });
    }
    const r = runCheck(world, key);
    const lesson = r.findings.find((f) => f.checkId === 'lessons-learned' && f.instance === 'INC-17' && f.canAcknowledge && !f.acknowledged)
      ?? r.findings.find((f) => f.canAcknowledge && !f.acknowledged);
    if (lesson && !(r.acceptedRisks ?? []).length) {
      // same payload the panel sends for a pre-mortem: the plan is signed with the incident it guards against
      const plan = 'Seat-map error rate alert fires, so switch the on-sale to the queue-only page and roll back the seat hold.';
      const planFor = lesson.instance ?? null;
      resolvers.acknowledgeFinding({ issueKey: key, findingId: lesson.id, reason: planFor ? `Plan if ${planFor} happens again: ${plan}` : 'No time for a load test before Friday’s on-sale.', ...(planFor ? { planFor, plan } : { premortem: plan }) });
    }
    if (!world.issues.get(key)?.done) resolvers.markReleased({ issueKey: key });
    changeListeners.forEach((fn) => fn());
  },
  /** R41: the tour's bite step is done once the plan on the causing change has been reviewed from the incident. */
  planReviewed() {
    const b = this.bite();
    if (!b?.linked) return false;
    return runCheck(world, b.key).history?.some((h) => h.plans?.some((p) => p.review)) ?? false;
  },
  simulate() {
    return resolvers.simulateIncident({ fromKey: 'TIX-61' }).key;
  },
  issue: (key) => world.issues.get(key),
};

/** Turn a Jira path or key into a sandbox route; anything else (Confluence pages, settings) has no sandbox page. */
export function go(path) {
  if (/\/apps\//.test(String(path ?? ''))) return void (window.location.hash = '#/radar'); // the Release Radar project page
  const m = String(path ?? '').match(/\/browse\/([A-Z][A-Z0-9]*-\d+)/) ?? String(path ?? '').match(/^([A-Z][A-Z0-9]*-\d+)$/);
  if (m && session.has(m[1])) window.location.hash = `#/browse/${m[1]}`;
}
