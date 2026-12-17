import React from 'react';
import { router } from '@forge/bridge';
import { apacheClaim, pctText, proofLine, timesText } from '../../../src/engine/proof.js';
import { CHECK_META } from '../../../src/engine/checks.js';
import flink from '../proof/flink.json';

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
