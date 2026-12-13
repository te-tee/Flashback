import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leavesOpenList, traceTarget } from '../ui/src/motion.js';
import { laterText } from '../ui/src/receipts.js';

const f = (id, level, evidence = [], acknowledged = null) => ({ id, level, evidence, acknowledged });

test('motion: the load trace points at the first open must-fix and its incident', () => {
  const findings = [
    f('a', 'should', [{ type: 'page', key: 'p1' }]),
    f('b', 'must', [{ type: 'page', key: 'p2' }, { type: 'incident', key: 'INC-19' }]),
    f('c', 'must', [{ type: 'incident', key: 'INC-17' }]),
  ];
  assert.deepEqual(traceTarget(findings, ['p1', 'p2', 'INC-19', 'INC-17']), { findingId: 'b', nodeId: 'INC-19' });
  // evidence not on the map: the card still lights, no spoke to trace
  assert.deepEqual(traceTarget(findings, []), { findingId: 'b', nodeId: null });
});

test('motion: trace skips accepted findings, falls back to review items, nothing when all accepted', () => {
  const findings = [f('a', 'must', [{ type: 'incident', key: 'INC-1' }], { byName: 'Robin' }), f('b', 'should', [{ type: 'page', key: 'p1' }])];
  assert.deepEqual(traceTarget(findings, ['INC-1', 'p1']), { findingId: 'b', nodeId: 'p1' });
  assert.equal(traceTarget([findings[0]], ['INC-1']), null);
  assert.equal(traceTarget(undefined, []), null);
});

test('motion: a card folds only when the action took it out of the open list', () => {
  assert.equal(leavesOpenList('a', [f('b', 'must')]), true); // fixed: gone
  assert.equal(leavesOpenList('a', [f('a', 'must', [], { byName: 'Robin' })]), true); // accepted: moves to Accepted risks
  assert.equal(leavesOpenList('a', [f('a', 'must')]), false); // still open (e.g. a ping cooling down): stays put
});

test('motion: "N days later" beat on the Bit back record', () => {
  assert.equal(laterText(0), 'Later that day');
  assert.equal(laterText(1), '1 day later');
  assert.equal(laterText(4), '4 days later');
});

test('motion: no ambient loops in the UI styles', () => {
  for (const file of ['../ui/src/styles.css', '../ui/sandbox/sandbox.css']) {
    const css = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.doesNotMatch(css, /\binfinite\b/, `${file} has an infinite animation`);
    // every animation runs once (no iteration counts above 1)
    for (const m of css.matchAll(/animation:\s*([^;}]+)/g)) assert.doesNotMatch(m[1], /\s(?:[2-9]|\d{2,})(?:\s|$)/, `${file}: "${m[1]}" repeats`);
  }
});
