import React from 'react';
import { router } from '@forge/bridge';
import { apacheClaim, pctText, proofLine, timesText } from '../../../src/engine/proof.js';
import { CHECK_META } from '../../../src/engine/checks.js';
import flink from '../proof/flink.json';
import gitlab from '../proof/gitlab.json';
import FaultLines from './FaultLines.jsx';

// R15 proof view: every score next to the base rate and the naive baseline, for demo data and for real Apache Flink
// history. Same table for both (engine/proof.js gives both the same shape), so nothing is presented differently.

const n = (x) => x.toLocaleString('en-US');

export function ProofTable({ p, caption }) {
  if (!p?.ships) return null;
  const row = (label, r, note) => (
    <tr>
      <th scope="row">{label}{note && <span className="muted block small">{note}</span>}</th>
      <td>{pctText(r.flagRate)} <span className="muted">({n(r.flagged)})</span></td>
      <td>{r.caught} of {p.causing}</td>
      <td>{pctText(r.precision)}</td>
      <td><strong>{timesText(r.lift)}</strong></td>
    </tr>
  );
  return (
    <table className="proof-table">
      <caption className="small muted">{caption}</caption>
      <thead>
        <tr><th scope="col">Rule</th><th scope="col">Flags</th><th scope="col">Caught</th><th scope="col">Precision</th><th scope="col">× base rate</th></tr>
      </thead>
      <tbody>
        {row('Flashback', p.flashback)}
        {row('Naive baseline', p.baseline, 'flag if the area had an incident in the last 90 days')}
        <tr className="muted">
          <th scope="row">Chance<span className="block small">flag at random</span></th>
          <td>any</td>
          <td>in proportion</td>
          <td>{pctText(p.baseRate)}</td>
          <td>1.00×</td>
        </tr>
      </tbody>
    </table>
  );
}

/** The Apache Flink result: pre-registered, published although it was a no-go. */
export function ApacheProof() {
  const checks = Object.entries(flink.perCheck).filter(([, c]) => c.fired > 0);
  return (
    <section className="proof" aria-label="Apache Flink result">
      <p className="proof-label small">
        <span className="chip">Real data</span> Offline snapshot of public Apache Jira, {flink.snapshot}. Keys, dates, components and links only: no text,
        no people. Not affiliated with the Apache Software Foundation.
      </p>
      <p className="proof-claim">{apacheClaim(flink)}</p>
      <p className="small">
        That’s why Flashback quotes what your team wrote down instead of scoring areas: in a big project almost every area broke recently, so
        “this area broke before” flags nearly everything.
      </p>
      <ProofTable p={flink} caption={`${n(flink.ships)} changes fixed in 2023–24; ${flink.causing} later linked as the cause of a regression (base rate ${pctText(flink.baseRate)}).`} />
      <p className="small proof-scope">
        <strong>Scope:</strong> lessons and guards can’t run on Apache: it has no postmortems. Only the history checks ran (
        {checks.map(([id, c], i) => (
          <span key={id}>{i ? ', ' : ''}{CHECK_META[id]?.name ?? id}: fired on {n(c.fired)}, {c.causing} caused one</span>
        ))}
        ). Small n: {flink.causing} regressions, so recall says little; the flag rate and the lift are the robust part.
      </p>
      <p className="small muted">
        Serious regressions only: {flink.seriousOnly.flashback.caught} of {flink.seriousOnly.causing}, {timesText(flink.seriousOnly.flashback.lift)} the base rate (n = {flink.seriousOnly.causing}).{' '}
        Rules, data, metrics and the go/no-go bar were committed before any data was fetched:{' '}
        <button className="link small" onClick={() => router.open(flink.prereg.url)}>pre-registration ({flink.prereg.commit})</button>
        {' · '}
        <button className="link small" onClick={() => router.open(flink.result.url)}>full result</button>
      </p>
    </section>
  );
}

/** This project's data (demo or real): the same comparison, above the scorecard. */
export function DemoProof({ proof, rules, synthetic = true }) {
  if (!proof?.ships) return null;
  return (
    <section className="proof" aria-label="Compared with chance and a naive baseline">
      <p className="proof-claim">{proofLine(proof)}</p>
      <ProofTable p={proof} caption={`${proof.ships} shipped changes ${synthetic ? 'on demo data' : 'in this project'}; ${proof.causing} went on to cause an incident (base rate ${pctText(proof.baseRate)}).`} />
      {rules && <p className="small muted">Verdicts decided by rules <code>{rules}</code>: the check levels and settings at the time, also stamped on every release in the ledger.</p>}
    </section>
  );
}

const pct = (x) => `${(x * 100).toFixed(1).replace(/\.0$/, '')}%`;

/** Study 2 (pre-registered): GitLab.com's public production tracker, where incidents have written reviews. */
export function GitLabProof() {
  const a = gitlab.q1.changeCaused;
  const b = gitlab.q1.otherCause;
  const q2 = gitlab.q2;
  return (
    <section className="proof" aria-label="GitLab.com result">
      <p className="proof-label small">
        <span className="chip">Real data</span> GitLab.com’s public production tracker, incidents and changes from 2023–24, snapshot {gitlab.snapshot}.
        Names removed. Not affiliated with GitLab.
      </p>
      <p className="proof-claim">
        {a.k} of {a.n} incidents caused by a change ({pct(a.share)}, 95% interval {pct(a.ci95[0])} to {pct(a.ci95[1])}) hit a service whose team had already
        written an incident review.
      </p>
      <FaultLines />
      <p className="small">
        The warning was on file before about half of them. Other incidents look the same ({pct(b.share)}), and only {gitlab.q1.servicesWithReview.k} of{' '}
        {gitlab.q1.servicesWithReview.n} services ever had a review: the reviews are concentrated where incidents keep happening. Flashback’s job is to put
        that review in front of the next change, and to block a change that breaks a lesson written as a check.
      </p>
      <ProofTable
        p={{ ships: q2.ships, causing: q2.causing, baseRate: q2.baseRate, flashback: q2.flashback, baseline: q2.baseline }}
        caption={`Can a lessons-based rule predict which of ${q2.ships} changes broke? ${q2.causing} were followed by a change-caused incident in their service within 7 days (base rate ${pctText(q2.baseRate)}).`}
      />
      <p className="small proof-scope">
        <strong>Prediction: no-go by the pre-registered bar.</strong> {timesText(q2.flashback.lift)} the base rate but {q2.liftOverBaseline}× the naive baseline, short of the 1.5×
        bar, and a simple “busy service” count does as well. So Flashback doesn’t claim to predict which change breaks. It claims what this data supports: the lesson
        was usually already written down.
      </p>
      <p className="small muted">
        Written down before the data was fetched:{' '}
        <button className="link small" onClick={() => router.open(gitlab.prereg.url)}>pre-registration ({gitlab.prereg.commit})</button>
        {' · '}
        <button className="link small" onClick={() => router.open(gitlab.result.url)}>full result</button>
      </p>
    </section>
  );
}
