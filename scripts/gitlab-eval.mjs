#!/usr/bin/env node
// Study 2: evaluate written lessons on the GitLab production tracker snapshot, exactly as docs/prereg-2.md says.
// Deterministic and offline: same snapshot in, same results out (test/gitlab-proof.test.js recomputes and compares).
// Usage: node scripts/gitlab-eval.mjs [data/gitlab/production.json] [data/gitlab/results.json]
import { readFile, writeFile } from 'node:fs/promises';
import { keywords } from '../src/engine/checks.js';

const DAY = 864e5;
const WINDOW_FROM = Date.parse('2023-01-01T00:00:00Z'), WINDOW_TO = Date.parse('2025-01-01T00:00:00Z'); // [from, to)
const CHANGE_RC = new Set(['RootCause::Software-Change', 'RootCause::Config-Change', 'RootCause::Feature-Flag', 'RootCause::DB-Migration']);
const EXCLUDED_RC = new Set(['RootCause::FalseAlarm', 'RootCause::Needed', 'RootCause::Indeterminate']);
const SEVERE = new Set(['severity::1', 'severity::2']);
const LESSONS_WINDOW = 365, RECENT_WINDOW = 90, BASELINE_WINDOW = 90; // days, as the engine's defaults
const MIN_SHARED = 2, DF_MAX = 0.1, OUTCOME_TAIL = 7, OPEN_CAP = 30, LINK_WINDOW = 180, MIN_LINKED = 20;
const Z = 1.96;

const r4 = (x) => (x == null ? null : Math.round(x * 1e4) / 1e4);
const r2 = (x) => (x == null ? null : Math.round(x * 100) / 100);
const t = (s) => Date.parse(s);
const inWindow = (i) => t(i.created_at) >= WINDOW_FROM && t(i.created_at) < WINDOW_TO;

// ---- statistics ----------------------------------------------------------------------------------------------------

/** 95% Wilson score interval for k of n. */
export function wilson(k, n) {
  if (!n) return [null, null];
  const p = k / n, z2 = Z * Z;
  const mid = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = (Z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  return [r4(Math.max(0, mid - half)), r4(Math.min(1, mid + half))];
}

/** 95% Newcombe hybrid score interval for p1 - p2 (method 10). */
export function newcombe(k1, n1, k2, n2) {
  if (!n1 || !n2) return [null, null];
  const p1 = k1 / n1, p2 = k2 / n2, d = p1 - p2;
  const [l1, u1] = wilson(k1, n1), [l2, u2] = wilson(k2, n2);
  return [r4(d - Math.sqrt((p1 - l1) ** 2 + (u2 - p2) ** 2)), r4(d + Math.sqrt((u1 - p1) ** 2 + (p2 - l2) ** 2))];
}

const share = (k, n) => ({ k, n, share: n ? r4(k / n) : null, ci95: wilson(k, n) });

// ---- services and terms --------------------------------------------------------------------------------------------

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const SERVICE_REF = [/~"Service::([^"\n]+)"/g, /~Service::([\w-]+)/g];

/** Service names of an issue: { norm -> raw }. Labels first, then references in the kept text. */
function ownServices(issue) {
  const out = new Map();
  for (const l of issue.labels) if (l.startsWith('Service::')) out.set(norm(l.slice(9)), l.slice(9));
  if (out.size) return out;
  const text = `${issue.title}\n${issue.excerpt}`;
  for (const re of SERVICE_REF) for (const m of text.matchAll(re)) if (norm(m[1])) out.set(norm(m[1]), m[1]);
  return out;
}

/** Stems a service name contributes, so sharing the service is not counted as a shared term. */
const serviceStems = (names) => new Set([...names].flatMap(([n, raw]) => [...keywords(raw), n.slice(0, 5)]));

const textOf = (i) =>
  `${i.title}\n${i.excerpt}`.replace(/https?:\/\/\S+/g, ' ').replace(/~"[^"]*"/g, ' ').replace(/~[\w:-]+/g, ' ');
const rawTerms = (i) => new Set([...keywords(textOf(i))].filter((w) => !/^\d+$/.test(w)));

// ---- R43: the incidents behind Q1, for the Fault lines view ---------------------------------------------------------

/**
 * Q1's population A one incident at a time, with the earliest incident review on file in one of its services before it
 * happened (the same test as Q1: an earlier review that shares a service). Feeds ui/src/proof/gitlab-quakes.json.
 */
