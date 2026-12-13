import { test } from 'node:test';
import assert from 'node:assert/strict';
import { receiptDecision, receiptView, receiptAdf, withMarker, timelineUrl, isCauseLink, day } from '../src/engine/receipt.js';
import { atFromPath } from '../ui/src/format.js';

const CAUSES = { name: 'Problem/Incident', inward: 'is caused by', outward: 'causes' };
const INC = { key: 'INC-7', id: '1', security: false };
const TIX = { key: 'TIX-40', id: '2', security: false };
const decide = (o) => receiptDecision({ link: { id: '9', type: CAUSES }, sides: [TIX, INC], incidentKeys: ['INC-7'], markers: {}, ...o });

const LEDGER = [
  { kind: 'release', at: '2026-11-12T10:00:00Z', verdict: 'care', checks: ['area-broke-before', 'lessons-learned'], by: 'acc-r', byName: 'Robin', integrity: 'ok' },
  { kind: 'ack', at: '2026-11-10T09:00:00Z', findingId: 'f1', title: 'Lessons learned', reason: 'Load test is next sprint', by: 'acc-m', byName: 'Maya', quotes: ['Load-test seat holds at on-sale traffic before release.'], integrity: 'ok' },
  { kind: 'fix', at: '2026-11-09T09:00:00Z', title: 'No rollback plan', byName: 'Sam', integrity: 'ok' },
];

// --- skip rules ---
test('decision: incident side found regardless of link direction', () => {
  assert.deepEqual(decide({}), { incident: INC, change: TIX });
  assert.deepEqual(decide({ sides: [INC, TIX] }), { incident: INC, change: TIX });
});

test('decision: skips non-cause links, no/both incidents, security level', () => {
  assert.match(decide({ link: { type: { name: 'Blocks', inward: 'is blocked by', outward: 'blocks' } } }).skip, /not a cause/);
  assert.match(decide({ incidentKeys: [] }).skip, /configured incident JQL/);
  assert.match(decide({ incidentKeys: ['INC-7', 'TIX-40'] }).skip, /both/);
  assert.match(decide({ sides: [{ ...TIX, security: true }, INC] }).skip, /security level/);
});

test('decision: idempotent per change, also for seeded links and re-links with a new link id', () => {
  const markers = withMarker({}, 'TIX-40', { at: '2026-12-01T00:00:00Z', linkId: '9', commentId: '100' });
  assert.match(decide({ markers }).skip, /already posted/);
  assert.match(decide({ link: { id: '10', type: CAUSES }, markers }).skip, /already posted/);
  assert.match(decide({ markers: withMarker({}, 'TIX-40', { seeded: true }) }).skip, /already posted/);
  assert.ok(decide({ markers: withMarker({}, 'TIX-99', { seeded: true }) }).change, 'other changes still get one');
});

test('isCauseLink matches name or either phrase', () => {
  assert.ok(isCauseLink({ name: 'Causes' }));
  assert.ok(isCauseLink({ name: 'Problem/Incident', inward: 'is caused by' }));
  assert.ok(!isCauseLink({ name: 'Relates', inward: 'relates to', outward: 'relates to' }));
});

// --- receipt text ---
test('view: verdict at ship time, flagged checks, accepted, lessons, fixes', () => {
  const v = receiptView('TIX-40', LEDGER, 'Shorten seat hold');
  assert.equal(v.verdict, 'care');
  assert.equal(v.releasedAt, '2026-11-12T10:00:00Z');
  assert.deepEqual(v.flagged, ['Area broke before', 'Lessons learned']);
  assert.equal(v.accepted[0].name, 'Maya');
  assert.deepEqual(v.lessons, ['Load-test seat holds at on-sale traffic before release.']);
  assert.equal(v.fixed.length, 1);
  assert.equal(v.empty, false);
});

test('view: no release in the ledger → fallback date, no verdict; empty ledger ignores the fallback', () => {
  const v = receiptView('TIX-40', [LEDGER[1]], null, { releasedAt: '2026-11-13T00:00:00Z' });
  assert.equal(v.verdict, null);
  assert.equal(v.releasedAt, '2026-11-13T00:00:00Z');
  assert.deepEqual(v.flagged, ['Lessons learned']);
  const dated = receiptView('TIX-40', [{ kind: 'ack', at: '2026-11-10T00:00:00Z', findingId: 'area-broke-before:INC-3', title: 'e-tickets broke 49 days ago' }]);
  assert.deepEqual(dated.flagged, ['Area broke before'], 'check name, not the dated title');
  const e = receiptView('TIX-40', [], null, { releasedAt: '2026-11-13T00:00:00Z' });
  assert.equal(e.empty, true);
  assert.equal(e.releasedAt, null);
});

