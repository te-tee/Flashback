import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, createResolvers, biteFor, runCheck } from '../ui/sandbox/world.js';

// R23: the demo's incident follows the risk that was accepted, never the one that was fixed.
const T0 = Date.parse('2026-12-03T10:00:00Z');

function shipWith(acceptId) {
  const world = createWorld(T0);
  const r = createResolvers(world);
  for (let i = 0; i < 3; i++) {
    const must = r.getCheck({ issueKey: 'TIX-61' }).findings.find((f) => f.level === 'must' && f.fix);
    if (must) r.fixFinding({ issueKey: 'TIX-61', findingId: must.id });
  }
  r.acknowledgeFinding({ issueKey: 'TIX-61', findingId: acceptId, reason: 'No time before Friday.' });
  r.markReleased({ issueKey: 'TIX-61' });
  const { key } = r.simulateIncident({ fromKey: 'TIX-61' });
  return { world, r, key, inc: world.issues.get(key) };
}

test('story: accepting the INC-17 load-test lesson makes the on-sale incident a load failure, not the fixed seat hold', () => {
  const { inc } = shipWith('lessons-learned:INC-17');
  assert.match(inc.summary, /load/);
  assert.doesNotMatch(inc.summary, /sold twice/);
  assert.match(inc.description, /INC-17/);
});

test('story: each kind of accepted risk gets its own bite', () => {
  assert.match(shipWith('area-broke-before').inc.summary, /emails delayed/);
  assert.match(shipWith('stale-runbook').inc.summary, /runbook/);
});

test('story: the bite names what was accepted, and the bitten change is the top suspect', () => {
  const { r, key } = shipWith('lessons-learned:INC-17');
  const top = r.getCheck({ issueKey: key }).suspects.list[0];
  assert.equal(top.key, 'TIX-61');
  assert.ok(top.badges.includes('risk accepted'));
});

test('story: biteFor with nothing accepted is a neutral booking failure', () => {
  const world = createWorld(T0);
  assert.match(biteFor(world, 'TIX-61').summary, /Booking failed/);
});

test('story: the hero change never gains review items when its blocker is fixed (same cards, progress shown)', () => {
  const world = createWorld(T0);
  const r = createResolvers(world);
  const before = runCheck(world, 'TIX-61').findings.length;
  const broken = r.getCheck({ issueKey: 'TIX-61' }).findings.find((f) => f.id === 'lesson-broken:INC-19');
  r.fixFinding({ issueKey: 'TIX-61', findingId: broken.id });
  const after = runCheck(world, 'TIX-61');
  assert.ok(after.findings.length <= before, `findings went from ${before} to ${after.findings.length}`);
  const held = after.findings.find((f) => f.id === 'lessons-learned:INC-19');
  assert.ok(held?.guardsHeld?.length, 'the INC-19 card says its guard now holds');
});
