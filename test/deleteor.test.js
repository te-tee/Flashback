import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deleteOr } from '../src/seed/deleteOr.js';

const fails = (...codes) => {
  const calls = { del: 0, aside: 0 };
  const del = async () => {
    const status = codes[calls.del++];
    if (status) throw Object.assign(new Error(`failed (${status})`), { status });
  };
  return { calls, run: () => deleteOr(del, async () => void calls.aside++, async () => {}) };
};

test('demo reset: a server error on one page is tried again, then the page is set aside; the reset never stops there', async () => {
  const once = fails(500);
  await once.run();
  assert.deepEqual(once.calls, { del: 2, aside: 0 });
  const twice = fails(500, 503);
  await twice.run();
  assert.deepEqual(twice.calls, { del: 2, aside: 1 });
  const refused = fails(403);
  await refused.run();
  assert.deepEqual(refused.calls, { del: 1, aside: 1 });
  const gone = fails(500, 404);
  await gone.run();
  assert.deepEqual(gone.calls, { del: 2, aside: 0 });
  await assert.rejects(fails(400).run(), /400/);
});
