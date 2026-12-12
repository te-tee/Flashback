#!/usr/bin/env node
// R12 spike: evaluate the history half of Flashback on the Apache snapshot, exactly as docs/prereg.md says.
// Usage: node scripts/apache-eval.mjs [data/apache/flink.json] [data/apache/flink-results.json]
import { readFile, writeFile } from 'node:fs/promises';
import { checkChange } from '../src/engine/checkChange.js';
import { asOf } from '../src/engine/context.js';
import { FLAGGED } from '../src/engine/eval.js';

const IN = process.argv[2] ?? 'data/apache/flink.json';
const OUT = process.argv[3] ?? 'data/apache/flink-results.json';
const DAY = 864e5;
const iso = (s) => (s ? new Date(s).toISOString() : null);
const INPUT_FROM = '2022-10-01T00:00:00.000Z', INPUT_TO = '2024-12-31T23:59:59.999Z';
const SERIOUS = new Set(['Blocker', 'Critical']);
const DEP_RE = /is blocked by|depends on/i;

const data = JSON.parse(await readFile(IN, 'utf8'));
const releaseOf = new Map(data.versions.filter((v) => v.releaseDate).map((v) => [v.name, `${v.releaseDate}T00:00:00.000Z`]));
const counts = { shipFromVersion: 0, shipFromResolution: 0, componentFallback: 0, linksWithoutAddDate: 0 };

/** Ship date per prereg: earliest fix version released on/after resolution (≤ 365 days later), else resolution. */
function shipDate(c) {
  const res = iso(c.resolved), resDay = res.slice(0, 10);
  const cands = c.fixVersions.map((n) => releaseOf.get(n)).filter((d) => d && d.slice(0, 10) >= resDay && new Date(d) - new Date(res) <= 365 * DAY).sort();
  if (cands.length) { counts.shipFromVersion++; return cands[0]; }
  counts.shipFromResolution++; return res;
}

/** Components as of time t: undo changelog edits made after t. */
function componentsAt(issue, t) {
  if (!issue.componentHistory?.length) return issue.components;
  const set = new Set(issue.components);
  for (const h of [...issue.componentHistory].sort((a, b) => (a.at < b.at ? 1 : -1))) {
    if (iso(h.at) <= t) break;
    if (h.to) set.delete(h.to);
    if (h.from) set.add(h.from);
  }
  return [...set];
}

const resolvedAt = new Map([...data.changes, ...data.bugs, ...data.deps].map((i) => [i.key, iso(i.resolved)]));
const bugs = data.bugs.map((b) => ({ ...b, createdIso: iso(b.created), resolvedIso: iso(b.resolved) }));
const seriousInputs = bugs.filter((b) => SERIOUS.has(b.priority) && b.createdIso >= INPUT_FROM && b.createdIso <= INPUT_TO);
const changes = data.changes.map((c) => ({ ...c, ship: shipDate(c) }));
const changeByKey = new Map(changes.map((c) => [c.key, c]));
for (const c of changes) if (!c.changelogComplete) counts.componentFallback++;

// ---- labels (answer key; never an input) ----
const causedBy = new Map(); // regression key -> Set(change keys)
const addCause = (r, c) => { if (!causedBy.has(r)) causedBy.set(r, new Set()); causedBy.get(r).add(c); };
for (const b of bugs) for (const l of b.links) if (l.type === 'Problem/Incident' && /is caused by/i.test(l.relation)) addCause(b.key, l.key);
const bugByKey = new Map(bugs.map((b) => [b.key, b]));
for (const c of changes) for (const l of c.links) if (l.type === 'Problem/Incident' && /^causes$/i.test(l.relation) && bugByKey.has(l.key)) addCause(l.key, c.key);
function labels(seriousOnly) {
  const out = []; // { regression, change }
  for (const [r, cs] of causedBy) {
    const bug = bugByKey.get(r); if (!bug) continue;
    if (seriousOnly && !SERIOUS.has(bug.priority)) continue;
    for (const ck of cs) {
      const c = changeByKey.get(ck); if (!c) continue;
      const lag = new Date(bug.createdIso) - new Date(c.ship);
      if (lag > 0 && lag <= 180 * DAY) out.push({ regression: r, change: ck });
    }
  }
  return out;
}

