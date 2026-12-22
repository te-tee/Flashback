// R44 Memory strip: the area's history on one line at the top of the panel, so a change shows at a glance what it is
// walking into: past incidents, the postmortems and runbooks the team wrote, and the last risk someone accepted here,
// against today. The panel plays it once from the oldest mark on the left to today on the right.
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

/** Nudge x positions apart so no two sit closer than `gap`, staying inside 0..width and keeping their order. */
function spread(xs, gap, width) {
  const out = [...xs];
  for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i], out[i - 1] + gap);
  for (let i = out.length - 1, max = width; i >= 0; i--, max -= gap) out[i] = Math.min(out[i], max);
  return out.map((x) => Math.max(0, Math.round(x)));
}

/**
 * Where each mark is drawn on a strip `width` px wide. Two lanes: what broke above the line, what the team wrote or
 * decided below it. Marks never cover each other, and an incident's label moves up a row (0 → 1) when its neighbour's
 * is in the way; a label that fits in neither row is left out (row null; the mark still names itself on hover).
 */
export function layoutStrip(marks, width, { icon = 17, label = 46 } = {}) {
  const lane = (up) => {
    const list = marks.filter((m) => (m.kind === 'incident') === up);
    const xs = spread(list.map((m) => m.x * width), icon, width);
    const last = [-Infinity, -Infinity];
    return list.map((m, i) => {
      const row = up ? [0, 1].find((r) => xs[i] - last[r] >= label) ?? null : null;
      if (row !== null) last[row] = xs[i];
      return { ...m, px: xs[i], row };
    });
  };
  const broke = lane(true);
  const at = new Map(broke.map((m) => [m.key, m.px]));
  // a postmortem is tied to the incident it was written for
  const wrote = lane(false).map((m) => ({ ...m, from: m.kind === 'lesson' && at.has(m.key) ? at.get(m.key) : null }));
  return { broke, wrote };
}

const span = (days) => (days >= 60 ? `${Math.round(days / 30)} months` : `${days} days`);

/** Two short sentences for the strip: what broke here, and what the team wrote about it. */
export function stripLine(s, area) {
  if (!s || s.empty) return null;
  const { incidents, lessons } = s.counts;
  const last = s.sinceLast < 1 ? 'today' : `${s.sinceLast} day${s.sinceLast === 1 ? '' : 's'} ago`;
  const broke = !incidents
    ? `${area} had no incident in the last ${span(s.days)}.`
    : incidents === 1
      ? `${area} had 1 incident in the last ${span(s.days)}, ${last}.`
      : `${area} had ${incidents} incidents in the last ${span(s.days)}, the latest ${last}.`;
  const keys = new Set(s.marks.filter((m) => m.kind === 'incident').map((m) => m.key));
  const covered = new Set(s.marks.filter((m) => m.kind === 'lesson' && keys.has(m.key)).map((m) => m.key)).size;
  const wrote = covered
    ? covered === incidents
      ? incidents === 1 ? 'The team wrote down what it taught.' : 'The team wrote down what each one taught.'
      : `The team wrote down what ${covered === 1 ? 'one' : covered} of them taught.`
    : lessons
      ? `${lessons} postmortem${lessons === 1 ? '' : 's'} on file.`
      : 'No postmortem written yet.';
  return `${broke} ${wrote}`;
}
