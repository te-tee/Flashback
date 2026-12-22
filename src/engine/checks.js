import { runbookStatus } from './runbook.js';
import { parseLessonLine, changeValues, evalGuard, guardText, keepingValue } from './guards.js';
import { MATCH, areaMatch } from './evidence.js';
// Each check is a pure function (ctx) => finding | finding[] | null.
// ctx is built by gatherContext() (live data) or asOf() (Hindsight replay); see ./context.js for the shape.

const DAY = 24 * 60 * 60 * 1000;
const ROLLBACK_RE = /\b(roll ?back|revert|rollback plan|verify rollback|back ?out)\b/i;

const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / DAY);
const ref = (type, item) => ({ type, key: item.key ?? item.id, label: item.summary ?? item.title, url: item.url });
const linkedKeys = (issue) => new Set((issue.links ?? []).map((l) => l.key));
const subtaskTitles = (issue) => (issue.subtasks ?? []).map((s) => s.summary.toLowerCase());

const recentSeriousIncidents = (ctx) =>
  ctx.incidents.filter(
    (i) => i.serious && i.resolved && daysBetween(i.occurredAt, ctx.now) <= ctx.config.windowDays && i.occurredAt <= ctx.now,
  );

// Lessons per incident. `text` is shown (guard/touches suffix removed), `raw` is the stored line (approval keys use it).
const lessonsByIncident = (ctx) => {
  const map = new Map();
  for (const l of ctx.lessons ?? []) {
    const p = parseLessonLine(l.text);
    if (!map.has(l.incidentKey)) map.set(l.incidentKey, []);
    map.get(l.incidentKey).push({ ...l, raw: l.text, text: p.text, guard: p.guard, touches: p.touches });
  }
  return map;
};

/** The change as guards see it: `key = N` values from summary + description, subtask summaries, labels. */
const changeOf = (issue) => ({
  values: changeValues(`${issue.summary ?? ''}\n${issue.description ?? ''}`),
  subtasks: (issue.subtasks ?? []).map((s) => s.summary),
  labels: issue.labels ?? [],
  code: issue.code ?? null, // only in a pull request or a coding agent's check
});

/**
 * R8 built in: a lesson marked built in (by a Done change) stops flagging, unless the area broke again afterwards.
 * @returns { active: lessons still to quote, builtIn: lessons quietly retired, reopened: { lesson, incident } | null }
 */
function lessonState(lessons, ctx) {
  const builtIn = lessons.filter((l) => l.builtIn && l.builtIn.at <= ctx.now);
  const after = (l) => ctx.incidents.filter((i) => i.occurredAt > l.builtIn.at && i.occurredAt <= ctx.now).sort((a, b) => (a.occurredAt < b.occurredAt ? -1 : 1))[0];
  const broke = builtIn.map((l) => ({ lesson: l, incident: after(l) })).find((x) => x.incident) ?? null;
  const quiet = new Set(broke ? [] : builtIn);
  return { active: lessons.filter((l) => !quiet.has(l)), builtIn: [...quiet], reopened: broke };
}

const isFresh = (at, now) => !!at && new Date(now) - new Date(at) >= 0 && new Date(now) - new Date(at) < DAY;

/** Latest approval among an incident's lessons (M12 learning loop), or null. */
const approvedBy = (lessons) => lessons.map((l) => l.approvedBy).filter(Boolean).sort((a, b) => (a.at < b.at ? 1 : -1))[0] ?? null;

/** #1 Area broke before — serious incident in this area recently (only incidents WITHOUT written lessons; those go to #9). */
export function areaBrokeBefore(ctx) {
  const withLessons = lessonsByIncident(ctx);
  const linked = linkedKeys(ctx.issue);
  const hits = recentSeriousIncidents(ctx).filter((i) => !withLessons.has(i.key) && !linked.has(i.key));
  if (!hits.length) return null;
  const latest = hits.reduce((a, b) => (a.occurredAt > b.occurredAt ? a : b));
  return {
    checkId: 'area-broke-before',
    matchedBy: areaMatch(ctx.area),
    title: `${ctx.area.name} broke ${daysBetween(latest.occurredAt, ctx.now)} days ago`,
    detail: `${hits.length} serious incident${hits.length > 1 ? 's' : ''} in ${ctx.area.name} in the last ${ctx.config.windowDays} days: ${hits.map((h) => `${h.key} "${h.summary}"`).join(', ')}.`,
    evidence: hits.map((h) => ref('incident', h)),
    fix: { type: 'link-issues', label: 'Link incidents to this change', payload: { keys: hits.map((h) => h.key) } },
  };
}

