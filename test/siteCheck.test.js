import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SITE_CHECKS, judge, summarise } from '../src/engine/siteCheck.js';

test('site check: every check has a verdict for good and bad probes', () => {
  assert.equal(judge('demo', { done: true, heroKey: 'TIX-61' }).status, 'pass');
  assert.equal(judge('demo', {}).status, 'fail');
  assert.equal(judge('verdict', { verdict: 'blocked', lessonBroken: true, key: 'TIX-61', headline: 'x' }).status, 'pass');
  assert.equal(judge('verdict', { verdict: 'care', key: 'TIX-61' }).status, 'warn');
  assert.equal(judge('signing', { keySet: false }).status, 'warn');
  assert.equal(judge('signing', { keySet: true, tampered: 1 }).status, 'fail');
  assert.equal(judge('signing', { keySet: true, tampered: 0, entries: 3, key: 'TIX-59' }).status, 'pass');
  assert.equal(judge('search', { found: false }).status, 'warn');
  assert.equal(judge('replay', { caught: 4, total: 5 }).detail, 'Warned before 4 of 5 incidents a release caused.');
  assert.equal(judge('change-request', {}).status, 'skip');
  assert.equal(judge('ai', { available: false }).status, 'skip');
  assert.equal(judge('ci', { on: true, projects: ['TIX'] }).status, 'pass');
  assert.equal(judge('pages', {}, new Error('403')).status, 'fail');
  for (const c of SITE_CHECKS) assert.ok(judge(c.id, {}).name === c.name);
});

test('site check: optional skips do not count against the total', () => {
  const rows = [judge('demo', { done: true, heroKey: 'TIX-61' }), judge('ai', { available: false }), judge('search', { found: false })];
  const s = summarise(rows);
  assert.equal(s.passed, 1);
  assert.equal(s.of, 2);
  assert.equal(s.ok, true);
  assert.equal(s.line, '1 of 2 passed, 1 to look at (1 optional skipped).');
});
