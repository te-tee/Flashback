// Replays one lesson about code over every commit of real projects, through the functions the pull request gate uses.
// Method (written first): docs/code-rule-method.md.  node scripts/code-rule-replay.mjs <folder with the clones> <out.json>
import { spawn, execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseGuard, evalGuard } from '../src/engine/guards.js';
import { codeHunks } from '../src/engine/diff.js';

const PROJECTS = ['airflow', 'zulip', 'certbot', 'conda'];
const VERBS = ['requests.get(', 'requests.post('];
const RULES = VERBS.map((v) => parseGuard(`code "${v}" needs "timeout"`));
const SKIP = /(^|\/)(tests?|testing|examples?|example_dags|docs?|_vendor|vendor|vendored|third_party)(\/|$)|(^|\/)(test_[^/]*|[^/]*_test|conftest)\.py$/i;

const [dir, out] = process.argv.slice(2);
const result = {};
for (const project of PROJECTS) {
  const cwd = path.join(dir, project);
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim();
  const git = spawn('git', ['log', '--reverse', '--no-merges', '-p', '--no-color', '--no-ext-diff', '--format=%x01%H %cs', '--', '*.py'], { cwd });
  let commit = null;
  let buf = [];
  let commits = 0;
  let ms = 0;
  const found = [];
  const check = () => {
    if (!commit) return;
    const t = performance.now();
    const all = codeHunks(buf.join('\n')).filter((h) => h.path && !SKIP.test(h.path));
    if (all.length) {
      commits++;
      for (const h of all) {
        for (const [i, g] of RULES.entries()) {
          const r = evalGuard(g, { code: [h] });
          const added = h.lines.filter((l) => l.kind === 'add' && l.text.includes(VERBS[i])).map((l) => l.line);
          if (r.broken || added.length) found.push({ sha: commit.sha, date: commit.date, path: h.path, verb: VERBS[i], flagged: r.broken ? r.at.line : null, added });
        }
      }
    }
    ms += performance.now() - t;
  };
  for await (const line of createInterface({ input: git.stdout, crlfDelay: Infinity })) {
    if (line[0] === '\x01') {
      check();
      const [sha, date] = line.slice(1).split(' ');
      commit = { sha, date };
      buf = [];
    } else buf.push(line);
  }
  check();
  result[project] = { head, commits, msPerCommit: Math.round((ms / commits) * 100) / 100, found };
  console.log(project, commits, 'commits,', found.filter((f) => f.flagged).length, 'flags');
}
writeFileSync(out, JSON.stringify(result));
