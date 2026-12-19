import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

// R30 CI gate tokens. Only a SHA-256 of the token is stored (Forge secret storage); the token itself is shown once to
// the admin who created it. Pure apart from node:crypto, unit-tested in test/ciauth.test.js.

export const TOKEN_PREFIX = 'fbci_';
export const newToken = () => `${TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`;
export const hashToken = (token) => createHash('sha256').update(String(token), 'utf8').digest('hex');

/** The token a request carries: `Authorization: Bearer <token>` or `X-Flashback-Token: <token>`. Forge lower-cases
 *  header names and gives each as an array. */
export function tokenFrom(headers = {}) {
  const get = (name) => {
    const v = headers[name] ?? headers[name.toLowerCase()];
    return Array.isArray(v) ? v[0] : v;
  };
  const auth = String(get('authorization') ?? '');
  const m = auth.match(/^Bearer\s+(\S+)$/i);
  return m ? m[1] : String(get('x-flashback-token') ?? '').trim() || null;
}

/** Constant-time check of a presented token against the stored hash. */
export function tokenMatches(presented, storedHash) {
  if (!presented || !storedHash || !presented.startsWith(TOKEN_PREFIX)) return false;
  const a = Buffer.from(hashToken(presented), 'hex');
  const b = Buffer.from(String(storedHash), 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