// ---- Flashback (same engine, as of each ship date) ----
function flashback(c) {
  const t = c.ship;
  const links = c.links.filter((l) => { if (!l.addedAt) { counts.linksWithoutAddDate++; return true; } return iso(l.addedAt) <= t; })
    .map((l) => {
      const r = resolvedAt.get(l.key);
      const done = DEP_RE.test(l.relation) ? !!r && r <= t : true;
      return { key: l.key, relation: l.relation, type: l.type, summary: '', status: done ? 'Done' : 'Open', statusCategory: done ? 'done' : 'new' };
    });
  const fired = new Set(); let verdict = 'ready';
  for (const comp of componentsAt(c, t)) {
    const incidents = seriousInputs
      .filter((b) => b.key !== c.key && b.createdIso < t && componentsAt(b, t).includes(comp))
      .map((b) => ({ key: b.key, summary: '', serious: true, resolved: !!b.resolvedIso && b.resolvedIso < t, occurredAt: b.createdIso, resolvedAt: b.resolvedIso }));
    const ctx = {
      now: t, issue: { key: c.key, summary: '', description: '', subtasks: [], links, statusCategory: 'indeterminate' },
      area: { key: comp, name: comp, source: 'component', lead: null },
      incidents, pages: [], lessons: [], searched: {}, config: { levels: { 'no-rollback-plan': 'off' } },
    };
    const r = checkChange(asOf(ctx, t));
    r.findings.forEach((f) => fired.add(f.checkId));
    if (r.verdict === 'blocked' || (r.verdict === 'care' && verdict === 'ready')) verdict = r.verdict;
  }
  return { flagged: FLAGGED.has(verdict), verdict, checks: [...fired] };
}

// ---- Baseline B1: any bug (any priority) in the component in the 90 days before ship ----
function baseline(c) {
  const t = c.ship, from = new Date(new Date(t) - 90 * DAY).toISOString();
  const comps = new Set(componentsAt(c, t));
  return { flagged: bugs.some((b) => b.key !== c.key && b.createdIso >= from && b.createdIso < t && componentsAt(b, t).some((x) => comps.has(x))) };
}

function metrics(rows, labelList) {
  const causing = new Set(labelList.map((l) => l.change));
  const n = rows.length, flagged = rows.filter((r) => r.flagged);
  const tp = flagged.filter((r) => causing.has(r.key)).length;
  const inScope = labelList.filter((l) => rows.some((r) => r.key === l.change));
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const caught = inScope.filter((l) => byKey.get(l.change)?.flagged).length;
  const base = rows.filter((r) => causing.has(r.key)).length / n;
  const precision = flagged.length ? tp / flagged.length : 0;
  return {
    changes: n, flagged: flagged.length, flagRate: +(flagged.length / n).toFixed(4),
    causingChanges: rows.filter((r) => causing.has(r.key)).length, baseRate: +base.toFixed(4),
    regressions: inScope.length, caught, recall: +(inScope.length ? caught / inScope.length : 0).toFixed(4),
    tp, precision: +precision.toFixed(4), lift: +(base ? precision / base : 0).toFixed(2),
  };
}

const t0 = Date.now();
const rowsFb = [], rowsB1 = [];
for (const c of changes) {
  const fb = flashback(c), b1 = baseline(c);
  rowsFb.push({ key: c.key, ship: c.ship, ...fb });
  rowsB1.push({ key: c.key, ship: c.ship, ...b1 });
}
const perCheck = {};
const L = labels(false), Ls = labels(true);
const causing = new Set(L.map((l) => l.change));
for (const r of rowsFb) for (const id of r.checks) { perCheck[id] ??= { fired: 0, causing: 0 }; perCheck[id].fired++; if (causing.has(r.key)) perCheck[id].causing++; }

const subset = (rows) => rows.filter((r) => r.ship <= INPUT_TO);
const report = (rows1, rowsB, lab) => {
  const fb = metrics(rows1, lab), b1 = metrics(rowsB, lab);
  return { flashback: fb, baselineB1: b1, b0: { precision: fb.baseRate },
    liftOverB1: +(b1.precision ? fb.precision / b1.precision : 0).toFixed(2),
    go: fb.precision >= 1.5 * b1.precision && fb.precision >= 1.5 * fb.baseRate && fb.recall >= 0.2 };
};
const results = {
  prereg: 'docs/prereg.md', source: data.source, fetchedAt: data.fetchedAt, evaluatedAt: new Date().toISOString(),
  counts: { ...counts, changes: changes.length, seriousInputs: seriousInputs.length, bugs: bugs.length },
  primary: report(rowsFb, rowsB1, L),
  secondarySeriousOnly: report(rowsFb, rowsB1, Ls),
  secondaryShippedBy2024: report(subset(rowsFb), subset(rowsB1), L),
  perCheck,
};
await writeFile(OUT, JSON.stringify({ ...results, rows: rowsFb.map(({ key, ship, verdict, checks }) => ({ key, ship, verdict, checks })) }));
console.log(JSON.stringify(results, null, 1));
console.error(`evaluated in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
