import React from 'react';
import { router } from '@forge/bridge';
import { fmtDate } from '../format.js';

// Shown on an incident that is linked to the change that caused it: the accountability moment.
// "TIX-40 was checked before release. Maya accepted 'Runbook out of date': 'walked through it'."

const VERDICT_WORD = { blocked: 'Blocked', care: 'Ship with care', ready: 'Ready' };

/** R10: what the receipt adds to the timeline below (flagged checks, lessons it went against, the comment). */
function ReceiptHead({ r, timelinePath }) {
  if (!r || r.empty) return null;
  return (
    <div className="receipt-head">
      {r.postedAt && <span className="chip">Internal comment posted · {fmtDate(r.postedAt)}</span>}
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

export default function IncidentHistory({ items, radarPathFor = () => null }) {
  if (!items?.length) return null;
  return (
    <section className="history" aria-label="What Flashback recorded before this shipped">
      <h3 className="section-title">Before this shipped</h3>
      {items.map((h) => (
        <div key={h.key} className="history-item">
          <div className="history-head">
            <button className="link" onClick={() => router.open(`/browse/${h.key}`)}>{h.key}</button>
            {h.summary && <span className="muted"> {h.summary}</span>}
          </div>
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
