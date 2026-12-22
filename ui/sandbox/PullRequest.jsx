import React, { useMemo, useState } from 'react';
import { session } from './session.js';
import { ciText } from '../../src/engine/ci.js';

// R30 in the sandbox: a Bitbucket-style pull request for TIX-61. The "pipeline" is the real CI gate engine (ciReport)
// on the sandbox's demo world: the same code the Forge web trigger runs. Styled as a generic code review page, labelled.

// Two files, two lessons from the same incident: a number in the settings and a missing check in the code.
const config = (value) => ({
  path: 'config/booking.yml',
  at: 1,
  lines: [
    [' ', 'booking:'],
    [' ', '  queue_alert_minutes: 15'],
    ['-', '  seat_hold_minutes: 10'],
    ['+', `  seat_hold_minutes: ${value}`],
    [' ', '  checkout_timeout_s: 90'],
  ],
});
const code = (checked) => ({
  path: 'src/seat_holds.py',
  at: 41,
  lines: [
    [' ', 'def expire_holds(now):'],
    [' ', '    for hold in expired_holds(now):'],
    ['-', '        queue_for_review(hold)'],
    ...(checked ? [['+', '        if is_unpaid(hold.order_id):'], ['+', '            release_seat(hold.seat)']] : [['+', '        release_seat(hold.seat)']]),
  ],
});

/** Old and new line numbers for each line of a hunk. */
function numbered(f) {
  let o = f.at;
  let n = f.at;
  return f.lines.map(([kind, text]) => ({ kind, text, o: kind === '+' ? null : o++, n: kind === '-' ? null : n++ }));
}
export const prDiff = ({ hold, checked }) => diffOf([config(hold), code(checked)]);
const diffOf = (files) =>
  files
    .map((f) => {
      const count = (k) => f.lines.filter((l) => l[0] !== k).length;
      return [`diff --git a/${f.path} b/${f.path}`, `--- a/${f.path}`, `+++ b/${f.path}`, `@@ -${f.at},${count('+')} +${f.at},${count('-')} @@`, ...f.lines.map(([k, t]) => k + t)].join('\n');
    })
    .join('\n');

export default function PullRequest() {
  const [was] = useState(session.lastPr);
  const [value, setValue] = useState(was.value);
  const [draft, setDraft] = useState(String(was.value));
  const [checked, setChecked] = useState(was.checked);
  const [runs, setRuns] = useState(was.runs);
  const files = [config(value), code(checked)];
  const diff = diffOf(files);
  const r = useMemo(() => session.resolvers().ciCheck({ issueKey: 'TIX-61', diff }), [diff, runs]);
  const push = (n, c) => {
    if (!Number.isFinite(n) || n < 0 || n > 120) return;
    setValue(n);
    setDraft(String(n));
    setChecked(c);
    setRuns((x) => x + 1);
    session.markPrRun(n, c, session.resolvers().ciCheck({ issueKey: 'TIX-61', diff: diffOf([config(n), code(c)]) }));
  };
  const broken = r.brokenLessons.length;
  return (
    <div className="pr">
      <p className="sb-crumb small">stagedoor / ticketing-service <span aria-hidden="true">/</span> Pull requests</p>
      <h1 className="sb-h1">#42 TIX-61 Shorten seat hold for the stadium on-sale</h1>
      <p className="sb-meta small">
        <span className="pr-branch">TIX-61-shorten-seat-hold</span> <span aria-hidden="true">→</span> <span className="pr-branch">main</span>
        <span className="muted">Robin Ito (demo) wants to merge 1 commit</span>
      </p>

      <div className="pr-grid">
        <div className="pr-files">
          {files.map((f) => {
            const isCode = f.path.endsWith('.py');
            return (
              <section key={f.path} className="pr-diff" aria-label={`Diff of ${f.path}`}>
                <header className="pr-file">{f.path}</header>
                <table className="pr-code">
                  <tbody>
                    {numbered(f).map((l, k) => {
                      const ann = l.kind === '+' && r.brokenLessons.find((b) => b.path === f.path && b.line === l.n);
                      return (
                        <React.Fragment key={k}>
                          <Row n={l.n ?? ''} o={l.o ?? ''} text={l.text} kind={{ '+': 'add', '-': 'del' }[l.kind]} />
                          {ann && <Annotation b={ann} />}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
                <div className="pr-edit">
                  {isCode ? (
                    checked ? (
                      <span className="small muted">The seat is only released when the order is unpaid.</span>
                    ) : (
                      <button className="btn btn-primary" onClick={() => push(value, true)}>Add the unpaid check and push</button>
                    )
                  ) : (
                    <>
                      <label className="small" htmlFor="pr-value">Change to</label>
                      <code>seat_hold_minutes:</code>
                      <input id="pr-value" type="number" min="0" max="120" value={draft} onChange={(e) => setDraft(e.target.value)} />
                      <button className="btn btn-primary" onClick={() => push(Number(draft), checked)}>Push and re-run</button>
                    </>
                  )}
                </div>
              </section>
            );
          })}
        </div>

        <aside className="pr-side">
          <section className={`pr-build ${r.pass ? 'is-pass' : 'is-fail'}`} aria-live="polite">
            <p className="pr-build-h">
              <span aria-hidden="true">{r.pass ? '✓' : '✕'}</span> Pipeline: Flashback lesson check {r.pass ? 'passed' : 'failed'}
            </p>
            <p className="small">
              {r.pass ? 'This change breaks no lesson. ' : `This change breaks ${broken} lesson${broken > 1 ? 's' : ''} from ${r.brokenLessons[0].lessonFrom}. `}
              <span className="muted">Run {runs}.</span>
            </p>
          </section>
          <p className="small muted">Only a broken lesson fails the build. Everything else stays in Jira, where a person decides.</p>
          <details className="pr-log">
            <summary className="small">Pipeline log</summary>
            <pre>{ciText(r)}</pre>
          </details>
          <p className="small muted pr-note">A stand-in for a Bitbucket page, running Flashback’s real check. It works the same in Bitbucket Pipelines and GitHub Actions.</p>
        </aside>
      </div>
    </div>
  );
}

function Annotation({ b }) {
  return (
    <tr className="pr-annotation-row">
      <td colSpan={3}>
        <div className="pr-annotation" role="note">
          <p className="pr-annotation-h">
            <span className="pr-sev">High</span> Flashback: breaks the lesson from {b.lessonFrom}: needs {b.rule}
          </p>
          {b.lesson && <p className="small">“{b.lesson}”</p>}
          <p className="small muted">Written after {b.lessonFrom} “{session.issue(b.lessonFrom)?.summary}”.</p>
        </div>
      </td>
    </tr>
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
