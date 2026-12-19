// R35 Beside Atlassian's own change risk assessment. Jira Service Management scores a change request (risk insights, AI
// risk assessment, Prevention Center). Flashback adds what only the team's own history knows: the work items behind
// the change request, each checked against the lessons from past incidents, and every risk someone accepted on them,
// with a name and a signed plan. It never sets the change request's risk field: the approver reads both side by side.
// Pure (no Forge imports), unit-tested from test/changeRequest.test.js.

import { signoffView } from './signoff.js';

const CR_TYPE = /^(change|change request|normal change|standard change|emergency change|rfc)$/i;
const CAUSE = /caus/i;
export const MAX_LINKED = 8;

/** A JSM change request (by issue type, the way JSM's change management names it), or one labelled change-request. */
export const isChangeRequest = (issue) => CR_TYPE.test(String(issue?.issueType ?? '').trim()) || (issue?.labels ?? []).includes('change-request');

/** The work items behind a change request: linked issues, not cause links (those are incident history), deduped. */
export function workKeys(links = [], selfKey = null) {
  const keys = links.filter((l) => l?.key && l.key !== selfKey && !CAUSE.test(`${l.relation ?? ''} ${l.type ?? ''}`)).map((l) => l.key);
  return [...new Set(keys)].slice(0, MAX_LINKED);
}

/** The change request's view: the sign-off over its work items (no track record: that lives on Release Radar). */
export function changeRequestView({ key, results = [] }) {
  const v = signoffView({ projectKey: key, scope: `change request ${key}`, results, ledger: [] });
  const verdict = v.counts.blocked ? 'blocked' : v.counts.care || v.risks.length ? 'care' : 'ready';
  return {
    key,
    verdict,
    decision: v.decision,
    headline: v.headline,
    reason: v.reason,
    counts: v.counts,
    changes: v.changes,
    risks: v.risks,
    empty: !v.changes.length,
    alongside:
      'Jira Service Management scores this change request from its own fields. Flashback adds what your team already learned: the lessons from past incidents each linked work item breaks, and every risk someone accepted on them, with a name and a signed plan.',
  };
}
