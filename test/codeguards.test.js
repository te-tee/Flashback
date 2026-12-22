import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGuard, parseLessonLine, lessonLine, guardText, guardDryRun, dryRunText, evalGuard } from '../src/engine/guards.js';
import { codeHunks, withSnippet } from '../src/engine/diff.js';

const diff = (path, ...body) => [`diff --git a/${path} b/${path}`, `--- a/${path}`, `+++ b/${path}`, '@@ -10,3 +10,4 @@', ...body].join('\n');
const run = (guard, d) => evalGuard(parseGuard(guard), { code: codeHunks(d) });
const RULE = 'code "release_seat(" needs "is_unpaid"';

test('code guard: parses, reads as a sentence and writes back to the same rule', () => {
  assert.deepEqual(parseGuard(RULE), { type: 'code', uses: 'release_seat(', needs: 'is_unpaid', path: null });
  assert.deepEqual(parseGuard('code never “SELECT *” in src/api/'), { type: 'code', never: 'SELECT *', path: 'src/api/' });
  assert.equal(guardText(parseGuard(RULE)), '"is_unpaid" with every "release_seat("');
  for (const g of [RULE, 'code never "SELECT *" in src/api/']) {
    const p = parseLessonLine(`Check it is unpaid — guard: ${g}`);
    assert.equal(p.guardError, null);
    assert.deepEqual(parseLessonLine(lessonLine(p)).guard, p.guard);
  }
  for (const bad of ['code "a" needs "b"', 'code "release_seat(" needs', 'code release_seat needs is_unpaid']) assert.equal(parseGuard(bad), null);
});

test('code guard: fails on the exact line when the safeguard is missing, passes when it is there', () => {
  const bad = run(RULE, diff('src/holds.py', '     for hold in expired:', '+        release_seat(hold.seat)', '+        log(hold)', ' '));
  assert.deepEqual([bad.applies, bad.broken, bad.matched, bad.at], [true, true, 'release_seat(hold.seat)', { path: 'src/holds.py', line: 11 }]);
  assert.deepEqual(run(RULE, diff('src/holds.py', '     for hold in expired:', '+        if is_unpaid(hold.order):', '+            release_seat(hold.seat)', ' ')), { applies: true, broken: false });
});

test('code guard: catches a safeguard that is taken away from a call that stays', () => {
  const r = run(RULE, diff('src/holds.py', '-        if is_unpaid(hold.order):', '         release_seat(hold.seat)', ' '));
  assert.equal(r.broken, true);
  assert.equal(r.at.line, 10);
});

test('code guard: comments, documentation, removed code and other folders do not count', () => {
  assert.equal(run(RULE, diff('src/holds.py', '+# TODO is_unpaid', '+release_seat(x)')).broken, true, 'a comment is not a safeguard');
  assert.equal(run(RULE, diff('src/holds.py', '+# release_seat( is called later')).applies, false);
  assert.equal(run(RULE, diff('docs/holds.md', '+release_seat(x)')).applies, false);
  assert.equal(run(RULE, diff('src/holds.py', '-release_seat(x)', '+pass')).applies, false);
  assert.equal(run(`${RULE} in payments/`, diff('src/holds.py', '+release_seat(x)')).applies, false);
  assert.equal(run(`${RULE} in src/`, diff('src/holds.py', '+release_seat(x)')).broken, true);
  assert.equal(run(RULE, diff('src/holds.py', '+never_release_seat(x)')).applies, false, 'not in the middle of a longer name');
  assert.equal(run('code never "SELECT *"', diff('a.sql', '+select  *  from seats')).broken, true, 'case and spacing do not matter');
});

test('code guard: does nothing without a diff, and the dry run says why', () => {
  assert.deepEqual(evalGuard(parseGuard(RULE), { values: new Map() }), { applies: false, broken: false });
  const d = guardDryRun(`Check it — guard: ${RULE}`, { changes: [{ key: 'A-1', summary: 'x' }] });
  assert.match(dryRunText(d), /runs on every pull request/);
});

test('diff: a header-looking line inside a hunk is code, and lines keep their numbers', () => {
  const h = codeHunks(['--- a/x.c', '+++ b/x.c', '@@ -1,2 +1,2 @@', ' a', '---i;', '+++i;', '--- a/y.c', '+++ b/y.c', '@@ -5 +5 @@', '-old', '+new'].join('\n'));
  assert.deepEqual(h.map((x) => x.path), ['x.c', 'y.c']);
  assert.deepEqual(h[0].lines.map((l) => [l.kind, l.line, l.text]), [['ctx', 1, 'a'], ['del', null, '--i;'], ['add', 2, '++i;']]);
  assert.deepEqual(h[1].lines.at(-1), { kind: 'add', line: 5, text: 'new' });
});

test('value guard: a second file that sets the same key lower is caught, with its place', () => {
  const d = `${diff('config/staging.yml', '+  seat_hold_minutes: 10')}\n${diff('config/prod.yml', '+  seat_hold_minutes: 3')}`;
  const r = run('seat_hold_minutes >= 5', d);
  assert.deepEqual([r.broken, r.actual, r.at], [true, '3', { path: 'config/prod.yml', line: 10 }]);
});

test('diff: a lesson broken deep inside a big diff still counts', () => {
  const filler = Array.from({ length: 3000 }, (_, i) => `+  filler line ${i}`);
  const ctx = withSnippet({ issue: { description: '' } }, diff('src/big.py', ...filler, '+release_seat(x)'));
  assert.equal(evalGuard(parseGuard(RULE), { code: ctx.issue.code }).broken, true);
});
