import { lagText } from '../../src/engine/outcomes.js';
import { planReviewsOf, planTally, PLAN_RESULTS } from '../../src/engine/planReview.js';

// Risk receipts (R3): every accepted risk as a receipt with a stamp saying how it turned out. Pure (no React),
// unit-tested from test/receipts.test.js. Same 30-day window and same join as the M13 scorecard (engine/eval.js).

export const WATCH_DAYS = 30;
const DAY = 864e5;

/**
 * @param entry ledger ack entry, optionally with `outcome` { releasedAt, followedBy: [{ key, daysAfter, causedByThisChange }] }
 * @returns { kind: 'bit' | 'nearby' | 'held' | 'watching' | 'pending', label, detail, incident? }
 */
export function receiptStamp(entry, now = new Date().toISOString()) {
  const o = entry.outcome;
  if (!o?.releasedAt) return { kind: 'pending', label: 'Not shipped yet', detail: 'The outcome is tracked from the day it ships.' };
  const caused = o.followedBy.find((i) => i.causedByThisChange);
  if (caused) return { kind: 'bit', label: 'Bit back', detail: `${caused.key}, ${dayText(caused.daysAfter)} after release, caused by this change.`, incident: caused };
  const near = o.followedBy[0];
  if (near) return { kind: 'nearby', label: 'Incident nearby', detail: `${near.key}, ${dayText(near.daysAfter)} after release, same area (not linked as cause).`, incident: near };
  const elapsed = Math.floor((Date.parse(now) - Date.parse(o.releasedAt)) / DAY);
  if (elapsed >= WATCH_DAYS) return { kind: 'held', label: 'Held up', detail: `No incident in the ${WATCH_DAYS} days after release.` };
  return watching(o.releasedAt, elapsed, o, 'after release');
}

/** R18: "Until 19 Dec. booking broke 4–7 days after past ships." The range is quoted history, never a forecast. */
function watching(from, elapsed, o, after) {
  const until = untilText(from);
  const past = lagText(o.area, o.lag);
  return {
    kind: 'watching',
    label: 'Watching',
    detail: past ? `Until ${until} (${past}).` : `Until ${until}, day ${Math.max(0, elapsed)} of ${WATCH_DAYS} ${after}. No incident so far.`,
    until,
    progress: Math.max(0, elapsed) / WATCH_DAYS,
  };
}

const untilText = (from) => new Date(Date.parse(from) + WATCH_DAYS * DAY).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/**
 * R18: a lesson marked built in, stamped like an accepted risk. Came back = the area broke again after it (the engine
 * then flags the lesson again); held up = WATCH_DAYS without; else watching.
 * @param entry builtin ledger entry with `outcome` { since, area, lag, followedBy: [{ key, daysAfter }] }
 */
export function builtInStamp(entry, now = new Date().toISOString()) {
  const o = entry.outcome;
  if (!o?.since) return { kind: 'pending', label: 'Not dated', detail: 'No date on this record, so there is no outcome to track.' };
  const back = o.followedBy?.[0];
  if (back) return { kind: 'came-back', label: 'Came back', detail: `${back.key}, ${back.daysAfter < 1 ? 'the same day' : `${dayText(back.daysAfter)} later`}, same area. The lesson is flagged again.`, incident: back };
  const elapsed = Math.floor((Date.parse(now) - Date.parse(o.since)) / DAY);
  if (elapsed >= WATCH_DAYS) return { kind: 'held', label: 'Held up', detail: `No incident in ${o.area ?? 'the area'} in the ${WATCH_DAYS} days after it was built in.` };
  return watching(o.since, elapsed, o, 'since it was built in');
}

/** Built-in records newest first, worst outcome first, plus a tally ("2 lessons built in · 1 came back"). */
export function builtInReceipts(entries, now) {
  const RANK = { 'came-back': 0, watching: 1, held: 2, pending: 3 };
  const list = entries
    .filter((e) => e.kind === 'builtin')
    .map((e) => ({ ...e, stamp: builtInStamp(e, now) }))
    .sort((a, b) => RANK[a.stamp.kind] - RANK[b.stamp.kind] || (a.at < b.at ? 1 : -1));
  const n = (k) => list.filter((r) => r.stamp.kind === k).length;
  const parts = [`${list.length} lesson${list.length === 1 ? '' : 's'} built in`];
  if (n('came-back')) parts.push(`${n('came-back')} came back`);
  if (n('held')) parts.push(`${n('held')} held up`);
  if (n('watching')) parts.push(`${n('watching')} still in the ${WATCH_DAYS}-day window`);
  return { list, tally: parts.join(' · ') };
}

/** The gap between release and bite, said like a story beat: "4 days later". */
export const laterText = (n) => (n < 1 ? 'Later that day' : n === 1 ? '1 day later' : `${n} days later`);

const dayText = (n) => (n < 1 ? 'the same day' : `${n} day${n === 1 ? '' : 's'}`);

/** Receipts newest first, plus a one-line tally ("3 risks accepted · 1 bit back · 1 held up"). */
export function receipts(entries, now) {
  // Worst outcome first (what the team should learn from), then newest.
  const RANK = { bit: 0, nearby: 1, watching: 2, held: 3, pending: 4 };
  // R41: the plan review written from the incident sits on the same change's ledger, keyed by the decision it grades
  const reviews = new Map();
  for (const key of new Set(entries.map((e) => e.issueKey))) {
    for (const [findingId, r] of planReviewsOf(entries.filter((e) => e.issueKey === key))) reviews.set(`${key}|${findingId}`, r);
  }
  const list = entries
    .filter((e) => e.kind === 'ack')
    .map((e) => {
      const review = reviews.get(`${e.issueKey}|${e.findingId}`) ?? null;
      return { ...e, stamp: receiptStamp(e, now), ...(review ? { review: { ...review, ...PLAN_RESULTS[review.result] } } : {}) };
    })
    .sort((a, b) => RANK[a.stamp.kind] - RANK[b.stamp.kind] || (a.at < b.at ? 1 : -1));
  const n = (k) => list.filter((r) => r.stamp.kind === k).length;
  const parts = [`${list.length} risk${list.length === 1 ? '' : 's'} accepted`];
  if (n('bit')) parts.push(`${n('bit')} bit back`);
  if (n('nearby')) parts.push(`${n('nearby')} followed by an incident nearby`);
  if (n('held')) parts.push(`${n('held')} held up`);
  if (n('watching')) parts.push(`${n('watching')} still in the ${WATCH_DAYS}-day window`);
  const plans = planTally(list.filter((r) => r.review).map((r) => r.review));
  return { list, tally: parts.join(' · '), plans };
}

/** Initials for a seal or avatar: "Maya Lindqvist" → "ML", one name → first two letters. */
export const initials = (name = '') => {
  const p = name.trim().split(/\s+/).filter(Boolean);
  if (!p.length) return '?';
  return (p.length === 1 ? p[0].slice(0, 2) : p[0][0] + p[p.length - 1][0]).toUpperCase();
};