/** #2 Owner not involved — the area's owner is not assignee or watcher. */
export function ownerNotInvolved(ctx) {
  const lead = ctx.area.lead;
  if (!lead) return null;
  // reporter deliberately excluded: filing a ticket isn't reviewing the change
  const involved = new Set([ctx.issue.assigneeId, ...(ctx.issue.watcherIds ?? [])]);
  if (involved.has(lead.accountId)) return null;
  return {
    checkId: 'owner-not-involved',
    matchedBy: MATCH.owner,
    title: `${ctx.area.name} owner isn't on this change`,
    detail: `${lead.displayName} owns ${ctx.area.name} but isn't assigned or watching. Changes to owned areas should be seen by the owner.`,
    evidence: [{ type: 'person', key: lead.accountId, label: lead.displayName }],
    fix: { type: 'add-watcher', label: `Add ${lead.displayName} as reviewer`, payload: { accountId: lead.accountId } },
  };
}

/** #3 Active fire — an incident is open in this area right now. Cannot be fixed from here; hold. */
export function activeFire(ctx) {
  const open = ctx.incidents.filter((i) => !i.resolved && i.occurredAt <= ctx.now);
  if (!open.length) return null;
  const list = open.map((i) => `${i.key} "${i.summary}"`).join(', ');
  // After release the advice changes: there is nothing left to hold, so say what the open incident means now.
  const shipped = ctx.issue.statusCategory === 'done';
  const caused = new Set((ctx.issue.links ?? []).filter((l) => /^causes$/i.test(l.relation ?? '')).map((l) => l.key));
  const byThis = open.filter((i) => caused.has(i.key));
  let detail = `${list} is still open. Shipping into a burning area makes diagnosis harder. Hold until resolved.`;
  if (shipped) {
    detail = byThis.length
      ? `${list} is still open and is linked as caused by this release. Keep the fix on this change, or roll back.`
      : `${list} is still open in this area. This change has already shipped: check whether it is related, and link it if so.`;
  }
  return {
    checkId: 'active-fire',
    matchedBy: byThis.length ? MATCH.cause : areaMatch(ctx.area),
    title: shipped ? `Open incident in ${ctx.area.name} after release` : `Active incident in ${ctx.area.name}`,
    detail,
    evidence: open.map((i) => ref('incident', i)),
    // clears by itself when the incident is resolved: the card says "Waiting on", not "Must fix" (still blocks)
    ...(shipped ? {} : { waitsFor: open.map((i) => i.key) }),
    fix: null,
  };
}

/** #4 Stale runbook — a runbook for this area wasn't reviewed since the last incident, or in staleDays. */
export function staleRunbook(ctx) {
  const tasks = subtaskTitles(ctx.issue);
  const stale = ctx.pages
    .filter((p) => p.kind === 'runbook')
    .filter((p) => !tasks.some((t) => t.includes(p.title.toLowerCase())))
    .map((p) => {
      const { stale, age, beforeIncident } = runbookStatus(p, ctx.incidents, ctx.config, ctx.now);
      return stale ? { ...p, age, beforeIncident } : null;
    })
    .filter(Boolean);
  if (!stale.length) return null;
  const p = stale[0];
  return {
    checkId: 'stale-runbook',
    matchedBy: 'same area label', // runbooks are found by their area-* label
    title: `Runbook "${p.title.replace(/^runbook\s*[:\-–]\s*/i, '') || p.title}" is out of date`,
    detail: p.beforeIncident
      ? `Last reviewed ${p.age} days ago, before the most recent incident in ${ctx.area.name}. Whoever is on call for this release may follow outdated steps.`
      : `Last reviewed ${p.age} days ago (limit ${ctx.config.staleDays}).`,
    evidence: stale.map((s) => ref('page', s)),
    fix: { type: 'create-subtask', label: 'Create runbook review task', payload: { summary: `Update runbook: ${p.title}` } },
  };
}

