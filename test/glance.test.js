import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loopGaps, lozengeFromRecord, needsVerdictWrite, uncausedIncidents, verdictLozenge, verdictRecord } from '../src/engine/glance.js';
import { createWorld, createResolvers } from '../ui/sandbox/world.js';

// R19: verdict glance, JQL verdict property, admin cause suggestions, loop gaps.

const f = (level, acknowledged = null) => ({ level, acknowledged });
const res = (verdict, findings, extra = {}) => ({ verdict, findings, rules: 'c5d10c25', ...extra });

test('glance lozenge: wording and Jira appearance per verdict; nothing for incidents or changes without an area', () => {
  assert.deepEqual(verdictLozenge(res('blocked', [f('must'), f('must'), f('should'), f('must', { by: 'x' })])), { type: 'lozenge', value: { label: 'Blocked · 2 blockers', type: 'removed' } });
  assert.deepEqual(verdictLozenge(res('care', [f('should'), f('should'), f('should', { by: 'x' })])), { type: 'lozenge', value: { label: 'Ship with care · 2 to review', type: 'moved' } });
  assert.deepEqual(verdictLozenge(res('ready', [])), { type: 'lozenge', value: { label: 'Ready', type: 'success' } });
  assert.equal(verdictLozenge({ incident: true, verdict: 'ready', findings: [] }), null);
  assert.equal(verdictLozenge({ noArea: true, verdict: 'ready', findings: [] }), null);
  // the collapsed glance reads the stored record
  assert.equal(lozengeFromRecord({ verdict: 'blocked', must: 2 }).value.label, 'Blocked · 2 blockers');
  assert.equal(lozengeFromRecord({ verdict: 'care', must: 0 }).value.label, 'Ship with care');
  assert.equal(lozengeFromRecord(null), null);
  assert.equal(lozengeFromRecord({ verdict: 'weird' }), null);
});

test('verdict property: lower-case word for JQL, written only when verdict, must-fix count or rules change', () => {
  const a = verdictRecord(res('blocked', [f('must')]), '2026-12-18T10:00:00Z');
  assert.deepEqual(a, { verdict: 'blocked', must: 1, at: '2026-12-18T10:00:00Z', rules: 'c5d10c25' });
  assert.equal(needsVerdictWrite(null, a), true);
  assert.equal(needsVerdictWrite(a, { ...a, at: '2026-12-19T10:00:00Z' }), false, 'a re-check alone never writes');
  assert.equal(needsVerdictWrite(a, { ...a, must: 2 }), true);
  assert.equal(needsVerdictWrite(a, { ...a, verdict: 'care' }), true);
  assert.equal(needsVerdictWrite(a, { ...a, rules: 'ffffffff' }), true);
  assert.equal(needsVerdictWrite(a, null), false);
  assert.equal(verdictRecord({ incident: true, verdict: 'ready' }), null);
});

test('admin suggestions: resolved incidents with no cause link, newest first, capped', () => {
  const inc = (key, day, extra = {}) => ({ key, resolved: true, occurredAt: `2026-12-${String(day).padStart(2, '0')}T00:00:00Z`, linkedCauses: [], ...extra });
  const picked = uncausedIncidents([inc('I-1', 1), inc('I-2', 5, { linkedCauses: ['T-1'] }), inc('I-3', 9), inc('I-4', 3, { resolved: false }), inc('I-5', 7)], 2);
  assert.deepEqual(picked.map((i) => i.key), ['I-3', 'I-5']);
});

test('loop gaps: incidents with no cause link, no lessons, and lessons with no guard', () => {
  const timeline = {
    events: [
      { type: 'incident', key: 'I-1', summary: 'a', area: 'x', causedBy: 'T-1' },
      { type: 'incident', key: 'I-2', summary: 'b', area: 'x', causedBy: null },
      { type: 'incident', key: 'I-3', summary: 'c', area: 'y', causedBy: null },
      { type: 'ship', key: 'T-1' },
    ],
    knowledge: {
      x: { lessons: [{ incidentKey: 'I-1', text: 'Keep it ≥ 5 — guard: k_v >= 5', guard: true }, { incidentKey: 'I-1', text: 'Load-test first' }, { incidentKey: 'I-2', text: 'Page on-call', guard: false }] },
    },
  };
  const g = loopGaps(timeline);
  assert.deepEqual(g.noCause.map((x) => x.key), ['I-2', 'I-3']);
  assert.deepEqual(g.noLessons.map((x) => x.key), ['I-3']);
  assert.deepEqual(g.noGuard, [{ key: 'I-1', text: 'Load-test first' }, { key: 'I-2', text: 'Page on-call' }]);
  assert.equal(g.text, '2 incidents with no cause link · 1 incident with no lessons · 2 lessons with no guard');
  assert.match(loopGaps({ events: [] }).text, /^No gaps/);
});

test('sandbox R19: the verdict property follows the verdict and is not rewritten by a plain re-check', () => {
  const world = createWorld(Date.parse('2026-12-03T10:00:00Z'));
  const r = createResolvers(world);
  r.getCheck({ issueKey: 'TIX-61' });
  const first = world.issues.get('TIX-61').verdictProp;
  assert.equal(first.verdict, 'blocked');
  assert.equal(first.must, 2);
  r.getCheck({ issueKey: 'TIX-61' });
  assert.equal(world.issues.get('TIX-61').verdictProp, first, 'same object: nothing written');
  r.fixFinding({ issueKey: 'TIX-61', findingId: 'owner-not-involved' });
  r.fixFinding({ issueKey: 'TIX-61', findingId: 'lesson-broken:INC-19' });
  assert.deepEqual([world.issues.get('TIX-61').verdictProp.verdict, world.issues.get('TIX-61').verdictProp.must], ['care', 0]);
  // the Loop's gaps on the demo history
  const g = loopGaps(r.radarReplay().timeline);
  assert.ok(g.noLessons.some((x) => x.key === 'INC-21'), 'the incident nobody wrote lessons for');
  assert.ok(g.noGuard.length > 0);
});

test('a released change reads Shipped, so flashbackVerdict = blocked lists only work that can still be stopped', () => {
  const done = { ...res('blocked', [f('must')]), issue: { status: 'Done', statusCategory: 'done' } };
  assert.deepEqual(verdictLozenge(done), { type: 'lozenge', value: { label: 'Shipped', type: 'default' } });
  assert.equal(verdictLozenge({ changeRequest: {}, verdict: 'shipped', findings: [] }).value.label, 'Shipped'); // all its work is out
  const rec = verdictRecord(done, 't');
  assert.deepEqual([rec.verdict, rec.must], ['shipped', 0]);
  assert.equal(lozengeFromRecord(rec).value.label, 'Shipped');
  assert.equal(needsVerdictWrite({ verdict: 'blocked', must: 1, rules: rec.rules }, rec), true);
});
