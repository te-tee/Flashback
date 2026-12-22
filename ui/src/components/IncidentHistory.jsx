import React, { useLayoutEffect, useRef, useState } from 'react';
import { PLAN_RESULTS } from '../../../src/engine/planReview.js';
import { OpenedReport } from './SealedReport.jsx';
import { router } from '@forge/bridge';
import { fmtDate } from '../format.js';
import { laterText } from '../receipts.js';
import { DUR, EASE, animate, pressStamp } from '../motion.js';

// Shown on an incident that is linked to the change that caused it: the accountability moment.
// "TIX-40 was checked before release. Maya accepted 'Runbook out of date': 'walked through it'."

const VERDICT_WORD = { blocked: 'Blocked', care: 'Ship with care', ready: 'Ready' };

/** R10: what the receipt adds to the timeline below (flagged checks, lessons it went against, the comment). */
function ReceiptHead({ r, timelinePath }) {
  if (!r || r.empty) return null;
  return (
    <div className="receipt-head">
      {r.postedAt && <span className="chip">Internal comment posted · {fmtDate(r.postedAt)}</span>}
      {r.offered?.length > 0 && (
        <p className="small"><strong>Offered then, not taken:</strong> {r.offered.map((o) => `${o} (one click)`).join('; ')}</p>
      )}
      {r.flagged.length > 0 && (
        <p className="small"><strong>Flagged:</strong> {r.flagged.join(', ')}</p>
      )}
      {r.lessons.length > 0 && (
        <>
          <p className="small"><strong>Lessons it went against</strong></p>
          <ul className="small receipt-lessons">
            {r.lessons.map((l) => <li key={l}><q>{l}</q></li>)}
          </ul>
        </>
      )}
      {timelinePath && r.releasedAt && (
        <button className="link small" onClick={() => router.navigate(`${timelinePath}/at/${r.releasedAt.slice(0, 10)}`)}>
          Open the timeline at {fmtDate(r.releasedAt)} →
        </button>
      )}
    </div>
  );
}

/** R14: a change that caused this incident after someone accepted a risk on it: the record gets its Bit back stamp. */
function BiteStamp({ h, incident }) {
  if (!h.accepted?.length || !incident?.key) return null;
  const shipped = h.release?.at ?? h.receipt?.releasedAt;
  const days = shipped && incident.occurredAt ? Math.max(0, Math.floor((Date.parse(incident.occurredAt) - Date.parse(shipped)) / 864e5)) : null;
  return (
    <div className="stamp stamp-bit history-stamp">
      <span className="stamp-icon" aria-hidden="true">✕</span>
      <span className="stamp-text">
        <span className="stamp-label">Bit back</span>
        <span className="stamp-detail small">{days !== null ? `${laterText(days)}: ` : ''}{incident.key}, caused by this change after the risk was accepted.</span>
      </span>
    </div>
  );
}

/**
 * R41: the decision that let this change ship, read first: who accepted which risk, the plan they signed, and one
 * question for the people handling the incident: did the plan work? The answer grades the plan, never the person.
 */