/** #5 No rollback plan — no subtask or description section mentions rollback/revert. */
export function noRollbackPlan(ctx) {
  const text = [ctx.issue.description ?? '', ...subtaskTitles(ctx.issue)].join('\n');
  if (ROLLBACK_RE.test(text)) return null;
  return {
    checkId: 'no-rollback-plan',
    title: 'No rollback plan',
    detail: 'Neither the description nor any subtask says how to roll this change back or verify it.',
    evidence: [],
    fix: { type: 'create-subtask', label: 'Add "Verify rollback" subtask', payload: { summary: 'Verify rollback plan' } },
  };
}

/** #6 Unfinished dependency — a "blocked by"/"depends on" issue is not done. */
export function unfinishedDependency(ctx) {
  // relation is from this issue's point of view ("is blocked by", "depends on")
  const deps = (ctx.issue.links ?? []).filter(
    (l) => /is blocked by|depends on/i.test(l.relation ?? '') && l.statusCategory !== 'done',
  );
  if (!deps.length) return null;
  return {
    checkId: 'unfinished-dependency',
    matchedBy: MATCH.link,
    title: `Depends on unfinished work`,
    detail: deps.map((d) => `${d.key} "${d.summary}" is ${d.status}`).join('; ') + '.',
    evidence: deps.map((d) => ref('issue', d)),
    waitsFor: deps.map((d) => d.key),
    fix: { type: 'ping', label: `Ping ${deps.length > 1 ? 'their assignees' : `${deps[0].key}'s assignee`}`, payload: { keys: deps.map((d) => d.key) }, clears: false },
  };
}

const STOP = new Set(
  'the a an and or of to in on for with from by at is are be this that it as after before into via add update fix new use when all our we must should not no change'.split(' '),
);
/** Significant word stems (first 5 chars) — crude but deterministic and explainable. */
export const keywords = (text = '') =>
  new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 3 && !STOP.has(w))
      .map((w) => w.slice(0, 5)),
  );

/** #9 Lessons — the team already wrote down what to watch for in this area. One finding per incident.
 *  Relevant if the incident is recent (≤ windowDays) or shares ≥ 2 keywords with the change. */
