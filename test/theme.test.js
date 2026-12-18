import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// R20: the judge sandbox runs outside Jira, so nobody supplies the --ds-* tokens; sandbox.css defines their dark values.
// A token the app uses without a dark value silently falls back to its light hex in dark mode (unreadable hovers,
// light pills on dark surfaces). Font tokens are theme-independent.

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const used = (css) => new Set([...css.matchAll(/var\((--ds-[a-z-]+)/g)].map((m) => m[1]));

test('every --ds-* colour/shadow token the app uses has a dark value in the sandbox', () => {
  const sandbox = read('../ui/sandbox/sandbox.css');
  const dark = sandbox.slice(sandbox.indexOf('prefers-color-scheme: dark'), sandbox.indexOf('color-scheme: dark;'));
  const defined = new Set([...dark.matchAll(/(--ds-[a-z-]+)\s*:/g)].map((m) => m[1]));
  const missing = [...new Set([...used(read('../ui/src/styles.css')), ...used(sandbox)])].filter((t) => !t.startsWith('--ds-font') && !defined.has(t));
  assert.deepEqual(missing, [], `no dark value for: ${missing.join(', ')}`);
});
