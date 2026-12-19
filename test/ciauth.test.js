import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newToken, hashToken, tokenFrom, tokenMatches } from '../src/ciAuth.js';

test('ci auth: tokens are long, prefixed and only their hash matches', () => {
  const t = newToken();
  assert.match(t, /^fbci_[A-Za-z0-9_-]{43}$/);
  const h = hashToken(t);
  assert.equal(tokenMatches(t, h), true);
  assert.equal(tokenMatches(newToken(), h), false);
  assert.equal(tokenMatches(h, h), false, 'the stored hash is not a token');
  assert.equal(tokenMatches(null, h), false);
  assert.equal(tokenMatches(t, null), false, 'no token configured: nothing matches');
});

test('ci auth: token read from Bearer or X-Flashback-Token, Forge header arrays', () => {
  assert.equal(tokenFrom({ authorization: ['Bearer fbci_abc'] }), 'fbci_abc');
  assert.equal(tokenFrom({ 'x-flashback-token': ['fbci_xyz'] }), 'fbci_xyz');
  assert.equal(tokenFrom({ authorization: ['Basic Zm9v'] }), null);
  assert.equal(tokenFrom({}), null);
});
