#!/usr/bin/env node
// R43: compact data for the Fault lines view (Release Radar → Accuracy → GitLab.com, and the sandbox's welcome).
// Every change-caused incident of study 2's Q1 with the service it hit and whether an incident review was on file.
// Deterministic and offline. Usage: node scripts/gitlab-quakes.mjs [data/gitlab/production.json] [ui/src/proof/gitlab-quakes.json]
import { readFile, writeFile } from 'node:fs/promises';
import { q1Detail } from './gitlab-eval.mjs';

const DAY = 864e5;
const FROM = Date.parse('2023-01-01T00:00:00Z');

export function quakes(data) {
  const { rows, reviews } = q1Detail(data);
  // one service per incident for the layout: its first service by name (the view says incidents can touch several)
  const services = new Map();
  const svc = (k, name) => services.get(k) ?? services.set(k, { id: k, name, incidents: 0, warned: 0, reviews: 0 }).get(k);
  const day = (iso) => Math.round((Date.parse(iso) - FROM) / DAY);
  const inc = rows.map((r) => {
    const k = r.services[0];
    const s = svc(k, r.names[r.services.indexOf(k)] ?? r.names[0] ?? k);
    s.incidents += 1;
    if (r.reviewOnFile) s.warned += 1;
    return { id: r.iid, d: day(r.at), s: k, sev: r.severe ? 1 : 0, rv: r.reviewOnFile };
  });
  const rev = reviews
    .flatMap((r) => r.services.filter((k) => services.has(k)).map((k) => ({ id: r.iid, d: day(r.at), s: k })))
    .sort((a, b) => a.d - b.d);
  for (const r of rev) services.get(r.s).reviews += 1;
  const list = [...services.values()].sort((a, b) => b.incidents - a.incidents || a.id.localeCompare(b.id));
  return {
    source: 'GitLab.com public production tracker (gitlab-com/gl-infra/production), 2023-24, names removed. Not affiliated with GitLab.',
    from: '2023-01-01',
    days: 731,
    total: inc.length,
    warned: inc.filter((i) => i.rv).length,
    services: list,
    incidents: inc,
    reviews: rev,
  };
}

async function main() {
  const IN = process.argv[2] ?? 'data/gitlab/production.json';
  const OUT = process.argv[3] ?? 'ui/src/proof/gitlab-quakes.json';
  const out = quakes(JSON.parse(await readFile(IN, 'utf8')));
  await writeFile(OUT, JSON.stringify(out) + '\n');
  console.log(`${out.warned} of ${out.total} incidents had a review on file; ${out.services.length} services; ${out.reviews.length} review marks → ${OUT}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
