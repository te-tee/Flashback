import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorld, createResolvers } from '../ui/sandbox/world.js';
import { apacheClaim, pctText, proofLine, timesText } from '../src/engine/proof.js';

// R15 done-when: the same numbers in the app (Accuracy tab), the sandbox and the README. The app and the sandbox run the
// same assembleReplay → proofOf; the Apache view reads ui/src/proof/flink.json. This pins all three to the README.

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const readme = read('../README.md');
const flink = JSON.parse(read('../ui/src/proof/flink.json'));
const results = JSON.parse(read('../data/apache/flink-results.json'));
const demo = createResolvers(createWorld(Date.parse('2026-12-03T10:00:00Z'))).radarReplay().evaluation.proof;

// a README table row, built the way Proof.jsx shows the same numbers
const n = (x) => x.toLocaleString('en-US');
const row = (label, p, r) => `| ${label} | ${pctText(r.flagRate)} (${n(r.flagged)}) | ${r.caught} of ${p.causing} | ${pctText(r.precision)} | ${timesText(r.lift)} |`;
const chance = (p) => `| Chance | any | in proportion | ${pctText(p.baseRate)} | 1.00× |`;

test('parity: the shipped Apache summary is a faithful copy of the evaluation output', () => {
  const p = results.primary;
  assert.equal(flink.ships, p.flashback.changes);
  assert.equal(flink.causing, p.flashback.causingChanges);
  assert.equal(flink.baseRate, p.flashback.baseRate);
  for (const k of ['flagged', 'flagRate', 'caught', 'recall', 'precision', 'lift']) {
    assert.equal(flink.flashback[k], p.flashback[k], `flashback.${k}`);
    assert.equal(flink.baseline[k], p.baselineB1[k], `baseline.${k}`);
  }
  assert.equal(flink.liftOverBaseline, p.liftOverB1);
  assert.equal(flink.go, p.go);
  assert.equal(flink.snapshot, results.fetchedAt.slice(0, 10));
  assert.equal(flink.prereg.commit, '9da8d07');
});

test('parity: README says what the app and the sandbox say (demo + Apache), word for word', () => {
  assert.ok(readme.includes(proofLine(demo)), `README is missing: ${proofLine(demo)}`);
  assert.ok(readme.includes(apacheClaim(flink)), `README is missing: ${apacheClaim(flink)}`);
  assert.ok(readme.includes(`offline snapshot ${flink.snapshot}`));
  for (const line of [row('Flashback', demo, demo.flashback), row('Naive baseline', demo, demo.baseline), chance(demo)]) assert.ok(readme.includes(line), `README demo table is missing: ${line}`);
  for (const line of [row('Flashback (history checks only)', flink, flink.flashback), row('Naive baseline', flink, flink.baseline), chance(flink)]) assert.ok(readme.includes(line), `README Apache table is missing: ${line}`);
});

test('parity: the Apache claim keeps the pre-registered wording (history half only, never "would have warned")', () => {
  const claim = apacheClaim(flink);
  assert.match(claim, /^The history half of Flashback on real Flink data/);
  assert.doesNotMatch(claim, /would have warned/i);
  assert.match(claim, flink.go ? /beats/ : /no better than chance/);
});
