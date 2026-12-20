// Flashback timeline (R2): the project's history as one scrubbable line. Pure (no Forge imports), unit-tested from
// test/flashback.test.js.
//
// Events: every recently shipped change (with the verdict it had when it shipped) and every incident in the areas
// those changes touch. A shipped change that Flashback would have flagged carries a compact as-of snapshot (verdict,
// findings, map items known that day), so the UI can rebuild the blast map at any point in time without a fetch.

import { timeToLesson } from './outcomes.js';
import { parseLessonLine } from './guards.js';

const DAY = 864e5;
const isFlagged = (v) => v === 'blocked' || v === 'care';
const MAX_QUOTES = 3;
const MAX_ITEMS = 8; // per map ring: enough for the story, keeps the cached replay well inside the KVS value limit

/** Compact as-of view of one check: what the blast map and the finding list need, nothing else. */
export function snapshotOf(ctxAt, result) {
  const area = ctxAt.area ? { name: ctxAt.area.name, lead: ctxAt.area.lead ? { accountId: ctxAt.area.lead.accountId, displayName: ctxAt.area.lead.displayName } : null } : null;
  return {
    verdict: result.verdict,
    findings: result.findings.map((f) => ({
      id: f.id,
      checkId: f.checkId,
      level: f.level,
      title: f.title,
      detail: f.detail,
      quotes: (f.quotes ?? f.lessons ?? []).slice(0, MAX_QUOTES).map((q) => (typeof q === 'string' ? q : q.text)).filter(Boolean),
      evidence: (f.evidence ?? []).map(({ type, key }) => ({ type, key })),
    })),
    map: {
      area,
      incidents: (ctxAt.incidents ?? []).slice(-MAX_ITEMS).map(({ key, summary, serious, occurredAt }) => ({ key, summary, serious: !!serious, occurredAt })),
      pages: (ctxAt.pages ?? []).slice(0, MAX_ITEMS).map(({ id, title, url, kind }) => ({ id, title, url, kind })),
      people: area?.lead ? [area.lead] : [],
      related: [],
      links: [],
    },
  };
}

// R11 known then · known now: everything Flashback knows today about an area, each item dated by when it became
// knowable (same rules as asOf: an incident when it happened, a lesson when written or else at its incident, a page when
// created or last reviewed). The scrubber splits it at the cursor date.
const MAX_KNOW = { incidents: 30, lessons: 30, pages: 20 };
const CLIP = 220;
const clip = (s) => (s && s.length > CLIP ? `${s.slice(0, CLIP - 1)}…` : s);
const later = (a, b) => (!a ? b : !b ? a : a > b ? a : b);

/** Dated knowledge of one change's area, from the live (today) context. */
export function knowledgeOf(ctx) {
  if (!ctx?.area) return null;
  const incidentAt = new Map((ctx.incidents ?? []).map((i) => [i.key, i.occurredAt]));
  return {
    incidents: (ctx.incidents ?? []).filter((i) => i.occurredAt).map(({ key, summary, serious, occurredAt }) => ({ key, summary, serious: !!serious, at: occurredAt })),
    lessons: (ctx.lessons ?? [])
      .map((l) => ({ incidentKey: l.incidentKey, text: clip(l.text), pageId: l.pageId ?? null, at: l.writtenAt ?? incidentAt.get(l.incidentKey) ?? null, written: !!l.writtenAt, guard: !!parseLessonLine(l.text).guard }))
      .filter((l) => l.at && l.text),
    pages: (ctx.pages ?? [])
      .map((p) => ({ id: p.id, title: p.title, kind: p.kind, url: p.url ?? null, incidentKey: p.incidentKey ?? null, at: later(!p.reviewedFromText ? p.createdAt : null, p.lastReviewedAt) }))
      .filter((p) => p.at),
  };
}

