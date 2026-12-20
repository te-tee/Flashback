/**
 * R47 An accepted risk covers what the person saw. When the evidence behind a finding grows after they accepted it
 * (a new incident in the area, lessons written for the incident they accepted), the acceptance is kept on record but
 * stops counting, and the finding says what is new. Evidence that shrinks never undoes an acceptance.
 *
 * The basis is a short, sorted list of strings, signed with the acceptance (it is part of the ack body).
 */

const MAX = 40;

const lessonsKey = (f) => (f.instance && f.lessonLines?.length ? [`lessons:${f.instance}:${f.lessonLines.length}`] : []);

/** What a finding rests on: its evidence keys, plus how many lessons it quotes. */
export function basisOf(f) {
  const ev = (f?.evidence ?? []).filter((e) => e && e.key).map((e) => `${e.type}:${e.key}`);
  return [...new Set([...ev, ...lessonsKey(f ?? {})])].sort().slice(0, MAX);
}

const label = (f, item) => {
  if (item.startsWith('lessons:')) {
    const [, inc, n] = item.split(':');
    return `${n === '1' ? 'the lesson' : `${n} lessons`} written for ${inc}`;
  }
  const [type, ...rest] = item.split(':');
  const key = rest.join(':');
  const ev = (f.evidence ?? []).find((e) => e.type === type && String(e.key) === key);
  return ev?.label && type === 'incident' ? `${key} "${ev.label}"` : ev?.label ?? key;
};

/**
 * What is new in a finding since a basis was recorded, or null when nothing is (or no basis was recorded: older
 * acceptances keep counting, as they always did).
 * @returns {{ added: string[] } | null} added = readable labels
 */
export function basisChange(recorded, f) {
  if (!Array.isArray(recorded)) return null;
  const was = new Set(recorded);
  const now = basisOf(f);
  // a lessons count that grew reads as new lessons; one that dropped is not new
  let added = now.filter((x) => !was.has(x) && !(x.startsWith('lessons:') && shrank(recorded, x)));
  // new lessons arrive with the page that holds them: name the lessons once, not the page again
  if (added.some((x) => x.startsWith('lessons:'))) added = added.filter((x) => !x.startsWith('page:'));
  return added.length ? { added: added.map((x) => label(f, x)) } : null;
}

function shrank(recorded, item) {
  const [, inc, n] = item.split(':');
  const old = recorded.find((r) => r.startsWith(`lessons:${inc}:`));
  return old ? Number(old.split(':')[2]) >= Number(n) : false;
}

const incidentsOf = (list) => list.filter((x) => x.startsWith('incident:')).map((x) => x.slice(9));

/**
 * An acceptance of another finding that rested on the same incident, now superseded: the incident's lessons were
 * written, so its old "area broke" finding became a lessons finding the person never saw. Returns the ack or null.
 */
export function carriedAck(f, acks, matchedIds) {
  const mine = new Set(incidentsOf(basisOf(f)));
  if (!mine.size) return null;
  for (const [id, a] of Object.entries(acks ?? {})) {
    if (matchedIds.has(id) || !Array.isArray(a?.basis)) continue;
    if (incidentsOf(a.basis).some((k) => mine.has(k))) return { id, ...a };
  }
  return null;
}

/** One sentence for the card and for Rovo. */
export function staleSentence(stale) {
  if (!stale) return '';
  const when = String(stale.at ?? '').slice(0, 10);
  const what = stale.added.length > 2 ? `${stale.added.slice(0, 2).join(', ')} and ${stale.added.length - 2} more` : stale.added.join(' and ');
  return `${stale.byName ?? 'Someone'} accepted this on ${when}. New since then: ${what}. The acceptance no longer counts; accept it again or fix it.`;
}
