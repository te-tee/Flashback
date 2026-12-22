import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evalGuard, parseGuard } from '../src/engine/guards.js';

// The two true stories on the start page and in the docs, checked against the snapshots they come from.
const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const s = read('ui/src/proof/stories.json');
const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

test('stories: the GitLab.com times and the words “recurrence” are in the public snapshot', () => {
  const inc = new Map(read('data/gitlab/production.json').incidents.map((i) => [i.iid, i]));
  const { first, second, gapMinutes, date } = s.gitlab;
  for (const x of [first, second]) {
    const i = inc.get(x.iid);
    assert.ok(i.created_at.startsWith(date));
    assert.match(i.excerpt, new RegExp(`${x.from}[^\\n]*${x.to}[^\\n]*${x.minutes}`));
    assert.equal(min(x.to) - min(x.from), x.minutes);
    assert.ok(x.url.endsWith(`/issues/${x.iid}`));
  }
  assert.equal(min(second.from) - min(first.to), gapMinutes);
  assert.match(inc.get(second.iid).excerpt, new RegExp(`${second.quote} of https?://\\S+/${first.iid}\\b`));
  assert.match(inc.get(second.iid).title, /re-deployed/);
});

test('stories: the Airflow line is one of the right stops, the rule stops it, and the fixed line passes', () => {
  const a = s.airflow;
  const stop = read('data/code-rule/results.json').stops.find((x) => x.commit === a.added.commit);
  assert.deepEqual({ project: stop.project, date: stop.date, path: stop.path, line: stop.line, right: stop.right }, { project: 'airflow', date: a.added.date, path: a.path, line: a.line, right: true });
  assert.equal((Date.parse(a.fixed.date) - Date.parse(a.added.date)) / 864e5, a.days);
  const broken = (text) => evalGuard(parseGuard(a.guard), { code: [{ path: a.path, lines: [{ kind: 'add', line: a.line, text }] }] }).broken;
  assert.equal(broken(a.code), true);
  assert.equal(broken(a.fixedCode), false);
});
