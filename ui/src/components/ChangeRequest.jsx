import React from 'react';
import { router } from '@forge/bridge';
import { Verdict } from './Verdict.jsx';

// R35: on a JSM change request, the work behind it. Shown beside Jira Service Management's own risk assessment, never
// instead of it: JSM scores the request from its fields; Flashback adds the team's lessons and accepted risks.

const open = (k) => router.open(`/browse/${k}`);
const Key = ({ k }) => <button className="link issue-key" onClick={() => open(k)}>{k}</button>;

export default function ChangeRequest({ cr }) {
  if (cr.empty) {
    return (
      <div className="empty">
        <div className="empty-title">No work linked to this change request yet</div>
        <p className="muted">Link the Jira work items this change ships. Flashback then checks each one against the lessons from past incidents and lists every risk someone accepted on them, for the approvers.</p>
      </div>
    );
  }
  return (
    <section className="cr" aria-label="The work behind this change request">
      <div className="head">
        <Verdict verdict={cr.verdict} />
        <div className="head-text">
          <div className="head-title">{cr.reason}</div>
          <div className="small muted">{cr.counts.changes} work item{cr.counts.changes === 1 ? '' : 's'} going out{cr.shipped.length > 0 && ` · ${cr.shipped.length} already shipped`} · {cr.risks.length} accepted risk{cr.risks.length === 1 ? '' : 's'}</div>
        </div>
      </div>
      <ul className="cr-items">
        {cr.changes.map((c) => (
          <li key={c.key}>
            <span className="cr-item-head"><Key k={c.key} /> <span className="muted small">{c.summary}</span></span>
            <Verdict verdict={c.verdict} compact />
            {c.blockers.length > 0 && <span className="block small st-text-bad">{c.blockers.join(' · ')}</span>}
            {!c.blockers.length && c.toReview > 0 && <span className="block small muted">{c.toReview} to review in its own panel</span>}
          </li>
        ))}
        {cr.shipped.map((c) => (
          <li key={c.key}>
            <span className="cr-item-head"><Key k={c.key} /> <span className="muted small">{c.summary}</span></span>
            <Verdict verdict="shipped" compact />
            <span className="block small muted">{c.text}</span>
          </li>
        ))}
      </ul>
      {cr.risks.length > 0 && (
        <>
          <h3 className="section-title">Risks accepted on this work</h3>
          <ul className="cr-risks small">
            {cr.risks.map((r) => (
              <li key={`${r.key}-${r.title}`}>
                <Key k={r.key} /> <strong>{r.byName}</strong> accepted “{r.title}”. {r.plan ? <>Signed plan: <q>{r.plan}</q></> : <span className="st-text-bad">No signed plan.</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="small muted cr-alongside">{cr.alongside}</p>
    </section>
  );
}