export function q1Detail(data) {
  const incidents = data.incidents.map((i) => ({ ...i, at: t(i.created_at), services: ownServices(i) }));
  const byIid = new Map(incidents.map((i) => [i.iid, i]));
  const reviews = data.reviews
    .map((r) => {
      let services = ownServices(r);
      if (!services.size) for (const n of r.refs) for (const [k, v] of byIid.get(n)?.services ?? []) services.set(k, v);
      return { ...r, at: t(r.created_at), services };
    })
    .sort((a, b) => a.at - b.at || a.iid - b.iid);
  const changeCaused = (i) => i.labels.some((l) => CHANGE_RC.has(l));
  const A = incidents.filter((i) => inWindow(i) && i.services.size && changeCaused(i)).sort((a, b) => a.at - b.at || a.iid - b.iid);
  const rows = A.map((i) => {
    const prior = reviews.filter((r) => r.at < i.at && [...r.services.keys()].some((k) => i.services.has(k)));
    const latest = prior[prior.length - 1] ?? null;
    return {
      iid: i.iid,
      at: i.created_at,
      services: [...i.services.keys()].sort(),
      names: [...i.services.values()],
      severe: i.labels.some((l) => SEVERE.has(l)),
      reviewOnFile: latest ? latest.iid : null,
      reviewsOnFile: prior.length,
    };
  });
  const used = new Set(rows.flatMap((r) => r.services));
  return {
    rows,
    reviews: reviews.filter((r) => r.at < WINDOW_TO && [...r.services.keys()].some((k) => used.has(k))).map((r) => ({ iid: r.iid, at: r.created_at, services: [...r.services.keys()].sort() })),
  };
}

// ---- evaluation ----------------------------------------------------------------------------------------------------

