/**
 * R48 Where the change's code stands, from the pull requests and deployments the Teamwork Graph links to the work item
 * (read as the person looking, so it shows only what they may see). Flashback's verdict is a pre-release check; this
 * says whether "pre-release" is still true. The worst case is a blocked change already running in production.
 *
 * Pure: the live read is src/devGraph.js, the sandbox passes sample records.
 */

const PROD = new Set(['production']);
const OK = new Set(['successful', 'success', 'deployed']);
const MERGED = new Set(['merged']);
const OPEN = new Set(['open', 'draft', 'in_review', 'reviewing']);

const newest = (list) => [...list].sort((a, b) => (String(a.at ?? '') < String(b.at ?? '') ? 1 : -1))[0] ?? null;

/**
 * @param {{ pullRequests?: Array, deployments?: Array, available?: boolean }} code
 * @param {{ verdict: string, blockers?: number, now?: number|string }} check
 * @returns {{ stage, line, warning, tone, pullRequests, production, latest } | null} null when the graph gave nothing
 */
export function shipState(code, { verdict, blockers = 0, now = Date.now() } = {}) {
  if (!code || code.available === false) return null;
  const prs = code.pullRequests ?? [];
  const deps = (code.deployments ?? []).filter((d) => OK.has(String(d.state).toLowerCase()));
  if (!prs.length && !deps.length) return null;

  const production = newest(deps.filter((d) => PROD.has(String(d.environmentType).toLowerCase())));
  const latest = newest(deps);
  const merged = prs.filter((p) => MERGED.has(p.status)).length;
  const open = prs.filter((p) => OPEN.has(p.status)).length;
  const prLine = prs.length ? `${prs.length} pull request${prs.length > 1 ? 's' : ''}${merged ? ` (${merged} merged)` : open ? ` (${open} open)` : ''}` : '';
  const ago = (at) => agoText(at, now);

  let stage = 'in-review';
  let line;
  let warning = null;
  let tone = 'neutral';
  if (production) {
    stage = 'in-production';
    line = `In ${production.environment || 'production'}, deployed ${ago(production.at)}`;
    if (verdict === 'blocked') {
      warning = `Already in ${production.environment || 'production'} with ${blockers || 'open'} blocker${blockers === 1 ? '' : 's'}. The check came after the deploy: roll back, or fix forward on this change.`;
      tone = 'negative';
    } else if (verdict === 'care') {
      warning = 'Already in production with review items open. Watch the area closely for the next few days.';
      tone = 'attention';
    }
  } else if (latest) {
    stage = 'deployed';
    line = `Deployed to ${latest.environment || latest.environmentType} ${ago(latest.at)}, not in production yet`;
    tone = verdict === 'blocked' ? 'attention' : 'neutral';
    if (verdict === 'blocked') warning = 'Not in production yet, so there is still time to fix the blockers before it goes out.';
  } else if (merged) {
    stage = 'merged';
    line = 'Merged, not deployed yet';
  } else {
    line = open ? 'Code in review' : 'Code linked';
  }
  return { stage, line: [prLine, line].filter(Boolean).join(' · '), warning, tone, pullRequests: prs.slice(0, 5), production, latest };
}

export function agoText(at, now = Date.now()) {
  const t = Date.parse(at ?? '');
  if (!Number.isFinite(t)) return 'recently';
  const mins = Math.max(0, Math.round((new Date(now).getTime() - t) / 60000));
  if (mins < 60) return `${mins || 1} minute${mins === 1 ? '' : 's'} ago`;
  const h = Math.round(mins / 60);
  if (h < 48) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  return `${d} days ago`;
}
