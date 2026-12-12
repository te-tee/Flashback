#!/usr/bin/env node
// R12 spike: one-off fetch of public Apache Jira history (FLINK) for docs/prereg.md.
// Dev-only, never shipped in the Forge app. Anonymous REST, one request at a time with a pause.
// Stores only keys, dates, types, priorities, resolutions, component/version names and link edges (no text, no people).
// Usage: node scripts/apache-history.mjs [outFile]   (default: data/apache/flink.json)
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const BASE = 'https://issues.apache.org/jira/rest/api/2';
const PROJECT = 'FLINK';
const OUT = process.argv[2] ?? 'data/apache/flink.json';
const PAUSE_MS = 1200;
const PAGE = 100;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path, tries = 4) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(BASE + path, { headers: { Accept: 'application/json', 'User-Agent': 'flashback-research-script' } });
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) { await sleep(PAUSE_MS * (i + 2) * 2); continue; }
    throw new Error(`${res.status} ${path}`);
  }
  throw new Error(`gave up: ${path}`);
}

const FIELDS = 'issuetype,priority,resolution,resolutiondate,created,components,fixVersions,issuelinks';

/** History of a field from the changelog: [{ at, from, to }] (strings as Jira shows them). */
const historyOf = (changelog, field) =>
  (changelog?.histories ?? []).flatMap((h) => h.items.filter((it) => it.field === field).map((it) => ({ at: h.created, from: it.fromString ?? null, to: it.toString ?? null })));

const LINK_KEY = /([A-Z][A-Z0-9_]+-\d+)\s*$/;
function minimise(issue) {
  const f = issue.fields;
  const links = (f.issuelinks ?? []).map((l) => {
    const other = l.inwardIssue ?? l.outwardIssue;
    return { type: l.type.name, relation: l.inwardIssue ? l.type.inward : l.type.outward, key: other.key };
  });
  // first time each link appeared in the changelog ("This issue is blocked by FLINK-1")
  const linkAdded = {};
  for (const h of historyOf(issue.changelog, 'Link')) {
    const k = h.to?.match(LINK_KEY)?.[1];
    if (k && !(k in linkAdded)) linkAdded[k] = h.at;
  }
  for (const l of links) l.addedAt = linkAdded[l.key] ?? null;
  return {
    key: issue.key,
    type: f.issuetype?.name ?? null,
    priority: f.priority?.name ?? null,
    resolution: f.resolution?.name ?? null,
    created: f.created,
    resolved: f.resolutiondate ?? null,
    components: (f.components ?? []).map((c) => c.name),
    componentHistory: historyOf(issue.changelog, 'Component'),
    changelogComplete: (issue.changelog?.total ?? 0) <= (issue.changelog?.histories?.length ?? 0),
    fixVersions: (f.fixVersions ?? []).map((v) => v.name),
    links,
  };
}

async function search(jql, { expand = 'changelog', fields = FIELDS } = {}) {
  const out = [];
  for (let startAt = 0; ; startAt += PAGE) {
    const q = `/search?jql=${encodeURIComponent(jql)}&startAt=${startAt}&maxResults=${PAGE}&fields=${fields}${expand ? `&expand=${expand}` : ''}`;
    const page = await get(q);
    out.push(...page.issues);
    process.stdout.write(`\r  ${out.length}/${page.total}   `);
    if (startAt + PAGE >= page.total || !page.issues.length) break;
    await sleep(PAUSE_MS);
  }
  process.stdout.write('\n');
  return out;
}

async function main() {
  console.log('versions');
  const versions = (await get(`/project/${PROJECT}/versions`)).map((v) => ({ name: v.name, releaseDate: v.releaseDate ?? null, released: !!v.released }));

  console.log('changes (Fixed, resolved 2023–2024, with a component)');
  const changes = (await search(`project = ${PROJECT} AND resolution = Fixed AND resolved >= "2023-01-01" AND resolved <= "2024-12-31 23:59" AND component is not EMPTY ORDER BY key`)).map(minimise);

  // Bugs: inputs (serious, created 2022-10-01..2024-12-31, per prereg) and labels (any priority, up to 180 days after
  // the latest possible ship date). One query for both; the evaluation applies each range.
  console.log('bugs (created 2022-10-01 .. 2026-06-30)');
  const bugs = (await search(`project = ${PROJECT} AND issuetype = Bug AND created >= "2022-10-01" AND created <= "2026-06-30" ORDER BY key`)).map(minimise);

  // Resolution dates of dependencies ("is blocked by" / "depends on") that aren't already in the sets above.
  const known = new Map([...changes, ...bugs].map((i) => [i.key, i]));
  const depKeys = [...new Set(changes.flatMap((c) => c.links.filter((l) => /is blocked by|depends on/i.test(l.relation)).map((l) => l.key)))].filter((k) => !known.has(k));
  console.log(`dependencies to look up: ${depKeys.length}`);
  const deps = [];
  for (let i = 0; i < depKeys.length; i += 50) {
    const chunk = depKeys.slice(i, i + 50);
    const res = await search(`key in (${chunk.join(',')})`, { expand: '', fields: 'resolutiondate,created' });
    deps.push(...res.map((d) => ({ key: d.key, created: d.fields.created, resolved: d.fields.resolutiondate ?? null })));
    await sleep(PAUSE_MS);
  }

  const data = {
    source: `issues.apache.org/jira, project ${PROJECT}`,
    fetchedAt: new Date().toISOString(),
    note: 'Public Apache Jira history, minimised: keys, dates, types, priorities, components, versions and link edges only. Not affiliated with the ASF.',
    versions, changes, bugs, deps,
  };
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(data));
  console.log(`wrote ${OUT}: ${changes.length} changes, ${bugs.length} bugs, ${deps.length} deps, ${versions.length} versions`);
}

main().catch((e) => { console.error(e); process.exit(1); });
