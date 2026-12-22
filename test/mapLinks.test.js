import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CENTER, nodesForFinding, findingsForNode, nodeStatus, matchesFilter, filterCounts, findingStatus, layoutLabels, layoutRingLabels } from '../ui/src/mapLinks.js';

const fire = { id: 'f1', level: 'must', evidence: [{ type: 'incident', key: 'OPS-1' }] };
const lesson = { id: 'f2', level: 'should', evidence: [{ type: 'incident', key: 'OPS-1' }, { type: 'page', key: '123' }] };
const rollback = { id: 'f3', level: 'should', evidence: [] };
const owner = { id: 'f4', level: 'must', acknowledged: { byName: 'A' }, evidence: [{ type: 'person', key: 'acc-1' }] };
const all = [fire, lesson, rollback, owner];

test('finding → nodes, evidence-less findings point at the change itself', () => {
  assert.deepEqual(nodesForFinding(lesson), ['OPS-1', '123']);
  assert.deepEqual(nodesForFinding(rollback), [CENTER]);
});

test('node → findings is the inverse', () => {
  assert.deepEqual(findingsForNode('OPS-1', all).map((f) => f.id), ['f1', 'f2']);
  assert.deepEqual(findingsForNode(CENTER, all).map((f) => f.id), ['f3']);
  assert.deepEqual(findingsForNode('nobody', all), []);
});

test('node status takes the worst open finding; acknowledged reads as accepted', () => {
  assert.equal(nodeStatus('OPS-1', all), 'must');
  assert.equal(nodeStatus('123', all), 'should');
  assert.equal(nodeStatus('acc-1', all), 'accepted');
  assert.equal(nodeStatus('nobody', all), 'fine');
  assert.equal(findingStatus(owner), 'accepted');
});

test('filter chips match and count by status', () => {
  assert.ok(matchesFilter('must', 'all'));
  assert.ok(!matchesFilter('should', 'must'));
  assert.deepEqual(filterCounts(all), { all: 4, must: 1, should: 2, accepted: 1 });
});

import { tourSteps, askPrompt } from '../ui/src/mapLinks.js';

test('tour: flagged nodes only, must-fix first, then inside-out in map order', () => {
  const nodes = [
    { id: CENTER, ring: 1, status: 'should' },
    { id: 'OPS-1', ring: 2, status: 'should' },
    { id: 'page', ring: 2, status: 'fine' },
    { id: 'OPS-2', ring: 2, status: 'must' },
    { id: 'acc-1', ring: 3, status: 'must' },
    { id: 'acc-2', ring: 3, status: 'accepted' },
    { id: 'OPS-3', ring: 2, status: 'should' },
  ];
  assert.deepEqual(tourSteps(nodes), ['OPS-2', 'acc-1', CENTER, 'OPS-1', 'OPS-3']);
  assert.deepEqual(tourSteps([{ id: CENTER, ring: 1, status: 'fine' }]), []);
});

test('ask prompt: per verdict, none when ready', () => {
  assert.equal(askPrompt({ verdict: 'blocked', issue: { key: 'PAY-62' } }), 'Why is PAY-62 blocked, and what clears it?');
  assert.match(askPrompt({ verdict: 'care', issue: { key: 'PAY-62' } }), /^PAY-62 is "Ship with care"/);
  assert.equal(askPrompt({ verdict: 'ready', issue: { key: 'PAY-62' } }), null);
  assert.equal(askPrompt(null), null);
});

test('map labels: an incident and its postmortem side by side do not overlap; the outer label moves', async () => {
  const { layoutLabels } = await import('../ui/src/mapLinks.js');
  // INC-17 (ring 2) and "Postmortem INC-17" (ring 3) at nearly the same height, 60px apart: both labels under = overlap
  const nodes = [
    { id: 'INC-17', kind: 'incident', label: 'INC-17', x: 200, y: 200, angle: Math.PI },
    { id: 'p1', kind: 'postmortem', label: 'Postmortem INC-17', x: 140, y: 196, angle: Math.PI },
    { id: 'far', kind: 'incident', label: 'INC-9', x: 500, y: 60, angle: 0 },
  ];
  const at = layoutLabels(nodes);
  assert.deepEqual(at.get('INC-17'), { x: 0, y: 24, anchor: 'middle' });
  assert.notDeepEqual(at.get('p1'), { x: 0, y: 24, anchor: 'middle' });
  assert.deepEqual(at.get('far'), { x: 0, y: 24, anchor: 'middle' }, 'a label with room stays under its node');
});

test('ring names sit on their own ring, clear of nodes, labels and each other; a full ring goes without', () => {
  const center = { x: 320, y: 176, rx: 60, ry: 35 };
  const rings = [{ id: 'broke', text: 'What broke', rx: 141, ry: 82 }, { id: 'learned', text: 'What we learned', rx: 213, ry: 124 }];
  const nodes = [{ id: 'c', kind: 'center', x: 320, y: 176 }, ...[0, 1, 2].map((i) => ({ id: `INC-${i}`, kind: 'incident', label: `INC-${i}`, x: 320 + Math.cos(i * 2) * 141, y: 176 + Math.sin(i * 2) * 82, angle: i * 2 }))];
  const out = layoutRingLabels(nodes, layoutLabels(nodes), { rings, center, width: 640 });
  assert.deepEqual(out.map((l) => l.id), ['broke', 'learned']);
  for (const l of out) assert.ok(nodes.slice(1).every((n) => Math.hypot(n.x - l.x, n.y - l.y) > 20), `${l.id} covers a node`);
  assert.ok(Math.hypot(out[0].x - out[1].x, out[0].y - out[1].y) > 20);
  const crowd = Array.from({ length: 60 }, (_, i) => ({ id: `n${i}`, kind: 'incident', label: '', x: 320 + Math.cos(i / 9.55) * 141, y: 176 + Math.sin(i / 9.55) * 82 }));
  assert.deepEqual(layoutRingLabels(crowd, new Map(), { rings: [rings[0]], center, width: 640 }), []);
});
