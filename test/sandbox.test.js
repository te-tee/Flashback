import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, createResolvers } from '../ui/sandbox/world.js';

// The judge sandbox runs the real engine on the seed scenario in memory. These pin it to what the live demo site shows.
const fresh = () => createResolvers(createWorld(Date.parse('2026-12-03T10:00:00Z')));
const ids = (r) => r.findings.map((f) => `${f.id}/${f.level}`);

test('sandbox: hero TIX-61 is blocked, the broken lesson first (3 vs ≥ 5), signed acks verify', () => {
  const r = fresh();
  const c = r.getCheck({ issueKey: 'TIX-61' });
  assert.equal(c.verdict, 'blocked');
  assert.deepEqual(ids(c), ['lesson-broken:INC-19/must', 'owner-not-involved/must', 'lessons-learned:INC-17/should', 'area-broke-before/should', 'stale-runbook/should']);
  const hero = c.findings[0];
  assert.equal(hero.title, 'seat_hold_minutes = 3 breaks the lesson from INC-19 (needs ≥ 5)');
  assert.equal(hero.guard.matched, 'seat_hold_minutes = 3');
  // R8 built in: INC-17's "5% rollout" lesson is built in by the rollout-switch change (h8), so only the load-test lesson is quoted
  assert.deepEqual(c.findings.find((f) => f.id === 'lessons-learned:INC-17').quotes, ['Any change to seat availability must be load-tested at on-sale traffic before release.']);
  assert.equal(c.integrity.status, 'ok');
  assert.equal(c._ctx, undefined); // internal context never reaches the UI
});

test('sandbox: replay and scorecard match the live demo (4 of 5 warned, 4 of 10 flags)', () => {
  const rp = fresh().radarReplay();
  assert.deepEqual([rp.caught, rp.total], [4, 5]);
  assert.deepEqual(rp.evaluation.recall, { caught: 4, total: 5, pct: 80 });
  assert.deepEqual(rp.evaluation.precision, { causedIncident: 4, flagged: 10, pct: 40 });
  assert.ok(rp.timeline.events.length > 10);
  assert.ok(rp.evaluation.whatIf.ships.length > 0);
});

test('sandbox: ledger has both demo acceptances and the built-in record (R18), each with its outcome', () => {
  const lg = fresh().radarLedger();
  assert.deepEqual(lg.map((e) => [e.issueKey, e.kind, e.integrity, e.outcome?.followedBy.map((i) => i.key)]), [
    ['INC-17', 'builtin', 'ok', []],
    ['TIX-47', 'ack', 'ok', ['INC-20']],
    ['TIX-59', 'ack', 'ok', ['INC-21']],
  ]);
  assert.equal(lg[0].changeKey, 'TIX-56');
});

test('sandbox: one-click fix and accepting a risk change the verdict; blocked changes cannot be released', () => {
  const r = fresh();
  assert.equal(r.markReleased({ issueKey: 'TIX-61' }).released, false);
  const fixed = r.fixFinding({ issueKey: 'TIX-61', findingId: 'owner-not-involved' });
  assert.match(fixed.fixed, /reviewer/);
  assert.equal(fixed.verdict, 'blocked', 'the broken lesson still blocks');
  const set = r.fixFinding({ issueKey: 'TIX-61', findingId: 'lesson-broken:INC-19' });
  assert.equal(set.fixed, 'Set seat_hold_minutes from 3 to 5 in the description');
  assert.equal(set.verdict, 'care');
  assert.ok(set.findings.some((f) => f.id === 'lessons-learned:INC-19'), 'guard kept → the lesson is still shown to review');
  const acked = r.acknowledgeFinding({ issueKey: 'TIX-61', findingId: 'stale-runbook', reason: 'Runbook reviewed in standup today' });
  assert.equal(acked.acceptedRisks.length, 1);
  assert.throws(() => r.acknowledgeFinding({ issueKey: 'TIX-61', findingId: 'stale-runbook', reason: 'no' }), /at least 5/);
  assert.equal(r.radarLedger().filter((e) => e.issueKey === 'TIX-61').length, 3); // 2 fixes + ack, all recorded
});

