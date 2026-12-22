// R53 The incident you're signing for. Before someone accepts a risk that comes from an old incident, Flashback writes
// the report they would have to write if it happened again: what broke, where, for how long last time, which lesson was
// skipped, and their own plan. It is signed with the decision and stays sealed on the change. If an incident is later
// linked to that change, the report opens next to what really happened.
//
// It is an "if", never a prediction: every line is copied from the old incident, the lesson and the change. Nothing is
// scored or guessed, and the comparison only marks what is literally the same. Pure, no Forge imports, no AI.

const HOUR = 36e5;
const clip = (s, n) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

/** "40 minutes", "2 hours", "3 days"; null when the times are missing or don't make sense. */
export function durationText(from, to) {
  const ms = Date.parse(to ?? '') - Date.parse(from ?? '');
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const say = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  if (ms < HOUR) return say(Math.max(1, Math.round(ms / 6e4)), 'minute');
  if (ms < 48 * HOUR) return say(Math.round(ms / HOUR), 'hour');
  return say(Math.round(ms / (24 * HOUR)), 'day');
}

/**
 * The report to sign, or null when the finding rests on no past incident.
 * @param p.finding   the check finding (evidence[], quotes[])
 * @param p.incidents the area's incidents ({ key, summary, occurredAt, resolvedAt })
 * @returns {{ incidentKey, what, area, changeKey, lasted, lesson } | null}
 */
export function expectedReport({ finding, incidents = [], area = null, changeKey = null }) {
  const ev = (finding?.evidence ?? []).find((e) => e.type === 'incident');
  if (!ev) return null;
  const inc = incidents.find((i) => i.key === ev.key);
  const what = clip(inc?.summary ?? ev.label, 140);
  if (!what) return null;
  return {
    incidentKey: ev.key,
    what,
    area,
    changeKey,
    lasted: inc ? durationText(inc.occurredAt, inc.resolvedAt) : null,
    lesson: finding.quotes?.length ? clip(finding.quotes[0], 200) : null,
  };
}

const same = (a, b) => !!a && !!b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

/** The lines of the report before anything has happened. `plan` and `byName` are filled in as the person signs. */
export function expectedLines(x, { plan = null, byName = null } = {}) {
  if (!x) return [];
  return [
    { id: 'what', label: 'What broke', text: `${x.what}, like ${x.incidentKey}` },
    x.area && { id: 'where', label: 'Where', text: x.area },
    x.changeKey && { id: 'cause', label: 'Caused by', text: `${x.changeKey}, this change` },
    x.lasted && { id: 'lasted', label: 'How long', text: `${x.lasted} last time` },
    x.lesson && { id: 'lesson', label: 'Lesson skipped', text: `“${x.lesson}”` },
    { id: 'plan', label: 'The plan', text: plan?.trim() || null },
    byName && { id: 'who', label: 'Accepted by', text: byName },
  ].filter(Boolean);
}

/**
 * Expected next to actual, once an incident is linked to the change.
 * @param x      the signed report  @param plan the signed plan
 * @param actual { key, summary, area, occurredAt, resolvedAt }  @param causeKey the linked change
 * @param review the plan's review ({ result label, note }) or null while nobody has answered
 */
export function openReport(x, { plan = null, actual, causeKey = null, review = null } = {}) {
  if (!x || !actual?.key) return null;
  const lasted = durationText(actual.occurredAt, actual.resolvedAt);
  return {
    incidentKey: actual.key,
    rows: [
      { id: 'what', label: 'What broke', expected: `${x.what}, like ${x.incidentKey}`, actual: actual.summary ?? actual.key, same: false },
      x.area && { id: 'where', label: 'Where', expected: x.area, actual: actual.area ?? 'Not recorded', same: same(x.area, actual.area) },
      x.changeKey && { id: 'cause', label: 'Caused by', expected: x.changeKey, actual: causeKey ?? 'Not linked yet', same: same(x.changeKey, causeKey) },
      x.lasted && { id: 'lasted', label: 'How long', expected: `${x.lasted} last time`, actual: lasted ?? 'Still open', same: same(x.lasted, lasted) },
      plan && { id: 'plan', label: 'The plan', expected: plan, actual: review ? `${review.label}${review.note ? `: “${review.note}”` : ''}` : 'Your answer below', same: false },
    ].filter(Boolean),
  };
}

/** One line for screens and tools without room for the report. */
export const expectedLine = (x) => (x ? `If ${x.incidentKey} happened again in ${x.area ?? 'this area'}: ${x.what}${x.lasted ? `, ${x.lasted} last time` : ''}` : null);
