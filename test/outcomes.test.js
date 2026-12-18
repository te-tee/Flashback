import { test } from 'node:test';
import assert from 'node:assert/strict';
import { builtInOutcome, lagRange, lagText, lessonScore, lessonScoreText, lessonTimeText, timeToLesson } from '../src/engine/outcomes.js';
import { familyTree } from '../src/engine/flashback.js';
import { builtInReceipts, builtInStamp, receiptStamp } from '../ui/src/receipts.js';
import { createWorld, createResolvers } from '../ui/sandbox/world.js';

// R18: every decision record has an outcome.

const T0 = Date.parse('2026-12-01T00:00:00Z');
const D = (n) => new Date(T0 + n * 864e5).toISOString();

test('lagRange: real ship → incident gaps from cause links, as a min–max range; null without history', () => {
  const changes = [{ key: 'A', releasedAt: D(0) }, { key: 'B', releasedAt: D(10) }, { key: 'C', releasedAt: null }];
  const incidents = [{ occurredAt: D(4), causedBy: ['A'] }, { occurredAt: D(17), causedBy: ['B'] }, { occurredAt: D(3), causedBy: ['C'] }, { occurredAt: D(5), causedBy: ['B'] }];
  assert.deepEqual(lagRange(incidents, changes), { min: 4, max: 7, n: 2 }); // B→D(5) is before B shipped: ignored
  assert.equal(lagRange([], changes), null);
  assert.equal(lagText('booking', { min: 4, max: 7, n: 2 }), 'booking broke 4–7 days after past ships');
  assert.equal(lagText('booking', { min: 1, max: 1, n: 1 }), 'booking broke 1 day after a past ship');
  assert.equal(lagText('booking', null), '');
});

test('watching quotes the end date and past lag (history, not a forecast); without history it says the day count', () => {
  const ack = (lag) => ({ kind: 'ack', outcome: { releasedAt: D(0), followedBy: [], area: 'booking', lag } });
  const w = receiptStamp(ack({ min: 4, max: 7, n: 3 }), D(3));
  assert.equal(w.kind, 'watching');
  assert.equal(w.detail, 'Until 31 Dec (booking broke 4–7 days after past ships).');
  assert.doesNotMatch(w.detail, /will|expect|likely|predict/i);
  assert.equal(receiptStamp(ack(null), D(3)).detail, 'Until 31 Dec, day 3 of 30 after release. No incident so far.');
});

test('built-in stamps: came back (any later incident in the area), held up after 30 quiet days, else watching', () => {
  const entry = { kind: 'builtin', issueKey: 'INC-1', changeKey: 'TIX-9', at: D(0), items: ['Roll out to 5% first'], byName: 'Maya Chen' };
  const incidents = [{ key: 'INC-1', occurredAt: D(-20) }, { key: 'INC-2', summary: 'Seats double-sold', occurredAt: D(6) }];
  const back = builtInStamp({ ...entry, outcome: builtInOutcome(entry, { area: 'booking', incidents }) }, D(8));
  assert.equal(back.kind, 'came-back');
  assert.equal(back.detail, 'INC-2, 6 days later, same area. The lesson is flagged again.');
  const quiet = { ...entry, outcome: builtInOutcome(entry, { area: 'booking', incidents: incidents.slice(0, 1) }) };
  assert.equal(builtInStamp(quiet, D(31)).kind, 'held');
  assert.equal(builtInStamp(quiet, D(31)).detail, 'No incident in booking in the 30 days after it was built in.');
  assert.equal(builtInStamp({ ...quiet, outcome: { ...quiet.outcome, lag: { min: 5, max: 7, n: 3 } } }, D(2)).detail, 'Until 31 Dec (booking broke 5–7 days after past ships).');
  const { list, tally } = builtInReceipts([{ ...quiet }, { ...entry, at: D(1), outcome: builtInOutcome({ ...entry, at: D(1) }, { area: 'booking', incidents }) }, { kind: 'ack' }], D(40));
  assert.deepEqual(list.map((r) => r.stamp.kind), ['came-back', 'held']);
  assert.equal(tally, '2 lessons built in · 1 came back · 1 held up');
});

