import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToGo, signoffMarkdown, stepText } from '../src/engine/pathToGo.js';
import { signoffView } from '../src/engine/signoff.js';
import { createWorld, createResolvers } from '../ui/sandbox/world.js';

const res = (key, verdict, findings = [], acceptedRisks = []) => ({ issueKey: key, verdict, issue: { summary: `S ${key}` }, map: { area: { name: 'booking' } }, findings, acceptedRisks });
const must = (title) => ({ level: 'must', title });

test('pathToGo: null when the release can go; otherwise fewest blockers first, with the move-out option', () => {
  assert.equal(pathToGo(signoffView({ projectKey: 'TIX', results: [res('TIX-1', 'ready')] })), null);
  const v = signoffView({ projectKey: 'TIX', results: [res('TIX-2', 'blocked', [must('a'), must('b')]), res('TIX-3', 'blocked', [must('c')]), res('TIX-4', 'ready')] });
  const p = pathToGo(v);
  assert.deepEqual(p.steps.map((s) => [s.key, s.fix]), [['TIX-3', 1], ['TIX-2', 2]]);
  assert.equal(p.sentence, 'To reach Go: fix 3 blockers on TIX-3 and TIX-2, or move those 2 changes to the next release. Everything else is ready to sign.');
  const one = pathToGo(signoffView({ projectKey: 'TIX', results: [res('TIX-9', 'blocked', [must('x')])] }));
  assert.match(one.sentence, /fix 1 blocker on TIX-9, or move TIX-9 to the next release/);
});

test('pathToGo: a blocked change already in production is rolled back or fixed forward, never moved', () => {
  const prod = { pullRequests: [], deployments: [{ state: 'successful', environment: 'Production', environmentType: 'production', at: '2026-12-19T08:00:00Z' }] };
  const results = [res('TIX-2', 'blocked', [must('a')]), res('TIX-3', 'blocked', [must('b')])];
  const v = signoffView({ projectKey: 'TIX', results, code: { 'TIX-3': prod } });
  assert.match(v.reason, /TIX-3 is already in production\.$/);
  const p = pathToGo(v);
  assert.equal(p.sentence, "To reach Go: fix 1 blocker on TIX-2, or move TIX-2 to the next release; and roll back TIX-3 or fix forward, because it's already in production. Everything else is ready to sign.");
  assert.match(stepText(p.steps.find((s) => s.key === 'TIX-2')), /^fix this blocker \(a\), or move it to the next release\.$/);
  assert.match(stepText(p.steps.find((s) => s.key === 'TIX-3')), /^already in production, so roll it back, or fix forward this blocker \(b\)\.$/);
  const only = pathToGo(signoffView({ projectKey: 'TIX', results: [results[1]], code: { 'TIX-3': prod } }));
  assert.doesNotMatch(only.sentence, /next release/);
});

test('signoffMarkdown: decision, counts, path, blockers, accepted risks; markdown in titles is escaped', () => {
  const ack = { title: 'Area *broke*', acknowledged: { byName: 'Robin', reason: 'watched', plan: null } };
  const v = signoffView({ projectKey: 'TIX', results: [res('TIX-2', 'blocked', [must('Seat hold < 5')]), res('TIX-5', 'care', [], [ack])] });
  const md = signoffMarkdown(v, { at: '2026-12-19T10:00:00Z' });
  assert.match(md, /^## Release sign-off: TIX, all open changes/);
  assert.match(md, /\*\*Hold\.\*\* 1 of 2 changes is blocked/);
  assert.match(md, /- TIX-2: Seat hold \\< 5/);
  assert.match(md, /- TIX-5: Area \\\*broke\\\*\. Accepted by Robin: "watched" No signed plan\./);
  assert.match(md, /To reach Go: fix 1 blocker on TIX-2/);
  assert.match(md, /_Checked by Flashback on 2026-12-19/);
  assert.equal(signoffMarkdown(null), '');
});

test('sandbox R49: the demo sign-off holds and names the fewest steps to Go', () => {
  const r = createResolvers(createWorld(Date.parse('2026-12-03T10:00:00Z')));
  const v = r.radarSignoff({ projectKey: 'TIX' });
  const p = pathToGo(v);
  assert.equal(v.decision, 'hold');
  assert.ok(p.steps.length >= 1);
  assert.ok(p.steps.every((s) => s.blockers.length >= 1));
  assert.deepEqual(p.steps.filter((x) => x.live).map((x) => x.key), ['TIX-63']);
});
