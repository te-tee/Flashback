// Judge sandbox (R5): an in-memory "Jira + Confluence" built from the same demo scenario the app seeds
// (src/seed/scenario.js), and resolvers that answer the UI from it with the same pure engine. Nothing leaves the page.
// Pure (no React, no DOM): unit-tested from test/sandbox.test.js.
//
// It mirrors src/data/gather.js (context shape) and src/seed/seed.js (keys, watchers, links, pages, accepted risks).
// Issue keys follow the order the seed creates them in, so they match the demo video (hero = TIX-61).

import { AREAS, BLOCKER, SPACE, CAUSING_CHANGES, INCIDENTS, HISTORY, DEMO_CHANGES, CHANGE_REQUEST, ACCEPTED_RISKS, BUILT_IN, SYNTH_NOTE, RESTRICTED_INCIDENTS, runbooks, postmortemBody } from '../../src/seed/scenario.js';
import { DEMO_LABEL } from '../../src/engine/labels.js';
import { checkChange, DEFAULT_CONFIG } from '../../src/engine/checkChange.js';
import { asOf } from '../../src/engine/context.js';
import { extractLessons } from '../../src/engine/lessons.js';
import { annotateLessons, approvalsFrom, builtInsFrom, checkBuiltIn, incidentLessons, parseLessonItems, lessonsPageTitle, lessonsPageBody, lessonsLabels } from '../../src/engine/learn.js';
import { verifyAcks, signAck, signEntry, sealLedger, verifyLedger, withIntegrity } from '../../src/engine/integrity.js';
import { appendEntry, ledgerEntries, withLastFixes } from '../../src/engine/ledger.js';
import { lastPlans } from '../../src/engine/premortem.js';
import { expectedReport } from '../../src/engine/expected.js';
import { basisOf } from '../../src/engine/basis.js';
import { replaceValue, dryRunResults, guardedLines } from '../../src/engine/guards.js';
import { lastRelease } from '../../src/engine/trend.js';
import { releaseDateOf, acceptedOutcomes, acceptedBefore } from '../../src/engine/eval.js';
import { byRisk, changeRow, ledgerForProject } from '../../src/engine/radar.js';
import { causingChangeKeys, summariseLedger, isIncident } from '../../src/engine/backlink.js';
import { shipPoint, replayRows, assembleReplay } from '../../src/engine/replayModel.js';
import { acceptedOf, badgesOf, offeredFixes, suspects, usualLag } from '../../src/engine/suspects.js';
import { receiptView } from '../../src/engine/receipt.js';
import { rulesHash } from '../../src/engine/proof.js';
import { withSnippet } from '../../src/engine/diff.js';
import { ciReport } from '../../src/engine/ci.js';
import { causeSettings, parseLessons, draftLines } from '../../src/engine/aiLessons.js';
import { builtInOutcome, lagRange, pastReceipt } from '../../src/engine/outcomes.js';
import { verdictRecord, needsVerdictWrite } from '../../src/engine/glance.js';
import { planReviewEntry } from '../../src/engine/planReview.js';
import { signoffView, signoffStorage, signoffTitle } from '../../src/engine/signoff.js';
import { isChangeRequest, workKeys, changeRequestView } from '../../src/engine/changeRequest.js';