/** One knowledge list per area from every ship's `knowledge` (deduped, oldest first, capped). */
export function mergeKnowledge(ships) {
  const out = {};
  for (const s of ships) {
    if (!s.area || !s.knowledge) continue;
    const k = (out[s.area] ??= { incidents: new Map(), lessons: new Map(), pages: new Map() });
    for (const i of s.knowledge.incidents) k.incidents.set(i.key, i);
    for (const l of s.knowledge.lessons) k.lessons.set(`${l.incidentKey}|${l.text}`, l);
    for (const p of s.knowledge.pages) k.pages.set(p.id, p);
  }
  const byAt = (a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
  return Object.fromEntries(
    Object.entries(out).map(([area, k]) => [area, Object.fromEntries(Object.entries(k).map(([type, m]) => [type, [...m.values()].sort(byAt).slice(-MAX_KNOW[type])]))]),
  );
}

/** Split an area's knowledge at `t`: what was knowable that day, and what was learned after. */
export function knowledgeAt(knowledge, t) {
  const empty = { incidents: [], lessons: [], pages: [] };
  if (!knowledge) return { knownThen: empty, learnedLater: empty, known: { then: 0, now: 0 } };
  const split = (pick) => Object.fromEntries(Object.keys(empty).map((type) => [type, (knowledge[type] ?? []).filter((x) => pick(x.at <= t))]));
  const knownThen = split((past) => past);
  const learnedLater = split((past) => !past);
  const count = (k) => k.incidents.length + k.lessons.length + k.pages.length;
  return { knownThen, learnedLater, known: { then: count(knownThen), now: count(knownThen) + count(learnedLater) } };
}

/**
 * One sorted list of ship and incident events.
 * @param ships   shippedPoints(): { key, summary, releasedAt, verdict, source, area, areaIncidents, snapshot? }
 * @param replays radarReplay rows: { incident: { key }, change: { key }, caught }
 */
export function buildTimeline(ships, replays, { now } = {}) {
  const caughtBy = new Map(replays.map((r) => [r.incident.key, { caught: !!r.caught, changeKey: r.change.key }]));
  const shipByKey = new Map(ships.map((s) => [s.key, s]));

  const shipEvents = ships
    .filter((s) => s.releasedAt)
    .map((s) => ({
      type: 'ship',
      key: s.key,
      at: s.releasedAt,
      summary: s.summary,
      area: s.area,
      verdict: s.verdict,
      source: s.source,
      flagged: isFlagged(s.verdict),
      snapshot: s.snapshot ?? null,
      learnedFrom: s.learnedFrom ?? [],
      caused: [],
    }));

  const incidents = new Map();
  for (const s of ships) {
    for (const i of s.areaIncidents ?? []) {
      if (!i.occurredAt || incidents.has(i.key)) continue;
      const cause = caughtBy.get(i.key)?.changeKey ?? (i.causedBy ?? []).find((k) => shipByKey.has(k)) ?? null;
      const causeShip = cause ? shipByKey.get(cause) : null;
      const replay = caughtBy.get(i.key);
      incidents.set(i.key, {
        type: 'incident',
        key: i.key,
        at: i.occurredAt,
        summary: i.summary,
        area: s.area,
        serious: i.serious !== false,
        causedBy: cause,
        // caught: would Flashback have flagged its cause when it shipped? null when no shipped change is linked as cause.
        caught: replay ? replay.caught : causeShip ? isFlagged(causeShip.verdict) : null,
        warnedAt: causeShip && isFlagged(causeShip.verdict) ? causeShip.releasedAt : null,
      });
    }
  }
  const incidentEvents = [...incidents.values()];
  for (const inc of incidentEvents) {
    const ship = inc.causedBy && shipEvents.find((e) => e.key === inc.causedBy);
    if (ship) ship.caused.push(inc.key);
  }

  const events = [...shipEvents, ...incidentEvents].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.type === 'ship' ? -1 : 1));
  const end = now ?? new Date().toISOString();
  const first = events[0]?.at ?? end;
  const pad = Math.max(3 * DAY, (Date.parse(end) - Date.parse(first)) * 0.03);
  return {
    start: new Date(Date.parse(first) - pad).toISOString(),
    end,
    events,
    knowledge: mergeKnowledge(ships), // R11: per area, dated, split at the cursor by stateAt
    lessonDates: true, // R18: knowledge lessons say whether their date is when they were written (radar cache marker)
    lessonGuards: true, // R19: and whether they carry a guard (read before the text is clipped)
  };
}