export function lessonsLearned(ctx) {
  const tasks = subtaskTitles(ctx.issue);
  const byIncident = lessonsByIncident(ctx);
  const changeWords = keywords(`${ctx.issue.summary} ${ctx.issue.description ?? ''}`);
  const findings = [];
  const reportedBroken = ctx.config.levels?.['lesson-broken'] === 'off' ? new Set() : new Set(brokenLessons(ctx).map((b) => b.inc.key));
  const change = changeOf(ctx.issue);
  for (const inc of ctx.incidents) {
    const all = byIncident.get(inc.key);
    if (!all || inc.occurredAt > ctx.now || reportedBroken.has(inc.key)) continue;
    const { active: lessons, reopened } = lessonState(all, ctx);
    if (!lessons.length) continue; // every lesson built in and the area hasn't broken since: quiet
    const age = daysBetween(inc.occurredAt, ctx.now);
    // a lesson whose key this change sets is relevant at any age within the lessons window
    const touched = lessons.some((l) => [...l.touches, ...(l.guard?.type === 'value' ? [l.guard.key] : [])].some((k) => change.values.has(k)));
    if (age > ctx.config.lessonsWindowDays && !reopened) continue;
    const shared = [...keywords(`${inc.summary} ${lessons.map((l) => l.text).join(' ')}`)].filter((w) => changeWords.has(w));
    if (age > ctx.config.windowDays && shared.length < 2 && !touched && !reopened) continue;
    if (tasks.some((t) => t.includes(`lesson ${inc.key.toLowerCase()}`)) && !reopened) continue;
    // guards this change now satisfies (e.g. after the one-click "Set seat_hold_minutes to 5"): say so on the card, so a
    // finding that moved from must-fix to review reads as progress, not as a new problem
    const held = lessons
      .filter((l) => l.guard?.type === 'value')
      .map((l) => ({ l, r: evalGuard(l.guard, change) }))
      .filter(({ r }) => r.applies && !r.broken)
      .map(({ l, r }) => ({ text: guardText(l.guard), ...(r.actual != null ? { actual: r.actual } : {}) }));
    findings.push({
      checkId: 'lessons-learned',
      instance: inc.key,
      matchedOn: shared,
      matchedBy: lessons.some((l) => l.guard?.type === 'value' && change.values.has(l.guard.key)) ? MATCH.guard : touched ? MATCH.setting : areaMatch(ctx.area),
      ...(touched ? { top: true } : {}),
      ...(reopened ? { forceLevel: 'must', top: true, reopened: { builtIn: reopened.lesson.builtIn, incident: { key: reopened.incident.key, summary: reopened.incident.summary } } } : {}),
      title: reopened
        ? `${inc.key}'s lesson was marked built in, and ${ctx.area.name} broke again`
        : `${inc.key} already taught us something about ${ctx.area.name}`,
      detail: reopened
        ? `Marked built in by ${reopened.lesson.builtIn.changeKey} on ${reopened.lesson.builtIn.at.slice(0, 10)}, then ${reopened.incident.key} "${reopened.incident.summary}". Check the fix still holds:`
        : lessons.every((l) => l.approvedBy)
          ? `"${inc.summary}" (${age} days ago). Lessons the team approved after it:`
          : `"${inc.summary}" (${age} days ago). The postmortem says:`,
      ...(approvedBy(lessons) ? { approvedBy: approvedBy(lessons) } : {}),
      // written in Flashback within the last day: the panel marks it "New" (closes the write-a-lesson loop visibly)
      ...(isFresh(approvedBy(lessons)?.at, ctx.now) ? { fresh: true } : {}),
      quotes: lessons.map((l) => l.text),
      ...(held.length ? { guardsHeld: held } : {}),
      evidence: [ref('incident', inc), ...(reopened ? [ref('incident', reopened.incident)] : []), ...(lessons[0].pageId ? [{ type: 'page', key: lessons[0].pageId, label: lessons[0].pageTitle, url: lessons[0].pageUrl }] : [])],
      // lets the panel offer "Mark built in…" on exactly these lesson lines
      lessonLines: lessons.map((l) => l.raw),
      fix: {
        type: 'create-subtask',
        label: 'Turn lessons into a checklist',
        payload: { summary: `Lesson ${inc.key}: ${lessons[0].text}`.slice(0, 250), description: lessons.map((l) => `- ${l.text}`).join('\n') },
      },
    });
  }
  return findings.length ? findings : null;
}

/** Guards of in-scope lessons that this change breaks, oldest incident first. Shared by #10 and #9 (no double report). */
function brokenLessons(ctx) {
  const change = changeOf(ctx.issue);
  const out = [];
  const byIncident = lessonsByIncident(ctx);
  for (const inc of ctx.incidents) {
    const lessons = byIncident.get(inc.key);
    if (!lessons || inc.occurredAt > ctx.now || daysBetween(inc.occurredAt, ctx.now) > ctx.config.lessonsWindowDays) continue;
    for (const l of lessons) {
      if (!l.guard) continue;
      // subtask / label guards only bind changes that touch the lesson's keys (else every change in the area would need them)
      if (!['value', 'code'].includes(l.guard.type) && !l.touches.some((k) => change.values.has(k))) continue;
      const r = evalGuard(l.guard, change);
      if (r.applies && r.broken) out.push({ inc, lesson: l, result: r });
    }
  }
  return out;
}

