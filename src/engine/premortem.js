// R7 spike: the pre-mortem you sign when you accept a risk. Pure and template-based (rules decide, no AI).
// The screen shows one prompt ("Assume this ships and INC-21 happens again") and one question a real pre-mortem asks:
// what is the plan (how would we notice, what would we do). The last plan signed for the same incident is offered for reuse. The finding above already shows the incident and the lesson, so the
// prompt doesn't repeat them; they only go into the signed record, so the record stands on its own later.
// Returns null when the finding cites no past incident (nothing to pre-mortem against).

const DAY = 864e5;
const MIN = 5;
export const PREMORTEM_PLAN_MAX = 440; // + the "Plan if INC-x happens again: " prefix stays under the 500-char reason limit

const clip = (s, n = 90) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

function ago(iso, now) {
  if (!iso) return null;
  const d = Math.round((new Date(now) - new Date(iso)) / DAY);
  if (!Number.isFinite(d) || d < 0) return null;
  if (d === 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 60) return `${d} days ago`;
  return `${Math.round(d / 30)} months ago`;
}

/**
 * @param finding   a check finding (title, evidence[], quotes?)
 * @param incidents the map's incidents ({ key, summary, occurredAt }) to resolve the evidence key against
 * @param area      the change's area name
 * @param now       ISO time (injectable for tests)
 * @returns { incidentKey, area, prompt, whatBroke, lesson } | null
 */
export function premortem(finding, incidents = [], area = null, now = new Date().toISOString()) {
  const ev = (finding?.evidence ?? []).find((e) => e.type === 'incident');
  if (!ev) return null;
  const inc = incidents.find((i) => i.key === ev.key) ?? { key: ev.key, summary: ev.label };
  const summary = clip(inc.summary ?? ev.label ?? '');
  const when = ago(inc.occurredAt, now);
  return {
    incidentKey: inc.key,
    area,
    prompt: `Assume this ships and ${inc.key} happens again${area ? ` in ${area}` : ''}.`,
    whatBroke: `${inc.key}${when ? `, ${when}` : ''}${summary ? ` — ${summary}` : ''}`,
    lesson: finding.quotes?.length ? clip(finding.quotes[0], 140) : null,
  };
}

/** The plan, trimmed; `error` when it is too short to mean anything (in the person's own words). */
export function premortemPlan(plan) {
  const text = String(plan ?? '').trim().slice(0, PREMORTEM_PLAN_MAX);
  return { text, error: text.length < MIN ? 'Write the plan: how you would notice, and what you would do (at least 5 characters).' : null };
}

/** The decision record's reason: the plan, readable on its own in the panel and in Outcomes. */
export const premortemReason = (plan) => `Plan if ${plan.incidentKey} happens again: ${plan.text}`;

/**
 * The newest plan anyone signed for each incident, so the next person can reuse it with one click instead of retyping.
 * @param acks [{ planFor, plan, byName, at, issueKey }] decision records that carried a pre-mortem plan
 * @returns Map incidentKey → { text, byName, at, issueKey }
 */
export function lastPlans(acks) {
  const out = new Map();
  for (const a of acks ?? []) {
    if (!a?.planFor || !a.plan) continue;
    const prev = out.get(a.planFor);
    if (!prev || a.at > prev.at) out.set(a.planFor, { text: a.plan, byName: a.byName ?? null, at: a.at, issueKey: a.issueKey ?? null });
  }
  return out;
}

/** The context that goes into the signed record next to the reason (stored as `premortem` on the ack). */
export const premortemText = (p) =>
  p ? [p.prompt, `Last time: ${p.whatBroke}`, p.lesson ? `Lesson at stake: “${p.lesson}”` : 'Lesson at stake: none written'].join('\n') : null;