export const PROJECT = 'TIX';
const FIRST_CHANGE = 43; // the demo site's numbering after its latest reset, so keys match the video
const FIRST_INCIDENT = 15;
const DAY = 864e5;
export const OWNER = { accountId: 'demo-owner', displayName: 'Robin Ito (demo)' };
export const YOU = { accountId: 'sandbox-you', displayName: 'You (sandbox)' };
const SERIOUS = ['Highest', 'High', 'Critical', 'Blocker'];
const REVIEWED_RE = /last\s+reviewed:?\s*(\d{4}-\d{2}-\d{2})/i;
export const areaLabel = (area) => `area-${area.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

/**
 * Sandbox stand-in for the HMAC ledger key: a keyed FNV-1a hash. Not cryptography, only so the same integrity code
 * runs and shows "signed" entries; the real app uses HMAC-SHA256 with a key only it holds.
 */
export function sandboxHmac(message) {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (const ch of `flashback-sandbox|${message}`) {
    const c = ch.codePointAt(0);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

/** Build the world. `now` (ms) anchors every relative date, exactly like seeding does. */
export function createWorld(now = Date.now()) {
  const iso = (daysAgo, hours = 0) => new Date(now - daysAgo * DAY + hours * 36e5).toISOString();
  const issues = new Map();
  const keyOf = {};
  const items = [
    ...CAUSING_CHANGES.map((c) => ({ ...c, done: true })),
    ...HISTORY.map(([area, summary, releasedDaysAgo, description], i) => ({ id: `h${i}`, area, summary, releasedDaysAgo, description: description ?? 'Rollback: revert the release.', done: true })),
    BLOCKER,
    ...DEMO_CHANGES,
  ];
  items.forEach((it, i) => {
    const key = `${PROJECT}-${FIRST_CHANGE + i}`;
    keyOf[it.id] = key;
    issues.set(key, {
      key,
      id: String(10000 + i),
      projectKey: PROJECT,
      summary: it.summary,
      description: `${it.description}\n\n${SYNTH_NOTE}`,
      done: !!it.done,
      labels: [DEMO_LABEL],
      issueType: 'Task',
      area: it.area,
      assigneeId: null,
      reporterId: OWNER.accountId,
      // the seeding user owns every area and auto-watches what they create; the seed unwatches the hero
      watcherIds: it.hero ? [] : [OWNER.accountId],
      subtasks: [],
      links: [],
      releasedAt: it.releasedDaysAgo != null ? iso(it.releasedDaysAgo) : null,
      createdAt: iso(it.releasedDaysAgo != null ? it.releasedDaysAgo + 10 : 12),
      hero: !!it.hero,
    });
  });
  INCIDENTS.forEach((inc, i) => {
    const key = `INC-${FIRST_INCIDENT + i}`;
    keyOf[inc.id] = key;
    issues.set(key, {
      key,
      id: String(20000 + i),
      projectKey: 'INC',
      summary: inc.summary,
      description: `${inc.summary}. Duration ${inc.hours}h.\n\n${SYNTH_NOTE}`,
      done: true,
      labels: ['incident', inc.priority === 'Highest' ? 'sev1' : 'sev2', DEMO_LABEL],
      issueType: 'Incident',
      priority: inc.priority,
      area: inc.area,
      assigneeId: null,
      reporterId: OWNER.accountId,
      watcherIds: [OWNER.accountId],
      subtasks: [],
      links: [],
      occurredAt: iso(inc.daysAgo),
      resolvedAt: iso(inc.daysAgo, inc.hours),
      causedBy: inc.causedBy ? [keyOf[inc.causedBy]] : [],
      createdAt: iso(inc.daysAgo),
    });
  });
  const link = (from, to, type, relFrom, relTo) => {
    issues.get(from).links.push({ key: to, type, relation: relFrom });
    issues.get(to).links.push({ key: from, type, relation: relTo });
  };
  link(keyOf['blocked-dep'], keyOf.blocker, 'Blocks', 'is blocked by', 'blocks');
  for (const inc of INCIDENTS) if (inc.causedBy) link(keyOf[inc.id], keyOf[inc.causedBy], 'Causes', 'is caused by', 'causes');

  // R35: a JSM change request for Friday's on-sale, linking the work it ships (as a service project would)
  const hero = [...issues.values()].find((x) => x.hero)?.key;
  const going = [...issues.values()].filter((x) => x.projectKey === PROJECT && !x.done && !x.labels.includes('incident')).map((x) => x.key);
  issues.set('CHG-12', {
    key: 'CHG-12', id: '30012', projectKey: 'CHG', summary: CHANGE_REQUEST.summary,
    description: `${CHANGE_REQUEST.description}\n\n${SYNTH_NOTE}`,
    done: false, labels: [DEMO_LABEL], issueType: 'Normal change', area: null, assigneeId: null, reporterId: OWNER.accountId,
    watcherIds: [OWNER.accountId], subtasks: [], links: [], createdAt: iso(2), changeRequest: true,
  });
  for (const k of [hero, ...going.filter((k) => k !== hero)].filter(Boolean).slice(0, 4)) link('CHG-12', k, 'Relates', 'relates to', 'relates to');

  const pages = [
    ...runbooks().map((r) => ({ id: `rb-${areaLabel(r.area)}`, title: r.title, body: r.body, labels: ['runbook', areaLabel(r.area), DEMO_LABEL], createdAt: new Date(now).toISOString(), version: new Date(now).toISOString() })),
    ...INCIDENTS.filter((i) => i.lessons).map((i) => {
      const key = keyOf[i.id];
      // written a few days after the incident, as teams do (the panel's memory strip draws the gap)
      const at = iso(Math.max(i.daysAgo - 4, 0));
      return { id: `pm-${key}`, title: `Postmortem ${key}: ${i.summary}`, body: postmortemBody(i, key), labels: ['postmortem', areaLabel(i.area), `incident-${key.toLowerCase()}`, DEMO_LABEL], createdAt: at, version: at };
    }),
  ];

  const world = { now, issues, pages, acks: new Map(), ledgers: new Map(), posted: {}, keyOf, config: { ...DEFAULT_CONFIG, incidentJql: 'labels = incident', levels: { ...DEFAULT_CONFIG.levels } }, seq: 100 };

  // accepted risks, dated just before each change's release, on the finding the engine raised as of that day (as seed.js)
  const shipped = new Map([...CAUSING_CHANGES, ...HISTORY.map(([, , releasedDaysAgo], i) => ({ id: `h${i}`, releasedDaysAgo }))].map((c) => [c.id, c]));
  for (const a of ACCEPTED_RISKS) {
    const key = keyOf[a.change];
    const c = shipped.get(a.change);
    const at = a.openDaysAgo != null ? iso(a.openDaysAgo) : iso(c.releasedDaysAgo + a.daysBeforeRelease);
    const { findings } = checkChange(asOf(contextOf(world, key), at));
    const f = findings.find((x) => x.checkId === a.check && x.canAcknowledge) ?? findings.find((x) => x.canAcknowledge);
    const planFor = a.plan ? (f?.evidence ?? []).find((e) => e.type === 'incident')?.key : null;
    if (f) addAck(world, key, f.id, { by: OWNER.accountId, byName: OWNER.displayName, at, reason: a.reason, title: f.title, level: f.level, quotes: f.quotes ?? null, via: 'demo data', ...(a.basis ? { basis: basisOf(f) } : {}), ...(planFor ? { planFor, plan: a.plan, expected: expectedReport({ finding: f, incidents: contextOf(world, key).incidents, area: contextOf(world, key).area?.name ?? null, changeKey: key }) } : {}) });
  }
  // R8 built-in marks on the incidents' ledgers (as seed.js 'built-in')
  for (const b of BUILT_IN) {
    const inc = INCIDENTS.find((i) => i.id === b.incident);
    appendLedger(world, keyOf[b.incident], { kind: 'builtin', items: [inc.lessons[b.lesson]], changeKey: keyOf[b.change], note: b.note, by: OWNER.accountId, byName: OWNER.displayName, at: iso(b.daysAgo), via: 'demo data' });
  }
  return world;
}

/**
 * R48 sample pull requests and deployments, as the Teamwork Graph would link them (no links: there is no real repo).
 * The gate-number change shows the worst case: merged and already in production while Flashback still blocks it.
 */
export function linkedCodeOf(world, key) {
  const id = Object.entries(world.keyOf).find(([, k]) => k === key)?.[0];
  const ago = (h) => new Date(world.now - h * 36e5).toISOString();
  const issue = world.issues.get(key);
  const pr = (n, status, title) => ({ id: `PR-${n}`, title: `[demo] ${title}`, status, url: null });
  const dep = (env, type, h) => ({ name: `[demo] ${env} deploy`, state: 'successful', environment: env, environmentType: type, at: ago(h), url: null });
  if (id === 'hero') return { available: true, pullRequests: [pr(42, issue?.done ? 'merged' : 'open', 'Seat hold: 10 to 3 minutes')], deployments: [dep('Staging', 'staging', 3), ...(issue?.done ? [dep('Production', 'production', 0)] : [])] };
  if (id === 'blocked-dep') return { available: true, pullRequests: [pr(398, 'merged', 'Gate number on mobile tickets')], deployments: [dep('Staging', 'staging', 26), dep('Production', 'production', 2)] };
  if (id === 'contrast') return { available: true, pullRequests: [pr(405, 'merged', 'Buy tickets → Get tickets')], deployments: [dep('Production', 'production', 20)] };
  if (issue?.done && key.startsWith('TIX-')) return { available: true, pullRequests: [pr(300 + (Number(key.split('-')[1]) || 0), 'merged', issue.summary)], deployments: [dep('Production', 'production', 24 * 3)] };
  return { available: true, pullRequests: [], deployments: [] };
}

/** R23: which incident the simulated on-sale produces, from the newest risk accepted on the change. Pure on the world. */
export function biteFor(world, fromKey) {
  const acks = Object.entries(world.acks.get(fromKey) ?? {})
    .map(([id, a]) => ({ id, at: a.at ?? a.entry?.at ?? '' }))
    .sort((a, b) => (a.at < b.at ? 1 : -1));
  const id = acks[0]?.id ?? '';
  const [checkId, instance] = id.split(':');
  const LESSON_BITES = {
    // INC-17: "load-test seat availability at on-sale traffic"
    'Seat map showed sold seats as free after SDK upgrade': {
      summary: 'Seat map froze under Friday’s on-sale load: fans saw sold seats as free',
      echo: 'The load test the INC-17 lesson asked for was skipped.',
    },
    // INC-19: the guard was fixed, the rest of the lesson ("lock by order id") was accepted
    'Same seat sold to two fans: 312 duplicate tickets at the gate': {
      summary: 'Same seat sold twice during Friday’s stadium on-sale',
      echo: 'The seat went back on sale before the hold was re-checked, as the INC-19 lesson warned.',
    },
  };
  if (checkId === 'lessons-learned' && instance) {
    const inc = world.issues.get(instance);
    const bite = inc && LESSON_BITES[inc.summary];
    if (bite) return bite;
    return { summary: `${inc?.summary ?? 'booking failed'} again during Friday’s on-sale`, echo: `The lesson from ${instance} was accepted, not applied.` };
  }
  if (checkId === 'area-broke-before') return { summary: 'Order confirmation emails delayed 2 hours during Friday’s on-sale', echo: 'The same slowdown as INC-21, which was accepted as a known risk.' };
  if (checkId === 'stale-runbook') return { summary: 'Booking outage on Friday’s on-sale ran 2 hours: on-call followed the outdated runbook', echo: 'The booking runbook was accepted as out of date.' };
  if (checkId === 'no-rollback-plan') return { summary: 'Bad booking release on Friday’s on-sale could not be rolled back quickly', echo: 'It shipped without a rollback plan, accepted as a risk.' };
  return { summary: 'Booking failed during Friday’s stadium on-sale', echo: '' };
}

// ---- storage (mirrors src/store.js on top of the same pure integrity + ledger code) ----

function addAck(world, issueKey, findingId, entry) {
  const acks = world.acks.get(issueKey) ?? {};
  acks[findingId] = signAck(sandboxHmac, issueKey, findingId, entry);
  world.acks.set(issueKey, acks);
  appendLedger(world, issueKey, { kind: 'ack', findingId, ...entry });
}

function appendLedger(world, issueKey, entry) {
  const at = entry.at ?? new Date().toISOString();
  const doc = world.ledgers.get(issueKey) ?? null;
  world.ledgers.set(issueKey, sealLedger(sandboxHmac, issueKey, appendEntry(doc, signEntry(sandboxHmac, issueKey, doc, { ...entry, at }))));
}

const ledgerOf = (world, key) => ledgerEntries(key, { entries: verifyLedger(sandboxHmac, key, world.ledgers.get(key)).entries });
const verifiedAcks = (world, key) => verifyAcks(sandboxHmac, key, world.acks.get(key) ?? {});

// ---- context (mirrors src/data/gather.js) ----

const statusOf = (i) => (i.done ? { status: 'Done', statusCategory: 'done' } : { status: 'In Progress', statusCategory: 'indeterminate' });

function normalisePage(p) {
  const kind = p.labels.includes('postmortem') ? 'postmortem' : p.labels.includes('runbook') ? 'runbook' : 'other';
  const reviewed = p.body.replace(/<[^>]+>/g, ' ').match(REVIEWED_RE)?.[1];
  const inc = p.labels.find((l) => l.startsWith('incident-'));
  return {
    id: p.id,
    title: p.title,
    url: null,
    kind,
    labels: p.labels,
    incidentKey: inc ? inc.slice(9).toUpperCase() : null,
    spaceKey: SPACE.key,
    createdAt: p.createdAt,
    lastReviewedAt: reviewed ? new Date(`${reviewed}T09:00:00Z`).toISOString() : p.version,
    reviewedFromText: !!reviewed,
  };
}

function incidentsIn(world, area) {
  return [...world.issues.values()]
    .filter((i) => i.labels.includes('incident') && i.area === area)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .map((i) => ({
      id: i.id,
      key: i.key,
      summary: i.summary,
      serious: SERIOUS.includes(i.priority) || i.labels.some((l) => /^sev[-_]?[12]$/i.test(l)),
      resolved: true,
      occurredAt: i.occurredAt,
      resolvedAt: i.resolvedAt,
      causedBy: i.causedBy ?? [],
      synthetic: true,
      status: 'Done',
      lessonApprovals: world.ledgers.has(i.key) ? approvalsFrom(ledgerOf(world, i.key)) : null,
      lessonBuiltIns: world.ledgers.has(i.key) ? builtInsFrom(ledgerOf(world, i.key)) : null,
    }));
}

/** The normalised context for one issue (see src/engine/context.js). */
export function contextOf(world, key) {
  const i = world.issues.get(key);
  if (!i) throw new Error(`${key} does not exist in the sandbox`);
  const area = i.area ? { key: i.area, name: i.area, source: 'component', lead: { ...OWNER } } : null;
  const links = i.links.map((l) => {
    const other = world.issues.get(l.key);
    return { id: `${key}-${l.key}`, key: l.key, summary: other?.summary, ...(other ? { status: statusOf(other).status, statusCategory: statusOf(other).statusCategory } : {}), type: l.type, relation: l.relation };
  });
  const base = {
    now: new Date().toISOString(),
    issue: {
      key,
      id: i.id,
      projectKey: i.projectKey,
      summary: i.summary,
      ...statusOf(i),
      labels: i.labels,
      issueType: i.issueType,
      assigneeId: i.assigneeId,
      assignee: null,
      reporterId: i.reporterId,
      watcherIds: [...i.watcherIds],
      description: i.description,
      subtasks: i.subtasks.map((s) => ({ ...s })),
      links,
    },
    area,
    incidents: [],
    pages: [],
    lessons: [],
    config: world.config,
  };
  if (!area) return { ...base, searched: { issues: 1, incidents: 0, pages: 0, people: 0 } };
  const incidents = incidentsIn(world, area.name);
  const pages = world.pages.filter((p) => p.labels.includes(areaLabel(area.name))).map(normalisePage);
  const lessons = [];
  for (const p of world.pages.filter((x) => x.labels.includes(areaLabel(area.name)))) {
    const page = normalisePage(p);
    if (page.kind === 'postmortem' && page.incidentKey) for (const text of extractLessons(p.body)) lessons.push({ incidentKey: page.incidentKey, text, pageId: page.id, pageTitle: page.title, pageUrl: null });
  }
  const approvals = new Map(incidents.filter((x) => x.lessonApprovals).map((x) => [x.key, x.lessonApprovals]));
  const incidentKeys = new Set(incidents.map((x) => x.key));
  base.issue.links = base.issue.links.map((l) => ({ ...l, isIncidentLink: incidentKeys.has(l.key) }));
  const related = [...world.issues.values()].filter((x) => x.area === area.name && x.key !== key && !x.done && !x.labels.includes('incident'));
  const people = new Set([area.lead?.accountId, base.issue.assigneeId, ...base.issue.watcherIds].filter(Boolean));
  return {
    ...base,
    incidents,
    pages: pages.filter((p) => p.kind !== 'other'),
    lessons: annotateLessons(lessons, new Map(pages.map((p) => [p.id, p])), approvals, new Map(incidents.filter((x) => x.lessonBuiltIns?.size).map((x) => [x.key, x.lessonBuiltIns]))),
    related: related.map((r) => ({ key: r.key, summary: r.summary, status: statusOf(r).status })),
    searched: { issues: 1 + related.length + base.issue.links.length + base.issue.subtasks.length, incidents: incidents.length, pages: pages.length, people: people.size },
  };
}

// ---- resolvers (mirror src/service.js, src/radar.js, src/lessons.js) ----

function mapData(ctx, hidden = 0) {
  return {
    hidden, // R17: as service.runCheck (a count of incidents in the area the viewer can't open)
    area: ctx.area,
    incidents: ctx.incidents.map(({ key, summary, serious, resolved, occurredAt, resolvedAt, synthetic, status }) => ({ key, summary, serious, resolved, occurredAt, resolvedAt, synthetic, status })),
    pages: ctx.pages.map(({ id, title, url, kind, lastReviewedAt, incidentKey }) => ({ id, title, url, kind, lastReviewedAt, incidentKey })),
    people: [ctx.area?.lead].filter(Boolean),
    related: ctx.related ?? [],
    links: ctx.issue.links.map(({ key, summary, relation, statusCategory }) => ({ key, summary, relation, statusCategory })),
  };
}

const changeOf = (world, key) => {
  const i = world.issues.get(key);
  const entries = ledgerOf(world, key);
  return { key, summary: i.summary, area: i.area, releasedAt: releaseDateOf({ recordedAt: lastRelease(entries)?.at, synthReleasedAt: i.releasedAt }), ackEntries: entries.filter((e) => e.kind === 'ack') };
};

/** R14 (mirrors service.incidentSuspects): every shipped change in the area, ranked by component and timing only. */
function suspectsFor(world, ctx, self) {
  if (!ctx.area || !self?.occurredAt) return null;
  const changes = [...world.issues.values()]
    .filter((x) => x.area === ctx.area.name && x.done && !x.labels.includes('incident'))
    .map((x) => ({ ...changeOf(world, x.key), match: 'component', badges: badgesOf(ledgerOf(world, x.key)), accepted: acceptedOf(ledgerOf(world, x.key)) }));
  const lag = usualLag(ctx.incidents, changes);
  return { area: ctx.area.name, lag, ...suspects(self, changes, { lagDays: lag.days }) };
}

export function runCheck(world, key, { snippet, nested = false } = {}) {
  // R30: a CI diff or coding agent's snippet counts as part of the change (as service.runCheck); nothing is written
  const ctx = snippet ? withSnippet(contextOf(world, key), snippet) : contextOf(world, key);
  const history = causingChangeKeys(ctx.issue.links)
    .slice(0, 5)
    .map((k) => {
      const summary = ctx.issue.links.find((l) => l.key === k)?.summary ?? null;
      const h = summariseLedger(k, ledgerOf(world, k), summary);
      // R10 receipt as in service.incidentHistory; "posted" when the sandbox's stand-in for the trigger ran (linkCause)
      return h && { ...h, receipt: { ...receiptView(k, ledgerOf(world, k), summary, { releasedAt: changeOf(world, k).releasedAt }), postedAt: world.posted[key]?.[k] ?? null } };
    })
    .filter(Boolean);
  if (isIncident(ctx.issue)) {
    const self = ctx.incidents.find((x) => x.key === key);
    const changes = [...world.issues.values()].filter((x) => x.area === ctx.area?.name && x.done && !x.labels.includes('incident') && world.ledgers.has(x.key)).map((x) => ({ ...changeOf(world, x.key), areaIncidents: [self] }));
    const linked = history.length || causingChangeKeys(ctx.issue.links).length;
    return { issueKey: key, incident: true, history, causes: causingChangeKeys(ctx.issue.links), suspects: linked ? null : suspectsFor(world, ctx, self), riskBefore: self ? acceptedBefore(self, changes) : [], lessons: incidentLessons(ctx), issue: { key, summary: ctx.issue.summary, status: ctx.issue.status, occurredAt: self?.occurredAt ?? null, resolvedAt: self?.resolvedAt ?? null, area: ctx.area?.name ?? null }, verdict: 'ready', findings: [], searched: ctx.searched, _ctx: ctx };
  }
  // R35 (as service.runCheck): a JSM change request answers for the work behind it, one level deep
  if (!nested && !snippet && isChangeRequest(ctx.issue)) {
    const results = workKeys(ctx.issue.links, key).filter((k) => world.issues.has(k)).map((k) => runCheck(world, k, { nested: true })).filter((r) => !r.incident && !r.noArea && !r.changeRequest);
    const cr = changeRequestView({ key, results });
    return { issueKey: key, changeRequest: cr, history, issue: { key, summary: ctx.issue.summary, status: ctx.issue.status }, verdict: cr.verdict, findings: [], searched: ctx.searched, _ctx: ctx };
  }
  if (!ctx.area) return { issueKey: key, noArea: true, history, issue: { key, summary: ctx.issue.summary, status: ctx.issue.status }, verdict: 'ready', findings: [], searched: ctx.searched, _ctx: ctx };
  const acks = verifiedAcks(world, key);
  const result = withIntegrity(checkChange(ctx, acks.trusted), acks);
  // R7 spike: offer the newest plan anyone signed for the finding's incident (any change in the project)
  const plans = lastPlans([...world.acks.entries()].flatMap(([k, byFinding]) => Object.values(byFinding).map((a) => ({ ...a, issueKey: k }))));
  const findings = result.findings.map((f) => {
    const inc = (f.evidence ?? []).find((e) => e.type === 'incident');
    const last = inc && !f.acknowledged ? plans.get(inc.key) : null;
    return last ? { ...f, lastPlan: last } : f;
  });
  // R20 (as service.areaReceipt): the area's most telling past decision record for the first screen
  const areaShips = [...world.ledgers.keys()]
    .filter((k) => k !== key && world.issues.get(k)?.done && world.issues.get(k)?.area === ctx.area.name && !world.issues.get(k).labels.includes('incident'))
    .map((k) => ({ ...changeOf(world, k), areaIncidents: ctx.incidents }));
  const receipt = pastReceipt(acceptedOutcomes(areaShips), { exclude: key });
  // R19 (as service.indexVerdict): the searchable verdict property, rewritten only when it changed
  const rec = verdictRecord({ ...result, issue: ctx.issue, rules: rulesHash(ctx.config) });
  if (!snippet && needsVerdictWrite(world.issues.get(key).verdictProp, rec)) world.issues.get(key).verdictProp = rec;
  return { issueKey: key, history, issue: { key, summary: ctx.issue.summary, status: ctx.issue.status, statusCategory: ctx.issue.statusCategory }, ...result, rules: rulesHash(ctx.config), pastReceipt: receipt, findings: withLastFixes(findings, ledgerOf(world, key)), map: mapData(ctx, RESTRICTED_INCIDENTS[ctx.area.name] ?? 0), _ctx: ctx };
}

const pub = ({ _ctx, ...rest }) => rest;

function fix(world, key, finding) {
  const i = world.issues.get(key);
  const f = finding.fix;
  switch (f.type) {
    case 'link-issues':
      for (const k of f.payload.keys) {
        i.links.push({ key: k, type: 'Relates', relation: 'relates to' });
        world.issues.get(k)?.links.push({ key, type: 'Relates', relation: 'relates to' });
      }
      return `Linked ${f.payload.keys.join(', ')}`;
    case 'add-watcher':
      i.watcherIds.push(f.payload.accountId);
      return `Added ${OWNER.displayName} as reviewer`;
    case 'create-subtask': {
      const sub = { key: `${PROJECT}-${world.seq++}`, summary: f.payload.summary, statusCategory: 'new', createdAt: new Date().toISOString() };
      i.subtasks.push(sub);
      return `Created ${sub.key}: ${sub.summary}`;
    }
    case 'ping':
      return `Pinged the assignee of ${f.payload.keys.join(', ')} (in the sandbox nobody is notified)`;
    case 'set-value': {
      const next = replaceValue(i.description, f.payload.key, f.payload.to);
      if (next === null) throw new Error(`Couldn't find "${f.payload.key} = ${f.payload.from}" in the description any more.`);
      i.description = next;
      return `Set ${f.payload.key} from ${f.payload.from} to ${f.payload.to} in the description`;
    }
    case 'add-label':
      i.labels.push(f.payload.label);
      return `Added label ${f.payload.label}`;
    default:
      throw new Error('This finding has no automatic fix');
  }
}

