import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signoffView, signoffStorage, signoffTitle, trackRecord, riskOutcome } from '../src/engine/signoff.js';

const NOW = Date.parse('2026-12-19T12:00:00Z');
const res = (key, verdict, findings = [], area = 'booking') => ({ issueKey: key, verdict, issue: { summary: `${key} summary` }, map: { area: { name: area } }, findings, acceptedRisks: findings.filter((f) => f.acknowledged) });
const must = (title) => ({ title, level: 'must' });
const review = (title) => ({ title, level: 'should' });
const accepted = (title, plan) => ({ title, level: 'should', acknowledged: { byName: 'Robin', at: '2026-12-18T10:00:00Z', reason: 'r', plan } });

test('a blocked change holds the release and names the blocker', () => {
  const v = signoffView({ projectKey: 'TIX', results: [res('TIX-2', 'ready'), res('TIX-1', 'blocked', [must('Depends on unfinished work')])], now: NOW });
  assert.equal(v.decision, 'hold');
  assert.equal(v.headline, 'Hold: 1 of 2 changes is blocked. TIX-1: Depends on unfinished work.');
  assert.equal(v.changes[0].key, 'TIX-1', 'riskiest first');
});

test('accepted risks with plans read as a go with named owners', () => {
  const v = signoffView({ projectKey: 'TIX', results: [res('TIX-1', 'care', [accepted('INC-17 lesson', 'Alert fires, roll back'), review('Runbook out of date')])], now: NOW });
  assert.equal(v.decision, 'go-with-risks');
  assert.equal(v.headline, 'Go, with 1 accepted risk, each with a named owner and a signed plan; 1 change still has items to review.');
  assert.equal(v.risks[0].plan, 'Alert fires, roll back');
});

test('a risk without a plan is called out', () => {
  const v = signoffView({ projectKey: 'TIX', results: [res('TIX-1', 'care', [accepted('x', null)])], now: NOW });
  assert.match(v.headline, /1 without a signed plan/);
});

test('nothing open is a plain go', () => {
  assert.equal(signoffView({ projectKey: 'TIX', results: [res('TIX-1', 'ready')], now: NOW }).headline, 'Go: 1 change, nothing open.');
});

test('the track record counts outcomes per area and warns when most accepted risks went wrong', () => {
  const ack = (k, at, followedBy, area = 'booking') => ({ kind: 'ack', issueKey: k, findingId: 'f', at, outcome: { releasedAt: at, area, followedBy } });
  const ledger = [
    ack('TIX-1', '2026-10-01T00:00:00Z', [{ key: 'INC-1', causedByThisChange: true }]),
    ack('TIX-2', '2026-10-05T00:00:00Z', [{ key: 'INC-2', causedByThisChange: false }]),
    ack('TIX-3', '2026-09-01T00:00:00Z', []),
    ack('TIX-4', '2026-12-15T00:00:00Z', []),
    { kind: 'plan-review', issueKey: 'TIX-1', findingId: 'f', result: 'failed', at: '2026-10-02T00:00:00Z' },
    ack('TIX-9', '2026-10-01T00:00:00Z', [], 'payments'),
  ];
  const [t] = trackRecord(ledger, ['booking'], NOW);
  assert.deepEqual([t.accepted, t.bit, t.nearby, t.held, t.watching], [4, 1, 1, 1, 1]);
  assert.equal(t.sentence, 'In booking, 4 risks were accepted before: 1 bit back, 1 had an incident nearby, 1 held up, 1 still in the 30-day window.');
  assert.equal(t.warn, true);
  assert.equal(t.plans, '1 signed plan tested by a real incident: 1 did not work');
  assert.equal(riskOutcome({ outcome: null }), 'not-shipped');
});

test('the Confluence page escapes everything and never ranks people', () => {
  const v = signoffView({ projectKey: 'TIX', results: [res('TIX-1', 'care', [accepted('<script>', 'a & b')])], now: NOW });
  const body = signoffStorage(v, { byName: 'Robin <x>', at: '2026-12-19T12:00:00Z' });
  assert.ok(!body.includes('<script>'));
  assert.match(body, /&lt;script&gt;/);
  assert.match(body, /a &amp; b/);
  assert.match(body, /never per person/);
  assert.equal(signoffTitle(v, '2026-12-19T12:00:00Z'), 'Release sign-off: TIX, all open changes, 2026-12-19');
});
