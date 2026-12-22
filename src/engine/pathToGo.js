/**
 * R49 The fewest steps from Hold to Go for a release sign-off, and the sign-off as Markdown for a chat or a PR.
 * Pure on signoffView(). A blocked change has two ways out of this release: fix its blockers, or move it to the next
 * release. One that is already in production can't be moved: roll it back, or fix forward. Flashback lists the ways and
 * says which is fewer; it never decides for the team.
 */

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const listOf = (keys) => (keys.length > 2 ? `${keys.slice(0, -1).join(', ')} and ${keys.at(-1)}` : keys.join(' and '));

/** What one blocked change needs, after "TIX-61: ". */
export function stepText(st) {
  const fix = `${st.fix === 1 ? 'this blocker' : `these ${st.fix} blockers`} (${st.blockers.join('; ') || 'a blocker is open'})`;
  return st.live ? `already in production, so roll it back, or fix forward ${fix}.` : `fix ${fix}, or move it to the next release.`;
}

/**
 * @returns {{ steps: Array<{key, summary, blockers: string[], fix: number, live: boolean}>, fixAll: number, total: number, sentence: string } | null}
 *   null when the release can already go
 */
export function pathToGo(view) {
  if (!view || view.decision !== 'hold') return null;
  const blocked = (view.changes ?? []).filter((c) => c.verdict === 'blocked');
  const steps = blocked
    .map((c) => ({ key: c.key, summary: c.summary, blockers: c.blockers ?? [], fix: Math.max((c.blockers ?? []).length, 1), live: !!c.live }))
    .sort((a, b) => a.fix - b.fix || String(a.key).localeCompare(String(b.key), undefined, { numeric: true }));
  const fixAll = steps.reduce((s, x) => s + x.fix, 0);
  const waiting = steps.filter((s) => !s.live);
  const live = steps.filter((s) => s.live).map((s) => s.key);
  const parts = [];
  if (waiting.length) {
    const keys = waiting.map((s) => s.key);
    parts.push(`fix ${plural(waiting.reduce((s, x) => s + x.fix, 0), 'blocker')} on ${listOf(keys)}, or move ${keys.length === 1 ? keys[0] : `those ${keys.length} changes`} to the next release`);
  }
  if (live.length) parts.push(`roll back ${listOf(live)} or fix forward, because ${live.length === 1 ? "it's" : "they're"} already in production`);
  const sentence = `To reach Go: ${parts.join('; and ')}. Everything else is ready to sign.`;
  return { steps, fixAll, total: view.counts?.changes ?? 0, sentence };
}

const esc = (s) => String(s ?? '').replace(/[\\`*_[\]<>|]/g, (c) => `\\${c}`).replace(/\s+/g, ' ').trim();

/** The sign-off as Markdown: decision, blockers, accepted risks with owners and plans, the track record. */
export function signoffMarkdown(view, { at = new Date().toISOString() } = {}) {
  if (!view) return '';
  const word = { hold: 'Hold', 'go-with-risks': 'Go, with risks', go: 'Go' }[view.decision] ?? view.decision;
  const out = [`## Release sign-off: ${esc(view.projectKey)}, ${esc(view.scope)}`, '', `**${word}.** ${esc(view.reason)}`, ''];
  const c = view.counts ?? {};
  out.push(`${plural(c.changes ?? 0, 'change')}: ${c.blocked ?? 0} blocked, ${c.care ?? 0} ship with care, ${c.ready ?? 0} ready.`, '');
  const path = pathToGo(view);
  if (path) out.push(esc(path.sentence), '');
  const blocked = (view.changes ?? []).filter((x) => x.blockers?.length);
  if (blocked.length) {
    out.push('### Blockers');
    for (const b of blocked) for (const t of b.blockers) out.push(`- ${esc(b.key)}: ${esc(t)}`);
    out.push('');
  }
  if (view.risks?.length) {
    out.push('### Accepted risks');
    for (const r of view.risks) out.push(`- ${esc(r.key)}: ${esc(r.title)}. Accepted by ${esc(r.byName)}${r.reason ? `: "${esc(r.reason)}"` : ''}${r.plan ? ` Plan: ${esc(r.plan)}` : ' No signed plan.'}`);
    out.push('');
  }
  for (const w of view.warnings ?? []) out.push(`> ${esc(w)}`);
  if (view.warnings?.length) out.push('');
  out.push(`_Checked by Flashback on ${String(at).slice(0, 10)}. Facts from Jira and Confluence; nobody is ranked._`);
  return out.join('\n');
}
