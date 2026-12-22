import React from 'react';
import { router } from '@forge/bridge';
import { pctText, proofLine, timesText } from '../../../src/engine/proof.js';
import codeRule from '../proof/code-rule.json';
import gitlab from '../proof/gitlab.json';
import FaultLines from './FaultLines.jsx';
import { AirflowStory } from './TrueStories.jsx';

// R15 proof view: a code rule on real commits, GitLab.com's incidents, and this project's own replay next to the base
// rate and the naive baseline. The Apache Flink study (docs/apache-result.md) is published there, not shown here.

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

const DOC = 'https://github.com/te-tee/Flashback/blob/main/docs';

/** A lesson about code, replayed over real commits (docs/code-rule-method.md, docs/code-rule-result.md). */
export function CodeProof() {
  const r = codeRule;
  return (
    <section className="proof" aria-label="Replay on real code">
      <p className="proof-claim">
        One lesson, written as a rule about code, replayed over {n(r.commits)} real commits: {Math.round((r.right / r.stops) * 100)}% of its stops were right.
      </p>
      <p className="proof-rule"><code>Every outgoing request needs a timeout. — guard: code "requests.get(" needs "timeout"</code></p>
      <ul className="proof-tiles">
        <li><strong>{r.right} of {r.stops}</strong> stops were right: that line really had no timeout</li>
        <li><strong>{r.addedWithoutTimeout - r.slipped} of {r.addedWithoutTimeout}</strong> calls added without a timeout were caught</li>
        <li><strong>{r.wrong}</strong> wrong stops in {n(r.commits)} commits, so the check can stay on</li>
      </ul>
      <AirflowStory />
      <table className="proof-table">
        <caption className="small muted">Every commit to the Python code of four public projects, through the check that runs on a pull request.</caption>
        <thead><tr><th scope="col">Project</th><th scope="col">Commits</th><th scope="col">Stops</th><th scope="col">Right</th></tr></thead>
        <tbody>
          {r.projects.map((p) => (
            <tr key={p.name}><th scope="row">{p.name}</th><td>{n(p.commits)}</td><td>{p.stops}</td><td>{p.right}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="small muted">
        One rule on four projects, which don’t use Flashback and are not affiliated with it. The method was written before the run:{' '}
        <button className="link small" onClick={() => router.open(`${DOC}/code-rule-method.md`)}>method</button>
        {' · '}
        <button className="link small" onClick={() => router.open(`${DOC}/code-rule-result.md`)}>full result</button>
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
      <details className="proof-more">
        <summary>Can it predict which change breaks? No, and we published that too.</summary>
        <ProofTable
        p={{ ships: q2.ships, causing: q2.causing, baseRate: q2.baseRate, flashback: q2.flashback, baseline: q2.baseline }}
        caption={`Can a lessons-based rule predict which of ${q2.ships} changes broke? ${q2.causing} were followed by a change-caused incident in their service within 7 days (base rate ${pctText(q2.baseRate)}).`}
      />
      <p className="small proof-scope">
        <strong>Prediction: no-go by the pre-registered bar.</strong> {timesText(q2.flashback.lift)} the base rate but {q2.liftOverBaseline}× the naive baseline, short of the 1.5×
        bar, and a simple “busy service” count does as well. So Flashback doesn’t claim to predict which change breaks. It claims what this data supports: about half the time, the
        same service already had an incident review nobody had put in front of the change.
        </p>
      </details>
      <p className="small muted">
        Written down before the data was fetched:{' '}
        <button className="link small" onClick={() => router.open(gitlab.prereg.url)}>pre-registration ({gitlab.prereg.commit})</button>
        {' · '}
        <button className="link small" onClick={() => router.open(gitlab.result.url)}>full result</button>
      </p>
    </section>
  );
}
