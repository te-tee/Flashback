// R18: every decision record has an outcome. Pure (no Forge imports); the app, the sandbox and the byline share it.
//   - built-in records: did the area break again after the lesson was marked built in?
//   - "Watching": quotes how soon the area broke after past ships (a range of real gaps, never a forecast)
//   - time to lesson on the loop: how long after the incident its lesson was written in Flashback
//   - postmortem byline scoreboard: what the lesson did since (flagged / fixed before ship / repeat since)
// Blameless: nothing here names or counts a person, and nothing claims an incident was stopped or prevented.

const DAY = 864e5;
const days = (from, to) => Math.floor((Date.parse(to) - Date.parse(from)) / DAY);

/**
 * Real ship → incident gaps in an area, from cause links.
 * @param incidents [{ occurredAt, causedBy[] }]  @param changes [{ key, releasedAt }]
 * @returns {{ min, max, n } | null}  whole days; null without a single linked cause
 */
export function lagRange(incidents = [], changes = []) {
  const shipped = new Map(changes.filter((c) => c?.releasedAt).map((c) => [c.key, c.releasedAt]));
  const gaps = incidents.flatMap((i) =>
    (i.causedBy ?? []).filter((k) => shipped.has(k)).map((k) => (Date.parse(i.occurredAt) - Date.parse(shipped.get(k))) / DAY),
  ).filter((d) => Number.isFinite(d) && d >= 0).map((d) => Math.round(d));
  if (!gaps.length) return null;
  return { min: Math.min(...gaps), max: Math.max(...gaps), n: gaps.length };
}

const dayWord = (n) => (n === 1 ? 'day' : 'days');

/** "booking broke 4–7 days after past ships" / "… 4 days after a past ship". Empty without history. */
export function lagText(area, lag) {
  if (!lag) return '';
  const span = lag.min === lag.max ? `${lag.min} ${dayWord(lag.min)}` : `${lag.min}–${lag.max} days`;
  return `${area ?? 'This area'} broke ${span} after ${lag.n === 1 ? 'a past ship' : 'past ships'}`;
}

/**
 * Built-in records (ledger kind 'builtin', on the incident) joined with incidents in the area after them.
 * Same rule as the engine's lessonState: any later incident in the area brings the lesson back.
 * @param entries   builtin entries { issueKey (the incident), changeKey, at, items }
 * @param incidents incidents in the area [{ key, summary, occurredAt }]
 */
export function builtInOutcome(entry, { area = null, incidents = [] } = {}) {
  const followedBy = incidents
    .filter((i) => i.occurredAt && entry.at && i.occurredAt > entry.at && i.key !== entry.issueKey)
    .sort((a, b) => (a.occurredAt < b.occurredAt ? -1 : 1))
    .map((i) => ({ key: i.key, summary: i.summary ?? null, daysAfter: Math.max(0, days(entry.at, i.occurredAt)) }));
  return { since: entry.at, area, followedBy };
}

/**
 * Time to lesson for one incident, from the timeline's dated lessons. Only lessons written in Flashback carry a date;
 * a postmortem's own lessons are said as such instead of inventing one.
 * @param lessons [{ incidentKey, at, written }]
 * @returns {{ kind: 'written', days } | { kind: 'postmortem' } | { kind: 'none' }}
 */
export function timeToLesson(incident, lessons = []) {
  const own = lessons.filter((l) => l.incidentKey === incident.key);
  const written = own.filter((l) => l.written && l.at).sort((a, b) => (a.at < b.at ? -1 : 1))[0];
  if (written) return { kind: 'written', days: Math.max(0, days(incident.at, written.at)) };
  if (own.length) return { kind: 'postmortem' };
  return { kind: 'none' };
}

export function lessonTimeText(t) {
  if (!t || t.kind === 'none') return 'no lesson yet';
  if (t.kind === 'postmortem') return 'lesson in the postmortem';
  return t.days < 1 ? 'lesson the same day' : `lesson in ${t.days} ${dayWord(t.days)}`;
}