test('sandbox: lessons written on INC-21 are quoted on TIX-61 straight away (learning loop)', () => {
  const r = fresh();
  assert.equal(r.getCheck({ issueKey: 'TIX-61' }).findings.some((f) => f.id === 'lessons-learned:INC-21'), false);
  const saved = r.saveLessons({ issueKey: 'INC-21', items: 'Confirmation emails must be queued separately from booking during on-sales.' });
  assert.equal(saved.saved, true);
  const f = r.getCheck({ issueKey: 'TIX-61' }).findings.find((x) => x.id === 'lessons-learned:INC-21');
  assert.ok(f);
  assert.equal(f.approvedBy?.byName, 'You (sandbox)');
});

test('sandbox: open changes by risk, riskiest first', () => {
  assert.deepEqual(fresh().radarChanges().changes.map((c) => `${c.key}:${c.verdict}`), ['TIX-61:blocked', 'TIX-63:blocked', 'TIX-60:care', 'TIX-62:ready']);
});

test('sandbox: the 2 incidents with no causing release are listed, not scored (7 on the timeline, 4 of 5 scored)', async () => {
  const { stateAt } = await import('../src/engine/flashback.js');
  const { timeline } = fresh().radarReplay();
  const st = stateAt(timeline, timeline.end);
  assert.equal(st.incidents, 7);
  assert.deepEqual([st.caught, st.causedTotal], [4, 5]);
  assert.deepEqual(st.uncaused, ['INC-15', 'INC-21']);
});

test('sandbox: several fixes in a row all succeed (each one appends to the same ledger)', () => {
  const r = fresh();
  for (const id of ['area-broke-before', 'owner-not-involved', 'stale-runbook', 'lesson-broken:INC-19', 'lessons-learned:INC-19']) assert.ok(r.fixFinding({ issueKey: 'TIX-61', findingId: id }).fixed);
  assert.equal(r.getCheck({ issueKey: 'TIX-61' }).verdict, 'care'); // INC-17's lesson is still to review
});

