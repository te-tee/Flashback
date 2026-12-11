import { test } from 'node:test';
import assert from 'node:assert/strict';
import { knowledgeOf, mergeKnowledge, knowledgeAt, versionAt, quoteAt, buildTimeline, stateAt, fitResult } from '../src/engine/flashback.js';
import { createWorld, createResolvers } from '../ui/sandbox/world.js';

const DAY = 864e5;
const d = (n) => new Date(Date.UTC(2026, 0, 1) + n * DAY).toISOString();

const ctx = {
  area: { name: 'booking' },
  incidents: [{ key: 'INC-1', summary: 'a', serious: true, occurredAt: d(10) }, { key: 'INC-2', summary: 'b', occurredAt: d(40) }],
  lessons: [
    { incidentKey: 'INC-1', text: 'Load-test first', pageId: '11' }, // no writtenAt → known when INC-1 happened
    { incidentKey: 'INC-2', text: 'Lock by order id', pageId: '12', writtenAt: d(45) },
  ],
  pages: [
    { id: '11', title: 'Postmortem INC-1', kind: 'postmortem', createdAt: d(12), lastReviewedAt: d(12) },
    { id: '20', title: 'Runbook', kind: 'runbook', createdAt: d(90), lastReviewedAt: d(5), reviewedFromText: true }, // "Last reviewed" in text wins
  ],
};

test('knowledgeOf: dated by when each item became knowable (asOf rules)', () => {
  const k = knowledgeOf(ctx);
  assert.deepEqual(k.incidents.map((i) => i.at), [d(10), d(40)]);
  assert.deepEqual(k.lessons.map((l) => l.at), [d(10), d(45)]);
  assert.deepEqual(k.pages.map((p) => [p.id, p.at]), [['11', d(12)], ['20', d(5)]]);
  assert.equal(knowledgeOf({ ...ctx, area: null }), null);
});

test('mergeKnowledge: one deduped list per area across ships', () => {
  const k = knowledgeOf(ctx);
  const m = mergeKnowledge([{ area: 'booking', knowledge: k }, { area: 'booking', knowledge: k }, { area: null, knowledge: k }]);
  assert.deepEqual(Object.keys(m), ['booking']);
  assert.equal(m.booking.incidents.length, 2);
  assert.equal(m.booking.lessons.length, 2);
});

test('knowledgeAt: known then vs learned later, counter', () => {
  const k = mergeKnowledge([{ area: 'booking', knowledge: knowledgeOf(ctx) }]).booking;
  const at = knowledgeAt(k, d(39)); // the day before INC-2
  assert.deepEqual(at.known, { then: 4, now: 6 });
  assert.deepEqual(at.learnedLater.incidents.map((i) => i.key), ['INC-2']);
  assert.deepEqual(at.learnedLater.lessons.map((l) => l.text), ['Lock by order id']);
  assert.deepEqual(knowledgeAt(null, d(39)).known, { then: 0, now: 0 });
});

test('stateAt: splits the last release area; the timeline carries knowledge per area', () => {
  const ships = [{ key: 'TIX-1', summary: 's', releasedAt: d(30), verdict: 'care', area: 'booking', areaIncidents: [], knowledge: knowledgeOf(ctx) }];
  const tl = buildTimeline(ships, [], { now: d(100) });
  assert.ok(tl.knowledge.booking);
  assert.deepEqual(stateAt(tl, d(39)).known, { then: 4, now: 6 });
  assert.equal(tl.events[0].knowledge, undefined, 'not repeated on every ship event');
});

test('fitResult: drops lesson text before dates once snapshots are gone', () => {
  const big = { timeline: { events: [], knowledge: { a: { incidents: [], pages: [], lessons: [{ text: 'x'.repeat(500), at: d(1) }] } } } };
  fitResult(big, 100);
  assert.equal(big.timeline.knowledge.a.lessons[0].text, null);
  assert.equal(big.timeline.knowledge.a.lessons[0].at, d(1));
});

test('versionAt / quoteAt: the page as it read at the cursor, labelled when only today is known', () => {
  const versions = [{ number: 1, createdAt: d(10) }, { number: 2, createdAt: d(50) }];
  assert.equal(versionAt(versions, d(20)).number, 1);
  assert.equal(versionAt(versions, d(60)).number, 2);
  assert.equal(versionAt(versions, d(5)), null);
  const today = ['Load-test first', 'Lock by order id'];
  assert.deepEqual(quoteAt('Lock by order id', today, { status: 'version', number: 1, createdAt: d(10), lessons: ['Load test at peak'] }), { text: 'Lock by order id', version: 1, since: d(10), changed: false, missing: true });
  assert.equal(quoteAt('Load-test first', today, { status: 'version', number: 1, createdAt: d(10), lessons: ['Load test at peak'] }).text, 'Load test at peak');
  assert.equal(quoteAt('Load-test first', today, { status: 'today' }).asOfToday, true);
  assert.equal(quoteAt('Load-test first', today, undefined).asOfToday, true);
  assert.equal(quoteAt('Load-test first', today, { status: 'current', number: 2, createdAt: d(50) }).version, 2);
});

test('scenario: the day before "same seat sold twice" → warning lit, its lessons learned later, counter right', () => {
  const r = createResolvers(createWorld(Date.parse('2026-12-03T10:00:00Z')));
  const tl = r.radarReplay().timeline;
  const inc = tl.events.find((e) => e.type === 'incident' && /same seat/i.test(e.summary));
  const st = stateAt(tl, new Date(Date.parse(inc.at) - DAY).toISOString());
  assert.equal(st.ship.key, inc.causedBy, 'the release that caused it is the one on screen');
  assert.equal(st.ship.verdict, 'care', 'and Flashback would have warned');
  assert.ok(st.learnedLater.lessons.length >= 2 && st.learnedLater.lessons.every((l) => l.incidentKey === inc.key || l.at > inc.at));
  assert.ok(st.learnedLater.incidents.some((i) => i.key === inc.key));
  assert.ok(st.knownThen.lessons.every((l) => l.at <= st.ship.at || l.at < inc.at));
  const k = tl.knowledge[st.ship.area];
  assert.equal(st.known.now, k.incidents.length + k.lessons.length + k.pages.length);
  assert.equal(st.known.then + st.learnedLater.incidents.length + st.learnedLater.lessons.length + st.learnedLater.pages.length, st.known.now);
});
