// R44 Memory strip: the area's history on one line at the top of the panel, so a change shows at a glance what it is
// walking into: past incidents (serious ones taller), the postmortems and runbooks the team wrote, and the last risk
// someone accepted here, against today. The panel animates a short rewind across it ("flashing back").
// Pure (no Forge imports): ui/src/components/MemoryStrip.jsx draws it, test/strip.test.js pins it.

const DAY = 864e5;
const MIN_SPAN = 90; // days: a strip shorter than this squeezes everything against today

/**
 * @param incidents [{ key, summary, occurredAt, serious }]
 * @param pages     [{ id, title, kind: 'postmortem'|'runbook', lastReviewedAt, incidentKey }]
 * @param receipt   the area's past decision record (outcomes.pastReceipt), or null
 * @param now       ISO time or ms
 */
export function memoryStrip({ incidents = [], pages = [], receipt = null, now = Date.now() } = {}) {
  const t = typeof now === 'number' ? now : Date.parse(now);
  const marks = [];
  for (const i of incidents) {
    const at = Date.parse(i.occurredAt ?? '');
    if (!Number.isFinite(at) || at > t) continue;
    marks.push({ kind: 'incident', key: i.key, at, serious: !!i.serious, label: `${i.key} ${i.summary ?? ''}`.trim() });
  }
  for (const p of pages) {
    const at = Date.parse(p.lastReviewedAt ?? '');
    if (!Number.isFinite(at) || at > t) continue;
    const kind = p.kind === 'postmortem' ? 'lesson' : 'runbook';
    marks.push({ kind, key: p.incidentKey ?? null, at, label: p.title ?? (kind === 'lesson' ? 'Postmortem' : 'Runbook') });
  }
  if (receipt?.at) {
    const at = Date.parse(receipt.at);
    if (Number.isFinite(at) && at <= t) marks.push({ kind: 'risk', key: receipt.issueKey ?? null, at, label: `Risk accepted on ${receipt.issueKey ?? 'a change'}: “${receipt.title ?? ''}”` });
  }
  if (!marks.length) return { empty: true, marks: [], days: 0 };
  const first = Math.min(...marks.map((m) => m.at));
  const span = Math.max(MIN_SPAN, Math.ceil((t - first) / DAY) + 7);
  const from = t - span * DAY;
  const out = marks
    .map((m) => ({ ...m, x: Math.round(((m.at - from) / (t - from)) * 1000) / 1000, daysAgo: Math.floor((t - m.at) / DAY) }))
    .sort((a, b) => a.at - b.at);
  const lastIncident = out.filter((m) => m.kind === 'incident').pop() ?? null;
  return {
    empty: false,
    days: span,
    from: new Date(from).toISOString(),
    to: new Date(t).toISOString(),
    marks: out,
    counts: {
      incidents: out.filter((m) => m.kind === 'incident').length,
      serious: out.filter((m) => m.kind === 'incident' && m.serious).length,
      lessons: out.filter((m) => m.kind === 'lesson').length,
    },
    sinceLast: lastIncident ? lastIncident.daysAgo : null,
  };
}

/** One sentence for the strip: what the area has been through, in plain words. */
export function stripLine(s, area) {
  if (!s || s.empty) return null;
  const { incidents, lessons } = s.counts;
  const inc = `${incidents} incident${incidents === 1 ? '' : 's'}`;
  const les = lessons ? `, ${lessons} postmortem${lessons === 1 ? '' : 's'} written` : ', no postmortem written';
  const last = s.sinceLast == null ? '' : s.sinceLast < 1 ? '; the last one today' : `; the last one ${s.sinceLast} day${s.sinceLast === 1 ? '' : 's'} ago`;
  return incidents ? `${area}: ${inc} in ${s.days} days${les}${last}.` : `${area}: no incident in ${s.days} days${les}.`;
}
