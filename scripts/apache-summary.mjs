#!/usr/bin/env node
// R15: the ~2 KB summary of the Apache Flink evaluation that ships with the UI (the Accuracy tab's "Apache Flink" view).
// Same shape as engine/proof.js proofOf(), so demo and real data render with one component. Numbers are copied, never
// recomputed here: data/apache/flink-results.json (from scripts/apache-eval.mjs) stays the single source.
// Usage: node scripts/apache-summary.mjs [data/apache/flink-results.json] [ui/src/proof/flink.json]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const [src = 'data/apache/flink-results.json', out = 'ui/src/proof/flink.json'] = process.argv.slice(2);
const r = JSON.parse(await readFile(src, 'utf8'));

const rule = (x) => ({ flagged: x.flagged, flagRate: x.flagRate, caught: x.caught, recall: x.recall, precision: x.precision, lift: x.lift });
const view = (v) => ({ ships: v.flashback.changes, causing: v.flashback.causingChanges, baseRate: v.flashback.baseRate, flashback: rule(v.flashback), baseline: rule(v.baselineB1), liftOverBaseline: v.liftOverB1, go: v.go });

const summary = {
  source: 'Apache Flink (issues.apache.org/jira, project FLINK)',
  snapshot: r.fetchedAt.slice(0, 10),
  prereg: { commit: '9da8d07', path: 'docs/prereg.md', url: 'https://github.com/te-tee/Flashback/blob/9da8d07/docs/prereg.md' },
  result: { path: 'docs/apache-result.md', url: 'https://github.com/te-tee/Flashback/blob/main/docs/apache-result.md' },
  bugs: r.counts.bugs,
  ...view(r.primary),
  seriousOnly: view(r.secondarySeriousOnly),
  shippedBy2024: view(r.secondaryShippedBy2024),
  perCheck: r.perCheck,
};
await mkdir(dirname(out), { recursive: true });
await writeFile(out, `${JSON.stringify(summary, null, 2)}\n`);
console.log(`wrote ${out}`);