const flat = (node) => (node.text ?? node.attrs?.text ?? '') + (node.content ?? []).map(flat).join(' ');

test('comment: full receipt mentions who accepted, quotes the reason and lesson, links the timeline', () => {
  const doc = receiptAdf({ incidentKey: 'INC-7', view: receiptView('TIX-40', LEDGER), timelineUrl: 'https://x/at/2026-11-12', synthetic: true });
  const s = flat(doc);
  assert.match(s, /shipped on .*12 Nov 2026.*Ship with care/);
  assert.match(s, /@Maya .*accepted “Lessons learned” on 10 Nov 2026/);
  assert.match(s, /Load test is next sprint/);
  assert.match(s, /Lessons it went against/);
  assert.match(s, /Open the timeline at 12 Nov 2026/);
  assert.match(s, /Synthetic demo data/);
  assert.match(s, /when TIX-40 was linked as the cause of INC-7/);
  assert.doesNotMatch(s, /within|seconds|minutes/i, 'no timing claim');
  const mention = JSON.stringify(doc).includes('"type":"mention","attrs":{"id":"acc-m"');
  assert.ok(mention, 'accepter is a real mention');
});

test('comment: minimal when viewers may not see the change; honest when never checked', () => {
  const min = flat(receiptAdf({ incidentKey: 'INC-7', view: receiptView('TIX-40', LEDGER), full: false }));
  assert.match(min, /Cause linked/);
  assert.doesNotMatch(min, /Maya|Load test|Ship with care/);
  assert.match(flat(receiptAdf({ incidentKey: 'INC-7', view: receiptView('TIX-40', []) })), /no record of checking it/);
});

test('comment: tampered entries are flagged, not hidden', () => {
  const s = flat(receiptAdf({ incidentKey: 'INC-7', view: receiptView('TIX-40', [{ ...LEDGER[1], integrity: 'tampered' }]) }));
  assert.match(s, /changed outside Flashback/);
});

test('timeline link and date helpers', () => {
  assert.equal(timelineUrl('https://s.atlassian.net/', 'TIX', 'a', 'e', '2026-11-12T10:00:00Z'), 'https://s.atlassian.net/jira/software/projects/TIX/apps/a/e/at/2026-11-12');
  assert.equal(timelineUrl(null, 'TIX', 'a', 'e', '2026-11-12'), null);
  assert.equal(day('2026-01-05T23:00:00Z'), '5 Jan 2026');
  assert.equal(atFromPath('/at/2026-11-12'), '2026-11-12T12:00:00.000Z');
  assert.equal(atFromPath('/'), null);
  assert.equal(atFromPath('/at/nope'), null);
});

test('R14 receipt: signed pre-mortem plan and the one-click fix offered at ship time, said once', () => {
  const entries = [
    { kind: 'ack', at: '2026-12-10T09:00:00Z', by: 'a1', byName: 'Robin', title: 'INC-19 already taught us something about booking', reason: 'Plan if INC-19 happens again: watch duplicate scans, roll the hold back to 10', planFor: 'INC-19', plan: 'watch duplicate scans, roll the hold back to 10', integrity: 'ok' },
    { kind: 'release', at: '2026-12-12T09:00:00Z', verdict: 'care', offered: ['Set seat_hold_minutes to 5', '', 7], integrity: 'ok' },
  ];
  const view = receiptView('TIX-61', entries, 'Shorten seat hold');
  assert.deepEqual(view.accepted[0].plan, { incidentKey: 'INC-19', text: 'watch duplicate scans, roll the hold back to 10' });
  assert.deepEqual(view.offered, ['Set seat_hold_minutes to 5']);
  const flat = JSON.stringify(receiptAdf({ incidentKey: 'INC-22', view }));
  assert.match(flat, /Offered then, not taken: .*Set seat_hold_minutes to 5 \(one click\)/);
  assert.equal(flat.split('roll the hold back to 10').length - 1, 1); // the plan is the reason: quoted once
  assert.deepEqual(receiptView('TIX-1', [{ kind: 'release', at: '1', verdict: 'ready' }]).offered, []);
});
