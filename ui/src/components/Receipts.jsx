import React from 'react';
import { receipts } from '../receipts.js';

// Outcomes (R3, renamed in R6): every decision record for an accepted risk, stamped with how it turned out (same join
// as the scorecard). Blameless: the person is a mention on the record, never counted or ranked.

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const STAMP_ICON = { bit: '✕', nearby: '!', held: '✓', watching: '◔', pending: '…' };

export function Receipts({ entries, IssueLink }) {
  const { list, tally } = receipts(entries);
  if (!list.length) return null;
  return (
    <section className="receipts" aria-labelledby="receipts-title">
      <h3 id="receipts-title" className="section-title">Outcomes</h3>
      <p className="small muted">{tally}. Outcome = incidents in the same area within 30 days of release. Outcomes calibrate the team's judgement; they are not for blame.</p>
      <ul className="receipt-grid">
        {list.map((r, i) => (
          <li key={`${r.issueKey}-${r.at}-${i}`} className={`receipt receipt-${r.stamp.kind}${r.integrity === 'tampered' ? ' receipt-tampered' : ''}`}>
            <div className="receipt-top">
              <span className="receipt-label">Decision record</span>
              <span className="receipt-date">{fmtDate(r.at)}</span>
            </div>
            <div className="receipt-change">
              <IssueLink k={r.issueKey} />
              {r.issueSummary && <span className="receipt-summary"> {r.issueSummary}</span>}
            </div>
            <div className="receipt-risk">{r.title}</div>
            {r.reason && <blockquote className="receipt-reason">“{r.reason}”</blockquote>}
            {r.premortem && (
              <details className="receipt-premortem small">
                <summary>Signed pre-mortem</summary>
                <p>{r.premortem.split('\n').map((line) => <span key={line} className="block">{line}</span>)}</p>
              </details>
            )}
            <div className="receipt-who">
              <span className="small">
                Risk accepted · <span className="mention">@{r.byName ?? 'unknown'}</span>
                {r.via ? ` via ${r.via}` : ''}
              </span>
            </div>
            <div className="receipt-tear" aria-hidden="true" />
            <div className={`stamp stamp-${r.stamp.kind}`}>
              <span className="stamp-icon" aria-hidden="true">{STAMP_ICON[r.stamp.kind]}</span>
              <span className="stamp-text">
                <span className="stamp-label">{r.stamp.label}</span>
                <span className="stamp-detail small">
                  {r.stamp.incident ? (
                    <>
                      <IssueLink k={r.stamp.incident.key} />{r.stamp.detail.slice(r.stamp.incident.key.length)}
                    </>
                  ) : (
                    r.stamp.detail
                  )}
                </span>
              </span>
              {r.stamp.kind === 'watching' && (
                <span className="stamp-bar" aria-hidden="true"><span style={{ width: `${Math.round(r.stamp.progress * 100)}%` }} /></span>
              )}
            </div>
            {r.integrity === 'tampered' && <p className="small integrity-tampered">⚠ Changed outside Flashback: ignored by the verdict.</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
