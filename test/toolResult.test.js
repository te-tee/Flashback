import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkOut, explainOut, findFinding, headline, evaluationOut } from '../src/engine/toolResult.js';

const r = {
  issueKey: 'PAY-62',
  issue: { summary: 'Retry webhooks', status: 'In Progress' },
  map: { area: { name: 'checkout-api' } },
  verdict: 'blocked',
  searched: { issues: 1, incidents: 3, pages: 3, people: 1 },
  findings: [
    { id: 'owner-not-involved', checkId: 'owner-not-involved', level: 'must', title: "checkout-api owner isn't on this change", detail: 'd', evidence: [{ type: 'person', key: 'acc', label: 'Phyo' }], canAcknowledge: false, fix: { label: 'Add Phyo as reviewer' } },
    { id: 'lessons-learned:OPS-12', checkId: 'lessons-learned', level: 'should', title: 'OPS-12 already taught us something', detail: 'd', quotes: ['Be idempotent.'], evidence: [{ type: 'incident', key: 'OPS-12', label: 'Double charge', url: 'u' }], canAcknowledge: true, fix: null },
    { id: 'stale-runbook', checkId: 'stale-runbook', level: 'should', title: 'Runbook out of date', detail: 'd', evidence: [], canAcknowledge: true, acknowledged: { byName: 'A', reason: 'walked it', at: 't' } },
  ],
};

test('tool output: same verdict and headline as the panel, accepted risks carried with who and why', () => {
  const out = checkOut(r);
  assert.equal(out.verdict, 'Blocked');
  assert.equal(out.headline, headline(r));
  assert.equal(out.headline, '1 blocker before this can ship, 1 to review');
  assert.deepEqual(out.findings[2].accepted, { by: 'A', reason: 'walked it', at: 't' });
  assert.equal(out.findings[0].canAcceptRisk, false);
  assert.deepEqual(out.findings[1].evidence, ['incident OPS-12 "Double charge"']);
});

test('tool output: findings resolve by id, number, check id or title words', () => {
  assert.equal(findFinding(r.findings, 'lessons-learned:OPS-12').id, 'lessons-learned:OPS-12');
  assert.equal(findFinding(r.findings, '1').id, 'owner-not-involved');
  assert.equal(findFinding(r.findings, 'stale-runbook').id, 'stale-runbook');
  assert.equal(findFinding(r.findings, 'RUNBOOK').id, 'stale-runbook');
  assert.equal(findFinding(r.findings, 'nope'), null);
  assert.equal(findFinding(r.findings, '9'), null);
});

test('tool output: explaining a must-fix says it cannot be accepted', () => {
  const out = explainOut(r, '1');
  assert.match(out.howToClear, /cannot be accepted/);
  assert.equal(explainOut(r, 'zzz').available.length, 3);
});

test('evaluationOut: quotes the scorecard, labels demo data, says cause only when linked', async () => {
  const { evaluate, acceptedOutcomes } = await import('../src/engine/eval.js');
  const ships = [
    { key: 'PAY-1', verdict: 'care', source: 'reconstructed', checks: ['area-broke-before'], releasedAt: '2026-10-01T00:00:00Z', area: 'refunds',
      ackEntries: [{ kind: 'ack', findingId: 'area-broke-before', title: 'Area broke before', byName: 'Maya', reason: 'small', at: '2026-09-30T00:00:00Z' }],
      areaIncidents: [{ key: 'OPS-14', occurredAt: '2026-10-05T00:00:00Z', causedBy: ['PAY-1'] }] },
    { key: 'PAY-2', verdict: 'ready', source: 'reconstructed', checks: [] },
  ];
  const evaluation = { ...evaluate(ships, [{ incidentKey: 'OPS-14', changeKey: 'PAY-1' }], { synthetic: true, limit: 25 }), outcomes: acceptedOutcomes(ships), outcomeDays: 30 };
  const out = evaluationOut('PAY', { at: 'now', evaluation });
  assert.equal(out.demoData, true);
  assert.deepEqual(out.recall, { caught: 1, total: 1, pct: 100 });
  assert.deepEqual(out.confusionMatrix.flaggedAndCausedIncident, ['PAY-1']);
  assert.equal(out.confusionMatrix.notFlaggedNoIncident, 1);
  assert.deepEqual(out.acceptedRiskOutcomes[0].followedBy, ['OPS-14 4 days after release (caused by this change)']);
  assert.match(out.summary, /demo data/);
  assert.match(evaluationOut('PAY', {}).error, /No scorecard/);
});

test('diffOut: verdict plus what the snippet set and which guards it breaks (R9 check-diff)', async () => {
  const { diffOut } = await import('../src/engine/toolResult.js');
  const { snippetValues } = await import('../src/engine/diff.js');
  const res = {
    ...r,
    findings: [
      { id: 'lesson-broken:INC-47', checkId: 'lesson-broken', instance: 'INC-47', level: 'must', title: 'seat_hold_minutes = 3 breaks the lesson from INC-47 (needs ≥ 5)', detail: 'd', evidence: [], canAcknowledge: false, fix: { label: 'Set seat_hold_minutes to 5' }, guard: { text: 'seat_hold_minutes ≥ 5', matched: 'seat_hold_minutes = 3', actual: '3' } },
      ...r.findings,
    ],
  };
  const out = diffOut(res, snippetValues('+seat_hold_minutes = 3'));
  assert.equal(out.verdict, 'Blocked');
  assert.deepEqual(out.readFromSnippet, [{ key: 'seat_hold_minutes', value: '3', line: 'seat_hold_minutes = 3' }]);
  assert.deepEqual(out.brokenGuards, [{ lessonFrom: 'INC-47', rule: 'seat_hold_minutes ≥ 5', matchedLine: 'seat_hold_minutes = 3', value: '3', fix: 'Set seat_hold_minutes to 5' }]);
  assert.deepEqual(out.findings[0].guard, { rule: 'seat_hold_minutes ≥ 5', matchedLine: 'seat_hold_minutes = 3', value: '3' });
  assert.match(diffOut(r, snippetValues('just prose')).note, /No "key = number" lines/);
});

test('findings: a recent ping is reported as already done, not offered again; waiting-on is explicit', () => {
  const res = { ...r, findings: [{ id: 'unfinished-dependency', checkId: 'unfinished-dependency', level: 'must', title: 'Depends on unfinished work', detail: 'd', evidence: [], canAcknowledge: false, waitsFor: ['TIX-166'], fix: { type: 'ping', label: "Ping TIX-166's assignee", clears: false }, lastFix: { at: '2026-12-11T08:00:00Z', detail: 'Pinged Robin on TIX-166' }, fixCooling: true }] };
  const f = checkOut(res).findings[0];
  assert.equal(f.oneClickFix, null);
  assert.equal(f.alreadyDone, 'Pinged Robin on TIX-166 (2026-12-11)');
  assert.deepEqual(f.waitingOn, ['TIX-166']);
});

test('Rovo and MCP never answer "can it ship?" for a change that already shipped', () => {
  const out = checkOut({ ...r, issue: { ...r.issue, status: 'Done', statusCategory: 'done' }, map: { ...r.map, links: [{ key: 'INC-22', relation: 'causes' }] } });
  assert.equal(out.verdict, 'Shipped');
  assert.equal(out.headline, 'This release caused INC-22. 1 blocker still open');
  assert.match(out.released, /already released/);
  assert.equal(checkOut(r).released, undefined);
});
