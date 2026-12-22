import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The replay over real commits (docs/code-rule-method.md): the app, the docs and the welcome page say what was measured.
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const { firstRun, afterCorrection, stops } = JSON.parse(read('data/code-rule/results.json'));

test('code rule replay: the totals add up from the projects and from the list of stops', () => {
  for (const run of [firstRun, afterCorrection]) {
    for (const k of Object.keys(run.total)) assert.equal(Object.values(run.projects).reduce((n, p) => n + p[k], 0), run.total[k], k);
    assert.equal(run.total.right + run.total.wrong, run.total.stops);
  }
  assert.equal(stops.length, firstRun.total.stops);
  assert.equal(stops.filter((s) => s.right).length, firstRun.total.right);
  assert.equal(stops.filter((s) => s.fixed).length, firstRun.total.fixedLater);
});

test('code rule replay: how long the lines that were fixed later had waited', () => {
  const waits = stops.filter((s) => s.fixed).map((s) => (Date.parse(s.fixed) - Date.parse(s.date)) / 864e5).sort((a, b) => a - b);
  assert.equal(waits.length, 26);
  assert.equal(Math.floor((waits[12] + waits[13]) / 2), 374);
  assert.equal(waits.filter((d) => d > 365).length, 14);
  for (const doc of ['README.md', 'JUDGES.md', 'FACTS.md', 'docs/DEVPOST.md', 'docs/code-rule-result.md', 'ui/sandbox/main.jsx']) assert.ok(read(doc).includes('374 days'), doc);
});

test('code rule replay: the app and the docs show the first run, not the better second one', () => {
  const t = firstRun.total;
  const ui = JSON.parse(read('ui/src/proof/code-rule.json'));
  for (const k of ['commits', 'commitsStopped', 'stops', 'right', 'wrong', 'slipped', 'addedWithoutTimeout']) assert.equal(ui[k], t[k], k);
  const pct = `${Math.round((t.right / t.stops) * 100)}%`;
  assert.equal(pct, '92%');
  for (const doc of ['README.md', 'JUDGES.md', 'FACTS.md', 'docs/DEVPOST.md', 'docs/code-rule-result.md', 'ui/sandbox/main.jsx']) {
    const s = read(doc);
    assert.ok(s.includes(pct) && s.includes(t.commits.toLocaleString('en-US')), doc);
  }
  for (const doc of ['README.md', 'JUDGES.md', 'FACTS.md', 'docs/code-rule-result.md']) assert.ok(read(doc).includes(`${t.right} of ${t.stops}`), doc);
});