test('sandbox: mark a lesson built in → it stops flagging; a non-Done change or wrong project is refused', () => {
  const r = fresh();
  const before = r.getCheck({ issueKey: 'TIX-61' });
  const f = before.findings.find((x) => x.id === 'lessons-learned:INC-17');
  assert.deepEqual(f.lessonLines.length, 1);
  assert.throws(() => r.markBuiltIn({ issueKey: 'TIX-61', findingId: f.id, changeKey: 'TIX-63' }), /isn't done/);
  assert.throws(() => r.markBuiltIn({ issueKey: 'TIX-61', findingId: f.id, changeKey: 'INC-19' }), /not found/);
  const done = [...Array(80).keys()].map((n) => `TIX-${n}`).find((k) => { try { return r.getCheck({ issueKey: k }).issue.statusCategory === 'done'; } catch { return false; } });
  assert.ok(done, 'a Done change exists in the fixture');
  const after = r.markBuiltIn({ issueKey: 'TIX-61', findingId: f.id, changeKey: done });
  assert.match(after.builtIn, new RegExp(`Marked 1 lesson from INC-17 as built in by ${done}`));
  assert.ok(!after.findings.some((x) => x.id === 'lessons-learned:INC-17'));
  assert.ok(r.radarLedger().length >= 2);
});

test('sandbox: pinging a blocker records it; the card then shows "pinged" instead of the button (no spam)', () => {
  const r = fresh();
  const before = r.getCheck({ issueKey: 'TIX-63' }).findings.find((f) => f.checkId === 'unfinished-dependency');
  assert.deepEqual(before.waitsFor.length, 1);
  assert.match(before.fix.label, /^Ping TIX-\d+'s assignee$/);
  assert.equal(before.fixCooling, undefined);
  const res = r.fixFinding({ issueKey: 'TIX-63', findingId: 'unfinished-dependency' });
  const after = res.findings.find((f) => f.checkId === 'unfinished-dependency');
  assert.equal(res.verdict, 'blocked', 'a ping does not clear the dependency');
  assert.equal(after.fixCooling, true);
  assert.match(after.lastFix.detail, /^Pinged the assignee of TIX-\d+/);
});

test('sandbox R14: ship TIX-61 with an accepted risk → simulated incident → suspects → link → receipt + bit back', () => {
  const r = fresh();
  for (let i = 0; i < 3; i++) {
    const must = r.getCheck({ issueKey: 'TIX-61' }).findings.find((f) => f.level === 'must' && f.fix);
    if (must) r.fixFinding({ issueKey: 'TIX-61', findingId: must.id });
  }
  const review = r.getCheck({ issueKey: 'TIX-61' }).findings.find((f) => f.canAcknowledge && !f.acknowledged);
  r.acknowledgeFinding({ issueKey: 'TIX-61', findingId: review.id, reason: 'Plan if INC-19 happens again: roll the hold back', planFor: 'INC-19', plan: 'roll the hold back' });
  assert.equal(r.markReleased({ issueKey: 'TIX-61' }).released, true);
  assert.throws(() => r.simulateIncident({ fromKey: 'TIX-62' }), /Release the change first/);

  const { key } = r.simulateIncident({ fromKey: 'TIX-61' });
  assert.equal(r.simulateIncident({ fromKey: 'TIX-61' }).key, key); // once
  const inc = r.getCheck({ issueKey: key });
  assert.equal(inc.incident, true);
  assert.ok(inc.suspects.list.length >= 1 && inc.suspects.list.length <= 3);
  const top = inc.suspects.list[0];
  assert.equal(top.key, 'TIX-61');
  assert.equal(top.reason, 'same component, shipped the same day');
  assert.deepEqual(top.badges, ['flagged', 'risk accepted']);
  assert.throws(() => r.linkCause({ issueKey: key, changeKey: 'TIX-1' }), /no longer a suggested cause/);

  const linked = r.linkCause({ issueKey: key, changeKey: 'TIX-61' });
  assert.equal(linked.suspects, null);
  const rec = linked.history[0].receipt;
  assert.ok(rec.postedAt);
  assert.equal(rec.accepted[0].plan.incidentKey, 'INC-19');
  assert.ok(rec.offered.length >= 0);
  // the Outcomes stamp: your accepted risk bit back
  const bit = r.radarLedger().find((e) => e.kind === 'ack' && e.issueKey === 'TIX-61');
  assert.ok(bit.outcome.followedBy.some((f) => f.key === key && f.causedByThisChange));
});

test('sandbox R17: dry-run on the example lesson, source incident held out, hidden count + evidence words match the app', () => {
  const r = fresh();
  const line = 'Any change that adds a queue or background job in booking must alert when its oldest item is older than 5 minutes. — guard: queue_alert_minutes <= 5';
  const d = r.lessonDryRun({ issueKey: 'INC-21', items: [line, 'no guard on this one'] });
  assert.equal(d.area, 'booking');
  assert.equal(d.results.length, 1);
  assert.deepEqual(d.results[0].flagged.map((f) => [f.key, f.caused]), [['TIX-43', ['INC-16']], ['TIX-49', []]]);
  assert.equal(d.results[0].text, 'This guard would have flagged 2 of the 8 past changes in booking; 1 of them caused an incident.');
  // the guard written from INC-19 is not scored on the change that caused INC-19
  const own = r.lessonDryRun({ issueKey: 'INC-19', items: ['Re-check the hold — guard: seat_hold_minutes >= 5'] }).results[0];
  assert.deepEqual(own.heldOut, ['TIX-46']);
  assert.match(own.text, /Not counting TIX-46, the change behind INC-19 this lesson came from\.$/);
  // hidden evidence and match words on the hero
  const c = r.getCheck({ issueKey: 'TIX-61' });
  assert.equal(c.map.hidden, 1);
  assert.deepEqual(c.findings.map((f) => f.matchedBy), ['exact guard', 'component lead', 'same component', 'same component', 'same area label']);
  // a read: the dry-run changes nothing
  assert.deepEqual(ids(r.getCheck({ issueKey: 'TIX-61' })), ids(c));
});
