#!/usr/bin/env node
// Study 2: one-off fetch of GitLab.com's public production tracker for docs/prereg-2.md.
// Dev-only, never shipped in the Forge app. Unauthenticated REST, one request at a time with a pause.
// Stores only iid, dates, labels, title, a cleaned description excerpt and referenced production issue numbers.
// No authors, assignees, usernames, notes or emails. Not affiliated with GitLab.
// Usage: node scripts/gitlab-fetch.mjs [outFile]   (default: data/gitlab/production.json)
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const PROJECT = 'gitlab-com/gl-infra/production';
const BASE = `https://gitlab.com/api/v4/projects/${encodeURIComponent(PROJECT)}`;
const OUT = process.argv[2] ?? 'data/gitlab/production.json';
const PAUSE_MS = 1500;
const PAGE = 100;
const EXCERPT = 2000, REVIEW_EXCERPT = 8000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path, tries = 6) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(BASE + path, { headers: { Accept: 'application/json', 'User-Agent': 'flashback-research-script' } });
    if (res.ok) return { body: await res.json(), headers: res.headers };
    if (res.status === 429 || res.status >= 500) {
      const wait = Number(res.headers.get('retry-after')) * 1000 || PAUSE_MS * 2 ** (i + 1);
      await sleep(wait);
      continue;
    }
    throw new Error(`${res.status} ${path}`);
  }
  throw new Error(`gave up: ${path}`);
}

// Production issue numbers the full description references: full URLs, "production#N" and bare "#N" (same project).
const REF_RES = [/gitlab-com\/gl-infra\/production\/-\/issues\/(\d+)/g, /production#(\d+)/g, /(?<![\w/&#])#(\d{3,6})\b/g];
export function refsOf(text = '') {
  const t = text.replace(/<!--[\s\S]*?-->/g, '');
  const out = new Set();
  for (const re of REF_RES) for (const m of t.matchAll(re)) out.add(Number(m[1]));
  return [...out].sort((a, b) => a - b);
}

/** Remove HTML comments, people and emails. Names never reach the snapshot. */
export function clean(text = '') {
  return text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)*/g, '@user') // emails and user@host prompts
    .replace(/(^|[^\w])@[A-Za-z0-9_.][\w.-]*/g, '$1@user')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function minimise(issue, kind) {
  const desc = issue.description ?? '';
  return {
    iid: issue.iid,
    kind,
    created_at: issue.created_at,
    closed_at: issue.closed_at ?? null,
    labels: issue.labels ?? [],
    title: clean(issue.title ?? ''),
    excerpt: clean(desc).slice(0, kind === 'review' ? REVIEW_EXCERPT : EXCERPT),
    refs: refsOf(desc).filter((n) => n !== issue.iid),
  };
}

async function list(label, from, to) {
  const out = [];
  for (let page = 1; ; page++) {
    const q = `/issues?labels=${encodeURIComponent(label)}&state=all&scope=all&order_by=created_at&sort=asc&created_after=${from}&created_before=${to}&per_page=${PAGE}&page=${page}`;
    const { body, headers } = await get(q);
    out.push(...body);
    process.stdout.write(`\r  ${label}: ${out.length}/${headers.get('x-total') ?? '?'}   `);
    if (body.length < PAGE) break;
    await sleep(PAUSE_MS);
  }
  process.stdout.write('\n');
  return out;
}

async function main() {
  const incidents = (await list('incident', '2022-01-01T00:00:00Z', '2025-03-01T00:00:00Z')).map((i) => minimise(i, 'incident'));
  await sleep(PAUSE_MS);
  const changes = (await list('change', '2023-01-01T00:00:00Z', '2025-01-01T00:00:00Z')).map((i) => minimise(i, 'change'));
  await sleep(PAUSE_MS);
  const reviews = (await list('incident-review', '2015-01-01T00:00:00Z', '2025-03-01T00:00:00Z')).map((i) => minimise(i, 'review'));

  // incidents a review links to that are outside the incident range
  const known = new Set([...incidents, ...changes, ...reviews].map((i) => i.iid));
  const missing = [...new Set(reviews.flatMap((r) => r.refs))].filter((n) => !known.has(n));
  console.log(`review references outside the ranges: ${missing.length}`);
  const extra = [];
  for (const iid of missing) {
    await sleep(PAUSE_MS);
    try {
      const { body } = await get(`/issues/${iid}`);
      if ((body.labels ?? []).includes('incident')) extra.push(minimise(body, 'incident'));
    } catch (e) {
      console.log(`  skip #${iid}: ${e.message}`);
    }
  }

  const data = {
    source: `gitlab.com, project ${PROJECT} (public production tracker)`,
    fetchedAt: new Date().toISOString(),
    note: 'Public GitLab.com production tracker, snapshot of the date above, names removed (no authors, assignees, usernames, notes; @mentions and emails replaced with @user). Not affiliated with GitLab. Fields: iid, dates, labels, title, cleaned description excerpt, referenced production issue numbers.',
    prereg: 'docs/prereg-2.md',
    incidents: [...incidents, ...extra].sort((a, b) => a.iid - b.iid),
    changes,
    reviews,
  };
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(data));
  console.log(`wrote ${OUT}: ${data.incidents.length} incidents (${extra.length} by number), ${changes.length} changes, ${reviews.length} reviews`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
