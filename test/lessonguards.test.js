import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkChange } from '../src/engine/checkChange.js';
import { asOf } from '../src/engine/context.js';
import { builtInsFrom, annotateLessons, checkBuiltIn, parseLessonItems } from '../src/engine/learn.js';
import { pay142, NOW } from './fixtures.js';

const daysAgo = (d) => new Date(new Date(NOW) - d * 864e5).toISOString();
const GUARDED = 'Every webhook retry must be idempotent (check payment_intent id before charging). — guard: webhook_retry_max <= 2 — touches: webhook_retry_max';
const withLessons = (lessons, issue = {}, extra = {}) => {
  const ctx = pay142({ issue });
  ctx.lessons = lessons;
  return { ...ctx, ...extra };
};
const ids = (r) => r.findings.map((f) => `${f.id}/${f.level}`);

test('#10: change breaks the guard → must-fix, first, with the matched line echoed; #9 not repeated for that incident', () => {
  const ctx = withLessons([{ incidentKey: 'OPS-11', text: GUARDED, pageId: '200', pageTitle: 'Postmortem: OPS-11', approvedBy: { byName: 'Maya Chen', at: daysAgo(30) } }], {
    description: 'Retry failed webhooks with backoff.\nwebhook_retry_max = 3\nRollback: disable flag webhook_retry.',
  });
  const r = checkChange(ctx);
  const f = r.findings[0];
  assert.equal(f.id, 'lesson-broken:OPS-11');
  assert.equal(f.level, 'must');
  assert.equal(f.title, 'webhook_retry_max = 3 breaks the lesson from OPS-11 (needs ≤ 2)');
  assert.deepEqual(f.fix, { type: 'set-value', label: 'Set webhook_retry_max to 2', payload: { key: 'webhook_retry_max', from: 3, to: 2 } });
  assert.deepEqual(f.guard, { text: 'webhook_retry_max ≤ 2', matched: 'webhook_retry_max = 3', actual: '3' });
  assert.match(f.detail, /approved by Maya Chen/);
  assert.match(f.detail, /must be idempotent/);
  assert.doesNotMatch(f.detail, /guard:/, 'the suffix is never shown as lesson text');
  assert.ok(!r.findings.some((x) => x.id === 'lessons-learned:OPS-11'));
  assert.equal(r.verdict, 'blocked');
  // owner-missing is still there, below
  assert.ok(ids(r).indexOf('owner-not-involved/must') > 0);
});

test('#10: guard kept → no #10; the touched lesson still shows as #9, at the top of the review items', () => {
  const ctx = withLessons([{ incidentKey: 'OPS-11', text: GUARDED, pageId: '200' }], { description: 'webhook_retry_max = 2\nRollback: disable flag.' });
  const r = checkChange(ctx);
  assert.ok(!r.findings.some((f) => f.checkId === 'lesson-broken'));
  const lessons = r.findings.find((f) => f.id === 'lessons-learned:OPS-11');
  assert.equal(lessons.top, true);
  assert.deepEqual(lessons.quotes, ['Every webhook retry must be idempotent (check payment_intent id before charging).']);
  const shoulds = r.findings.filter((f) => f.level === 'should');
  assert.equal(shoulds[0].id, 'lessons-learned:OPS-11');
  // the card can say the guard now holds (the finding moved down, it isn't a new problem)
  assert.deepEqual(lessons.guardsHeld, [{ text: 'webhook_retry_max ≤ 2', actual: '2' }]);
});

test('#9: no guardsHeld when the change does not set the guarded key', () => {
  const ctx = withLessons([{ incidentKey: 'OPS-11', text: GUARDED, pageId: '200' }], { summary: 'Webhook retry backoff', description: 'Retry webhooks with backoff.\nRollback: disable flag.' });
  const lessons = checkChange(ctx).findings.find((f) => f.id === 'lessons-learned:OPS-11');
  if (lessons) assert.equal(lessons.guardsHeld, undefined);
});

