import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGuard, parseLessonLine, lessonLine, guardText, changeValues, evalGuard } from '../src/engine/guards.js';

test('parseLessonLine: text, guard and touches split off; plain lines unchanged', () => {
  const l = parseLessonLine('Re-check the hold is unpaid before resale — guard: seat_hold_minutes >= 5 — touches: seat_hold_minutes, hold_ttl');
  assert.equal(l.text, 'Re-check the hold is unpaid before resale');
  assert.deepEqual(l.guard, { type: 'value', key: 'seat_hold_minutes', op: '>=', n: 5, unit: null });
  assert.deepEqual(l.touches, ['seat_hold_minutes', 'hold_ttl']);
  assert.equal(l.guardError, null);
  assert.deepEqual(parseLessonLine('Load-test seat changes before release.'), { text: 'Load-test seat changes before release.', guard: null, touches: [], guardError: null });
  // an ordinary dash in the text is not a separator
  assert.equal(parseLessonLine('Use a 2-step rollout - always').text, 'Use a 2-step rollout - always');
});

test('parseGuard: the three types, unicode operators, units; anything else → null', () => {
  assert.deepEqual(parseGuard('seat_hold_minutes ≥ 5'), { type: 'value', key: 'seat_hold_minutes', op: '>=', n: 5, unit: null });
  assert.deepEqual(parseGuard('pool.size != 0'), { type: 'value', key: 'pool.size', op: '!=', n: 0, unit: null });
  assert.equal(parseGuard('hold_ttl >= 5 min').unit, 'min');
  assert.equal(parseGuard('needs subtask /load.?test/').type, 'subtask');
  assert.deepEqual(parseGuard('needs label pci-reviewed'), { type: 'label', label: 'pci-reviewed' });
  assert.equal(parseGuard('be careful'), null);
  assert.equal(parseGuard('x >= 5 parsecs'), null);
  assert.equal(parseGuard('needs subtask /(unclosed/'), null);
  assert.match(parseLessonLine('Text — guard: be careful').guardError, /Not a guard/);
});

test('lessonLine round-trips through parseLessonLine; guardText reads naturally', () => {
  const line = lessonLine({ text: 'Keep holds long enough', guard: 'seat_hold_minutes >= 5', touches: ['seat_hold_minutes'] });
  assert.equal(line, 'Keep holds long enough — guard: seat_hold_minutes >= 5 — touches: seat_hold_minutes');
  assert.equal(guardText(parseLessonLine(line).guard), 'seat_hold_minutes ≥ 5');
  assert.equal(lessonLine({ text: 'Just text' }), 'Just text');
  assert.equal(guardText(parseGuard('needs subtask /load.?test/')), 'a subtask matching /load.?test/');
});

test('changeValues: key = N and key: N lines, comments ignored, prose keys ignored, line echoed', () => {
  const v = changeValues('Cut the hold.\nseat_hold_minutes = 3\n# seat_hold_minutes = 99\n// pool.size: 0\nPriority: 2\nqueue.max: 40 (was 16)\nhold_ttl=90s');
  assert.deepEqual(v.get('seat_hold_minutes'), { n: 3, unit: null, line: 'seat_hold_minutes = 3' });
  assert.equal(v.has('pool.size'), false);
  assert.equal(v.has('priority'), false);
  assert.equal(v.get('queue.max').n, 40);
  assert.deepEqual(v.get('hold_ttl'), { n: 90, unit: 's', line: 'hold_ttl=90s' });
  // first value wins, "back to 10" prose is not a value
  assert.equal(changeValues('Rollback: set feature flag seat_hold_minutes back to 10.').size, 0);
});

test('evalGuard value: broken / kept / out of scope; units only when the guard has one', () => {
  const g = parseGuard('seat_hold_minutes >= 5');
  const broken = evalGuard(g, { values: changeValues('seat_hold_minutes = 3') });
  assert.deepEqual(broken, { applies: true, broken: true, matched: 'seat_hold_minutes = 3', actual: '3' });
  assert.equal(evalGuard(g, { values: changeValues('seat_hold_minutes = 6') }).broken, false);
  assert.equal(evalGuard(g, { values: changeValues('nothing here') }).applies, false);
  assert.equal(evalGuard(g, { values: changeValues('seat_hold_minutes = 3m') }).applies, false, 'unit on the change, none on the guard');
  const gm = parseGuard('hold_ttl >= 5 min');
  assert.equal(evalGuard(gm, { values: changeValues('hold_ttl = 120s') }).broken, true);
  assert.equal(evalGuard(gm, { values: changeValues('hold_ttl = 6') }).broken, false, 'bare number takes the guard unit');
  assert.equal(evalGuard(gm, { values: changeValues('hold_ttl = 6') }).actual, '6 min');
});

test('evalGuard subtask / label', () => {
  const s = parseGuard('needs subtask /load.?test/');
  assert.equal(evalGuard(s, { subtasks: ['Write docs'] }).broken, true);
  assert.deepEqual(evalGuard(s, { subtasks: ['Load test at 2x traffic'] }), { applies: true, broken: false, matched: 'Load test at 2x traffic' });
  const l = parseGuard('needs label pci-reviewed');
  assert.equal(evalGuard(l, { labels: ['PCI-Reviewed'] }).broken, false);
  assert.equal(evalGuard(l, { labels: [] }).broken, true);
});
