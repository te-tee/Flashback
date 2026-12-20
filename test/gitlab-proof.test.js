import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluate, newcombe, wilson } from '../scripts/gitlab-eval.mjs';

// Study 2 (docs/prereg-2.md, docs/gitlab-result.md): the published numbers must come out of the snapshot, every time.
const snapshot = JSON.parse(readFileSync(new URL('../data/gitlab/production.json', import.meta.url), 'utf8'));
const published = JSON.parse(readFileSync(new URL('../data/gitlab/results.json', import.meta.url), 'utf8'));

test('gitlab study: recomputing from the snapshot gives exactly the published results', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(evaluate(snapshot))), published);
});

test('gitlab study: the headline numbers in docs/gitlab-result.md', () => {
  const { q1, q2 } = published;
  assert.deepEqual([q1.populationA_changeCaused.k, q1.populationA_changeCaused.n], [191, 385]);
  assert.equal(q1.go, true);
  assert.deepEqual([q2.primary.F.caught, q2.primary.F.flagged, q2.primary.causing, q2.primary.changes], [62, 202, 98, 610]);
  assert.deepEqual([q2.primary.B1.caught, q2.primary.B1.flagged], [97, 473]);
  assert.equal(q2.primary.liftOverB1Exact, 1.497);
  assert.equal(q2.primary.go, false);
  assert.equal(q2.secondaryExplicitLinksOnly.tooSparse, true);
});

test('gitlab study: the snapshot carries no people', () => {
  const allowed = new Set(['iid', 'kind', 'created_at', 'closed_at', 'labels', 'title', 'excerpt', 'refs']);
  for (const i of [...snapshot.incidents, ...snapshot.changes, ...snapshot.reviews]) {
    for (const k of Object.keys(i)) assert.ok(allowed.has(k), `unexpected field ${k} on #${i.iid}`);
    assert.doesNotMatch(`${i.title} ${i.excerpt}`, /(^|[^\w])@(?!(?:u|us|use|user)\b)[A-Za-z0-9_.][\w.-]{2,}/, `mention left on #${i.iid}`);
  }
});

test('gitlab study: Wilson and Newcombe intervals match textbook values', () => {
  assert.deepEqual(wilson(0, 0), [null, null]);
  assert.deepEqual(wilson(5, 10), [0.2366, 0.7634]);
  assert.deepEqual(wilson(81, 263), [0.2553, 0.3662]); // Newcombe 1998, example
  const [lo, hi] = newcombe(56, 70, 48, 80); // Newcombe 1998, method 10: 0.0524 to 0.3339
  assert.ok(Math.abs(lo - 0.0524) < 0.0005 && Math.abs(hi - 0.3339) < 0.0005, `${lo} ${hi}`);
});

test('gitlab proof: the numbers the Accuracy tab shows match the published results', async () => {
  const { readFileSync } = await import('node:fs');
  const ui = JSON.parse(readFileSync(new URL('../ui/src/proof/gitlab.json', import.meta.url), 'utf8'));
  const full = JSON.parse(readFileSync(new URL('../data/gitlab/results.json', import.meta.url), 'utf8'));
  const { default: assert } = await import('node:assert/strict');
  assert.deepEqual(ui.q1.changeCaused, full.q1.populationA_changeCaused);
  assert.deepEqual(ui.q1.otherCause, full.q1.populationB_otherKnownCause);
  assert.equal(ui.q2.flashback.lift, full.q2.primary.F.lift);
  assert.equal(ui.q2.liftOverBaseline, full.q2.primary.liftOverB1Exact);
  assert.equal(ui.q2.go, full.q2.primary.go);
});