test('#10: touches makes an old lesson relevant again (outside the 90-day window, no keyword overlap)', () => {
  const ctx = withLessons([{ incidentKey: 'OPS-9', text: 'Size the pool for peak, not average — touches: checkout.pool_size' }], { summary: 'Tidy config', description: 'checkout.pool_size = 8' });
  const r = checkChange(ctx);
  assert.ok(r.findings.some((f) => f.id === 'lessons-learned:OPS-9' && f.top));
  const plain = withLessons([{ incidentKey: 'OPS-9', text: 'Size the pool for peak, not average — touches: checkout.pool_size' }], { summary: 'Tidy config', description: 'nothing relevant' });
  assert.ok(!checkChange(plain).findings.some((f) => f.id === 'lessons-learned:OPS-9'));
});

test('#10: subtask / label guards only bind changes that touch the lesson keys', () => {
  const line = 'Load-test retries before release — guard: needs subtask /load.?test/ — touches: webhook_retry_max';
  const touching = checkChange(withLessons([{ incidentKey: 'OPS-11', text: line }], { description: 'webhook_retry_max = 2' }));
  assert.equal(touching.findings[0].title, 'Missing a subtask matching /load.?test/, required by the lesson from OPS-11');
  assert.equal(touching.findings[0].fix.type, 'create-subtask');
  assert.match(touching.findings[0].fix.payload.summary, /load.?test/i, 'the subtask it creates satisfies the guard');
  const done = checkChange(withLessons([{ incidentKey: 'OPS-11', text: line }], { description: 'webhook_retry_max = 2', subtasks: [{ summary: 'Load test at 2x' }] }));
  assert.ok(!done.findings.some((f) => f.checkId === 'lesson-broken'));
  const other = checkChange(withLessons([{ incidentKey: 'OPS-11', text: line }], { description: 'unrelated text' }));
  assert.ok(!other.findings.some((f) => f.checkId === 'lesson-broken'));
});

test('built in: every lesson built in and no incident since → quiet (no #9, no #1)', () => {
  const builtIn = { byName: 'Maya Chen', at: daysAgo(20), changeKey: 'PAY-120' };
  const ctx = withLessons([
    { incidentKey: 'OPS-11', text: 'Every webhook retry must be idempotent.', builtIn },
    { incidentKey: 'OPS-11', text: 'Load-test retries against the sandbox before release.', builtIn },
  ]);
  const r = checkChange(ctx);
  assert.ok(!r.findings.some((f) => f.instance === 'OPS-11'));
  assert.ok(!r.findings.some((f) => f.checkId === 'area-broke-before'), 'it still counts as a written lesson, so #1 stays quiet');
});

test('built in: one of two lessons built in → only the other is quoted', () => {
  const ctx = withLessons([
    { incidentKey: 'OPS-11', text: 'Every webhook retry must be idempotent.', builtIn: { byName: 'Maya', at: daysAgo(20), changeKey: 'PAY-120' } },
    { incidentKey: 'OPS-11', text: 'Load-test retries against the sandbox before release.' },
  ]);
  const f = checkChange(ctx).findings.find((x) => x.id === 'lessons-learned:OPS-11');
  assert.deepEqual(f.quotes, ['Load-test retries against the sandbox before release.']);
  assert.deepEqual(f.lessonLines, ['Load-test retries against the sandbox before release.']);
});

test('built in: the area broke again after the mark → reopened as must-fix, first, naming both', () => {
  const ctx = withLessons(
    [{ incidentKey: 'OPS-11', text: 'Every webhook retry must be idempotent.', builtIn: { byName: 'Maya', at: daysAgo(30), changeKey: 'PAY-120' } }],
    {},
    {},
  );
  ctx.incidents = [...ctx.incidents, { key: 'OPS-14', summary: 'Double charge again', serious: true, resolved: true, occurredAt: daysAgo(5), resolvedAt: daysAgo(4), causedBy: [] }];
  const r = checkChange(ctx);
  const f = r.findings.find((x) => x.id === 'lessons-learned:OPS-11');
  assert.equal(f.level, 'must');
  assert.equal(f.canAcknowledge, false);
  assert.equal(f.title, "OPS-11's lesson was marked built in, and checkout-api broke again");
  assert.match(f.detail, /Marked built in by PAY-120 on .*OPS-14 "Double charge again"/);
  assert.equal(r.findings[0].id, 'lessons-learned:OPS-11');
});

