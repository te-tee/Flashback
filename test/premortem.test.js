import { test } from 'node:test';
import assert from 'node:assert/strict';
import { premortem, premortemPlan, premortemReason, premortemText, lastPlans, PREMORTEM_PLAN_MAX } from '../src/engine/premortem.js';

const NOW = '2026-12-11T00:00:00.000Z';
const INCIDENTS = [{ key: 'INC-19', summary: 'Same seat sold to two fans: 312 duplicate tickets', occurredAt: '2026-11-17T00:00:00.000Z' }];
const lessonFinding = {
  title: 'INC-19 already taught us something about booking',
  evidence: [{ type: 'incident', key: 'INC-19', label: 'Same seat sold to two fans' }, { type: 'page', key: 'p1', label: 'Postmortem' }],
  quotes: ['Re-check the seat hold is still unpaid before putting the seat back on sale.'],
};

test('premortem: the on-screen prompt names the incident only, never repeats its summary', () => {
  const p = premortem(lessonFinding, INCIDENTS, 'booking', NOW);
  assert.equal(p.prompt, 'Assume this ships and INC-19 happens again in booking.');
  assert.doesNotMatch(p.prompt, /seat/i);
  assert.equal(p.incidentKey, 'INC-19');
});

test('premortem: the record keeps what broke and the lesson, so it stands on its own', () => {
  const t = premortemText(premortem(lessonFinding, INCIDENTS, 'booking', NOW));
  assert.match(t, /Last time: INC-19, 24 days ago — Same seat sold to two fans: 312 duplicate tickets/);
  assert.match(t, /Lesson at stake: “Re-check the seat hold/);
});

test('premortem: no lesson → record says none written; no area → prompt without "in"', () => {
  const p = premortem({ title: 'x', evidence: [{ type: 'incident', key: 'INC-99', label: 'Checkout down' }] }, [], null, NOW);
  assert.equal(p.prompt, 'Assume this ships and INC-99 happens again.');
  assert.equal(p.whatBroke, 'INC-99 — Checkout down');
  assert.match(premortemText(p), /Lesson at stake: none written/);
});

test('premortem: no incident evidence → null (no card)', () => {
  assert.equal(premortem({ title: 'Runbook stale', evidence: [{ type: 'page', key: 'p', label: 'Runbook' }] }, INCIDENTS, 'booking', NOW), null);
  assert.equal(premortem({ title: 'No rollback plan', evidence: [] }, INCIDENTS, 'booking', NOW), null);
  assert.equal(premortemText(null), null);
});

test('premortemPlan: one answer, trimmed, capped; reason names the incident and stays under 500', () => {
  assert.match(premortemPlan('  ok ').error, /plan/);
  const ok = premortemPlan('  Queue-lag alert over 5 min → switch to the backup sender ');
  assert.equal(ok.error, null);
  assert.equal(premortemReason({ incidentKey: 'INC-21', text: ok.text }), 'Plan if INC-21 happens again: Queue-lag alert over 5 min → switch to the backup sender');
  const long = premortemPlan('x'.repeat(900));
  assert.equal(long.text.length, PREMORTEM_PLAN_MAX);
  assert.ok(premortemReason({ incidentKey: 'INC-1234', text: long.text }).length <= 500);
});

test('lastPlans: newest plan per incident, ignores records without a plan', () => {
  const m = lastPlans([
    { planFor: 'INC-21', plan: 'old plan', byName: 'Maya', at: '2026-11-01T00:00:00Z', issueKey: 'TIX-1' },
    { planFor: 'INC-21', plan: 'new plan', byName: 'Robin', at: '2026-12-01T00:00:00Z', issueKey: 'TIX-2' },
    { planFor: 'INC-19', plan: 'seat plan', byName: 'Maya', at: '2026-11-15T00:00:00Z', issueKey: 'TIX-3' },
    { reason: 'no plan here', at: '2026-12-05T00:00:00Z' },
    null,
  ]);
  assert.deepEqual(m.get('INC-21'), { text: 'new plan', byName: 'Robin', at: '2026-12-01T00:00:00Z', issueKey: 'TIX-2' });
  assert.equal(m.get('INC-19').text, 'seat plan');
  assert.equal(m.size, 2);
  assert.equal(lastPlans(undefined).size, 0);
});
