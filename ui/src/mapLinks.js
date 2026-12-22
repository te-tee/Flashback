// The two-way link between blast-map nodes and findings. Pure (no React), unit-tested from test/mapLinks.test.js.
// A node is linked to a finding when the finding cites it as evidence. Findings with no evidence (e.g. "No
// rollback plan") are about the change itself, so they link to the centre node.

export const CENTER = '__change__';

/** A finding's colour on the map: open findings by level, acknowledged ones as accepted. */
export const findingStatus = (f) => (f.acknowledged ? 'accepted' : f.level);

/** The seal node an accepted finding gets on the map (R3): who accepted it, and why. */
export const sealId = (f) => `seal:${f.id}`;

/** Node ids a finding points at (an accepted finding also points at its seal). */
export const nodesForFinding = (f) => [
  ...(f.evidence?.length ? [...new Set(f.evidence.map((e) => e.key))] : [CENTER]),
  ...(f.acknowledged ? [sealId(f)] : []),
];

/** Findings that point at a node. */
export const findingsForNode = (nodeId, findings) => findings.filter((f) => nodesForFinding(f).includes(nodeId));

/** Worst status among the findings on a node: must > should > accepted > fine. */
export function nodeStatus(nodeId, findings) {
  const st = findingsForNode(nodeId, findings).map(findingStatus);
  return ['must', 'should', 'accepted'].find((s) => st.includes(s)) ?? 'fine';
}

/** Filter chips: 'all' | 'must' | 'should' | 'accepted'. */
export const matchesFilter = (status, filter) => filter === 'all' || status === filter;

/** How many findings fall under each chip, for the chip counts. */
export function filterCounts(findings) {
  const c = { all: findings.length, must: 0, should: 0, accepted: 0 };
  for (const f of findings) c[findingStatus(f)] += 1;
  return c;
}

const RANK = { must: 0, should: 1 };

/**
 * Guided tour order: flagged nodes only, must-fix before review, then inside-out (the change, then incidents and
 * pages, then people and other changes). Stable within a ring, so the tour follows the map's own layout.
 */
export const tourSteps = (nodes) =>
  nodes
    .map((n, i) => ({ n, i }))
    .filter(({ n }) => n.status in RANK)
    .sort((a, b) => RANK[a.n.status] - RANK[b.n.status] || (a.n.ring ?? 0) - (b.n.ring ?? 0) || a.i - b.i)
    .map(({ n }) => n.id);

/** Rovo prompt per verdict ("Ask Flashback why"). Null when there is nothing to ask about. */
export function askPrompt(result) {
  const key = result?.issue?.key;
  if (!key) return null;
  if (result.verdict === 'blocked') return `Why is ${key} blocked, and what clears it?`;
  if (result.verdict === 'care') return `${key} is "Ship with care": which risks should we review or accept before release, and why?`;
  return null;
}

/**
 * Labels sit under their node unless that box would overlap another node or an already placed label (an incident and
 * its postmortem side by side on neighbouring rings). Then try above, then the outward side. Inner rings place first,
 * so the outer label is the one that moves. Box sizes are estimates from the font size (no DOM measuring).
 * @returns {Map<id, {x, y, anchor}>} label position relative to the node
 */
export function layoutLabels(nodes, { charW = 6, lineH = 12 } = {}) {
  const boxes = [];
  const shapes = nodes.map((n) => ({ x0: n.x - 11, x1: n.x + 11, y0: n.y - 11, y1: n.y + 11, id: n.id }));
  const hit = (b, id) => boxes.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0) || shapes.some((o) => o.id !== id && b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
  const out = new Map();
  for (const n of nodes) {
    if (n.kind === 'center') continue;
    const w = String(n.label ?? '').length * charW;
    const below = n.kind === 'seal' ? 26 : 24;
    const side = Math.cos(n.angle ?? 0) >= 0 ? 1 : -1;
    const options = [
      { x: 0, y: below, anchor: 'middle' },
      { x: 0, y: -16, anchor: 'middle' },
      { x: side * 14, y: 4, anchor: side > 0 ? 'start' : 'end' },
      { x: -side * 14, y: 4, anchor: side > 0 ? 'end' : 'start' },
    ];
    const boxOf = (o) => {
      const x0 = n.x + o.x - (o.anchor === 'middle' ? w / 2 : o.anchor === 'end' ? w : 0);
      return { x0, x1: x0 + w, y0: n.y + o.y - lineH + 2, y1: n.y + o.y + 2 };
    };
    const pick = options.find((o) => !hit(boxOf(o), n.id)) ?? options[0];
    boxes.push(boxOf(pick));
    out.set(n.id, pick);
  }
  return out;
}

/**
 * Each ring's name, written on the ring at the emptiest spot: clear of every node, node label, link and other ring name.
 * A ring with no clear spot gets none (the key under the map names the rings then).
 * @returns [{ id, text, x, y }] with text anchored in the middle
 */
export function layoutRingLabels(nodes, labels, { rings, center, width, charW = 6, lineH = 12 }) {
  const taken = [];
  for (const n of nodes) {
    if (n.kind === 'center') continue;
    taken.push({ x0: n.x - 13, x1: n.x + 13, y0: n.y - 13, y1: n.y + 13 });
    const l = labels.get(n.id);
    if (l) {
      const w = String(n.label ?? '').length * charW * 1.08;
      const x0 = n.x + l.x - (l.anchor === 'middle' ? w / 2 : l.anchor === 'end' ? w : 0);
      taken.push({ x0, x1: x0 + w, y0: n.y + l.y - lineH, y1: n.y + l.y + 3 });
    }
  }
  if (center) taken.push({ x0: center.x - center.rx, x1: center.x + center.rx, y0: center.y - center.ry, y1: center.y + center.ry });
  // the links, as a chain of small boxes
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (const n of nodes) {
    const from = byId.get(n.parent) ?? center;
    if (n.kind === 'center' || !from) continue;
    for (let t = 0.1; t < 1; t += 0.1) taken.push({ x0: from.x + (n.x - from.x) * t - 2, x1: from.x + (n.x - from.x) * t + 2, y0: from.y + (n.y - from.y) * t - 2, y1: from.y + (n.y - from.y) * t + 2 });
  }
  // the walk-through button sits in the top left corner
  taken.push({ x0: 0, x1: width * 0.26, y0: 0, y1: 52 });
  const gap = (a, b) => Math.max(Math.max(a.x0 - b.x1, b.x0 - a.x1), Math.max(a.y0 - b.y1, b.y0 - a.y1));
  const out = [];
  for (const r of rings) {
    const w = r.text.length * charW;
    let best = null;
    for (let d = 0; d < 360; d += 6) {
      const a = (d * Math.PI) / 180;
      const x = center.x + Math.cos(a) * r.rx;
      const y = center.y + Math.sin(a) * r.ry;
      const box = { x0: x - w / 2 - 3, x1: x + w / 2 + 3, y0: y - lineH / 2, y1: y + lineH / 2 };
      if (box.x0 < 0 || box.x1 > width) continue;
      const room = Math.min(40, ...taken.map((b) => gap(box, b)));
      // where the ring runs flat the name reads as part of it, so prefer the top and bottom a little
      const score = room + Math.abs(Math.sin(a)) * 8;
      if (room > 3 && (!best || score > best.score)) best = { x, y, box, score };
    }
    if (!best) continue;
    taken.push(best.box);
    out.push({ id: r.id, text: r.text, x: Math.round(best.x), y: Math.round(best.y + lineH * 0.32) });
  }
  return out;
}