test('built in: replay before the mark ignores it (as-of honours the date)', () => {
  const ctx = withLessons([{ incidentKey: 'OPS-11', text: 'Every webhook retry must be idempotent.', builtIn: { byName: 'Maya', at: daysAgo(10), changeKey: 'PAY-120' } }]);
  assert.ok(!checkChange(ctx).findings.some((f) => f.instance === 'OPS-11'), 'today: quiet');
  const past = asOf(ctx, daysAgo(15));
  assert.ok(checkChange(past).findings.some((f) => f.id === 'lessons-learned:OPS-11'), '15 days ago: the lesson still warned');
});

test('builtInsFrom / annotateLessons: verified entries only, latest wins, postmortem lessons can carry it', () => {
  const m = builtInsFrom([
    { kind: 'builtin', items: ['A lesson'], changeKey: 'PAY-1', byName: 'Maya', at: '2026-11-01T00:00:00Z' },
    { kind: 'builtin', items: ['A lesson'], changeKey: 'PAY-2', byName: 'Robin', at: '2026-11-05T00:00:00Z' },
    { kind: 'builtin', items: ['Forged'], changeKey: 'PAY-3', at: '2026-11-06T00:00:00Z', integrity: 'tampered' },
    { kind: 'lessons', items: ['A lesson'], at: '2026-10-01T00:00:00Z' },
  ]);
  assert.deepEqual(m.get('A lesson'), { byName: 'Robin', at: '2026-11-05T00:00:00Z', changeKey: 'PAY-2' });
  assert.equal(m.has('Forged'), false);
  const out = annotateLessons([{ incidentKey: 'OPS-11', text: 'A lesson', pageId: 'pm' }], new Map(), new Map(), new Map([['OPS-11', m]]));
  assert.equal(out[0].builtIn.changeKey, 'PAY-2');
});

test('checkBuiltIn: needs a quoted lesson and a Done change in the project', () => {
  const lines = ['A lesson', 'B lesson'];
  assert.deepEqual(checkBuiltIn({ lines, change: { key: 'PAY-1', done: true, project: 'PAY' }, project: 'PAY' }), { items: lines, error: null });
  assert.deepEqual(checkBuiltIn({ lines, pick: ['B lesson', 'Not quoted'], change: { key: 'PAY-1', done: true, project: 'PAY' }, project: 'PAY' }).items, ['B lesson']);
  assert.match(checkBuiltIn({ lines, change: null }).error, /not found/);
  assert.match(checkBuiltIn({ lines, change: { key: 'PAY-1', done: false, project: 'PAY' }, project: 'PAY' }).error, /isn't done/);
  assert.match(checkBuiltIn({ lines, change: { key: 'OPS-1', done: true, project: 'OPS' }, project: 'PAY' }).error, /not in this project/);
  assert.match(checkBuiltIn({ lines, pick: ['nope'], change: { key: 'PAY-1', done: true, project: 'PAY' } }).error, /Pick at least one/);
});

test('parseLessonItems: accepts a guard suffix, refuses a guard it cannot check, length counts the text only', () => {
  assert.deepEqual(parseLessonItems('Keep seat holds long enough — guard: seat_hold_minutes >= 5'), ['Keep seat holds long enough — guard: seat_hold_minutes >= 5']);
  assert.throws(() => parseLessonItems('Keep seat holds long enough — guard: be careful'), /Not a guard/);
  assert.throws(() => parseLessonItems('Short — guard: x_y >= 1'), /too short/);
});

test('#9: lessons approved in Flashback within the last day are marked fresh; older approvals are not', () => {
  const hoursAgo = (h) => new Date(new Date(NOW) - h * 36e5).toISOString();
  const line = 'Alert when the email queue is older than 5 minutes';
  const at = (h) => checkChange(withLessons([{ incidentKey: 'OPS-11', text: line, approvedBy: { byName: 'Robin', at: hoursAgo(h) } }], { summary: 'Email queue change', description: 'Rollback: revert.' }))
    .findings.find((f) => f.id === 'lessons-learned:OPS-11');
  assert.equal(at(2).fresh, true);
  assert.equal(at(20).fresh, true);
  assert.equal(at(30).fresh, undefined);
});
