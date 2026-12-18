// R14 the bite scene: an incident with no cause link gets ≤ 3 suspect changes. Pure (no Forge imports).
// Ranked ONLY by two facts: same component (exact component before an "area:" label match), then shipped closest
// before the incident. Whether Flashback flagged a change, or someone accepted a risk on it, is shown as a badge and
// never moves a row (tested). No people in the rows: suspects are changes, not authors. "Suggested, you decide."

const DAY = 864e5;
export const LAG_MIN = 3;
export const LAG_MAX = 30;
export const LAG_DEFAULT = 14;
export const MAX_SUSPECTS = 3;

/**
 * The area's usual ship → incident lag: the longest gap among past incidents in the area that are linked to their
 * causing change, clamped to [LAG_MIN, LAG_MAX]. No linked history → LAG_DEFAULT.
 * @param incidents [{ key, occurredAt, causedBy[] }]  past incidents in the area
 * @param changes   [{ key, releasedAt }]               shipped changes in the area
 * @returns {{ days, from }} `from` = how many past cause links it is based on (0 = default)
 */
export function usualLag(incidents = [], changes = []) {
  const shipped = new Map(changes.filter((c) => c.releasedAt).map((c) => [c.key, Date.parse(c.releasedAt)]));
  const gaps = incidents.flatMap((i) =>
    (i.causedBy ?? [])
      .filter((k) => shipped.has(k))
      .map((k) => (Date.parse(i.occurredAt) - shipped.get(k)) / DAY)
      .filter((d) => Number.isFinite(d) && d >= 0),
  );
  if (!gaps.length) return { days: LAG_DEFAULT, from: 0 };
  return { days: Math.min(LAG_MAX, Math.max(LAG_MIN, Math.ceil(Math.max(...gaps)))), from: gaps.length };
}

/**
 * R20: the risks accepted on a change, quoted on its suspect row (who, which finding, their reason), so the bite reads
 * before anyone links it. Never used for ranking.
 */
export function acceptedOf(entries = []) {
  return entries
    .filter((e) => e.kind === 'ack' && e.integrity !== 'tampered')
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .map((e) => ({ byName: e.byName ?? null, title: e.title ?? null, reason: e.reason ?? null, at: e.at ?? null }));
}

/** Badges from a change's verified ledger: flagged at release (Ship with care / Blocked), risk accepted. */
export function badgesOf(entries = []) {
  const release = entries.filter((e) => e.kind === 'release').sort((a, b) => (a.at < b.at ? -1 : 1)).at(-1);
  const out = [];
  if (release && ['care', 'blocked'].includes(release.verdict)) out.push('flagged');
  if (entries.some((e) => e.kind === 'ack' && e.integrity !== 'tampered')) out.push('risk accepted');
  return out;
}

const shippedText = (d) => (d < 1 ? 'shipped the same day' : `shipped ${d} day${d === 1 ? '' : 's'} before`);

/** The row's reason, in the two facts that ranked it. */
export const suspectReason = ({ match, daysBefore }) => `${match === 'component' ? 'same component' : 'same area label'}, ${shippedText(daysBefore)}`;

/**
 * @param incident { key, occurredAt }
 * @param changes  [{ key, summary, releasedAt, match: 'component' | 'label', badges[] }]  shipped changes in the area
 * @param opts     { lagDays, max }
 * @returns {{ list: [{ key, summary, daysBefore, match, reason, badges }], more }} `more` = in the window but not shown
 */
export function suspects(incident, changes = [], { lagDays = LAG_DEFAULT, max = MAX_SUSPECTS } = {}) {
  const at = Date.parse(incident?.occurredAt);
  if (!Number.isFinite(at)) return { list: [], more: 0 };
  const inWindow = changes
    .filter((c) => c.key !== incident.key && c.releasedAt)
    .map((c) => ({ c, gap: at - Date.parse(c.releasedAt) }))
    .filter(({ gap }) => Number.isFinite(gap) && gap >= 0 && gap <= lagDays * DAY)
    // the two ranking facts, then the key so equal rows never swap between loads
    .sort((a, b) => rank(a.c) - rank(b.c) || a.gap - b.gap || (a.c.key < b.c.key ? -1 : 1));
  const list = inWindow.slice(0, max).map(({ c, gap }) => {
    const daysBefore = Math.floor(gap / DAY);
    const match = c.match === 'component' ? 'component' : 'label';
    return { key: c.key, summary: c.summary ?? null, daysBefore, match, reason: suspectReason({ match, daysBefore }), badges: [...(c.badges ?? [])], ...(c.accepted?.length ? { accepted: c.accepted.slice(0, 2) } : {}) };
  });
  return { list, more: Math.max(0, inWindow.length - list.length) };
}
/** One-click fixes still open when a change ships: what its receipt later says "was offered, not taken". */
export const offeredFixes = (findings = []) => [...new Set(findings.filter((f) => !f.acknowledged && f.fix?.label && !f.fixCooling).map((f) => f.fix.label))].slice(0, 5);

const rank = (c) => (c.match === 'component' ? 0 : 1);