/** #10 Lesson broken — the change breaks a guard the team wrote on a lesson ("3 min breaks seat_hold_minutes ≥ 5"). */
export function lessonBroken(ctx) {
  const hits = brokenLessons(ctx);
  if (!hits.length) return null;
  const seen = new Set();
  return hits
    // on the issue, one card per incident; in a diff, every broken lesson, each on its own line
    .filter((h) => {
      const id = ctx.issue.code ? `${h.inc.key} ${guardText(h.lesson.guard)}` : h.inc.key;
      return !seen.has(id) && seen.add(id);
    })
    .map(({ inc, lesson: l, result: r }) => {
      const g = guardText(l.guard);
      const who = l.approvedBy ? ` (approved by ${l.approvedBy.byName})` : '';
      const head = l.guard.type === 'value'
        ? `${l.guard.key} = ${r.actual} breaks the lesson from ${inc.key} (needs ${g.slice(l.guard.key.length + 1)})`
        : l.guard.type === 'code'
          ? l.guard.never
            ? `Code adds "${l.guard.never}", which breaks the lesson from ${inc.key}`
            : `"${l.guard.uses}" without "${l.guard.needs}" breaks the lesson from ${inc.key}`
          : `Missing ${g}, required by the lesson from ${inc.key}`;
      return {
        checkId: 'lesson-broken',
        matchedBy: MATCH.guard,
        instance: inc.key,
        top: true,
        title: head,
        detail: `"${inc.summary}". The lesson${who}: "${l.text}"`,
        guard: { text: g, ...(r.matched ? { matched: r.matched } : {}), ...(r.actual ? { actual: r.actual } : {}), ...(r.at ? { at: r.at } : {}), ...(ctx.issue.code ? { lesson: l.text } : {}) },
        ...(l.approvedBy ? { approvedBy: l.approvedBy } : {}),
        evidence: [ref('incident', inc), ...(l.pageId ? [{ type: 'page', key: l.pageId, label: l.pageTitle, url: l.pageUrl }] : [])],
        ...fixFor(l.guard, changeOf(ctx.issue).values.get(l.guard.key), ctx),
      };
    });
}

/** One-click fix for a broken value guard: rewrite just that number in the description. Subtask/label guards: add them. */
function fixFor(g, v, ctx) {
  const to = keepingValue(g, v);
  if (to !== null) return { fix: { type: 'set-value', label: `Set ${g.key} to ${to}`, payload: { key: g.key, from: v.n, to } } };
  if (g.type === 'label') return { fix: { type: 'add-label', label: `Add label ${g.label}`, payload: { label: g.label } } };
  if (g.type === 'subtask') return { fix: { type: 'create-subtask', label: 'Create the subtask', payload: { summary: `Lesson: ${g.pattern.replace(/[\\^$.*+?()[\]{}|]/g, ' ').replace(/\s+/g, ' ').trim()} (required by a lesson)`.slice(0, 250), description: `Required by a lesson guard: ${guardText(g)}.` } } };
  return {};
}

export const CHECKS = {
  'lesson-broken': lessonBroken,
  'active-fire': activeFire,
  'unfinished-dependency': unfinishedDependency,
  'owner-not-involved': ownerNotInvolved,
  'lessons-learned': lessonsLearned,
  'area-broke-before': areaBrokeBefore,
  'stale-runbook': staleRunbook,
  'no-rollback-plan': noRollbackPlan,
};

export const CHECK_META = {
  'active-fire': { name: 'Active fire', defaultLevel: 'must' },
  'unfinished-dependency': { name: 'Unfinished dependency', defaultLevel: 'must' },
  'owner-not-involved': { name: 'Owner not involved', defaultLevel: 'should', escalatesWith: ['area-broke-before', 'lessons-learned', 'lesson-broken'] },
  'lesson-broken': { name: 'Lesson broken', defaultLevel: 'must' },
  'lessons-learned': { name: 'Lessons learned', defaultLevel: 'should' },
  'area-broke-before': { name: 'Area broke before', defaultLevel: 'should' },
  'stale-runbook': { name: 'Stale runbook', defaultLevel: 'should' },
  'no-rollback-plan': { name: 'No rollback plan', defaultLevel: 'should' },
};
