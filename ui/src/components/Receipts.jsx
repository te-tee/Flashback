import React, { useLayoutEffect, useRef } from 'react';
import { builtInReceipts, laterText, receiptStamp, receipts } from '../receipts.js';
import { pressStamp } from '../motion.js';

// Outcomes (R3, renamed in R6): every decision record for an accepted risk, stamped with how it turned out (same join
// as the scorecard). Blameless: the person is a mention on the record, never counted or ranked.

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const STAMP_ICON = { bit: '✕', 'came-back': '↺', nearby: '!', held: '✓', watching: '◔', pending: '…' };

export function Receipts({ entries, IssueLink }) {
  const { list, tally, plans } = receipts(entries);
  // R13b moment 4: when the Outcomes open, the first Bit back record gets stamped: "N days later", then the stamp
  // presses in with a 1 px impact on the card. Every other stamp is simply there.
  const ref = useRef(null);
  // Starts when the stamp's first pixel scrolls into view (the cards often sit below the fold), at most once.
  useLayoutEffect(() => {
    const card = ref.current?.querySelector('.receipt-bit');
    const stamp = card?.querySelector('.stamp');
    if (!stamp) return undefined;
    const press = () => pressStamp({ card, later: card.querySelector('.stamp-later'), stamp });
    if (typeof IntersectionObserver === 'undefined') return void press();
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      press();
    });
    io.observe(stamp);
    return () => io.disconnect();
  }, []);
  if (!list.length) return null;
  return (
    <section className="receipts" aria-labelledby="receipts-title" ref={ref}>
      <h3 id="receipts-title" className="section-title">Risks you accepted</h3>
      <p className="small muted">{tally}. Outcome = incidents in the same area within 30 days. Outcomes calibrate the team's judgement; they are not for blame.</p>
      {plans?.text && <p className="small plan-tally">{plans.text}. Each plan is graded from the incident it was written for.</p>}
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
            {r.stamp.kind === 'bit' && r.stamp.incident ? (
              <div className="receipt-tear stamp-later small">{laterText(r.stamp.incident.daysAfter)}</div>
            ) : (
              <div className="receipt-tear" aria-hidden="true" />
            )}
            <div className={`stamp stamp-${r.stamp.kind}`}>
              <span className="stamp-icon" aria-hidden="true">{STAMP_ICON[r.stamp.kind]}</span>
              <span className="stamp-text">
                <span className="stamp-label">{r.stamp.label}</span>
                <span className="stamp-detail small">
                  {r.stamp.kind === 'bit' && r.stamp.incident ? (
                    <>
                      <IssueLink k={r.stamp.incident.key} />, caused by this change.
                    </>
                  ) : r.stamp.incident ? (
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
            {r.review && (
              <p className={`plan-result plan-${r.review.tone} small`}>
                <strong>{r.review.label}</strong>{r.review.note ? `: “${r.review.note}”` : ''}
              </p>
            )}
            {r.integrity === 'tampered' && <p className="small integrity-tampered">⚠ Changed outside Flashback: ignored by the verdict.</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * R18: lessons marked built in, stamped the same way. The record lives on the incident; the card names the change that
 * built it in and what happened in the area since. Blameless as above: who marked it is a mention, never a score.
 */
export function BuiltInReceipts({ entries, IssueLink }) {
  const { list, tally } = builtInReceipts(entries);
  if (!list.length) return null;
  return (
    <section className="receipts receipts-builtin" aria-labelledby="builtin-title">
      <h3 id="builtin-title" className="section-title">Lessons built in</h3>
      <p className="small muted">{tally}. Outcome = the area breaking again after the lesson was marked built in; if it does, Flashback flags the lesson again.</p>
      <ul className="receipt-grid">
        {list.map((r, i) => (
          <li key={`${r.issueKey}-${r.at}-${i}`} className={`receipt receipt-${r.stamp.kind}`}>
            <div className="receipt-top">
              <span className="receipt-label">Built in</span>
              <span className="receipt-date">{fmtDate(r.at)}</span>
            </div>
            <div className="receipt-change">
              <IssueLink k={r.changeKey} /> <span className="receipt-summary">built in a lesson from </span><IssueLink k={r.issueKey} />
            </div>
            {(r.items ?? []).map((t) => (
              <blockquote key={t} className="receipt-reason">“{t.replace(/\s*[—–]\s*(guard|touches)\s*:.*$/i, '')}”</blockquote>
            ))}
            <div className="receipt-who">
              <span className="small">
                Marked built in · <span className="mention">@{r.byName ?? 'unknown'}</span>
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
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * R20 first screen: one past decision record from this change's area, above the findings, so the pitch ("remembers
 * every risk you accepted, and tells you when it bites") is the first thing read. Same stamp as the Outcomes tab.
 */
export function PastReceipt({ entry, area, IssueLink }) {
  if (!entry) return null;
  const stamp = receiptStamp(entry);
  if (stamp.kind === 'pending') return null;
  return (
    <section className={`past-receipt receipt-${stamp.kind}`} aria-label={`Last risk accepted in ${area}`}>
      <p className="past-receipt-head small">
        <span className="receipt-label">Last risk accepted in {area}</span>
        <span className="receipt-date">{fmtDate(entry.at)}</span>
      </p>
      <p className="past-receipt-body small">
        <span className="mention">@{entry.byName ?? 'unknown'}</span> accepted “{entry.title}” on <IssueLink k={entry.issueKey} />
        {entry.issueSummary && <span className="muted"> {entry.issueSummary}</span>}
      </p>
      {entry.reason && <blockquote className="receipt-reason small">“{entry.reason}”</blockquote>}
      <div className={`stamp stamp-${stamp.kind} stamp-compact`}>
        <span className="stamp-icon" aria-hidden="true">{STAMP_ICON[stamp.kind]}</span>
        <span className="stamp-text">
          <span className="stamp-label">{stamp.label}</span>
          <span className="stamp-detail small">
            {stamp.incident ? (
              <><IssueLink k={stamp.incident.key} />{stamp.detail.slice(stamp.incident.key.length)}</>
            ) : (
              stamp.detail
            )}
          </span>
        </span>
      </div>
    </section>
  );
}
