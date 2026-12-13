// Incident-first receipt (R10): when an incident is linked to the change that caused it, Flashback writes the decision
// record on the incident as one internal comment. Pure (no Forge imports), unit-tested from test/receipt.test.js.
// The same view data feeds the incident panel, so the comment and the panel never disagree.

import { CHECK_META } from './checks.js';

export const RECEIPTS_PROP = 'flashback.receipts'; // incident property: { [changeKey]: { at, linkId, commentId?, seeded? } }
const CAUSE_RE = /caus/i;
const MAX_LESSONS = 3;
const VERDICT_WORD = { blocked: 'Blocked', care: 'Ship with care', ready: 'Ready to ship' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "12 Nov 2026", in UTC so the comment reads the same for everyone and in tests. */
export function day(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export const isCauseLink = (type) => CAUSE_RE.test(`${type?.name ?? ''} ${type?.inward ?? ''} ${type?.outward ?? ''}`);

/**
 * Should Flashback post a receipt for this link? Direction-agnostic: the side that matches the incident JQL is the
 * incident, the other one is the change.
 * @param link      { id, type }
 * @param sides     [{ key, id, security, synthetic }] both issues of the link
 * @param incidentKeys keys (of the two) that match the configured incident JQL
 * @param markers   the incident's RECEIPTS_PROP value
 * @returns {{ skip: string } | { incident, change }}
 */
export function receiptDecision({ link, sides = [], incidentKeys = [], markers = {} }) {
  if (!isCauseLink(link?.type)) return { skip: 'not a cause link' };
  const hits = sides.filter((s) => incidentKeys.includes(s.key));
  if (hits.length !== 1 || sides.length !== 2) return { skip: hits.length ? 'both sides are incidents' : 'no incident in the configured incident JQL' };
  const incident = hits[0];
  const change = sides.find((s) => s !== incident);
  if (change.security) return { skip: 'change has a security level' };
  if (markers?.[change.key]) return { skip: 'receipt already posted' };
  return { incident, change };
}

/** Marker written before the comment is posted, so a second delivery of the same event can't post twice. */
export const withMarker = (markers, changeKey, entry) => ({ ...(markers ?? {}), [changeKey]: entry });

/**
 * View data for one causing change, from its verified ledger (any order). `releasedAt`: when it shipped if the release
 * wasn't recorded through Flashback (then there is no verdict at ship time).
 * @returns {{ changeKey, summary, verdict, releasedAt, releasedBy, flagged[], accepted[], fixed[], offered[], lessons[], tampered, empty }}
 */
export function receiptView(changeKey, entries = [], summary = null, { releasedAt = null } = {}) {
  const real = entries.filter((e) => e.kind !== 'integrity');
  const sorted = [...real].sort((a, b) => (a.at < b.at ? -1 : 1));
  const release = sorted.filter((e) => e.kind === 'release').at(-1) ?? null;
  const acks = sorted.filter((e) => e.kind === 'ack');
  const fixes = sorted.filter((e) => e.kind === 'fix');
  const fromChecks = (release?.checks ?? []).map((id) => CHECK_META[id]?.name).filter(Boolean);
  // finding ids are "checkId" or "checkId:instance": name the check, not the dated title ("broke 49 days ago")
  const checkName = (e) => CHECK_META[String(e.findingId ?? '').split(':')[0]]?.name ?? e.title;
  const flagged = [...new Set(fromChecks.length ? fromChecks : [...acks, ...fixes].map(checkName).filter(Boolean))];
  const lessons = [...new Set(acks.flatMap((a) => (Array.isArray(a.quotes) ? a.quotes : [])).filter((q) => typeof q === 'string' && q.trim()))].slice(0, MAX_LESSONS);
  return {
    changeKey,
    summary,
    verdict: release?.verdict ?? null,
    releasedAt: release?.at ?? (real.length ? releasedAt : null), // fallback: shipped outside Flashback (resolution date)
    releasedBy: release ? { accountId: release.by ?? null, name: release.byName ?? null } : null,
    flagged,
    accepted: acks.map((a) => ({ accountId: a.by ?? null, name: a.byName ?? 'Someone', at: a.at, title: a.title, reason: a.reason, via: a.via ?? null, tampered: a.integrity === 'tampered', plan: a.plan && a.planFor ? { incidentKey: a.planFor, text: a.plan } : null })),
    fixed: fixes.map((f) => ({ name: f.byName ?? 'Someone', at: f.at, title: f.title })),
    offered: (release?.offered ?? []).filter((x) => typeof x === 'string' && x.trim()).slice(0, 3), // R14: one-click fixes not taken
    lessons,
    tampered: entries.some((e) => e.integrity === 'tampered'),
    empty: !real.length,
  };
}

// --- ADF (Atlassian Document Format) for the comment ---------------------------------------------------------------
const text = (t, marks) => ({ type: 'text', text: t, ...(marks ? { marks } : {}) });
const strong = (t) => text(t, [{ type: 'strong' }]);
const em = (t) => text(t, [{ type: 'em' }]);
const link = (t, href) => text(t, [{ type: 'link', attrs: { href } }]);
const mention = (accountId, name) => (accountId ? { type: 'mention', attrs: { id: accountId, text: `@${name}` } } : strong(name));
const para = (...content) => ({ type: 'paragraph', content: content.filter(Boolean) });
const bullets = (items) => ({ type: 'bulletList', content: items.map((c) => ({ type: 'listItem', content: [para(...c)] })) });

/**
 * The internal comment. `full: false` (the incident's viewers may not see the change) gives one line with no details.
 * @param opts { incidentKey, view, timelineUrl?, changeUrl?, synthetic?, full }
 */
export function receiptAdf({ incidentKey, view, timelineUrl = null, changeUrl = null, synthetic = false, full = true }) {
  const key = view.changeKey;
  const keyNode = changeUrl ? link(key, changeUrl) : strong(key);
  const footer = para(em(`Flashback receipt, recorded when ${key} was linked as the cause of ${incidentKey}. Internal comment: not shown to customers.`));
  if (!full) return { type: 'doc', version: 1, content: [para(text('Cause linked: '), keyNode, text('. Flashback has a decision record on it; open the change in Flashback to see it.')), footer] };
  if (view.empty) return { type: 'doc', version: 1, content: [para(text('Cause linked: '), keyNode, text('. Flashback has no record of checking it before it shipped.')), footer] };

  const content = [];
  const verdict = VERDICT_WORD[view.verdict] ?? view.verdict;
  content.push(
    view.releasedAt
      ? para(keyNode, text(' shipped on '), strong(day(view.releasedAt)), verdict ? text(' with verdict ') : null, verdict ? strong(verdict) : null, view.releasedBy?.name ? text(', released by ') : null, view.releasedBy?.name ? mention(view.releasedBy.accountId, view.releasedBy.name) : null, text('.'))
      : para(keyNode, text(' was checked by Flashback; no release was recorded through it.')),
  );
  if (view.flagged.length) content.push(para(strong('Flagged: '), text(view.flagged.join(', '))));
  if (view.accepted.length) {
    content.push(para(strong('Accepted risks')));
    content.push(
      bullets(
        view.accepted.map((a) => [
          mention(a.accountId, a.name),
          text(` accepted “${a.title}” on ${day(a.at)}${a.reason ? ': ' : ''}`),
          a.reason ? em(`“${a.reason}”`) : null,
          a.tampered ? text(' ⚠ changed outside Flashback') : null,
        ]),
      ),
    );
  }
  if (view.offered.length) content.push(para(strong('Offered then, not taken: '), text(view.offered.map((o) => `${o} (one click)`).join('; '))));
  if (view.lessons.length) {
    content.push(para(strong('Lessons it went against')));
    content.push(bullets(view.lessons.map((l) => [em(`“${l}”`)])));
  }
  if (view.fixed.length) content.push(para(strong('Fixed before release: '), text(view.fixed.map((f) => `“${f.title}” (${f.name})`).join('; '))));
  if (view.tampered) content.push(para(text('⚠ Some entries of this record were changed outside Flashback.')));
  if (timelineUrl && view.releasedAt) content.push(para(link(`Open the timeline at ${day(view.releasedAt)}`, timelineUrl)));
  if (synthetic) content.push(para(em('Synthetic demo data.')));
  content.push(footer);
  return { type: 'doc', version: 1, content };
}

/** Release Radar deep link (subpath read by the Radar via view.createHistory). */
export function timelineUrl(baseUrl, projectKey, appId, environmentId, iso) {
  if (!baseUrl || !projectKey || !appId || !environmentId || !iso) return null;
  return `${baseUrl.replace(/\/$/, '')}/jira/software/projects/${projectKey}/apps/${appId}/${environmentId}/at/${String(iso).slice(0, 10)}`;
}
