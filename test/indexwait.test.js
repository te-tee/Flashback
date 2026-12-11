import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indexQuery, indexDecision, INDEX_MAX_WAIT_MS } from '../src/seed/indexWait.js';

test('index wait: CQL names exactly the seeded pages through the area labels', () => {
  assert.equal(indexQuery(['101', 102], ['area-booking', 'area-e-tickets', 'area-booking']), 'type = page AND label in ("area-booking", "area-e-tickets") AND id in (101, 102)');
  assert.equal(indexQuery([], ['area-booking']), null);
  assert.equal(indexQuery(['1); delete', '7'], ['area-booking', 'bad"label']), 'type = page AND label in ("area-booking") AND id in (7)', 'only numeric ids and plain labels reach the query');
});

test('index wait: ready when all pages are found, waits, then gives up after the cap', () => {
  assert.equal(indexDecision({ found: 5, expected: 5, since: 0, now: 1 }), 'ready');
  assert.equal(indexDecision({ found: 3, expected: 5, since: 0, now: 10000 }), 'wait');
  assert.equal(indexDecision({ found: 3, expected: 5, since: 0, now: INDEX_MAX_WAIT_MS }), 'give-up');
});
