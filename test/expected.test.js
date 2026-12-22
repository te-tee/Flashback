import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { durationText, expectedReport, expectedLines, expectedLine, openReport } from '../src/engine/expected.js';
import { signAck, verifyAcks } from '../src/engine/integrity.js';
import { createWorld, createResolvers } from '../ui/sandbox/world.js';

// R53 The incident you're signing for: copied from the old incident, signed with the decision, opened by the next one.
const INC = { key: 'INC-17', summary: 'Seat map showed sold seats as free', occurredAt: '2026-11-01T10:00:00Z', resolvedAt: '2026-11-01T12:00:00Z' };
const finding = { evidence: [{ type: 'page', key: 'p1', label: 'Postmortem' }, { type: 'incident', key: 'INC-17', label: 'Seat map' }], quotes: ['Load-test every seat change.'] };
const report = (over = {}) => expectedReport({ finding, incidents: [INC], area: 'booking', changeKey: 'TIX-61', ...over });

test('expected report: every line is copied from the old incident, the lesson and the change', () => {
  assert.deepEqual(report(), { incidentKey: 'INC-17', what: INC.summary, area: 'booking', changeKey: 'TIX-61', lasted: '2 hours', lesson: 'Load-test every seat change.' });
  const text = expectedLines(report(), { plan: 'Roll back', byName: 'Dana' }).map((l) => `${l.label}: ${l.text}`).join('\n');
  assert.match(text, /How long: 2 hours last time/);
  assert.match(text, /Accepted by: Dana/);
  assert.match(expectedLine(report()), /^If INC-17 happened again in booking: /);
});

test('expected report: no past incident behind a finding, no report; what is unknown is left out, never guessed', () => {
  assert.equal(report({ finding: { evidence: [{ type: 'page', key: 'p1' }] } }), null);
  assert.equal(expectedReport({ finding: null }), null);
  const bare = report({ incidents: [{ ...INC, resolvedAt: null }], area: null, finding: { ...finding, quotes: [] } });
  assert.deepEqual(expectedLines(bare).map((l) => l.id), ['what', 'cause', 'plan']);
  assert.deepEqual([durationText('x', 'y'), durationText(INC.resolvedAt, INC.occurredAt)], [null, null]);
  assert.deepEqual([durationText('2026-01-01T00:00Z', '2026-01-01T00:40Z'), durationText('2026-01-01', '2026-01-04')], ['40 minutes', '3 days']);
});

test('opened report: only what is literally the same is marked, and the plan waits for a person', () => {
  const actual = { key: 'INC-22', summary: 'Seat map froze', area: 'Booking', occurredAt: '2026-12-04T10:00:00Z', resolvedAt: '2026-12-04T13:00:00Z' };
  const o = openReport(report(), { plan: 'Roll back', actual, causeKey: 'TIX-61' });
  assert.deepEqual(o.rows.map((r) => [r.id, r.same]), [['what', false], ['where', true], ['cause', true], ['lasted', false], ['plan', false]]);
  assert.equal(o.rows.at(-1).actual, 'Your answer below');
  const reviewed = openReport(report(), { plan: 'Roll back', actual, causeKey: 'TIX-61', review: { label: 'Did not work', note: 'no alert' } });
  assert.equal(reviewed.rows.at(-1).actual, 'Did not work: “no alert”');
  assert.equal(openReport(null, { actual }), null);
});

test('the report is signed with the decision: change a word of it and the decision stops counting', () => {
  const hmac = (msg) => createHmac('sha256', 'test-key-0123456789abcdef0123456789abcdef').update(msg, 'utf8').digest('hex');
  const signed = signAck(hmac, 'TIX-61', 'f', { by: 'a', at: '2026-12-01T10:00:00.000Z', reason: 'ok', title: 't', level: 'should', plan: 'Roll back', planFor: 'INC-17', expected: report() });
  assert.equal(verifyAcks(hmac, 'TIX-61', { f: signed }).status, 'ok');
  assert.equal(verifyAcks(hmac, 'TIX-61', { f: { ...signed, expected: { ...signed.expected, lasted: '5 minutes' } } }).status, 'tampered');
});

test('sandbox: signing seals the report on the change, and the incident opens it', () => {
  const w = createWorld(Date.parse('2026-12-03T10:00:00Z'));
  const r = createResolvers(w);
  r.fixFinding({ issueKey: 'TIX-61', findingId: 'owner-not-involved' });
  r.fixFinding({ issueKey: 'TIX-61', findingId: 'lesson-broken:INC-19' });
  const f = r.getCheck({ issueKey: 'TIX-61' }).findings.find((x) => x.id === 'lessons-learned:INC-17');
  const signed = r.acknowledgeFinding({ issueKey: 'TIX-61', findingId: f.id, reason: 'Plan if INC-17 happens again: roll back', planFor: 'INC-17', plan: 'roll back' });
  const ack = signed.findings.find((x) => x.id === f.id).acknowledged;
  assert.equal(ack.expected.incidentKey, 'INC-17');
  assert.equal(ack.expected.changeKey, 'TIX-61');
  assert.ok(ack.expected.lasted, 'how long it lasted comes from the incident itself');
  assert.equal(signed.integrity.status, 'ok');
  r.markReleased({ issueKey: 'TIX-61' });
  const { key } = r.simulateIncident({ fromKey: 'TIX-61' });
  const plan = r.linkCause({ issueKey: key, changeKey: 'TIX-61' }).history[0].plans[0];
  assert.equal(plan.expected.incidentKey, 'INC-17');
  // a simulated incident is not evidence: it never reaches the timeline or its score
  assert.ok(!JSON.stringify(r.radarReplay().timeline).includes(key));
});
