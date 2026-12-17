import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fnv1a, naiveFlag, proofOf, rulesHash, timesText } from '../src/engine/proof.js';
import { DEFAULT_CONFIG } from '../src/engine/checkChange.js';

const D = (n) => new Date(Date.parse('2026-06-01T00:00:00Z') + n * 864e5).toISOString();
const ship = (key, verdict, day, incidentDays = []) => ({ key, verdict, releasedAt: D(day), areaIncidents: incidentDays.map((d) => ({ occurredAt: D(d) })) });

test('naiveFlag: an incident in the area in the 90 days before release, never after or on a later day', () => {
  assert.equal(naiveFlag(ship('A', 'ready', 100, [20])), true); // 80 days before
  assert.equal(naiveFlag(ship('A', 'ready', 100, [5])), false); // 95 days before
  assert.equal(naiveFlag(ship('A', 'ready', 100, [101])), false); // after
  assert.equal(naiveFlag(ship('A', 'ready', 100)), false);
  assert.equal(naiveFlag({ key: 'A' }), false);
});

test('proofOf: base rate, both rules, lift = precision ÷ base rate, Flashback vs baseline', () => {
  const ships = [
    ship('C1', 'blocked', 100, [90]), // flagged by both, caused an incident
    ship('C2', 'care', 100), // flagged by Flashback only, caused one
    ship('N1', 'care', 100, [90]), // both, no incident
    ship('N2', 'ready', 100, [90]), // baseline only
    ship('N3', 'ready', 100),
    ship('N3', 'blocked', 100), // duplicate key ignored
  ];
  const p = proofOf(ships, [{ incidentKey: 'I1', changeKey: 'C1' }, { incidentKey: 'I2', changeKey: 'C2' }, { incidentKey: 'I3', changeKey: 'OLD' }]);
  assert.equal(p.ships, 5);
  assert.equal(p.causing, 2);
  assert.equal(p.baseRate, 0.4);
  assert.deepEqual(p.flashback, { flagged: 3, flagRate: 0.6, caught: 2, recall: 1, precision: 0.6667, lift: 1.67 });
  assert.deepEqual(p.baseline, { flagged: 3, flagRate: 0.6, caught: 1, recall: 0.5, precision: 0.3333, lift: 0.83 });
  assert.equal(p.liftOverBaseline, 2);
});

test('proofOf: nothing shipped / nothing flagged stays n/a instead of dividing by zero', () => {
  const empty = proofOf([], []);
  assert.equal(empty.flashback.lift, null);
  assert.equal(empty.liftOverBaseline, null);
  assert.equal(timesText(empty.liftOverBaseline), 'n/a');
  assert.equal(timesText(0.97), '0.97×');
});

test('rulesHash: stable, order-independent, changes when a level or a knob changes, ignores the area mapping', () => {
  const h = rulesHash(DEFAULT_CONFIG);
  assert.match(h, /^[0-9a-f]{8}$/);
  assert.equal(rulesHash({ ...DEFAULT_CONFIG }), h);
  const reordered = Object.fromEntries(Object.entries(DEFAULT_CONFIG).reverse());
  assert.equal(rulesHash(reordered), h);
  assert.equal(rulesHash({ ...DEFAULT_CONFIG, areaMapping: { TIX: 'booking' } }), h);
  assert.notEqual(rulesHash({ ...DEFAULT_CONFIG, windowDays: 60 }), h);
  assert.notEqual(rulesHash({ ...DEFAULT_CONFIG, levels: { ...DEFAULT_CONFIG.levels, 'stale-runbook': 'off' } }), h);
  assert.equal(rulesHash({}), h); // unset = the defaults
  assert.equal(fnv1a(''), '811c9dc5');
});