/** Every resolver the UI calls, answered from the world. `issueKey` stands in for the Forge context's issue. */
export function createResolvers(world) {
  const r = {
    getCheck: ({ issueKey }) => pub(runCheck(world, issueKey)),
    linkedCode: ({ issueKey }) => linkedCodeOf(world, issueKey),
    gadgetProjects: () => [{ key: 'TIX', name: 'Stagedoor Ticketing' }],
    fixFinding: ({ issueKey, findingId }) => {
      const finding = runCheck(world, issueKey).findings.find((f) => f.id === findingId);
      if (!finding) throw new Error('That finding no longer applies. Refresh to see the current state.');
      if (!finding.fix) throw new Error('This finding has no automatic fix');
      const done = fix(world, issueKey, finding);
      appendLedger(world, issueKey, { kind: 'fix', findingId, title: finding.title, level: finding.level, detail: done, by: YOU.accountId, byName: YOU.displayName });
      return { ...pub(runCheck(world, issueKey)), fixed: done };
    },
    markBuiltIn: ({ issueKey, findingId, changeKey, items }) => {
      const check = runCheck(world, issueKey);
      const finding = check.findings.find((f) => f.id === findingId);
      if (!finding?.lessonLines?.length || !finding.instance) throw new Error('Only a lessons finding can be marked built in. Refresh to see the current state.');
      const key = String(changeKey ?? '').trim().toUpperCase();
      if (!/^[A-Z][A-Z0-9]*-\d+$/.test(key)) throw new Error('Name the change as an issue key, for example TIX-12.');
      const it = world.issues.get(key);
      const change = it && !it.labels.includes('incident') ? { key, done: !!it.done, project: key.split('-')[0] } : null;
      const { items: chosen, error } = checkBuiltIn({ lines: finding.lessonLines, pick: Array.isArray(items) ? items : null, change, project: issueKey.split('-')[0] });
      if (error) throw new Error(error);
      appendLedger(world, finding.instance, { kind: 'builtin', items: chosen, changeKey: key, by: YOU.accountId, byName: YOU.displayName });
      const n = chosen.length;
      return { ...pub(runCheck(world, issueKey)), builtIn: `Marked ${n} lesson${n > 1 ? 's' : ''} from ${finding.instance} as built in by ${key}. Flashback stops flagging ${n > 1 ? 'them' : 'it'} unless ${check._ctx.area?.name ?? 'the area'} breaks again.` };
    },
    acknowledgeFinding: ({ issueKey, findingId, reason, premortem, planFor, plan }) => {
      const text = String(reason ?? '').trim();
      if (text.length < 5) throw new Error('Please give a reason (at least 5 characters). It is recorded in the risk ledger.');
      if (text.length > 500) throw new Error('Reason is too long (max 500 characters).');
      const res = runCheck(world, issueKey);
      const finding = res.findings.find((f) => f.id === findingId);
      if (!finding) throw new Error('That finding no longer applies. Refresh to see the current state.');
      if (!finding.canAcknowledge) throw new Error('Blockers cannot be accepted. Fix them, or ask an admin to change the check level.');
      // R53 (as service.acknowledgeFinding): the report they are signing for
      const expected = expectedReport({ finding, incidents: res._ctx.incidents, area: res._ctx.area?.name ?? null, changeKey: issueKey });
      addAck(world, issueKey, findingId, { by: YOU.accountId, byName: YOU.displayName, at: new Date().toISOString(), reason: text, title: finding.title, level: finding.level, quotes: finding.quotes ?? null, basis: basisOf(finding), ...(typeof premortem === 'string' && premortem.trim() ? { premortem: premortem.slice(0, 1000) } : {}), ...(typeof planFor === 'string' && /^[A-Z][A-Z0-9]*-\d+$/.test(planFor) && typeof plan === 'string' && plan.trim() ? { planFor, plan: plan.trim().slice(0, 500), ...(expected?.incidentKey === planFor ? { expected } : {}) } : {}) });
      return pub(runCheck(world, issueKey));
    },
    markReleased: ({ issueKey }) => {
      const res = runCheck(world, issueKey);
      if (res.verdict === 'blocked') {
        const must = res.findings.filter((f) => f.level === 'must' && !f.acknowledged).map((f) => f.title);
        return { released: false, reason: `Blocked by ${must.length} blocker${must.length > 1 ? 's' : ''}: ${must.join('; ')}`, result: pub(res) };
      }
      world.issues.get(issueKey).done = true;
      (world.releasedHere ??= new Set()).add(issueKey); // a sandbox release is your action, not seeded history
      appendLedger(world, issueKey, { kind: 'release', title: `Released with verdict "${res.verdict}"`, detail: res.acceptedRisks.length ? `${res.acceptedRisks.length} accepted risk(s): ${res.acceptedRisks.map((a) => a.title).join('; ')}` : 'No open risks', verdict: res.verdict, checks: [...new Set(res.findings.map((f) => f.checkId))], rules: res.rules, offered: offeredFixes(res.findings), flagged: res.findings.map((f) => f.id), by: YOU.accountId, byName: YOU.displayName, status: 'Done' });
      return { released: true, status: 'Done', result: pub(runCheck(world, issueKey)) };
    },
    // R17 (mirrors lessons.lessonDryRun): each guarded line run over the area's shipped changes, own incident held out
    lessonDryRun: ({ issueKey, items }) => {
      const lines = guardedLines(items);
      const res = runCheck(world, issueKey);
      const area = res.lessons?.area ?? null;
      if (!lines.length || !area) return { area, results: [] };
      const changes = [...world.issues.values()]
        .filter((x) => x.area === area && x.done && !x.labels.includes('incident'))
        .map((x) => ({ key: x.key, summary: x.summary, description: x.description, labels: x.labels, subtasks: x.subtasks.map((t) => t.summary) }));
      return { area, results: dryRunResults(lines, { changes, incidents: res._ctx.incidents, sourceIncident: issueKey, area }) };
    },
    saveLessons: ({ issueKey, items: input }) => {
      const items = parseLessonItems(input);
      const res = runCheck(world, issueKey);
      if (!res.lessons?.area) throw new Error(`${issueKey} has no area, so the lessons would not reach any change.`);
      const at = new Date().toISOString();
      const incident = { key: issueKey, summary: res.issue.summary };
      const title = lessonsPageTitle(incident);
      const id = `lessons-${issueKey}`;
      world.pages = world.pages.filter((p) => p.id !== id);
      world.pages.push({ id, title, body: lessonsPageBody({ incident, area: res.lessons.area, items, byName: YOU.displayName, at }), labels: [...lessonsLabels(issueKey, areaLabel(res.lessons.area)), DEMO_LABEL], createdAt: at, version: at });
      appendLedger(world, issueKey, { kind: 'lessons', title: `Approved ${items.length} lesson${items.length === 1 ? '' : 's'}`, detail: title, items, pageId: id, by: YOU.accountId, byName: YOU.displayName, at });
      return { saved: true, items, page: { id, title, url: null }, area: res.lessons.area, result: pub(runCheck(world, issueKey)) };
    },
    radarChanges: () => {
      const open = [...world.issues.values()].filter((i) => i.projectKey === PROJECT && !i.done);
      const rows = open.map((i) => changeRow(runCheck(world, i.key)));
      return { changes: byRisk(rows), limit: 15 };
    },
    // R34 (mirrors radar.radarSignoff / publishSignoff). The sandbox has no fix versions and no Confluence: publishing
    // returns the page it would create, so the sign-off screen can show it.
    radarSignoff: () => {
      const results = [...world.issues.values()].filter((i) => i.projectKey === PROJECT && !i.done && !i.labels.includes('incident')).map((i) => runCheck(world, i.key));
      const code = Object.fromEntries(results.map((x) => [x.issueKey, linkedCodeOf(world, x.issueKey)]));
      return { ...signoffView({ projectKey: PROJECT, results, ledger: r.radarLedger(), code }), versions: [], version: null, spaceKey: SPACE.key };
    },
    publishSignoff: () => {
      const view = r.radarSignoff();
      const at = new Date().toISOString();
      return { published: true, simulated: true, page: { id: 'signoff-sandbox', title: signoffTitle(view, at), url: null }, body: signoffStorage(view, { byName: YOU.displayName, at }), headline: view.headline };
    },
    radarLedger: () => {
      // mirrors radar.radarLedger: ack outcomes with the area's past lag (R18), plus built-in records from incidents
      const keys = [...world.ledgers.keys()].filter((k) => k.startsWith(`${PROJECT}-`));
      const lagOf = (area) => lagRange(incidentsIn(world, area), [...world.issues.values()].filter((x) => x.area === area && x.done).map((x) => changeOf(world, x.key)));
      const shipped = keys.filter((k) => world.issues.get(k)?.done).map((k) => ({ ...changeOf(world, k), areaIncidents: incidentsIn(world, world.issues.get(k).area) })).filter((c) => c.releasedAt);
      const outcomes = new Map(acceptedOutcomes(shipped).map((o) => [`${o.changeKey}|${o.ack.findingId}|${o.ack.at}`, { releasedAt: o.releasedAt, followedBy: o.followedBy, area: o.area, lag: lagOf(o.area) }]));
      const entries = keys
        .flatMap((k) => ledgerOf(world, k).map((e) => ({ ...e, issueSummary: world.issues.get(k)?.summary ?? null })))
        .map((e) => {
          const o = outcomes.get(`${e.issueKey}|${e.findingId}|${e.at}`);
          return e.kind === 'ack' && o ? { ...e, outcome: o } : e;
        });
      const builtIns = [...world.ledgers.keys()]
        .filter((k) => world.issues.get(k)?.labels.includes('incident'))
        .flatMap((k) => {
          const inc = world.issues.get(k);
          return ledgerOf(world, k)
            .filter((e) => e.kind === 'builtin')
            .map((e) => ({ ...e, issueSummary: inc.summary, outcome: { ...builtInOutcome(e, { area: inc.area, incidents: incidentsIn(world, inc.area) }), lag: lagOf(inc.area) } }));
        });
      return ledgerForProject([...entries, ...builtIns].sort((a, b) => (a.at < b.at ? 1 : -1)), PROJECT).slice(0, 200);
    },
    radarReplay: () => {
      const all = [...world.issues.values()];
      const pairs = all
        // the proof stays the seeded history (pinned by proof-parity): the simulated on-sale incident is not evidence
        .filter((i) => i.labels.includes('incident') && !i.simulatedFrom && i.causedBy?.some((k) => k.startsWith(`${PROJECT}-`)))
        .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
        .map((i) => ({ incidentKey: i.key, changeKey: i.causedBy[0], summary: i.summary, occurredAt: i.occurredAt, synthetic: true }));
      const ctxs = new Map();
      // the simulated incident stays off the timeline too: it would read as one without a causing release
      const real = (ctx) => ({ ...ctx, incidents: ctx.incidents.filter((i) => !world.issues.get(i.key)?.simulatedFrom) });
      const ctxOf = (k) => (ctxs.has(k) ? ctxs.get(k) : ctxs.set(k, real(contextOf(world, k))).get(k));
      const ships = all
        .filter((i) => i.projectKey === PROJECT && i.done && !world.releasedHere?.has(i.key))
        .map((i) => {
          const c = changeOf(world, i.key);
          return shipPoint({ key: i.key, summary: i.summary, releasedAt: c.releasedAt, entries: ledgerOf(world, i.key), ctx: ctxOf(i.key), synthetic: true });
        })
        .filter(Boolean)
        .sort((a, b) => (a.releasedAt < b.releasedAt ? 1 : -1))
        .slice(0, 25);
      const { replays, skipped } = replayRows(pairs, ctxOf, (k) => world.issues.get(k)?.releasedAt ?? null);
      return assembleReplay({ pairs, ships, replays, skipped, config: world.config, limit: 25 });
    },
    // R14: "Link as cause" (mirrors service.linkCause); the sandbox stands in for the R10 trigger and marks the receipt posted
    linkCause: ({ issueKey, changeKey }) => {
      const key = String(changeKey ?? '').trim().toUpperCase();
      const res = runCheck(world, issueKey);
      if (!res.incident) throw new Error('Causes can only be linked from an incident.');
      if (!res.suspects?.list?.some((x) => x.key === key)) throw new Error(`${key} is no longer a suggested cause. Refresh to see the current list.`);
      const inc = world.issues.get(issueKey);
      inc.links.push({ key, type: 'Causes', relation: 'is caused by' });
      world.issues.get(key).links.push({ key: issueKey, type: 'Causes', relation: 'causes' });
      inc.causedBy = [...new Set([...(inc.causedBy ?? []), key])];
      world.posted[issueKey] = { ...(world.posted[issueKey] ?? {}), [key]: new Date().toISOString() };
      return { ...pub(runCheck(world, issueKey)), linked: key };
    },
    // R41 (mirrors service.reviewPlan): grade the signed plan of a decision record on the change that caused this incident
    reviewPlan: ({ issueKey, changeKey, findingId, result, note }) => {
      const res = runCheck(world, issueKey);
      if (!res.incident) throw new Error('Plans are reviewed from the incident the change caused.');
      const key = String(changeKey ?? '').trim().toUpperCase();
      const entries = ledgerOf(world, key);
      const entry = planReviewEntry({ incidentKey: issueKey, changeKey: key, findingId: String(findingId ?? ''), result, note, causedBy: (res.history ?? []).map((h) => h.key), acks: entries.filter((e) => e.kind === 'ack') });
      appendLedger(world, key, { ...entry, by: YOU.accountId, byName: YOU.displayName });
      return { ...pub(runCheck(world, issueKey)), reviewed: entry.title };
    },
    // R14 sandbox only: after you ship the hero, the on-sale that follows. A labelled simulation, not a prediction.
    simulateIncident: ({ fromKey }) => {
      const hero = world.issues.get(fromKey);
      if (!hero?.done) throw new Error('Release the change first.');
      const existing = [...world.issues.values()].find((i) => i.simulatedFrom === fromKey);
      if (existing) return { key: existing.key };
      const n = Math.max(...[...world.issues.keys()].filter((k) => k.startsWith('INC-')).map((k) => Number(k.split('-')[1]))) + 1;
      const key = `INC-${n}`;
      // never at the release instant itself: an outcome counts incidents strictly after the ship
      const at = new Date(Math.max(Date.now(), Date.parse(changeOf(world, fromKey).releasedAt) + 1000)).toISOString();
      // R23: the incident follows the risk you accepted, never the one you fixed. The story is "the risk you signed for
      // came back", so the bite is chosen from your newest acceptance on the change.
      const { summary, echo } = biteFor(world, fromKey);
      world.issues.set(key, {
        key, id: String(20000 + n), projectKey: 'INC', summary,
        description: `${summary}. ${echo} Simulated in the sandbox after you shipped ${fromKey}.\n\n${SYNTH_NOTE}`,
        done: false, labels: ['incident', 'sev1', DEMO_LABEL], issueType: 'Incident', priority: 'Highest', area: hero.area,
        assigneeId: null, reporterId: OWNER.accountId, watcherIds: [OWNER.accountId], subtasks: [], links: [],
        occurredAt: at, resolvedAt: null, causedBy: [], createdAt: at, simulatedFrom: fromKey,
      });
      return { key };
    },
    // R33 sandbox stand-in for Claude on Forge LLMs: a fixed draft, then the same validation the site runs
    aiStatus: () => ({ available: true, model: 'sandbox stand-in' }),
    draftLessonsAi: ({ issueKey }) => {
      const inc = world.issues.get(issueKey);
      const causes = (inc.causedBy ?? []).map((k) => ({ key: k, description: world.issues.get(k)?.description ?? '' }));
      // R41: the plan reviews written on this incident are facts the draft may rest on (as in learn.draftMaterial)
      const reviewed = (runCheck(world, issueKey).history ?? []).flatMap((h) => (h.plans ?? []).filter((p) => p.review && p.review.result !== 'worked'));
      const material = { incident: { key: issueKey, summary: inc.summary }, description: inc.description, area: inc.area, causeSettings: causeSettings(causes), causedBy: [{ planReviews: reviewed.map((p) => ({ plan: p.plan, result: p.review.result, whatHappened: p.review.note ?? null })) }], lessonsAlreadyWritten: [] };
      const words = inc.summary.split(/[:,]/)[0];
      const reply = {
        lessons: [
          { text: `Any change that could slow ${inc.area} during an on-sale must be load-tested at on-sale traffic before release.`, quote: words },
          { text: `Page on-call when ${inc.area} falls more than 5 minutes behind during an on-sale, and say so in the runbook.`, quote: words },
          ...reviewed.filter((p) => p.review.note).slice(0, 1).map((p) => ({ text: `A pre-mortem plan for ${inc.area} must say how it notices a failure that raises no error, not only an error alert.`, quote: p.review.note.split(/[;.]/)[0].trim() })),
          // a simulated bite was caused by an accepted lesson, not by its setting: no guard on a value that was already fixed
          ...(inc.simulatedFrom ? [] : material.causeSettings).slice(0, 1).map((st) => ({ text: `Never ship ${st.key} at ${st.value} again without a load test.`, quote: st.line, guard: { key: st.key, op: '>=', value: st.value + 1 } })),
        ],
      };
      const { lessons, dropped } = parseLessons(JSON.stringify(reply), material);
      return { available: true, model: 'sandbox stand-in', simulated: true, lessons, dropped, text: draftLines(lessons) };
    },
    // R30 CI gate (sandbox stand-in for the web trigger): what a pipeline gets back for a diff
    ciCheck: ({ issueKey, diff, mode = 'lessons' }) => ciReport({ result: runCheck(world, issueKey, { snippet: diff }), diff, mode, issueKey }),
    // R11: sandbox pages have one version, written when the sandbox opened, so every text is "as of today" (as in Jira)
    pageTextAt: ({ pageIds }) => Object.fromEntries((Array.isArray(pageIds) ? pageIds : []).slice(0, 6).map((id) => [String(id), { status: 'today' }])),
  };
  return r;
}
