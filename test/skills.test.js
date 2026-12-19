import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

// Rovo skills: every skill in the manifest has a SKILL.md whose name matches its key, and depends only on real actions.
const manifest = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');
const actions = new Set([...manifest.matchAll(/^    - key: ([a-z-]+)\n      name: [^\n]+\n      function: rovo-/gm)].map((m) => m[1]));
const skills = [...manifest.matchAll(/- key: ([a-z-]+)\n      source:\n        dir: (skills\/[a-z-]+)\n      dependencies:\n        tools:\n((?:          - [a-z-]+\n)+)/g)];

test('skills: three Rovo skills, each with a SKILL.md named after its key, using only defined actions', () => {
  assert.equal(skills.length, 3);
  assert.ok(actions.size >= 9);
  for (const [, key, dir, tools] of skills) {
    const file = new URL(`../${dir}/SKILL.md`, import.meta.url);
    assert.ok(existsSync(file), `${dir}/SKILL.md`);
    assert.match(readFileSync(file, 'utf8'), new RegExp(`^---\\nname: ${key}\\n`));
    for (const t of tools.trim().split('\n').map((l) => l.replace(/^\s*- /, ''))) assert.ok(actions.has(t), `${key} uses unknown action ${t}`);
  }
});
