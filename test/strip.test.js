import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutStrip, memoryStrip, stripLine } from '../src/engine/strip.js';

const now = Date.parse('2026-12-19T12:00:00Z');
const ago = (d) => new Date(now - d * 864e5).toISOString();

test('memoryStrip: marks in time order, placed between the first mark and today, future ones left out', () => {
  const s = memoryStrip({
    now,
    incidents: [
      { key: 'INC-19', summary: 'Same seat sold twice', occurredAt: ago(40), serious: true },
      { key: 'INC-17', summary: 'Seat map', occurredAt: ago(120), serious: true },
      { key: 'INC-99', summary: 'future', occurredAt: ago(-3) },
    ],
    pages: [{ id: 'p1', title: 'Postmortem INC-17', kind: 'postmortem', lastReviewedAt: ago(110), incidentKey: 'INC-17' }, { id: 'r', title: 'Runbook', kind: 'runbook', lastReviewedAt: ago(150) }],
    receipt: { at: ago(30), issueKey: 'TIX-59', title: 'INC-19 already taught us' },
  });
  assert.deepEqual(s.marks.map((m) => m.kind), ['runbook', 'incident', 'lesson', 'incident', 'risk']);
  assert.ok(s.marks.every((m, i, a) => m.x > 0 && m.x < 1 && (i === 0 || a[i - 1].x <= m.x)));
  assert.equal(s.counts.incidents, 2);
  assert.equal(s.counts.lessons, 1);
  assert.equal(s.sinceLast, 40);
  assert.equal(stripLine(s, 'booking'), 'booking had 2 incidents in the last 5 months, the latest 40 days ago. The team wrote down what one of them taught.');
});

test('memoryStrip: nothing known is empty; a short history still spans 90 days', () => {
  assert.equal(memoryStrip({ now }).empty, true);
  assert.equal(stripLine(memoryStrip({ now }), 'x'), null);
  const s = memoryStrip({ now, incidents: [{ key: 'INC-1', occurredAt: ago(5) }] });
  assert.equal(s.days, 90);
  assert.ok(s.marks[0].x > 0.9);
  assert.equal(stripLine(s, 'web'), 'web had 1 incident in the last 3 months, 5 days ago. No postmortem written yet.');
});

test('layoutStrip: incidents above, what the team wrote below; no two marks or labels on top of each other', () => {
  const s = memoryStrip({
    now,
    incidents: [200, 41, 40, 39, 2].map((d, i) => ({ key: `INC-${i + 1}`, occurredAt: ago(d) })),
    pages: [{ title: 'Postmortem INC-2', kind: 'postmortem', lastReviewedAt: ago(38), incidentKey: 'INC-2' }, { title: 'Runbook', kind: 'runbook', lastReviewedAt: ago(38) }],
    receipt: { at: ago(38), issueKey: 'TIX-1' },
  });
  for (const width of [220, 380, 900]) {
    const { broke, wrote } = layoutStrip(s.marks, width);
    assert.deepEqual(broke.map((m) => m.key), ['INC-1', 'INC-2', 'INC-3', 'INC-4', 'INC-5']); // time order kept
    for (const lane of [broke, wrote]) {
      assert.ok(lane.every((m, i) => m.px >= 0 && m.px <= width && (i === 0 || m.px - lane[i - 1].px >= 16)), `marks overlap at ${width}`);
    }
    for (const row of [0, 1]) {
      const px = broke.filter((m) => m.row === row).map((m) => m.px);
      assert.ok(px.every((x, i) => i === 0 || x - px[i - 1] >= 46), `labels overlap at ${width}`);
    }
    assert.equal(wrote.find((m) => m.kind === 'lesson').from, broke[1].px); // tied to its own incident
    assert.equal(wrote.find((m) => m.kind === 'runbook').from, null);
  }
});
