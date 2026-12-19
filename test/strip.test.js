import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryStrip, stripLine } from '../src/engine/strip.js';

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
  assert.equal(stripLine(s, 'booking'), 'booking: 2 incidents in 157 days, 1 postmortem written; the last one 40 days ago.');
});

test('memoryStrip: nothing known is empty; a short history still spans 90 days', () => {
  assert.equal(memoryStrip({ now }).empty, true);
  assert.equal(stripLine(memoryStrip({ now }), 'x'), null);
  const s = memoryStrip({ now, incidents: [{ key: 'INC-1', occurredAt: ago(5) }] });
  assert.equal(s.days, 90);
  assert.ok(s.marks[0].x > 0.9);
  assert.equal(stripLine(s, 'web'), 'web: 1 incident in 90 days, no postmortem written; the last one 5 days ago.');
});
