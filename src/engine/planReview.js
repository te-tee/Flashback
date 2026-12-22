// R41 Plans tested by reality. When someone accepts a risk, Flashback asks for a pre-mortem plan ("how would we notice,
// what would we do"). When that change later causes an incident, the incident asks one question about the plan: did it
// work? The answer is a signed entry on the change's ledger, next to the decision it grades. Over time the team learns
// which kinds of plan hold up, without ranking anyone: the record grades the plan, never the person.
// Pure (no Forge imports), unit-tested from test/planReview.test.js.

export const PLAN_RESULTS = Object.freeze({
  worked: { label: 'Plan worked', short: 'Worked', tone: 'ok', sentence: 'The plan worked: it caught the problem and the response followed it.' },
  partly: { label: 'Plan partly worked', short: 'Partly', tone: 'care', sentence: 'The plan partly worked: it caught the problem late, or the response needed more than it said.' },
  failed: { label: 'Plan did not work', short: 'Did not work', tone: 'bad', sentence: 'The plan did not work: nobody noticed the way it said, or the response did not help.' },
});

const NOTE_MAX = 280;
const KEY_RE = /^[A-Z][A-Z0-9]*-\d+$/;

/**
 * Validate a plan review and build the ledger entry for the causing change. Throws a sentence the person can act on.
 * @param p { incidentKey, changeKey, findingId, result, note, causedBy[] (the incident's linked causes), acks[] (the change's verified acks) }
 */
export function planReviewEntry({ incidentKey, changeKey, findingId, result, note = '', causedBy = [], acks = [] }) {
  if (!KEY_RE.test(String(incidentKey ?? '')) || !KEY_RE.test(String(changeKey ?? ''))) throw new Error('Name the incident and the change as issue keys.');
  if (!PLAN_RESULTS[result]) throw new Error('Choose whether the plan worked, partly worked or did not work.');
  if (!causedBy.includes(changeKey)) throw new Error(`${changeKey} is not linked as a cause of ${incidentKey}. Link it first, then review its plan.`);
  const ack = acks.find((a) => a.findingId === findingId && a.plan && a.integrity !== 'tampered');
  if (!ack) throw new Error('That decision record has no signed plan to review. Refresh to see the current state.');
  const text = String(note ?? '').trim().slice(0, NOTE_MAX);
  return {
    kind: 'plan-review',
    findingId,
    incidentKey,
    result,
    title: `${PLAN_RESULTS[result].label}: “${ack.title}”`,
    plan: ack.plan,
    planFor: ack.planFor ?? null,
    ...(text ? { note: text } : {}),
  };
}

/** Newest review per decision record (`findingId`), from a change's verified ledger. Tampered entries are ignored. */
export function planReviewsOf(entries = []) {
  const out = new Map();
  for (const e of entries) {
    if (e?.kind !== 'plan-review' || e.integrity === 'tampered' || !PLAN_RESULTS[e.result]) continue;
    const prev = out.get(e.findingId);
    if (!prev || (e.at ?? '') > (prev.at ?? '')) out.set(e.findingId, { result: e.result, note: e.note ?? null, byName: e.byName ?? null, at: e.at ?? null, incidentKey: e.incidentKey ?? null });
  }
  return out;
}

/**
 * Project tally for the Outcomes tab and Rovo: of the plans an incident tested, how many held up.
 * @param reviews [{ result }] one per reviewed decision record
 */
export function planTally(reviews = []) {
  const n = { worked: 0, partly: 0, failed: 0 };
  for (const r of reviews) if (n[r?.result] !== undefined) n[r.result] += 1;
  const tested = n.worked + n.partly + n.failed;
  if (!tested) return { tested, ...n, text: null };
  const parts = [n.worked && `${n.worked} worked`, n.partly && `${n.partly} partly`, n.failed && `${n.failed} did not work`].filter(Boolean);
  return { tested, ...n, text: `${tested} signed plan${tested === 1 ? '' : 's'} tested by a real incident: ${parts.join(', ')}` };
}

/**
 * The question the incident asks, per decision record on a causing change: accepted risks that carried a plan, with
 * their review if there is one. `entries`: the change's verified ledger.
 */
export function plansToReview(entries = []) {
  const reviews = planReviewsOf(entries);
  return entries
    .filter((e) => e?.kind === 'ack' && e.plan && e.integrity !== 'tampered')
    .map((a) => ({ findingId: a.findingId, title: a.title, plan: a.plan, planFor: a.planFor ?? null, byName: a.byName ?? null, at: a.at ?? null, expected: a.expected ?? null, review: reviews.get(a.findingId) ?? null }));
}
