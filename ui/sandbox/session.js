// The sandbox's one in-memory session: the world, its resolvers and the current page. Shared by the mock bridge
// (what the UI components call) and the shell (what renders around them).
import { createWorld, createResolvers, runCheck } from './world.js';

let world = createWorld();
let resolvers = createResolvers(world);
let issueKey = 'TIX-61';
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
    return { verdict: r.verdict, accepted: (r.acceptedRisks ?? []).length, released: !!world.issues.get(key)?.done, freshLesson: r.findings.some((f) => f.fresh) };
  },
  has: (key) => world.issues.has(key),
  /** R14: the incident simulated after the hero shipped (null until then), and whether its cause is linked. */
  bite() {
    const i = [...world.issues.values()].find((x) => x.simulatedFrom === 'TIX-61');
    return i ? { key: i.key, linked: (i.causedBy ?? []).includes('TIX-61') } : null;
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
