import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, createResolvers, runCheck } from '../ui/sandbox/world.js';
import { withSnippet } from '../src/engine/diff.js';
import { addedLines, parseCiRequest, ciReport, ciText, bitbucketReport, bitbucketAnnotations, githubOutput, ciBody, ciRecord, CI_OUTPUTS } from '../src/engine/ci.js';
import { readFileSync } from 'node:fs';

const DIFF = `diff --git a/config/booking.yml b/config/booking.yml
index 1a2b3c4..5d6e7f8 100644
--- a/config/booking.yml
+++ b/config/booking.yml
@@ -10,4 +10,4 @@ booking:
   queue_alert_minutes: 15
-  seat_hold_minutes: 10
+  seat_hold_minutes: 3
   checkout_timeout_s: 90
`;

// The sandbox world runs the same engine; runCheck with the diff in front of the description is what the webtrigger does.
function check(diff, key = 'TIX-61') {
  const world = createWorld(Date.parse('2026-12-03T10:00:00Z'));
  const ctxRun = runCheck(world, key, { snippet: diff });
  return { world, result: ctxRun };
}

test('ci: added lines carry their file and new line number', () => {
  const lines = addedLines(DIFF);
  assert.deepEqual(lines, [{ path: 'config/booking.yml', line: 11, text: '  seat_hold_minutes: 3' }]);
  assert.deepEqual(addedLines('seat_hold_minutes = 3'), []); // a plain snippet has no + lines
});

test('ci: request parsing rejects what a pipeline could get wrong, in words', () => {
  assert.throws(() => parseCiRequest('nope'), /Body must be JSON/);
  assert.throws(() => parseCiRequest({ diff: 'x' }), /issueKey must be a Jira issue key/);
  assert.throws(() => parseCiRequest({ issueKey: 'TIX-61', diff: '  ' }), /diff is empty/);
  assert.throws(() => parseCiRequest({ issueKey: 'TIX-61', diff: 'x', mode: 'yolo' }), /mode must be/);
  assert.deepEqual(parseCiRequest(JSON.stringify({ issueKey: 'tix-61', diff: 'x' }), { format: ['text'] }), { issueKey: 'TIX-61', diff: 'x', mode: 'lessons', format: 'text', runId: null });
  assert.equal(parseCiRequest({ issueKey: 'TIX-61', diff: 'x', runId: '1734-42' }).runId, '1734-42');
  assert.throws(() => parseCiRequest({ issueKey: 'TIX-61', diff: 'x', runId: 'a b;rm' }), /runId must be/);
});

test('ci: a diff that breaks the INC-19 guard fails, annotated on the YAML line', () => {
  const { result } = check(DIFF);
  const r = ciReport({ result, diff: DIFF, issueKey: 'TIX-61' });
  assert.equal(r.pass, false);
  assert.equal(r.brokenLessons.length, 1);
  const b = r.brokenLessons[0];
  assert.equal(b.lessonFrom, 'INC-19');
  assert.equal(b.rule, 'seat_hold_minutes ≥ 5');
  assert.deepEqual([b.path, b.line], ['config/booking.yml', 11]);
  assert.match(ciText(r), /FAIL/);
  assert.match(ciText(r), /BROKEN LESSON from INC-19/);
  assert.equal(bitbucketReport(r).result, 'FAILED');
  const [a] = bitbucketAnnotations(r);
  assert.deepEqual([a.path, a.line, a.severity], ['config/booking.yml', 11, 'HIGH']);
  assert.match(githubOutput(r).commands[0], /^::error file=config\/booking.yml,line=11,/);
});

test('ci: the same change with a safe value passes in lessons mode, history findings are reported, not failed', () => {
  const safe = DIFF.replace('seat_hold_minutes: 3', 'seat_hold_minutes: 6');
  const { result } = check(safe);
  const r = ciReport({ result, diff: safe, issueKey: 'TIX-61' });
  assert.equal(r.pass, true);
  assert.equal(r.brokenLessons.length, 0);
  assert.ok(r.otherBlockers.length >= 1, 'owner not involved is still a blocker on the issue');
  // strict mode: any open blocker on the issue fails the build
  assert.equal(ciReport({ result, diff: safe, issueKey: 'TIX-61', mode: 'strict' }).pass, false);
  assert.equal(bitbucketReport(r).result, 'PASSED');
  assert.deepEqual(bitbucketAnnotations(r), []);
});

test('ci: every format renders', () => {
  const { result } = check(DIFF);
  const r = ciReport({ result, diff: DIFF, issueKey: 'TIX-61' });
  for (const f of ['json', 'text', 'bitbucket-report', 'bitbucket-annotations', 'github']) {
    const out = ciBody(r, f);
    assert.ok(out.body.length > 10, f);
  }
  assert.doesNotThrow(() => JSON.parse(ciBody(r, 'bitbucket-annotations').body));
});

test('ci: the saved record carries every pipeline format and the run id', () => {
  const { result } = check(DIFF);
  const rec = ciRecord(ciReport({ result, diff: DIFF, issueKey: 'TIX-61' }), { runId: 'r1', at: '2026-12-20T00:00:00Z' });
  assert.equal(rec.runId, 'r1');
  assert.equal(rec.pass, false);
  assert.match(rec.text, /FAIL/);
  assert.equal(rec.bitbucketReport.result, 'FAILED');
  assert.deepEqual([rec.bitbucketAnnotations[0].path, rec.bitbucketAnnotations[0].line], ['config/booking.yml', 11]);
  assert.match(rec.githubCommands, /^::error file=config\/booking.yml,line=11/);
  assert.match(rec.githubSummary, /Flashback failed/);
  assert.ok(JSON.stringify(rec).length < 32000);
});

test('ci: an oversized result still fits a Jira property', () => {
  const big = { issueKey: 'TIX-1', pass: false, mode: 'lessons', verdict: 'blocked', headline: 'x', otherBlockers: [], toReview: [], accepted: [], rules: null,
    brokenLessons: Array.from({ length: 300 }, (_, i) => ({ lessonFrom: `INC-${i}`, rule: 'a_b >= 5', matchedLine: 'a_b: 1', lesson: 'L'.repeat(400), title: 't', fix: 'f', path: 'c.yml', line: i })) };
  const rec = ciRecord(big);
  assert.ok(JSON.stringify(rec).length <= 30000);
  assert.equal(rec.pass, false);
});

test('ci: manifest web trigger is static and its outputs match CI_OUTPUTS (Runs on Atlassian)', () => {
  const m = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');
  const q = (t) => `'${t.replace(/'/g, "''")}'`;
  const outs = CI_OUTPUTS.map((o) => `          - key: ${o.key}\n            statusCode: ${o.statusCode}\n            contentType: ${o.contentType}\n            body: ${q(o.body)}`).join('\n');
  assert.ok(m.includes(`    - key: ci-check\n      function: ci-check-fn\n      response:\n        type: static\n        outputs:\n${outs}\n`), 'manifest outputs drifted from CI_OUTPUTS');
  assert.ok(!/type:\s*dynamic/.test(m), 'a dynamic web trigger costs Runs on Atlassian');
});
