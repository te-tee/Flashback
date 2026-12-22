// R34 Release sign-off: one page for the person who signs off a release. Every change going out with its verdict,
// what still blocks it, every risk someone accepted with their name and signed plan, and how risks accepted in the same
// areas turned out before. Published to Confluence for the change board, so the decision is on record before it ships.
// Pure (no Forge imports), unit-tested from test/signoff.test.js. Counts per change and per area, never per person.

import { planReviewsOf, planTally } from './planReview.js';
import { shipState } from './shipState.js';

const DAY = 864e5;
export const WATCH_DAYS = 30;
const VERDICT_WORD = { blocked: 'Blocked', care: 'Ship with care', ready: 'Ready' };
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** How an accepted risk turned out (same 30-day rule as the Outcomes tab), from a ledger ack entry with `outcome`. */
export function riskOutcome(entry, now = Date.now()) {
  const o = entry?.outcome;
  if (!o?.releasedAt) return 'not-shipped';
  if (o.followedBy?.some((i) => i.causedByThisChange)) return 'bit';
  if (o.followedBy?.length) return 'nearby';
  return now - Date.parse(o.releasedAt) >= WATCH_DAYS * DAY ? 'held' : 'watching';
}

/**
 * Track record per area: of the risks accepted on shipped changes in that area, how many bit back, came with an incident
 * nearby, held up, or are still being watched; plus how the signed plans an incident tested did.
 */
export function trackRecord(ledger = [], areas = [], now = Date.now()) {
  const reviews = new Map();
  for (const key of new Set(ledger.map((e) => e.issueKey))) for (const [id, r] of planReviewsOf(ledger.filter((e) => e.issueKey === key))) reviews.set(`${key}|${id}`, r);
  return areas.map((area) => {
    const acks = ledger.filter((e) => e.kind === 'ack' && e.integrity !== 'tampered' && e.outcome?.area === area);
    const t = { area, accepted: acks.length, bit: 0, nearby: 0, held: 0, watching: 0 };
    for (const a of acks) {
      const k = riskOutcome(a, now);
      if (t[k] !== undefined) t[k] += 1;
    }
    const plans = planTally(acks.map((a) => reviews.get(`${a.issueKey}|${a.findingId}`)).filter(Boolean));
    const settled = t.bit + t.nearby + t.held;
    t.sentence = !t.accepted
      ? `No risk accepted in ${area} has shipped yet, so there is no track record to go on.`
      : `In ${area}, ${n(t.accepted, 'risk was', 'risks were')} accepted before: ${[t.bit && `${t.bit} bit back`, t.nearby && `${t.nearby} had an incident nearby`, t.held && `${t.held} held up`, t.watching && `${t.watching} still in the ${WATCH_DAYS}-day window`].filter(Boolean).join(', ')}.`;
    t.warn = settled > 0 && (t.bit + t.nearby) / settled >= 0.5;
    t.plans = plans.text;
    return t;
  });
}

/** " TIX-63 is already in production." for blocked changes that are out already, or nothing. */
function liveText(changes) {
  const keys = changes.filter((c) => c.verdict === 'blocked' && c.live).map((c) => c.key);
  return keys.length ? ` ${keys.join(', ')} ${keys.length === 1 ? 'is' : 'are'} already in production.` : '';
}

/**
 * The sign-off view.
 * @param p { projectKey, scope (e.g. "all open changes" or a fix version), results: runCheck results of the changes going
 *            out, ledger: the project's ledger entries with outcomes, code: { [issueKey]: linked pull requests and
 *            deployments } where known (R48), now }
 */
