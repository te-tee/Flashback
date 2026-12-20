import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { quakes } from '../scripts/gitlab-quakes.mjs';

// R43: the Fault lines view draws study 2's Q1 one incident at a time; its totals must be the pre-registered result's.
test('gitlab quakes: recomputed from the snapshot, same 191 of 385 as Q1, and the committed file matches', async () => {
  const data = JSON.parse(await readFile('data/gitlab/production.json', 'utf8'));
  const results = JSON.parse(await readFile('data/gitlab/results.json', 'utf8'));
  const q = quakes(data);
  const a = results.q1.populationA_changeCaused;
  assert.equal(q.total, a.n);
  assert.equal(q.warned, a.k);
  assert.equal(q.services.reduce((n, s) => n + s.incidents, 0), q.total);
  assert.equal(q.services.reduce((n, s) => n + s.warned, 0), q.warned);
  for (const i of q.incidents) {
    if (!i.rv) continue;
    const r = q.reviews.find((x) => x.id === i.rv && x.s === i.s);
    assert.ok(r && r.d <= i.d, `review ${i.rv} is on file in ${i.s} before incident ${i.id}`);
  }
  const committed = JSON.parse(await readFile('ui/src/proof/gitlab-quakes.json', 'utf8'));
  assert.deepEqual(committed, JSON.parse(JSON.stringify(q)));
});
