// R19 native reach + cold start. Pure (no Forge imports): the verdict glance, the JQL verdict property, the admin's
// suggested cause links and the Loop's gaps line all decide here; the app and the sandbox only fetch and render.

import { parseLessonLine } from './guards.js';
import { isShipped } from './shipState.js';

export const VERDICT_PROP = 'flashback.verdict';
const LOZENGE = { blocked: 'removed', care: 'moved', ready: 'success', shipped: 'default' }; // Jira lozenge appearances: red, yellow, green, grey
const WORD = { blocked: 'Blocked', care: 'Ship with care', ready: 'Ready', shipped: 'Shipped' };

const openMust = (r) => (r.findings ?? []).filter((f) => f.level === 'must' && !f.acknowledged).length;
const openShould = (r) => (r.findings ?? []).filter((f) => f.level !== 'must' && !f.acknowledged).length;

/** The glance's collapsed lozenge: "Blocked · 2 must-fix" / "Ship with care · 3 to review" / "Ready". */
export function verdictLozenge(r) {
  if (!r || r.incident || r.noArea || !WORD[r.verdict]) return null;
  if (isShipped(r)) return lozengeFromRecord({ verdict: 'shipped' });
  const must = openMust(r);
  const should = openShould(r);
  const label = r.verdict === 'blocked' ? `Blocked · ${must} blocker${must > 1 ? 's' : ''}` : r.verdict === 'care' ? `Ship with care · ${should} to review` : WORD[r.verdict];
  return { type: 'lozenge', value: { label, type: LOZENGE[r.verdict] } };
}

/** The same lozenge from the stored property (the collapsed glance reads only this: fast, and no data the viewer can't see). */
export function lozengeFromRecord(rec) {
  if (!rec || !WORD[rec.verdict]) return null;
  const label = rec.verdict === 'blocked' ? `Blocked · ${rec.must} blocker${rec.must > 1 ? 's' : ''}` : WORD[rec.verdict];
  return { type: 'lozenge', value: { label, type: LOZENGE[rec.verdict] } };
}

/** What the JQL property stores: the verdict as a lower-case word plus when and by which rules. A Done change is
 * `shipped`, so `flashbackVerdict = blocked` lists only work that can still be stopped. */
export function verdictRecord(r, now = new Date().toISOString()) {
  if (!r || r.incident || r.noArea || !WORD[r.verdict]) return null;
  if (isShipped(r)) return { verdict: 'shipped', must: 0, at: now, rules: r.rules ?? null };
  return { verdict: r.verdict, must: openMust(r), at: now, rules: r.rules ?? null };
}

/** Write only when what a filter could see changed (verdict, must-fix count or rules), never just to bump the date. */
export function needsVerdictWrite(prev, next) {
  if (!next) return false;
  if (!prev) return true;
  return prev.verdict !== next.verdict || prev.must !== next.must || prev.rules !== next.rules;
}

/**
 * Admin cold start: resolved incidents with no real "is caused by" link, newest first, at most `max`.
 * @param incidents [{ key, summary, resolved, occurredAt, linkedCauses: string[] }]
 */
export function uncausedIncidents(incidents = [], max = 5) {
  return incidents
    .filter((i) => i.resolved && !(i.linkedCauses ?? []).length)
    .sort((a, b) => (a.occurredAt < b.occurredAt ? 1 : -1))
    .slice(0, max);
}

/**
 * Loop gaps: what keeps the loop from closing, each pointing at where it is fixed.
 * @param timeline buildTimeline() output (incident events with causedBy; knowledge per area with lessons)
 * @returns {{ noCause: [{key, summary}], noLessons: [{key, summary}], noGuard: [{key, text}], text }}
 */
export function loopGaps(timeline) {
  const incidents = (timeline?.events ?? []).filter((e) => e.type === 'incident');
  const lessonsOf = (inc) => (timeline?.knowledge?.[inc.area]?.lessons ?? []).filter((l) => l.incidentKey === inc.key);
  const noCause = incidents.filter((i) => !i.causedBy).map(({ key, summary }) => ({ key, summary }));
  const noLessons = incidents.filter((i) => !lessonsOf(i).length).map(({ key, summary }) => ({ key, summary }));
  const noGuard = incidents.flatMap((i) =>
    lessonsOf(i)
      .filter((l) => !(l.guard ?? parseLessonLine(l.text).guard))
      .map((l) => ({ key: i.key, text: parseLessonLine(l.text).text })),
  );
  const part = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const parts = [
    noCause.length && part(noCause.length, 'incident with no cause link', 'incidents with no cause link'),
    noLessons.length && part(noLessons.length, 'incident with no lessons', 'incidents with no lessons'),
    noGuard.length && part(noGuard.length, 'lesson with no guard', 'lessons with no guard'),
  ].filter(Boolean);
  return { noCause, noLessons, noGuard, text: parts.length ? parts.join(' · ') : 'No gaps: every incident has a cause link and lessons, and every lesson has a guard.' };
}