export function signoffView({ projectKey, scope = null, results = [], ledger = [], code = {}, now = Date.now() }) {
  const changes = results
    .filter((r) => r && !r.incident)
    .map((r) => {
      const open = (r.findings ?? []).filter((f) => !f.acknowledged);
      const blockers = open.filter((f) => f.level === 'must');
      return {
        key: r.issueKey,
        summary: r.issue?.summary ?? null,
        area: r.map?.area?.name ?? null,
        verdict: r.verdict,
        live: shipState(code[r.issueKey], { verdict: r.verdict, now })?.stage === 'in-production', // too late to move out of the release
        blockers: blockers.map((f) => f.title),
        toReview: open.length - blockers.length,
        accepted: (r.acceptedRisks ?? []).map((f) => ({
          title: f.title,
          byName: f.acknowledged?.byName ?? 'Someone',
          at: f.acknowledged?.at ?? null,
          reason: f.acknowledged?.reason ?? null,
          plan: f.acknowledged?.plan ?? null,
          tampered: f.acknowledged?.integrity === 'tampered',
        })),
      };
    });
  const rank = { blocked: 0, care: 1, ready: 2 };
  changes.sort((a, b) => (rank[a.verdict] ?? 3) - (rank[b.verdict] ?? 3) || String(a.key).localeCompare(String(b.key), undefined, { numeric: true }));
  const count = (v) => changes.filter((c) => c.verdict === v).length;
  const counts = { changes: changes.length, blocked: count('blocked'), care: count('care'), ready: count('ready') };
  const risks = changes.flatMap((c) => c.accepted.map((a) => ({ ...a, key: c.key, summary: c.summary, area: c.area })));
  const unplanned = risks.filter((r) => !r.plan).length;
  const areas = [...new Set(changes.map((c) => c.area).filter(Boolean))];
  const record = trackRecord(ledger, areas, now);
  const reviewing = changes.filter((c) => c.verdict === 'care' && c.toReview > 0).length;
  const decision = counts.blocked ? 'hold' : risks.length || counts.care ? 'go-with-risks' : 'go';
  const first = changes.find((c) => c.verdict === 'blocked');
  // `reason`: the sentence after the decision word, for screens that show the word on its own
  const reason =
    decision === 'hold'
      ? `${counts.blocked} of ${n(counts.changes, 'change')} ${counts.blocked === 1 ? 'is' : 'are'} blocked. ${first.key}: ${first.blockers[0] ?? 'a blocker is open'}.${liveText(changes)}`
      : decision === 'go-with-risks'
        ? [
            risks.length ? `${n(risks.length, 'accepted risk')}, ${unplanned ? `${unplanned} without a signed plan` : 'each with a named owner and a signed plan'}` : 'Ship with care',
            reviewing ? `${n(reviewing, 'change')} still ${reviewing === 1 ? 'has' : 'have'} items to review` : null,
          ].filter(Boolean).join('; ') + '.'
        : `${n(counts.changes, 'change')}, nothing open.`;
  const headline = decision === 'hold' ? `Hold: ${reason}` : decision === 'go-with-risks' ? (risks.length ? `Go, with ${reason}` : `Go. ${reason}`) : `Go: ${reason}`;
  return {
    projectKey,
    scope: scope ?? 'all open changes',
    decision,
    headline,
    reason,
    counts,
    changes,
    risks,
    record,
    warnings: record.filter((t) => t.warn).map((t) => `${t.sentence} Read the plans below with that in mind.`),
  };
}

export const signoffTitle = (view, at) => `Release sign-off: ${view.projectKey}, ${view.scope}, ${String(at).slice(0, 10)}`;

/** Confluence storage format for the change board. Everything escaped; facts only, no ranking of people. */
export function signoffStorage(view, { byName, at }) {
  const panel = view.decision === 'hold' ? 'error' : view.decision === 'go-with-risks' ? 'warning' : 'success';
  const status = (v) => `<ac:structured-macro ac:name="status"><ac:parameter ac:name="colour">${v === 'blocked' ? 'Red' : v === 'care' ? 'Yellow' : 'Green'}</ac:parameter><ac:parameter ac:name="title">${esc(VERDICT_WORD[v] ?? v)}</ac:parameter></ac:structured-macro>`;
  const rows = view.changes
    .map((c) => `<tr><td>${esc(c.key)}</td><td>${esc(c.summary)}</td><td>${status(c.verdict)}</td><td>${c.blockers.length ? esc(c.blockers.join('; ')) + (c.live ? '. Already in production: roll back, or fix forward' : '') : c.toReview ? `${c.toReview} to review` : 'Nothing open'}</td></tr>`)
    .join('');
  const risks = view.risks.length
    ? `<ul>${view.risks.map((r) => `<li><strong>${esc(r.key)}</strong>: ${esc(r.byName)} accepted “${esc(r.title)}”${r.at ? ` on ${esc(String(r.at).slice(0, 10))}` : ''}. ${r.plan ? `Signed plan: <em>${esc(r.plan)}</em>` : r.reason ? `Reason: <em>${esc(r.reason)}</em>` : ''}${r.tampered ? ' (changed outside Flashback)' : ''}</li>`).join('')}</ul>`
    : '<p>No risk has been accepted on these changes.</p>';
  const record = `<ul>${view.record.map((t) => `<li>${esc(t.sentence)}${t.plans ? ` ${esc(t.plans)}.` : ''}</li>`).join('')}</ul>`;
  return [
    `<ac:structured-macro ac:name="${panel}"><ac:rich-text-body><p><strong>${esc(view.headline)}</strong></p></ac:rich-text-body></ac:structured-macro>`,
    `<p>${view.counts.changes} changes going out (${esc(view.scope)}): ${view.counts.blocked} blocked, ${view.counts.care} ship with care, ${view.counts.ready} ready. Prepared by ${esc(byName)} in Flashback on ${esc(String(at).slice(0, 10))}.</p>`,
    `<h2>Changes</h2><table><tbody><tr><th>Change</th><th>Summary</th><th>Verdict</th><th>Open</th></tr>${rows}</tbody></table>`,
    `<h2>Accepted risks</h2>${risks}`,
    `<h2>How risks accepted in these areas turned out</h2>${record}`,
    `<p><em>Verdicts come from Flashback's rules; every fix and accepted risk is a signed entry in the change's ledger. Counts are per change and per area, never per person.</em></p>`,
  ].join('\n');
}
