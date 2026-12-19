// Stand-in for @forge/bridge in the judge sandbox (aliased in vite.sandbox.config.js). invoke() answers from the
// in-memory world instead of a Forge resolver; router links move between sandbox pages. No network.
import { session, go } from './session.js';

const WRITES = new Set(['fixFinding', 'markBuiltIn', 'acknowledgeFinding', 'markReleased', 'saveLessons', 'linkCause', 'simulateIncident', 'reviewPlan']);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export async function invoke(name, payload = {}) {
  await pause(180); // a short, honest beat so loading states render like they do in Jira
  const fn = session.resolvers()[name];
  if (!fn) return { ok: false, error: `“${name}” is not available in the sandbox. Install the app to use it.` };
  const indexed = session.issue(session.issueKey)?.verdictProp; // R19: a check may re-index the verdict lozenge
  try {
    // JSON round trip: the UI gets a copy, exactly like a resolver response, and can never mutate the world
    const data = JSON.parse(JSON.stringify(fn({ ...payload, issueKey: session.issueKey })));
    // a write changes the issue page too (description, status): re-render it now, not after the panel's refresh delay
    if (WRITES.has(name) || session.issue(session.issueKey)?.verdictProp !== indexed) session.changed();
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: e.message, user: true }; // no network here: every error is about the input
  }
}

export const view = {
  theme: { enable: async () => {} },
  getContext: async () => ({ extension: { type: 'jira:issuePanel', issue: { key: session.issueKey } } }),
  refresh: async () => session.changed(),
  // R50 the dashboard gadget's Save: the sandbox dashboard listens for it (Jira stores the configuration instead)
  submit: async (config) => { window.dispatchEvent(new CustomEvent('sb-gadget-submit', { detail: config })); return true; },
};
export const router = { navigate: (p) => go(p), open: (p) => go(p) };
export const events = { on: async () => ({ unsubscribe() {} }) };
export const rovo = { isEnabled: async () => false, open: async () => {} };
