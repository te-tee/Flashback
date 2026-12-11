import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snippetText, snippetValues, withSnippet, MAX_SNIPPET } from '../src/engine/diff.js';
import { checkChange } from '../src/engine/checkChange.js';
import { pay142 } from './fixtures.js';

const GUARDED = 'Every webhook retry must be idempotent (check payment_intent id). — guard: webhook_retry_max <= 2';
const ctxWith = (issue = {}) => {
  const c = pay142({ issue });
  c.lessons = [{ incidentKey: 'OPS-11', text: GUARDED, pageId: '200', pageTitle: 'Postmortem: OPS-11' }];
  return c;
};

test('snippetText: plain config keeps every line', () => {
  assert.equal(snippetText('webhook_retry_max = 3\nother.value: 1'), 'webhook_retry_max = 3\nother.value: 1');
});

test('snippetText: a unified diff keeps only added lines (removed and context are the old state)', () => {
  const diff = ['diff --git a/config.yml b/config.yml', '--- a/config.yml', '+++ b/config.yml', '@@ -1,3 +1,3 @@', ' timeout_ms: 500', '-webhook_retry_max: 1', '+webhook_retry_max: 3'].join('\n');
  assert.equal(snippetText(diff), 'webhook_retry_max: 3');
  const v = snippetValues(diff);
  assert.deepEqual(v.get('webhook_retry_max'), { n: 3, unit: null, line: 'webhook_retry_max: 3' });
  assert.equal(v.has('timeout_ms'), false, 'context lines are not part of the change');
  // a bare +/- block without headers is a diff too
  assert.equal(snippetText('-seat_hold_minutes = 10\n+seat_hold_minutes = 3'), 'seat_hold_minutes = 3');
});

test('snippetValues: comments ignored, several keys, JSON, env, quoted numbers', () => {
  const v = snippetValues([
    '# seat_hold_minutes = 99',
    '// pool.size = 0',
    '; ini_style.value = 7',
    '-- sql_style.limit = 8',
    'seat_hold_minutes = 3',
    '{ "queue.max": 40, "hold_ttl": "90" }',
    'WEBHOOK_RETRY_MAX=3',
  ].join('\n'));
  assert.equal(v.get('seat_hold_minutes').n, 3);
  assert.equal(v.get('queue.max').n, 40);
  assert.equal(v.get('hold_ttl').n, 90);
  assert.equal(v.get('webhook_retry_max').n, 3, 'env-style keys are matched case-insensitively');
  for (const k of ['pool.size', 'ini_style.value', 'sql_style.limit']) assert.equal(v.has(k), false, k);
});

test('snippetText: capped, never throws on junk', () => {
  assert.equal(snippetText('x'.repeat(MAX_SNIPPET + 50)).length, MAX_SNIPPET);
  assert.equal(snippetText(undefined), '');
  assert.equal(snippetValues(null).size, 0);
});

test('check-diff through the one engine: "= 3" breaks the guard, "= 2" keeps it; the snippet wins over the description', () => {
  const blocked = checkChange(withSnippet(ctxWith({ description: 'webhook_retry_max = 2\nRollback: flag.' }), 'webhook_retry_max = 3'));
  assert.equal(blocked.verdict, 'blocked');
  assert.equal(blocked.findings[0].id, 'lesson-broken:OPS-11');
  assert.equal(blocked.findings[0].guard.matched, 'webhook_retry_max = 3');
  const kept = checkChange(withSnippet(ctxWith({ description: 'Rollback: flag.' }), '+webhook_retry_max = 2'));
  assert.ok(!kept.findings.some((f) => f.checkId === 'lesson-broken'));
  // empty snippet = the plain check
  const ctx = ctxWith();
  assert.equal(withSnippet(ctx, '   '), ctx);
});

test('check-diff units: "3m" only counts when the guard names a unit', () => {
  const c = pay142();
  c.lessons = [{ incidentKey: 'OPS-11', text: 'Keep holds long — guard: hold_ttl >= 5 min' }];
  assert.equal(checkChange(withSnippet(c, 'hold_ttl = 3m')).findings[0].id, 'lesson-broken:OPS-11');
  assert.ok(!checkChange(withSnippet(c, 'hold_ttl = 6m')).findings.some((f) => f.checkId === 'lesson-broken'));
  const bare = pay142();
  bare.lessons = [{ incidentKey: 'OPS-11', text: 'Keep holds long — guard: hold_ttl >= 5' }];
  assert.ok(!checkChange(withSnippet(bare, 'hold_ttl = 3m')).findings.some((f) => f.checkId === 'lesson-broken'), 'unit on the snippet, none on the guard: not compared');
});