test('time to lesson: only lessons written in Flashback carry a date; postmortem lessons are said as such', () => {
  const inc = { key: 'INC-1', at: D(0) };
  assert.deepEqual(timeToLesson(inc, [{ incidentKey: 'INC-1', at: D(2), written: true }, { incidentKey: 'INC-1', at: D(0), written: false }]), { kind: 'written', days: 2 });
  assert.equal(lessonTimeText(timeToLesson(inc, [{ incidentKey: 'INC-1', at: D(0), written: false }])), 'lesson in the postmortem');
  assert.equal(lessonTimeText(timeToLesson(inc, [{ incidentKey: 'INC-2', at: D(1), written: true }])), 'no lesson yet');
  assert.equal(lessonTimeText({ kind: 'written', days: 0 }), 'lesson the same day');
  assert.equal(lessonTimeText({ kind: 'written', days: 1 }), 'lesson in 1 day');
  // carried on every loop family
  const timeline = {
    events: [
      { type: 'ship', key: 'C-1', at: D(-5), summary: 'c', verdict: 'ready', learnedFrom: [] },
      { type: 'incident', key: 'INC-1', at: D(0), summary: 'i', area: 'booking', causedBy: 'C-1' },
    ],
    knowledge: { booking: { incidents: [], pages: [], lessons: [{ incidentKey: 'INC-1', text: 'x', at: D(3), written: true }] } },
  };
  assert.deepEqual(familyTree(timeline).families[0].lessonTime, { kind: 'written', days: 3 });
});

test('lesson scoreboard: changes flagged by this incident\'s lessons, fixed before ship, and whether the area broke since', () => {
  const e = (kind, at, extra = {}) => ({ kind, at, ...extra });
  const changes = [
    { key: 'TIX-1', entries: [e('fix', D(1), { findingId: 'lesson-broken:INC-1' }), e('release', D(2), { flagged: [] })] }, // fixed before ship
    { key: 'TIX-2', entries: [e('release', D(3), { flagged: ['lessons-learned:INC-1'] })] }, // shipped with it open
    { key: 'TIX-3', entries: [e('ack', D(4), { findingId: 'lessons-learned:INC-1' })] }, // accepted, not shipped yet
    { key: 'TIX-4', entries: [e('release', D(2)), e('fix', D(5), { findingId: 'lesson-broken:INC-1' })] }, // fixed after ship
    { key: 'TIX-5', entries: [e('fix', D(1), { findingId: 'lesson-broken:INC-9' })] }, // another incident's lesson
  ];
  const incidents = [{ key: 'INC-1', occurredAt: D(-10) }, { key: 'INC-7', occurredAt: D(9) }];
  const s = lessonScore('INC-1', { changes, incidents, since: D(0) });
  assert.deepEqual(s, { flagged: 4, fixedBefore: 1, repeat: { key: 'INC-7', at: D(9) } });
  assert.equal(lessonScoreText(s, 'booking'), 'Flagged 4 changes · 1 fixed before ship · booking broke again since (INC-7)');
  const quiet = lessonScore('INC-1', { changes: changes.slice(0, 1), incidents: incidents.slice(0, 1), since: D(0) });
  assert.equal(lessonScoreText(quiet, 'booking'), 'Flagged 1 change · 1 fixed before ship · no booking incident since');
  assert.equal(lessonScoreText(lessonScore('INC-1', { since: D(0) }), 'booking'), 'Flagged 0 changes · no booking incident since');
});

test('blameless wording: no outcome text names a person or claims an incident was stopped or prevented', () => {
  const NAME = 'Maya Chen';
  const entry = { kind: 'builtin', issueKey: 'INC-1', changeKey: 'TIX-9', at: D(0), byName: NAME, items: ['x'] };
  const texts = [
    builtInStamp({ ...entry, outcome: builtInOutcome(entry, { area: 'booking', incidents: [{ key: 'INC-2', occurredAt: D(3) }] }) }, D(5)).detail,
    builtInStamp({ ...entry, outcome: builtInOutcome(entry, { area: 'booking', incidents: [] }) }, D(40)).detail,
    builtInStamp({ ...entry, outcome: { ...builtInOutcome(entry, { area: 'booking' }), lag: { min: 2, max: 9, n: 4 } } }, D(1)).detail,
    receiptStamp({ kind: 'ack', byName: NAME, outcome: { releasedAt: D(0), followedBy: [], area: 'booking', lag: { min: 2, max: 9, n: 4 } } }, D(1)).detail,
    lessonScoreText({ flagged: 3, fixedBefore: 2, repeat: null }, 'booking'),
    lessonScoreText({ flagged: 3, fixedBefore: 0, repeat: { key: 'INC-4' } }, 'booking'),
    ...['written', 'postmortem', 'none'].map((kind) => lessonTimeText({ kind, days: 2 })),
  ];
  for (const t of texts) {
    assert.doesNotMatch(t, /prevent|stopp|avert|saved|thanks to|because of/i, t);
    assert.ok(!t.includes(NAME) && !t.includes('Maya'), t);
  }
});