export function evaluate(data) {
  const incidents = data.incidents.map((i) => ({ ...i, at: t(i.created_at), services: ownServices(i) }));
  const incidentByIid = new Map(incidents.map((i) => [i.iid, i]));
  const reviews = data.reviews
    .map((r) => {
      let services = ownServices(r), from = services.size ? 'own' : null;
      if (!services.size) {
        for (const n of r.refs) for (const [k, v] of incidentByIid.get(n)?.services ?? []) services.set(k, v);
        if (services.size) from = 'linked-incident';
      }
      return { ...r, at: t(r.created_at), services, serviceFrom: from };
    })
    .sort((a, b) => a.at - b.at || a.iid - b.iid);

  const isChangeCaused = (i) => i.labels.some((l) => CHANGE_RC.has(l));
  const isOtherKnown = (i) => !isChangeCaused(i) && i.labels.some((l) => l.startsWith('RootCause::') && !EXCLUDED_RC.has(l));
  const overlap = (a, b) => [...a.services].filter(([k]) => b.services.has(k));

  // changes in scope
  const windowChanges = data.changes.filter(inWindow);
  const complete = windowChanges.filter((c) => c.labels.includes('change::complete'));
  const changes = complete
    .map((c) => ({ ...c, at: t(c.created_at), services: ownServices(c) }))
    .filter((c) => c.services.size)
    .sort((a, b) => a.at - b.at || a.iid - b.iid);

  // distinctive terms: engine keywords, no digits, minus stems in > 10% of {changes in scope} + {all reviews}
  const corpus = [...changes, ...reviews];
  const df = new Map();
  for (const d of corpus) for (const w of rawTerms(d)) df.set(w, (df.get(w) ?? 0) + 1);
  const stop = new Set([...df].filter(([, n]) => n > DF_MAX * corpus.length).map(([w]) => w));
  const termCache = new Map();
  const terms = (i) => {
    const key = `${i.kind}:${i.iid}`;
    if (!termCache.has(key)) termCache.set(key, new Set([...rawTerms(i)].filter((w) => !stop.has(w))));
    return termCache.get(key);
  };
  const shared = (x, r, matched) => {
    const skip = serviceStems(matched);
    const rt = terms(r);
    return [...terms(x)].filter((w) => rt.has(w) && !skip.has(w)).sort();
  };

  // ---- Q1 ----
  const withService = incidents.filter((i) => inWindow(i) && i.services.size);
  const priorReview = (inc, needText) =>
    reviews.find((r) => {
      if (r.at >= inc.at) return false;
      const m = overlap(inc, r);
      return m.length && (!needText || shared(inc, r, m).length >= MIN_SHARED);
    });
  const q1For = (pop, needText = false) => share(pop.filter((i) => priorReview(i, needText)).length, pop.length);
  const A = withService.filter(isChangeCaused), B = withService.filter(isOtherKnown);
  const severe = (pop) => pop.filter((i) => i.labels.some((l) => SEVERE.has(l)));
  const q1a = q1For(A), q1b = q1For(B);
  const servicesSeen = new Set(withService.flatMap((i) => [...i.services.keys()]));
  const reviewedBy = new Set(reviews.filter((r) => r.at < WINDOW_TO).flatMap((r) => [...r.services.keys()]));
  const q1 = {
    populationA_changeCaused: q1a,
    populationB_otherKnownCause: q1b,
    differenceAminusB: { diff: r4(q1a.share - q1b.share), ci95: newcombe(q1a.k, q1a.n, q1b.k, q1b.n) },
    context: {
      servicesSeen: servicesSeen.size,
      servicesWithAnyReviewByEnd2024: share([...servicesSeen].filter((s) => reviewedBy.has(s)).length, servicesSeen.size),
      allWindowIncidentsWithService: q1For(withService),
    },
    secondaryQ1b_textMatched: { A: q1For(A, true), B: q1For(B, true) },
    secondarySevere12: { A: q1For(severe(A)), B: q1For(severe(B)) },
    go: q1a.ci95[0] != null && q1a.ci95[0] >= 0.25,
  };

  // ---- Q2 ----
  const changeCaused = incidents.filter(isChangeCaused);
  const rowOf = (c) => {
    const t1 = Math.min(c.closed_at ? t(c.closed_at) : Infinity, c.at + OPEN_CAP * DAY);
    const byWindow = changeCaused.filter((i) => i.at > c.at && i.at <= t1 + OUTCOME_TAIL * DAY && overlap(c, i).length);
    const byLink = changeCaused.filter((i) => i.refs.includes(c.iid) && i.at > c.at && i.at <= c.at + LINK_WINDOW * DAY);
    const prior = reviews
      .filter((r) => r.at < c.at && r.at >= c.at - LESSONS_WINDOW * DAY)
      .map((r) => ({ r, m: overlap(c, r) }))
      .filter(({ m }) => m.length)
      .map(({ r, m }) => ({ iid: r.iid, ageDays: (c.at - r.at) / DAY, shared: shared(c, r, m) }));
    const recent = prior.filter((p) => p.ageDays <= RECENT_WINDOW);
    const text = prior.filter((p) => p.shared.length >= MIN_SHARED);
    const b1Count = incidents.filter((i) => i.at < c.at && i.at >= c.at - BASELINE_WINDOW * DAY && overlap(c, i).length).length;
    const b1 = incidents.some((i) => i.at < c.at && i.at >= c.at - BASELINE_WINDOW * DAY && overlap(c, i).length);
    return {
      iid: c.iid,
      created_at: c.created_at,
      services: [...c.services.keys()].sort(),
      outcome: byWindow.length > 0 || byLink.length > 0,
      outcomeByWindow: byWindow.map((i) => i.iid),
      outcomeByLink: byLink.map((i) => i.iid),
      F: recent.length > 0 || text.length > 0,
      Ftext: text.length > 0,
      Frecent: recent.length > 0,
      B1: b1,
      b1Count,
      anyReview365: prior.length > 0,
      matchedReviews: [...new Map([...recent, ...text].map((p) => [p.iid, p])).values()].map((p) => ({ iid: p.iid, ageDays: Math.floor(p.ageDays), shared: p.shared })),
    };
  };
  const rows = changes.map(rowOf);

  const ruleOn = (list, key, flag) => {
    const causing = list.filter((r) => r[key]);
    const base = list.length ? causing.length / list.length : 0;
    const flagged = list.filter((r) => r[flag]);
    const caught = flagged.filter((r) => r[key]).length;
    const precision = flagged.length ? caught / flagged.length : 0;
    return {
      flagged: flagged.length,
      flagRate: list.length ? r4(flagged.length / list.length) : 0,
      caught,
      recall: causing.length ? r4(caught / causing.length) : null,
      recallCi95: wilson(caught, causing.length),
      precision: r4(precision),
      precisionCi95: wilson(caught, flagged.length),
      lift: base ? r2(precision / base) : null,
    };
  };
  const table = (list, key) => {
    const causing = list.filter((r) => r[key]).length;
    const baseRate = list.length ? causing / list.length : 0;
    const F = ruleOn(list, key, 'F'), B1 = ruleOn(list, key, 'B1');
    return {
      changes: list.length,
      causing,
      baseRate: r4(baseRate),
      F,
      B1,
      B0: { flagRate: F.flagRate, precision: r4(baseRate), lift: list.length && causing ? 1 : null },
      Ftext: ruleOn(list, key, 'Ftext'),
      Frecent: ruleOn(list, key, 'Frecent'),
      liftOverB1: B1.precision ? r2(F.precision / B1.precision) : null,
      liftOverB1Exact: B1.caught ? Math.round(((F.caught / F.flagged) / (B1.caught / B1.flagged)) * 1000) / 1000 : null,
      go: F.precision >= 1.5 * B1.precision && F.precision >= 1.5 * baseRate && (F.recall ?? 0) >= 0.2,
    };
  };
  for (const r of rows) r.outcomeLinkOnly = r.outcomeByLink.length > 0;
  const linked = rows.filter((r) => r.outcomeLinkOnly).length;
  const q2 = {
    primary: table(rows, 'outcome'),
    secondaryExplicitLinksOnly: { ...table(rows, 'outcomeLinkOnly'), linkedChanges: linked, tooSparse: linked < MIN_LINKED },
    outcomeSources: {
      byWindowOnly: rows.filter((r) => r.outcomeByWindow.length && !r.outcomeByLink.length).length,
      byLinkOnly: rows.filter((r) => !r.outcomeByWindow.length && r.outcomeByLink.length).length,
      both: rows.filter((r) => r.outcomeByWindow.length && r.outcomeByLink.length).length,
    },
    examplesCaughtByText: rows
      .filter((r) => r.outcome && r.Ftext)
      .slice(0, 8)
      .map((r) => ({ change: r.iid, services: r.services, incidents: [...new Set([...r.outcomeByWindow, ...r.outcomeByLink])], reviews: r.matchedReviews.filter((m) => m.shared.length >= MIN_SHARED) })),
  };

  // ---- exploratory, NOT pre-registered (added after seeing the results; never used for go / no-go) ----
  const fRate = q2.primary.F.flagRate;
  let best = null;
  for (let k = 1; k <= 200; k++) {
    const rate = rows.filter((r) => r.b1Count >= k).length / rows.length;
    if (!best || Math.abs(rate - fRate) < Math.abs(best.rate - fRate)) best = { k, rate };
  }
  for (const r of rows) r.B1k = r.b1Count >= best.k;
  const exploratory = {
    note: 'Added after the results were seen. Not pre-registered. Never used for go / no-go.',
    anyReview365NoText: ruleOn(rows, 'outcome', 'anyReview365'),
    busyServiceAtFsFlagRate: { minIncidentsIn90Days: best.k, ...ruleOn(rows, 'outcome', 'B1k') },
  };

  return {
    prereg: 'docs/prereg-2.md',
    source: data.source,
    snapshot: data.fetchedAt,
    note: 'Public GitLab.com production tracker, names removed. Not affiliated with GitLab.',
    counts: {
      incidents: incidents.length,
      windowIncidents: incidents.filter(inWindow).length,
      windowIncidentsWithService: withService.length,
      reviews: reviews.length,
      reviewsInWindow: reviews.filter(inWindow).length,
      reviewServiceFrom: {
        own: reviews.filter((r) => r.serviceFrom === 'own').length,
        linkedIncident: reviews.filter((r) => r.serviceFrom === 'linked-incident').length,
        none: reviews.filter((r) => !r.serviceFrom).length,
      },
      windowChanges: windowChanges.length,
      excludedNotComplete: windowChanges.length - complete.length,
      excludedNoService: complete.length - changes.length,
      changesInScope: changes.length,
      corpusDocs: corpus.length,
      dfStopStems: stop.size,
    },
    q1,
    q2,
    exploratory,
    rows,
  };
}

async function main() {
  const IN = process.argv[2] ?? 'data/gitlab/production.json';
  const OUT = process.argv[3] ?? 'data/gitlab/results.json';
  const results = evaluate(JSON.parse(await readFile(IN, 'utf8')));
  await writeFile(OUT, JSON.stringify(results));
  const { rows, ...summary } = results;
  console.log(JSON.stringify(summary, null, 1));
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