/**
 * Postmortem byline scoreboard for one incident's lessons, from the area's change ledgers.
 *   flagged       changes with any record of a lesson finding from this incident (open at release, fixed, accepted)
 *   fixedBefore   of those, changes where that finding was fixed before the change shipped
 *   repeat        incidents in the area after the lessons were written (or after the incident, without a date)
 * @param changes [{ key, entries[] }]  verified ledgers of changes in the area
 * @param incidents area incidents [{ key, occurredAt }]
 * @param since when the lessons were written (ISO) or the incident's date
 */
export function lessonScore(incidentKey, { changes = [], incidents = [], since = null } = {}) {
  const ids = new Set([`lesson-broken:${incidentKey}`, `lessons-learned:${incidentKey}`]);
  const mine = (id) => ids.has(id);
  let flagged = 0;
  let fixedBefore = 0;
  for (const c of changes) {
    const es = c.entries ?? [];
    const touched = es.some((e) => (e.findingId && mine(e.findingId)) || (e.kind === 'release' && (e.flagged ?? []).some(mine)));
    if (!touched) continue;
    flagged++;
    const release = es.filter((e) => e.kind === 'release').map((e) => e.at).sort()[0] ?? null;
    if (es.some((e) => e.kind === 'fix' && mine(e.findingId) && (!release || e.at <= release))) fixedBefore++;
  }
  const repeats = incidents.filter((i) => i.key !== incidentKey && since && i.occurredAt > since).sort((a, b) => (a.occurredAt < b.occurredAt ? -1 : 1));
  return { flagged, fixedBefore, repeat: repeats[0] ? { key: repeats[0].key, at: repeats[0].occurredAt } : null };
}

/**
 * "Flagged 3 changes · 2 fixed before ship · no booking incident since" (the byline line). Says only what the records
 * show: no person, and never that an incident was stopped or prevented.
 */
export function lessonScoreText(s, area = null) {
  if (!s) return '';
  const parts = [`Flagged ${s.flagged} change${s.flagged === 1 ? '' : 's'}`];
  if (s.flagged) parts.push(`${s.fixedBefore} fixed before ship`);
  const where = area ? `${area} ` : '';
  parts.push(s.repeat ? `${where || 'the area '}broke again since (${s.repeat.key})` : `no ${where}incident since`);
  return parts.join(' · ');
}

/**
 * R20 first screen: the one past decision record in this area worth showing above a change's findings. A risk that
 * bit back first (newest), then one followed by an incident nearby, then the newest one that held up.
 * @param rows acceptedOutcomes() rows for shipped changes in the area (any change but the one being checked)
 * @returns a Receipts-shaped entry { issueKey, issueSummary, title, reason, byName, at, outcome } or null
 */
export function pastReceipt(rows = [], { exclude = null } = {}) {
  const rank = (r) => (r.followedBy.some((i) => i.causedByThisChange) ? 0 : r.followedBy.length ? 1 : 2);
  const best = rows
    .filter((r) => r.changeKey !== exclude)
    .sort((a, b) => rank(a) - rank(b) || (a.releasedAt < b.releasedAt ? 1 : -1))[0];
  if (!best) return null;
  const { ack } = best;
  const others = rows.filter((r) => r.changeKey !== exclude);
  return {
    kind: 'ack',
    // R53: the area's track record, shown to the next person about to accept a risk here
    tally: { accepted: others.length, bit: others.filter((r) => r.followedBy.some((i) => i.causedByThisChange)).length },
    issueKey: best.changeKey,
    issueSummary: best.summary,
    findingId: ack.findingId,
    title: ack.title,
    reason: ack.reason,
    byName: ack.byName,
    via: ack.via ?? null,
    at: ack.at,
    outcome: { releasedAt: best.releasedAt, followedBy: best.followedBy, area: best.area },
  };
}