function PlanReview({ h, p, incident, onReview, busy }) {
  const [note, setNote] = useState('');
  const r = p.review;
  const key = `${h.key}:${p.findingId}`;
  return (
    <div className="decision">
      <p className="decision-head small">
        <span className="decision-k">The decision that let it ship</span>
        <span className="tl-date">{fmtDate(p.at)}</span>
      </p>
      <p className="decision-who">
        <strong>{p.byName ?? 'Someone'}</strong> accepted “{p.title}”{p.planFor ? ` and signed a plan in case ${p.planFor} happened again:` : ' with this plan:'}
      </p>
      {p.expected && incident?.key ? (
        <OpenedReport p={p} incident={incident} causeKey={h.key} review={r ? { label: PLAN_RESULTS[r.result].short, note: r.note } : null} />
      ) : (
        <blockquote className="decision-plan">“{p.plan}”</blockquote>
      )}
      {r ? (
        <p className={`plan-result plan-${PLAN_RESULTS[r.result].tone}`} role="status">
          <strong>{PLAN_RESULTS[r.result].label}</strong>
          <span className="small"> · reviewed by {r.byName ?? 'someone'} on {fmtDate(r.at)}{r.incidentKey ? ` after ${r.incidentKey}` : ''}</span>
          {r.note && <span className="block small">“{r.note}”</span>}
        </p>
      ) : onReview && incident?.key ? (
        <div className="plan-ask" role="group" aria-label={`Did the plan work when ${incident.key} happened?`}>
          <p className="plan-ask-q"><strong>Did this plan work when {incident.key} happened?</strong> <span className="small muted">It grades the plan, not the person, and teaches the next pre-mortem.</span></p>
          <input className="plan-note" value={note} maxLength={280} onChange={(e) => setNote(e.target.value)} placeholder="What happened? (optional) e.g. The alert fired 20 minutes late" aria-label="What happened (optional)" />
          <div className="plan-ask-btns">
            {Object.entries(PLAN_RESULTS).map(([id, v]) => (
              <button key={id} className={`btn ${id === 'worked' ? 'btn-ok' : id === 'failed' ? 'btn-bad' : 'btn-subtle'}`} disabled={!!busy} onClick={() => onReview({ changeKey: h.key, findingId: p.findingId, result: id, note })}>
                {busy === `${key}:${id}` ? 'Saving…' : v.short}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function IncidentHistory({ items, radarPathFor = () => null, incident = null, fresh = null, onReviewPlan = null, busy = null }) {
  const ref = useRef(null);
  // R13b moment 5, last part: the cause was just linked here: its record unfolds top to bottom, then the stamp presses
  useLayoutEffect(() => {
    if (!fresh) return;
    const item = ref.current?.querySelector(`[data-key="${CSS.escape(fresh)}"]`);
    if (!item) return;
    animate(item, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: DUR.long, easing: EASE.outBold });
    pressStamp({ card: item, stamp: item.querySelector('.history-stamp') });
  }, [fresh]);
  if (!items?.length) return null;
  return (
    <section className="history" aria-label="What Flashback recorded before this shipped" ref={ref}>
      <h3 className="section-title">Before this shipped</h3>
      {items.map((h) => (
        <div key={h.key} className="history-item" data-key={h.key}>
          <div className="history-head">
            <button className="link" onClick={() => router.open(`/browse/${h.key}`)}>{h.key}</button>
            {h.summary && <span className="muted"> {h.summary}</span>}
          </div>
          <BiteStamp h={h} incident={incident} />
          {(h.plans ?? []).map((p) => (
            <PlanReview key={p.findingId} h={h} p={p} incident={incident} onReview={onReviewPlan} busy={busy} />
          ))}
          <ReceiptHead r={h.receipt} timelinePath={radarPathFor(h.key)} />
          <ol className="timeline">
            <li>
              <span className="tl-date">{fmtDate(h.firstCheckedAt)}</span>Checked by Flashback before release
            </li>
            {h.fixed.map((f, i) => (
              <li key={`f${i}`}>
                <span className="tl-date">{fmtDate(f.at)}</span>
                <strong>{f.byName}</strong> fixed “{f.title}”{f.detail ? ` (${f.detail})` : ''}
              </li>
            ))}
            {h.accepted.map((a, i) => (
              <li key={`a${i}`} className="tl-accepted">
                <span className="tl-date">{fmtDate(a.at)}</span>
                <strong>{a.byName}</strong> accepted the risk “{a.title}”: <q>{a.reason}</q>
                {a.integrity === 'tampered' && <span className="small integrity-tampered"> ⚠ changed outside Flashback</span>}
              </li>
            ))}
            {!h.release && h.receipt?.releasedAt && (
              <li>
                <span className="tl-date">{fmtDate(h.receipt.releasedAt)}</span>Shipped (not recorded through Flashback)
              </li>
            )}
            {h.release && (
              <li>
                <span className="tl-date">{fmtDate(h.release.at)}</span>
                Released by <strong>{h.release.byName}</strong> with verdict {VERDICT_WORD[h.release.verdict] ?? h.release.verdict}
              </li>
            )}
          </ol>
        </div>
      ))}
    </section>
  );
}

const days = (n) => `${n} day${n === 1 ? '' : 's'}`;

/**
 * M13: risks accepted on changes in this incident's area that shipped in the 30 days before it.
 * "Maya accepted 'Area broke before' on TIX-41, released 4 days before this incident."
 */
export function RiskBefore({ items }) {
  if (!items?.length) return null;
  return (
    <section className={`history ${items.some((r) => r.causedThisIncident) ? 'risk-before' : 'risk-near'}`} aria-label="Risks accepted in this area before this incident">
      <h3 className="section-title">Risk accepted before this incident</h3>
      <p className="muted small">Shipped in this area in the 30 days before. Only a “caused by” link proves cause.</p>
      <ol className="timeline">
        {items.map((r) => (
          <li key={`${r.changeKey}-${r.ack.findingId}-${r.ack.at}`} className="tl-accepted">
            <strong>{r.ack.byName}</strong> accepted “{r.ack.title}” on{' '}
            <button className="link" onClick={() => router.open(`/browse/${r.changeKey}`)}>{r.changeKey}</button>
            {r.summary ? ` ${r.summary}` : ''}
            {r.ack.via ? <span className="muted"> (via {r.ack.via})</span> : null}
            {r.ack.reason && <>: <q>{r.ack.reason}</q></>}
            <span className="block small">
              Released {fmtDate(r.releasedAt)}, {days(r.daysBefore)} before{' '}
              <span className={r.causedThisIncident ? 'chip chip-bit' : 'chip'}>{r.causedThisIncident ? 'caused this incident' : 'same area'}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