/** Where the scrubber is: the last ship at or before `t`, incidents so far, and the running catch count. */
export function stateAt(timeline, t) {
  const passed = timeline.events.filter((e) => e.at <= t);
  const ship = [...passed].reverse().find((e) => e.type === 'ship') ?? null;
  const incidentsSoFar = passed.filter((e) => e.type === 'incident');
  const caused = incidentsSoFar.filter((e) => e.caught !== null);
  const lastIncident = incidentsSoFar[incidentsSoFar.length - 1] ?? null;
  return {
    ship,
    lastIncident,
    incidents: incidentsSoFar.length,
    caught: caused.filter((e) => e.caught).length,
    causedTotal: caused.length,
    // incidents no shipped change is linked to as cause: on the timeline for context, never in the score
    uncaused: incidentsSoFar.filter((e) => e.caught === null).map((e) => e.key),
    // R11: the last release's area, split at `t` (knownThen lit, learnedLater greyed, counter "known then N · known now M")
    ...knowledgeAt(ship?.area ? timeline.knowledge?.[ship.area] : null, t),
  };
}

/** Index of the event to jump to from `t` going `dir` (+1 / -1); keyboard and autoplay step through events. */
export function stepFrom(timeline, t, dir) {
  const ev = timeline.events;
  if (!ev.length) return -1;
  if (dir > 0) return ev.findIndex((e) => e.at > t);
  for (let i = ev.length - 1; i >= 0; i--) if (ev[i].at < t) return i;
  return -1;
}

/** Days between an incident and the warning Flashback would have given (its cause's release), or null. */
export const daysWarned = (inc) => (inc?.warnedAt ? Math.max(0, Math.round((Date.parse(inc.at) - Date.parse(inc.warnedAt)) / DAY)) : null);

/**
 * Keep the cached replay under `maxBytes` (Forge KVS caps a value at 240 KiB): drop snapshots oldest first. The
 * scrubber still shows those ships, without the as-of map. Mutates and returns the result.
 */
export function fitResult(result, maxBytes = 200 * 1024) {
  const size = () => JSON.stringify(result).length;
  const withSnap = (result.timeline?.events ?? []).filter((e) => e.snapshot);
  while (withSnap.length && size() > maxBytes) withSnap.shift().snapshot = null;
  // R11: still too big → keep the dates (counter stays right), drop lesson text oldest first
  const lessons = Object.values(result.timeline?.knowledge ?? {}).flatMap((k) => k.lessons ?? []);
  while (lessons.length && size() > maxBytes) lessons.shift().text = null;
  return result;
}

/**
 * Which past incidents a check result drew on (R4 family tree): a lesson the team wrote after it, or just the fact
 * that the area broke. One entry per incident; a written lesson wins over "area broke".
 */
export function learnedFromFindings(findings = []) {
  const out = new Map();
  for (const f of findings) {
    if (f.checkId === 'lessons-learned') {
      const key = f.instance ?? f.evidence?.find((e) => e.type === 'incident')?.key;
      const q = (f.quotes ?? [])[0];
      if (key) out.set(key, { incidentKey: key, via: 'lesson', quote: typeof q === 'string' ? q : (q?.text ?? null) });
    } else if (f.checkId === 'area-broke-before') {
      for (const e of f.evidence ?? []) if (e.type === 'incident' && !out.has(e.key)) out.set(e.key, { incidentKey: e.key, via: 'area', quote: null });
    }
  }
  return [...out.values()];
}

/**
 * Incident family tree (R4): for every incident, the change that caused it, the lesson it left, and the later
 * changes Flashback flagged because of it (shipped, or still open). A learner that later caused an incident itself
 * continues the chain into that incident's family.
 * @param timeline     buildTimeline() output; ship events carry learnedFrom
 * @param openChanges  Radar change rows: { key, summary, verdict, learnedFrom }
 */