test('sandbox R18: release records the open findings; the built-in record comes back after the bite', () => {
  const now = Date.parse('2026-12-03T10:00:00Z');
  const r = createResolvers(createWorld(now));
  r.fixFinding({ issueKey: 'TIX-61', findingId: 'owner-not-involved' });
  r.fixFinding({ issueKey: 'TIX-61', findingId: 'lesson-broken:INC-19' });
  const open = r.getCheck({ issueKey: 'TIX-61' }).findings.map((f) => f.id);
  assert.equal(r.markReleased({ issueKey: 'TIX-61' }).released, true);
  const ledger = r.radarLedger();
  const release = ledger.find((e) => e.issueKey === 'TIX-61' && e.kind === 'release');
  assert.deepEqual(release.flagged, open);
  assert.equal(builtInStamp(ledger.find((e) => e.kind === 'builtin'), new Date(now).toISOString()).kind, 'watching');
  // the bite: an incident in booking after the built-in date
  r.simulateIncident({ fromKey: 'TIX-61' });
  const after = r.radarLedger().find((e) => e.kind === 'builtin');
  assert.equal(builtInStamp(after).kind, 'came-back');
});

test('R20 past receipt: a risk that bit back beats a nearby incident, which beats one that held; the change itself is excluded', async () => {
  const { pastReceipt } = await import('../src/engine/outcomes.js');
  const row = (changeKey, releasedAt, followedBy = []) => ({ changeKey, summary: changeKey, area: 'booking', releasedAt, ack: { findingId: 'f', title: 't', reason: 'r', byName: 'X', at: releasedAt }, followedBy });
  const rows = [
    row('A', D(5)),
    row('B', D(1), [{ key: 'I-1', daysAfter: 3, causedByThisChange: false }]),
    row('C', D(0), [{ key: 'I-2', daysAfter: 1, causedByThisChange: true }]),
  ];
  assert.equal(pastReceipt(rows).issueKey, 'C');
  assert.equal(pastReceipt(rows, { exclude: 'C' }).issueKey, 'B');
  assert.equal(pastReceipt(rows.slice(0, 1)).issueKey, 'A');
  assert.equal(pastReceipt([]), null);
  assert.equal(receiptStamp(pastReceipt(rows)).kind, 'bit');
});

test('R20 sandbox: the hero opens on the area\'s last accepted risk; the bite is quoted on the suspect row before linking', () => {
  const r = createResolvers(createWorld(Date.parse('2026-12-03T10:00:00Z')));
  const c = r.getCheck({ issueKey: 'TIX-61' });
  assert.equal(c.pastReceipt.issueKey, 'TIX-59');
  assert.equal(receiptStamp(c.pastReceipt).kind, 'nearby');
  r.fixFinding({ issueKey: 'TIX-61', findingId: 'owner-not-involved' });
  r.fixFinding({ issueKey: 'TIX-61', findingId: 'lesson-broken:INC-19' });
  const open = r.getCheck({ issueKey: 'TIX-61' }).findings.find((f) => !f.acknowledged && f.level === 'should');
  r.acknowledgeFinding({ issueKey: 'TIX-61', findingId: open.id, reason: 'Alert on duplicate seats, roll back the flag' });
  r.markReleased({ issueKey: 'TIX-61' });
  const inc = r.simulateIncident({ fromKey: 'TIX-61' });
  const key = inc.issueKey ?? inc.key ?? inc;
  const hero = r.getCheck({ issueKey: typeof key === 'string' ? key : 'INC-22' }).suspects.list.find((s) => s.key === 'TIX-61');
  assert.equal(hero.accepted[0].reason, 'Alert on duplicate seats, roll back the flag');
  assert.equal(hero.accepted[0].title, open.title);
});
