import React from 'react';
import { fmtDate } from '../format.js';
import { expectedLines, openReport } from '../../../src/engine/expected.js';

// R53 The incident you're signing for: the report in the accept form, sealed under Accepted risks, and opened on the
// incident that tests it, expected next to actual. An "if" on every screen, never a prediction.

const Seal = ({ open = false }) => (
  <span className={`seal${open ? ' seal-open' : ''}`} aria-hidden="true">
    <svg viewBox="0 0 24 24" width="24" height="24">
      <path className="seal-wax" d="M12 1.6l2.5 1.7 3-.3 1.3 2.7 2.7 1.3-.3 3L22.4 12l-1.7 2.5.3 3-2.7 1.3-1.3 2.7-3-.3L12 22.4l-2.5-1.7-3 .3-1.3-2.7-2.7-1.3.3-3L1.6 12l1.7-2.5-.3-3 2.7-1.3L7 2.5l3 .3z" />
      <path className="seal-mark" d="M12 7.2v5l3.2 1.9" />
      {open && <path className="seal-crack" d="M13.6 1l-2.4 6 2.8 3.4-3.4 4.4 2 3.2-1.4 5" />}
    </svg>
  </span>
);

const Lines = ({ lines, empty }) => (
  <dl className="report-lines">
    {lines.map((l) => (
      <div key={l.id} className={`report-line report-${l.id}`}>
        <dt>{l.label}</dt>
        <dd>{l.text ?? <span className="report-blank">{empty}</span>}</dd>
      </div>
    ))}
  </dl>
);

/** In the accept form: the report, with the plan line filling in as it is typed. */
export function ReportToSign({ x, plan, tally, area }) {
  return (
    <div className="report" role="group" aria-label={`The incident report you would write if ${x.incidentKey} happened again`}>
      <p className="report-k">If {x.incidentKey} happens again</p>
      <p className="report-h">This is the incident report you’d be writing</p>
      <Lines lines={expectedLines(x, { plan })} empty="Yours to write, below" />
      <p className="report-note small">
        Copied from {x.incidentKey} and this change. It isn’t a prediction.
        {tally?.accepted >= 3 && <> Of the {tally.accepted} risks accepted in {area} before, {tally.bit === 0 ? 'none' : tally.bit} caused an incident.</>}
      </p>
    </div>
  );
}

/** Under Accepted risks: sealed, with the signer's name; anyone can still read it. */
export function SealedReport({ ack, changeKey }) {
  if (!ack?.expected) return null;
  return (
    <details className="sealed">
      <summary><Seal /> <span><strong>Sealed report.</strong> Opens on the incident if {changeKey} causes one.</span></summary>
      <Lines lines={expectedLines(ack.expected, { plan: ack.plan, byName: ack.byName })} />
    </details>
  );
}

/** On the incident: what the signer expected, next to what happened. */
export function OpenedReport({ p, incident, causeKey, review }) {
  const r = openReport(p.expected, { plan: p.plan, actual: incident, causeKey, review });
  if (!r) return null;
  return (
    <div className="opened">
      <p className="opened-h"><Seal open /> <strong>The sealed report, opened</strong></p>
      <table className="opened-table">
        <caption className="sr-only">What {p.byName ?? 'the signer'} expected when accepting the risk, next to what happened in {r.incidentKey}</caption>
        <thead>
          <tr>
            <td />
            <th scope="col">Signed{p.at ? ` ${fmtDate(p.at)}` : ''}: “if it goes wrong”</th>
            <th scope="col">What happened: {r.incidentKey}</th>
          </tr>
        </thead>
        <tbody>
          {r.rows.map((row) => (
            <tr key={row.id} className={row.same ? 'is-same' : ''}>
              <th scope="row">{row.label}</th>
              <td data-col="Expected">{row.expected}</td>
              <td data-col="Actual">{row.actual}{row.same && <span className="same-chip">Same</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
