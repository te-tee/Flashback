import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkChange } from '../src/engine/checkChange.js';
import { guardDryRun, dryRunText, dryRunResults, guardedLines } from '../src/engine/guards.js';
import { areaMatch, hiddenCount, hiddenText, MATCH } from '../src/engine/evidence.js';
import { checkOut } from '../src/engine/toolResult.js';
import { pay142, NOW } from './fixtures.js';

// R17: lesson-writer dry-run, evidence words, hidden evidence.

const daysAgo = (d) => new Date(new Date(NOW) - d * 864e5).toISOString();
const ch = (key, description, extra = {}) => ({ key, summary: `Change ${key}`, description, labels: [], subtasks: [], ...extra });
const LINE = 'Retries must be idempotent — guard: webhook_retry_max <= 2';
const changes = [
  ch('PAY-97', 'webhook_retry_max = 5'), // caused OPS-11 — the lesson's own source incident
  ch('PAY-61', 'webhook_retry_max = 4'), // caused OPS-9
  ch('PAY-70', 'webhook_retry_max = 3'), // flagged, no incident
  ch('PAY-71', 'webhook_retry_max = 2'), // keeps the guard
  ch('PAY-72', 'no setting here'), // out of scope
  ch('PAY-70', 'webhook_retry_max = 9'), // duplicate key ignored
];
const incidents = [
  { key: 'OPS-11', causedBy: ['PAY-97'] },
  { key: 'OPS-9', causedBy: ['PAY-61'] },
];

test('dry-run: flags changes that break the guard, counts those that caused an incident, holds out the source incident', () => {
  const r = guardDryRun(LINE, { changes, incidents, sourceIncident: 'OPS-11' });
  assert.equal(r.guard, 'webhook_retry_max ≤ 2');
  assert.deepEqual(r.heldOut, ['PAY-97']);
  assert.equal(r.checked, 4); // PAY-61, 70, 71, 72
  assert.deepEqual(r.flagged.map((f) => [f.key, f.caused]), [['PAY-61', ['OPS-9']], ['PAY-70', []]]);
  assert.equal(r.flagged[0].matched, 'webhook_retry_max = 4');
  assert.equal(r.caught, 1);
  assert.equal(
    dryRunText(r, { area: 'checkout-api', sourceIncident: 'OPS-11' }),
    'This guard would have flagged 2 of the 4 past changes in checkout-api; 1 of them caused an incident. Not counting PAY-97, the change behind OPS-11 this lesson came from.',
  );
});

test('dry-run: a change that also caused another incident is kept (only the source incident is held out)', () => {
  const r = guardDryRun(LINE, { changes, incidents: [...incidents, { key: 'OPS-30', causedBy: ['PAY-97'] }], sourceIncident: 'OPS-11' });
  assert.deepEqual(r.heldOut, []);
  assert.deepEqual(r.flagged.find((f) => f.key === 'PAY-97').caused, ['OPS-30']);
  // without a source incident nothing is held out
  assert.deepEqual(guardDryRun(LINE, { changes, incidents }).heldOut, []);
});

test('dry-run: subtask/label guards only bind changes that set a touched key (as the live check)', () => {
  const line = 'Load-test first — guard: needs label load-tested — touches: webhook_retry_max';
  const r = guardDryRun(line, { changes: [ch('A-1', 'webhook_retry_max = 2'), ch('A-2', 'nothing'), ch('A-3', 'webhook_retry_max = 1', { labels: ['load-tested'] })] });
  assert.deepEqual(r.flagged.map((f) => f.key), ['A-1']);
  assert.equal(r.checked, 3);
});

test('dry-run wording: none, all, nothing to try, no guard', () => {
  assert.equal(guardDryRun('No guard here', { changes }), null);
  assert.equal(dryRunText(guardDryRun(LINE, { changes: [ch('X-1', 'webhook_retry_max = 1')] }), { area: 'a' }), 'This guard would not have flagged any of the 1 past change in a.');
  assert.equal(dryRunText(guardDryRun(LINE, { changes: [] }), { area: 'a' }), 'No past changes in a to try this guard on yet.');
  const all = guardDryRun(LINE, { changes: [ch('X-1', 'webhook_retry_max = 3'), ch('X-2', 'webhook_retry_max = 4')], incidents: [{ key: 'I-1', causedBy: ['X-1', 'X-2'] }] });
  assert.match(dryRunText(all, { area: 'a' }), /flagged 2 of the 2 past changes in a; all of them caused an incident\.$/);
  const none = guardDryRun(LINE, { changes: [ch('X-1', 'webhook_retry_max = 3')] });
  assert.match(dryRunText(none, { area: 'a' }), /; none of them caused an incident\.$/);
});

