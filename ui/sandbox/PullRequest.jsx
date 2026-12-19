import React, { useMemo, useState } from 'react';
import { session } from './session.js';
import { ciText } from '../../src/engine/ci.js';

// R30 in the sandbox: a Bitbucket-style pull request for TIX-61. The "pipeline" is the real CI gate engine (ciReport)
// on the sandbox's demo world: the same code the Forge web trigger runs. Styled as a generic code review page, labelled.

const FILE = 'config/booking.yml';
const BEFORE = ['booking:', '  queue_alert_minutes: 15', '  seat_hold_minutes: 10', '  checkout_timeout_s: 90'];

function diffFor(value) {
  return [
    `diff --git a/${FILE} b/${FILE}`,
    `--- a/${FILE}`,
    `+++ b/${FILE}`,
    '@@ -1,4 +1,4 @@',
    ` ${BEFORE[0]}`,
    ` ${BEFORE[1]}`,
    `-${BEFORE[2]}`,
    `+  seat_hold_minutes: ${value}`,
    ` ${BEFORE[3]}`,
    '',
  ].join('\n');
}

export default function PullRequest({ step }) {
  const [value, setValue] = useState(3);
  const [draft, setDraft] = useState('3');
  const [runs, setRuns] = useState(1);
  const diff = useMemo(() => diffFor(value), [value]);
  const r = useMemo(() => session.resolvers().ciCheck({ issueKey: 'TIX-61', diff }), [diff, runs]);
  const ann = r.brokenLessons[0];
  const push = () => {
    const n = Number(draft);
    if (Number.isFinite(n) && n >= 0 && n <= 120) {
      setValue(n);
      setRuns((x) => x + 1);
      session.markPrRun(n, session.resolvers().ciCheck({ issueKey: 'TIX-61', diff: diffFor(n) }));
    }
  };
  return (
    <div className="pr">
      {step}
      <p className="sb-crumb small">stagedoor / ticketing-service <span aria-hidden="true">/</span> Pull requests</p>
      <h1 className="sb-h1">#42 TIX-61 Shorten seat hold for the stadium on-sale</h1>
      <p className="sb-meta small">
        <span className="pr-branch">TIX-61-shorten-seat-hold</span> <span aria-hidden="true">→</span> <span className="pr-branch">main</span>
        <span className="muted">Robin Ito (demo) wants to merge 1 commit</span>
      </p>

      <div className="pr-grid">
        <section className="pr-diff" aria-label="Diff">
          <header className="pr-file">{FILE}</header>
          <table className="pr-code">
            <tbody>
              <Row n="1" o="1" text={BEFORE[0]} />
              <Row n="2" o="2" text={BEFORE[1]} />
              <Row o="3" text={BEFORE[2]} kind="del" />
              <Row n="3" text={`  seat_hold_minutes: ${value}`} kind="add" />
              {ann && ann.line === 3 && (
                <tr className="pr-annotation-row">
                  <td colSpan={3}>
                    <div className="pr-annotation" role="note">
                      <p className="pr-annotation-h">
                        <span className="pr-sev">High</span> Flashback: breaks the lesson from {ann.lessonFrom}: needs {ann.rule}
                      </p>
                      {ann.lesson && <p className="small">“{ann.lesson}”</p>}
                      <p className="small muted">Written after {ann.lessonFrom} “Same seat sold to two fans: 312 duplicate tickets at the gate”.</p>
                    </div>
                  </td>
                </tr>
              )}
              <Row n="4" o="4" text={BEFORE[3]} />
            </tbody>
          </table>
          <div className="pr-edit">
            <label className="small" htmlFor="pr-value">Change line 3 to</label>
            <code>seat_hold_minutes:</code>
            <input id="pr-value" type="number" min="0" max="120" value={draft} onChange={(e) => setDraft(e.target.value)} />
            <button className="btn btn-primary" onClick={push}>Push and re-run</button>
          </div>
        </section>

        <aside className="pr-side">
          <section className={`pr-build ${r.pass ? 'is-pass' : 'is-fail'}`} aria-live="polite">
            <p className="pr-build-h">
              <span aria-hidden="true">{r.pass ? '✓' : '✕'}</span> Pipeline: Flashback lesson check {r.pass ? 'passed' : 'failed'}
            </p>
            <p className="small">
              {r.pass
                ? `No written lesson is broken by this diff (run ${runs}).`
                : `This diff breaks ${r.brokenLessons.length} lesson the team wrote after an incident (run ${runs}).`}
            </p>
          </section>
          <section className="pr-report">
            <p className="pr-report-h">Report: Flashback</p>
            <dl>
              <dt>Result</dt><dd className={r.pass ? 'st-text-ok' : 'st-text-must'}>{r.pass ? 'Passed' : 'Failed'}</dd>
              <dt>Verdict on TIX-61</dt><dd>{({ blocked: 'Blocked', care: 'Ship with care', ready: 'Ready' })[r.verdict]}</dd>
              <dt>Lessons broken by this diff</dt><dd>{r.brokenLessons.length}</dd>
              <dt>Other blockers on the issue</dt><dd>{r.otherBlockers.length}</dd>
            </dl>
            <p className="small muted">Only a broken lesson fails the build. History findings stay in Jira, where a person decides.</p>
          </section>
          <details className="pr-log">
            <summary className="small">Pipeline log</summary>
            <pre>{ciText(r)}</pre>
          </details>
        </aside>
      </div>
      <p className="small muted pr-note">
        A code-review page styled for the sandbox. On a real repository, <code>ci/flashback-check.sh</code> sends the diff to Flashback’s web trigger
        and posts this report and annotation to the pull request through Bitbucket’s Code Insights API (GitHub: inline errors and a step summary).
      </p>
    </div>
  );
}

function Row({ n = '', o = '', text, kind }) {
  return (
    <tr className={kind ? `pr-${kind}` : undefined}>
      <td className="pr-ln">{o}</td>
      <td className="pr-ln">{n}</td>
      <td className="pr-txt">
        <span aria-hidden="true">{kind === 'add' ? '+ ' : kind === 'del' ? '- ' : '  '}</span>
        {text}
      </td>
    </tr>
  );
}
