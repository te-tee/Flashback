import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planReviewEntry, planReviewsOf, planTally, plansToReview, PLAN_RESULTS } from '../src/engine/planReview.js';

const ack = { kind: 'ack', findingId: 'lessons-learned:INC-17', title: 'INC-17 already taught us something about booking', plan: 'Seat-map error alert fires, roll back', planFor: 'INC-17', byName: 'Robin', at: '2026-12-10T10:00:00Z' };

test('a plan review is a signed-ready ledger entry for the causing change', () => {
  const e = planReviewEntry({ incidentKey: 'INC-22', changeKey: 'TIX-61', findingId: ack.findingId, result: 'failed', note: '  The alert never fired.  ', causedBy: ['TIX-61'], acks: [ack] });
  assert.equal(e.kind, 'plan-review');
  assert.equal(e.result, 'failed');
  assert.equal(e.note, 'The alert never fired.');
  assert.equal(e.plan, ack.plan);
  assert.match(e.title, /^Plan did not work: “INC-17 already taught us/);
});

test('a plan can only be reviewed from an incident it caused, on a record that has a plan', () => {
  const base = { incidentKey: 'INC-22', changeKey: 'TIX-61', findingId: ack.findingId, result: 'worked', acks: [ack] };
  assert.throws(() => planReviewEntry({ ...base, causedBy: [] }), /not linked as a cause/);
  assert.throws(() => planReviewEntry({ ...base, causedBy: ['TIX-61'], result: 'maybe' }), /Choose whether/);
  assert.throws(() => planReviewEntry({ ...base, causedBy: ['TIX-61'], acks: [{ ...ack, plan: null }] }), /no signed plan/);
  assert.throws(() => planReviewEntry({ ...base, causedBy: ['TIX-61'], acks: [{ ...ack, integrity: 'tampered' }] }), /no signed plan/);
  assert.throws(() => planReviewEntry({ ...base, incidentKey: 'inc 22', causedBy: ['TIX-61'] }), /issue keys/);
});

test('the newest review per decision record wins, tampered ones are ignored', () => {
  const m = planReviewsOf([
    ack,
    { kind: 'plan-review', findingId: ack.findingId, result: 'worked', at: '2026-12-20T10:00:00Z' },
    { kind: 'plan-review', findingId: ack.findingId, result: 'partly', at: '2026-12-21T10:00:00Z' },
    { kind: 'plan-review', findingId: ack.findingId, result: 'failed', at: '2026-12-22T10:00:00Z', integrity: 'tampered' },
  ]);
  assert.equal(m.get(ack.findingId).result, 'partly');
});

test('plansToReview lists accepted risks that carried a plan, with their review', () => {
  const list = plansToReview([ack, { kind: 'ack', findingId: 'stale-runbook', title: 'x', reason: 'no plan' }, { kind: 'plan-review', findingId: ack.findingId, result: 'worked', at: '2026-12-20T10:00:00Z', byName: 'You' }]);
  assert.equal(list.length, 1);
  assert.equal(list[0].review.result, 'worked');
});

test('the tally grades plans, never people, and says nothing when nothing was tested', () => {
  assert.equal(planTally([]).text, null);
  const t = planTally([{ result: 'worked' }, { result: 'failed' }, { result: 'failed' }]);
  assert.equal(t.tested, 3);
  assert.equal(t.text, '3 signed plans tested by a real incident: 1 worked, 2 did not work');
  assert.ok(Object.values(PLAN_RESULTS).every((r) => !/\b(you|he|she|they)\b/i.test(r.label)));
});
