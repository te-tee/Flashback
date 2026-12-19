import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { A11Y_SCREENS } from '../ui/sandbox/a11yScreens.js';

// Every number the judges read is checked against the thing it counts, so the docs can't drift from the code.
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const DOCS = ['README.md', 'JUDGES.md', 'FACTS.md', 'docs/DEVPOST.md'];
const WORDS = { three: 3, ten: 10, eleven: 11, twelve: 12 };
const num = (s) => WORDS[s.toLowerCase()] ?? Number(s.replace(/,/g, ''));

const unitTests = readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.test.js')).reduce((n, f) => n + (read(`test/${f}`).match(/^test\(/gm) ?? []).length, 0);
const e2eChecks = (read('test/e2e/sandbox.e2e.cjs').match(/\bcheck\(/g) ?? []).length;
const manifest = read('manifest.yml');
const block = (name) => manifest.split(`\n  ${name}:\n`)[1]?.split(/\n  [a-z]/)[0] ?? '';
const rovoActions = (block('action').match(/^    - key: /gm) ?? []).length;
const rovoSkills = (block('rovo:skill').match(/^    - key: /gm) ?? []).length;

function claims(re) {
  return DOCS.flatMap((d) => [...read(d).matchAll(re)].map((m) => ({ doc: d, n: num(m[1]), text: m[0] })));
}

test('facts: test counts in the docs match the test files and the end-to-end script', () => {
  const t = claims(/\b(\d[\d,]*) (?:unit )?tests\b/g);
  assert.ok(t.length >= 3, 'the docs state the test count');
  for (const c of t) assert.equal(c.n, unitTests, `${c.doc}: "${c.text}" (there are ${unitTests})`);
  const e = claims(/\b(\d+) end-to-end checks\b/g);
  assert.ok(e.length >= 2, 'the docs state the end-to-end count');
  for (const c of e) assert.equal(c.n, e2eChecks, `${c.doc}: "${c.text}" (there are ${e2eChecks})`);
});

test('facts: accessibility screens, Rovo actions and skills match the code and the manifest', () => {
  const s = claims(/\b(\d+) (?:sandbox )?screens\b/g);
  assert.ok(s.length >= 2);
  for (const c of s) assert.equal(c.n, A11Y_SCREENS.length, `${c.doc}: "${c.text}"`);
  for (const c of claims(/\b(\d+) screen checks\b/g)) assert.equal(c.n, A11Y_SCREENS.length * 2, `${c.doc}: "${c.text}"`);
  for (const c of claims(/\b(ten|\d+) (?:Rovo )?actions\b/gi)) assert.equal(c.n, rovoActions, `${c.doc}: "${c.text}"`);
  for (const c of claims(/\b(three|\d+) (?:reusable )?(?:\*\*)?Rovo skills\b/gi)) assert.equal(c.n, rovoSkills, `${c.doc}: "${c.text}"`);
  assert.equal(rovoActions, 10);
  assert.equal(rovoSkills, 3);
});
