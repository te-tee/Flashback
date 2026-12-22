import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isChangeRequest, workKeys, changeRequestView } from '../src/engine/changeRequest.js';

test('JSM change types count as change requests, ordinary work does not', () => {
  for (const t of ['Change', 'Normal change', 'Emergency Change', 'Standard change']) assert.ok(isChangeRequest({ issueType: t }), t);
  assert.ok(isChangeRequest({ issueType: 'Task', labels: ['change-request'] }));
  assert.ok(!isChangeRequest({ issueType: 'Task' }));
  assert.ok(!isChangeRequest({ issueType: 'Changelog entry' }));
});

test('the work behind a change request is its linked issues, minus cause links and itself', () => {
  const links = [{ key: 'TIX-61', relation: 'relates to' }, { key: 'INC-9', relation: 'is caused by' }, { key: 'TIX-61', relation: 'implements' }, { key: 'CHG-1', relation: 'relates to' }];
  assert.deepEqual(workKeys(links, 'CHG-1'), ['TIX-61']);
});

test('a change request is blocked when any work item is, and says so first', () => {
  const r = (key, verdict, findings = []) => ({ issueKey: key, verdict, issue: { summary: key }, map: { area: { name: 'booking' } }, findings, acceptedRisks: findings.filter((f) => f.acknowledged) });
  const v = changeRequestView({ key: 'CHG-12', results: [r('TIX-62', 'ready'), r('TIX-61', 'blocked', [{ title: 'Breaks the INC-19 lesson', level: 'must' }])] });
  assert.equal(v.verdict, 'blocked');
  assert.equal(v.headline, 'Hold: 1 of 2 changes is blocked. TIX-61: Breaks the INC-19 lesson.');
  assert.match(v.alongside, /Jira Service Management scores this change request/);
  assert.equal(changeRequestView({ key: 'CHG-1', results: [] }).empty, true);
});

test('work that already shipped is listed, not counted: nothing is left to approve on it', () => {
  const r = (key, verdict, done, links = []) => ({ issueKey: key, verdict, issue: { summary: key, status: done ? 'Done' : 'In Progress', statusCategory: done ? 'done' : 'indeterminate' }, map: { area: { name: 'booking' }, links }, findings: verdict === 'blocked' ? [{ title: 'Breaks a lesson', level: 'must' }] : [], acceptedRisks: [] });
  const v = changeRequestView({ key: 'CHG-12', results: [r('TIX-61', 'blocked', true, [{ key: 'INC-22', relation: 'causes' }]), r('TIX-62', 'ready', false)] });
  assert.equal(v.verdict, 'ready');
  assert.equal(v.counts.changes, 1);
  assert.deepEqual(v.shipped.map((s) => [s.key, s.text]), [['TIX-61', 'This release caused INC-22. 1 blocker still open']]);
  const all = changeRequestView({ key: 'CHG-12', results: [r('TIX-61', 'care', true)] });
  assert.equal(all.verdict, 'shipped');
  assert.equal(all.empty, false);
  assert.equal(all.headline, 'Nothing left to approve: the linked change has shipped.');
});
