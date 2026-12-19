import { test } from 'node:test';
import assert from 'node:assert/strict';
import { basisOf, basisChange, carriedAck, staleSentence } from '../src/engine/basis.js';
import { createWorld, createResolvers } from '../ui/sandbox/world.js';

const f = (evidence, extra = {}) => ({ evidence, ...extra });
const inc = (key, label = 'Outage') => ({ type: 'incident', key, label });

test('basis: sorted evidence keys plus the lessons count', () => {
  assert.deepEqual(basisOf(f([inc('INC-2'), inc('INC-1')])), ['incident:INC-1', 'incident:INC-2']);
  assert.deepEqual(basisOf(f([inc('INC-2')], { instance: 'INC-2', lessonLines: ['a', 'b'] })), ['incident:INC-2', 'lessons:INC-2:2']);
  assert.deepEqual(basisOf(null), []);
});

test('basis: new evidence makes an acceptance stale; less evidence and no recorded basis never do', () => {
  const before = basisOf(f([inc('INC-1')]));
  assert.deepEqual(basisChange(before, f([inc('INC-1'), inc('INC-9', 'Queue crashed')])), { added: ['INC-9 "Queue crashed"'] });
  assert.equal(basisChange(before, f([inc('INC-1')])), null);
  assert.equal(basisChange(basisOf(f([inc('INC-1'), inc('INC-2')])), f([inc('INC-1')])), null, 'shrinking evidence keeps it');
  assert.equal(basisChange(undefined, f([inc('INC-9')])), null, 'older acceptances keep counting');
  // more lessons is new; fewer is not
  const one = basisOf(f([inc('INC-2')], { instance: 'INC-2', lessonLines: ['a'] }));
  assert.deepEqual(basisChange(one, f([inc('INC-2')], { instance: 'INC-2', lessonLines: ['a', 'b'] })).added, ['2 lessons written for INC-2']);
  assert.equal(basisChange(basisOf(f([inc('INC-2')], { instance: 'INC-2', lessonLines: ['a', 'b'] })), f([inc('INC-2')], { instance: 'INC-2', lessonLines: ['a'] })), null);
});

test('basis: an acceptance of a finding that is gone carries to the finding on the same incident, as stale', () => {
  const acks = { 'area-broke-before': { byName: 'Robin', at: '2026-12-01T10:00:00Z', reason: 'mail provider', basis: ['incident:INC-21'] } };
  const now = f([inc('INC-21')], { instance: 'INC-21', lessonLines: ['Page on-call'] });
  assert.equal(carriedAck(now, acks, new Set(['lessons-learned:INC-21'])).byName, 'Robin');
  assert.equal(carriedAck(now, acks, new Set(['area-broke-before'])), null, 'still firing: it is matched there');
  assert.equal(carriedAck(f([inc('INC-5')]), acks, new Set()), null, 'other incidents do not carry');
  assert.match(staleSentence({ byName: 'Robin', at: '2026-12-01T10:00:00Z', added: ['the lesson written for INC-21'] }), /Robin accepted this on 2026-12-01\. New since then: the lesson written for INC-21\. The acceptance no longer counts/);
});

test('sandbox R47: accept INC-21 on TIX-61, then write its lessons: the acceptance stays on record but stops counting', () => {
  const r = createResolvers(createWorld(Date.parse('2026-12-03T10:00:00Z')));
  const first = r.getCheck({ issueKey: 'TIX-61' });
  const abb = first.findings.find((x) => x.checkId === 'area-broke-before');
  assert.ok(abb?.canAcknowledge, 'the hero has an acceptable "area broke before" finding');
  const acked = r.acknowledgeFinding({ issueKey: 'TIX-61', findingId: abb.id, reason: 'The email delay was the mail provider' });
  assert.ok(acked.acceptedRisks.some((x) => x.id === abb.id));
  const incKey = abb.evidence.find((e) => e.type === 'incident').key;
  r.saveLessons({ issueKey: incKey, items: ['Confirmation emails must page on-call when the send queue is older than 5 minutes.'] });
  const after = r.getCheck({ issueKey: 'TIX-61' });
  assert.equal(after.acceptedRisks.some((x) => x.id === abb.id), false);
  const carried = after.findings.find((x) => x.staleAck);
  assert.ok(carried, 'the new lessons finding shows the old acceptance');
  assert.equal(carried.acknowledged, null);
  assert.match(carried.staleAck.sentence, /You \(sandbox\) accepted this on .* New since then: the lesson written for INC-21\. The acceptance/);
});