export function familyTree(timeline, openChanges = []) {
  const events = timeline?.events ?? [];
  const ships = events.filter((e) => e.type === 'ship');
  const shipByKey = new Map(ships.map((s) => [s.key, s]));
  const causedBy = new Map(events.filter((e) => e.type === 'incident' && e.causedBy).map((e) => [e.causedBy, e.key]));
  const learner = (c, inc, open) => {
    const l = c.learnedFrom.find((x) => x.incidentKey === inc.key);
    return { key: c.key, summary: c.summary ?? null, at: open ? null : c.at, open, verdict: c.verdict ?? null, via: l.via, quote: l.quote, continuesTo: causedBy.get(c.key) ?? null };
  };
  const families = events
    .filter((e) => e.type === 'incident')
    .map((inc) => {
      const cause = inc.causedBy ? shipByKey.get(inc.causedBy) : null;
      const learners = [
        ...ships.filter((s) => s.at > inc.at && s.learnedFrom?.some((x) => x.incidentKey === inc.key)).map((s) => learner(s, inc, false)),
        ...openChanges.filter((c) => c.learnedFrom?.some((x) => x.incidentKey === inc.key)).map((c) => learner(c, inc, true)),
      ];
      // a lesson that no later change has quoted yet still counts as written (it shows as soon as it is saved)
      const known = (timeline.knowledge?.[inc.area]?.lessons ?? []).find((l) => l.incidentKey === inc.key && l.text);
      const quote = learners.find((l) => l.quote)?.quote ?? known?.text ?? null;
      return {
        incident: { key: inc.key, summary: inc.summary, at: inc.at, serious: inc.serious, caught: inc.caught },
        // R18: how long until its lesson was written in Flashback ("lesson in 2 days" / "no lesson yet")
        lessonTime: timeToLesson(inc, timeline.knowledge?.[inc.area]?.lessons ?? []),
        cause: cause ? { key: cause.key, summary: cause.summary, at: cause.at, verdict: cause.verdict, flagged: cause.flagged } : null,
        lesson: quote ? { text: quote } : null,
        learners,
        // a full loop: the incident had a cause, and a lesson written after it flagged a later change
        loop: !!cause && learners.some((l) => l.via === 'lesson'),
      };
    })
    .filter((f) => f.cause || f.learners.length);
  return {
    families,
    loops: families.filter((f) => f.loop).length,
    lessonsUsed: families.filter((f) => f.lesson).length,
    openFlagged: new Set(families.flatMap((f) => f.learners.filter((l) => l.open).map((l) => l.key))).size,
  };
}

/**
 * R11: the page version that was current at `t`, from a Confluence versions list ({ number, createdAt }, any order).
 * null when the page had no version yet (its text can only be shown "as of today").
 */
export function versionAt(versions = [], t) {
  return [...versions].filter((v) => v?.createdAt && v.createdAt <= t).sort((a, b) => b.number - a.number)[0] ?? null;
}

/**
 * A quoted lesson as the page read at the cursor: same position in that version's lesson list. `then` is null when that
 * version doesn't have the lesson yet; `asOfToday` when no version from that date is known.
 * @param quote       today's lesson text
 * @param todayLines  today's lessons of the page, in order
 * @param pageAt      { status: 'version'|'current'|'today', lessons?: string[], number?, createdAt? } or undefined
 */
export function quoteAt(quote, todayLines = [], pageAt) {
  if (!pageAt || pageAt.status === 'today') return { text: quote, asOfToday: true };
  if (pageAt.status === 'current') return { text: quote, version: pageAt.number, since: pageAt.createdAt };
  const i = todayLines.indexOf(quote);
  const then = i >= 0 ? (pageAt.lessons ?? [])[i] ?? null : null;
  return { text: then ?? quote, version: pageAt.number, since: pageAt.createdAt, changed: then !== null && then !== quote, missing: then === null };
}