test('dry-run lines: only guarded (or broken-guard) lines, at most 6; a broken guard comes back as its error', () => {
  const lines = ['plain lesson', LINE, 'x — guard: nope', ...Array(8).fill(0).map((_, i) => `l${i} — guard: k_${i} >= 1`)];
  const picked = guardedLines(lines);
  assert.equal(picked.length, 6);
  assert.equal(picked[0], LINE);
  const out = dryRunResults(picked.slice(0, 2), { changes, incidents, sourceIncident: 'OPS-11', area: 'checkout-api' });
  assert.match(out[0].text, /^This guard would have flagged 2/);
  assert.match(out[1].guardError, /Not a guard Flashback can check/);
});

test('evidence words: each check says how it matched', () => {
  const by = (r, id) => r.findings.find((f) => f.checkId === id)?.matchedBy;
  // guard broken → exact guard; lessons via component; owner; runbook by label
  const guarded = pay142({ issue: { description: 'webhook_retry_max = 3\nRollback: flag.' } });
  guarded.lessons = [{ incidentKey: 'OPS-11', text: LINE, pageId: '200', pageTitle: 'Postmortem: OPS-11' }];
  let r = checkChange(guarded);
  assert.equal(by(r, 'lesson-broken'), MATCH.guard);
  assert.equal(by(r, 'owner-not-involved'), 'component lead');
  assert.equal(by(r, 'stale-runbook'), 'same area label');
  r = checkChange(pay142());
  assert.equal(by(r, 'lessons-learned'), 'same component');
  // a lesson whose touches key the change sets, without a guard on it → same setting
  const touched = pay142({ issue: { description: 'webhook_retry_max = 3\nRollback: flag.' } });
  touched.lessons = [{ incidentKey: 'OPS-11', text: 'Retries must be idempotent — touches: webhook_retry_max', pageId: '200', pageTitle: 'Postmortem: OPS-11' }];
  assert.equal(by(checkChange(touched), 'lessons-learned'), 'same setting');
  // area from a label / mapping
  const label = pay142({ incidents: [{ key: 'OPS-15', summary: 'Refund timeout', serious: true, resolved: true, occurredAt: daysAgo(10) }] });
  label.area = { ...label.area, source: 'label', lead: null };
  assert.equal(by(checkChange(label), 'area-broke-before'), 'same area label');
  assert.equal(areaMatch({ source: 'mapping' }), 'same project');
  // active fire: linked as caused by this change → cause link, else the area word
  const fire = [{ key: 'OPS-20', summary: 'Checkout 500s', serious: true, resolved: false, occurredAt: NOW }];
  assert.equal(by(checkChange(pay142({ incidents: fire })), 'active-fire'), 'same component');
  const caused = pay142({ incidents: fire, issue: { statusCategory: 'done', links: [{ key: 'OPS-20', relation: 'causes', statusCategory: 'new' }] } });
  assert.equal(by(checkChange(caused), 'active-fire'), MATCH.cause);
  const dep = pay142({ issue: { links: [{ key: 'PAY-140', summary: 'x', relation: 'is blocked by', status: 'In Progress', statusCategory: 'indeterminate' }] } });
  assert.equal(by(checkChange(dep), 'unfinished-dependency'), MATCH.link);
});

test('hidden evidence: a count of keys the app sees and the viewer does not, never the keys', () => {
  assert.equal(hiddenCount(['OPS-1', 'OPS-2', 'OPS-3'], ['OPS-1', 'OPS-3']), 1);
  assert.equal(hiddenCount(['OPS-1'], ['OPS-1']), 0); // full permission
  assert.equal(hiddenCount(['OPS-1', 'OPS-1', 'OPS-2'], []), 2);
  assert.equal(hiddenText(0), '');
  assert.equal(hiddenText(1), "1 more incident in this area you can't open");
  assert.equal(hiddenText(3), "3 more incidents in this area you can't open");
});

test('Rovo/MCP get the same fields: matchedBy per finding, hidden count + sentence', () => {
  const r = checkChange(pay142());
  const out = checkOut({ issueKey: 'PAY-142', issue: {}, ...r, map: { area: { name: 'checkout-api' }, hidden: 2 } });
  assert.equal(out.hiddenIncidents, 2);
  assert.equal(out.hiddenNote, "2 more incidents in this area you can't open");
  assert.ok(out.findings.every((f) => f.matchedBy === r.findings.find((x) => x.title === f.title).matchedBy));
  const none = checkOut({ issueKey: 'PAY-142', issue: {}, ...r, map: { area: { name: 'checkout-api' }, hidden: 0 } });
  assert.equal(none.hiddenIncidents, undefined);
});
