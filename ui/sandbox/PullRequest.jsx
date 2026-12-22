import React, { useEffect, useMemo, useRef, useState } from 'react';
import { session } from './session.js';
import { ciText } from '../../src/engine/ci.js';
import { evalGuard, guardText, parseLessonLine, withoutComments } from '../../src/engine/guards.js';
import stories from '../src/proof/stories.json';

// R30 in the sandbox: a Bitbucket-style pull request for TIX-61. The "pipeline" is the real CI gate engine (ciReport)
// on the sandbox's demo world: the same code the Forge web trigger runs. Styled as a generic code review page, labelled.
// R54: every added line can be typed over, and the check answers on each keystroke. Below it, the same engine on a
// lesson and code of your own.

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
const fooled = () => {
  const f = code(false);
  return { ...f, lines: f.lines.map(([k, t]) => (k === '+' ? [k, `${t}  # TODO: is_unpaid`] : [k, t])) };
};

/** Old and new line numbers for each line of a hunk. */
function numbered(f) {
  let o = f.at;
  let n = f.at;
  return f.lines.map(([kind, text], i) => ({ i, kind, text, o: kind === '+' ? null : o++, n: kind === '-' ? null : n++ }));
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
  const [files, setFiles] = useState(() => session.prFiles ?? [config(3), code(false)]);
  useEffect(() => { session.prFiles = files; }, [files]);
  const focus = useRef(null); // the line to put the cursor in after Enter or Backspace
  const diff = diffOf(files);
  const r = useMemo(() => session.resolvers().ciCheck({ issueKey: 'TIX-61', diff }), [diff]);
  const edit = (path, fn) => setFiles((fs) => fs.map((f) => (f.path === path ? { ...f, lines: fn(f.lines) } : f)));
  const onLine = (path, i, text) => {
    const parts = text.split(/\r?\n/);
    edit(path, (ls) => [...ls.slice(0, i), ...parts.map((t) => ['+', t]), ...ls.slice(i + 1)]);
  };
  const onKey = (e, path, i, text) => {
    const added = files.find((f) => f.path === path).lines.filter((l) => l[0] === '+').length;
    if (e.key === 'Enter') {
      e.preventDefault();
      const at = e.target.selectionStart ?? text.length;
      focus.current = `${path}:${i + 1}`;
      edit(path, (ls) => [...ls.slice(0, i), ['+', text.slice(0, at)], ['+', (text.match(/^\s*/)[0] ?? '') + text.slice(at).trimStart()], ...ls.slice(i + 1)]);
    } else if (e.key === 'Backspace' && !text.trim() && added > 1) {
      e.preventDefault();
      focus.current = `${path}:${i - 1}`;
      edit(path, (ls) => ls.filter((_, k) => k !== i));
    }
  };
  const broken = r.brokenLessons.length;
  return (
    <div className="pr">
      <p className="sb-crumb small">stagedoor / ticketing-service <span aria-hidden="true">/</span> Pull requests</p>
      <h1 className="sb-h1">#42 TIX-61 Shorten seat hold for the stadium on-sale</h1>
      <p className="sb-meta small">
        <span className="pr-branch">TIX-61-shorten-seat-hold</span> <span aria-hidden="true">→</span> <span className="pr-branch">main</span>
        <span className="muted">Type over any green line. The check answers as you type.</span>
      </p>

      <div className="pr-grid">
        <div className="pr-files">
          {files.map((f) => (
            <section key={f.path} className="pr-diff" aria-label={`Diff of ${f.path}`}>
              <header className="pr-file">{f.path}</header>
              <table className="pr-code">
                <tbody>
                  {numbered(f).map((l) => {
                    const ann = l.kind === '+' && r.brokenLessons.find((b) => b.path === f.path && b.line === l.n);
                    return (
                      <React.Fragment key={l.i}>
                        <tr className={{ '+': 'pr-add', '-': 'pr-del' }[l.kind]}>
                          <td className="pr-ln">{l.o ?? ''}</td>
                          <td className="pr-ln">{l.n ?? ''}</td>
                          <td className="pr-txt">
                            <span aria-hidden="true">{l.kind} </span>
                            {l.kind === '+' ? (
                              <input
                                className="pr-line"
                                value={l.text}
                                aria-label={`${f.path}, line ${l.n}`}
                                spellCheck={false}
                                autoCapitalize="off"
                                autoComplete="off"
                                ref={(el) => { if (el && focus.current === `${f.path}:${l.i}`) { focus.current = null; el.focus(); } }}
                                onChange={(e) => onLine(f.path, l.i, e.target.value)}
                                onKeyDown={(e) => onKey(e, f.path, l.i, l.text)}
                                onPaste={(e) => {
                                  const t = e.clipboardData.getData('text');
                                  if (!/\n/.test(t)) return;
                                  e.preventDefault();
                                  const { selectionStart: a, selectionEnd: b } = e.target;
                                  onLine(f.path, l.i, l.text.slice(0, a) + t.replace(/\r?\n$/, '') + l.text.slice(b));
                                }}
                              />
                            ) : l.text}
                          </td>
                        </tr>
                        {ann && <Annotation b={ann} comment={withoutComments(l.text, f.path).trimEnd() !== l.text.trimEnd()} />}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </section>
          ))}
        </div>

        <aside className="pr-side">
          <section className={`pr-build ${r.pass ? 'is-pass' : 'is-fail'}`} aria-live="polite">
            <p className="pr-build-h">
              <span aria-hidden="true">{r.pass ? '✓' : '✕'}</span> Flashback lesson check {r.pass ? 'passed' : 'failed'}
            </p>
            <p className="small">{r.pass ? 'This change breaks no lesson.' : `This change breaks ${broken} lesson${broken > 1 ? 's' : ''} from ${r.brokenLessons[0].lessonFrom}.`}</p>
          </section>
          <div className="pr-tries">
            <button className="btn btn-primary" onClick={() => setFiles([config(5), code(true)])}>Fix both lines</button>
            <button className="btn btn-subtle" onClick={() => setFiles([config(5), fooled()])}>Try to fool it with a comment</button>
            <button className="btn btn-subtle" onClick={() => setFiles([config(3), code(false)])}>Start again</button>
          </div>
          <p className="small muted">Only a broken lesson fails the build. Everything else stays in Jira, where a person decides.</p>
          <details className="pr-log">
            <summary className="small">Pipeline log</summary>
            <pre>{ciText(r)}</pre>
          </details>
          <p className="small muted pr-note">A stand-in for a Bitbucket page, running the check Flashback runs in a pipeline. There it runs on every push.</p>
        </aside>
      </div>
      <OwnLesson />
    </div>
  );
}

function Annotation({ b, comment }) {
  return (
    <tr className="pr-annotation-row">
      <td colSpan={3}>
        <div className="pr-annotation" role="note">
          <p className="pr-annotation-h">
            <span className="pr-sev">High</span> Flashback: breaks the lesson from {b.lessonFrom}: needs {b.rule}
          </p>
          {comment && <p className="small">Words in a comment don’t count.</p>}
          {b.lesson && <p className="small">“{b.lesson}”</p>}
          <p className="small muted">Written after {b.lessonFrom} “{session.issue(b.lessonFrom)?.summary}”.</p>
        </div>
      </td>
    </tr>
  );
}

const A = stories.airflow;
const EXAMPLES = [
  { id: 'airflow', label: 'A real line from Airflow', path: 'override.py', lesson: `${A.lesson} — guard: ${A.guard}`, code: `def _get_authentik_jwks(self, jwks_url) -> dict:\n    import requests\n\n    ${A.code}\n    if resp.status_code == 200:\n        return resp.json()\n    return {}`, note: `Merged into Apache Airflow in March 2024. The timeout was added ${A.days} days later, “${A.fixed.quote}”.` },
  { id: 'never', label: 'Something never to do', path: 'client.py', lesson: 'Never switch off certificate checks, not even for a test. — guard: code never "verify=False"', code: 'session.get(url, timeout=10, verify=False)' },
  { id: 'value', label: 'A setting with a limit', path: 'payments.yml', lesson: 'More than 3 retries took the payment provider down with us. — guard: payment_retries <= 3', code: 'payment_timeout_s: 20\npayment_retries: 10' },
];

/** The same engine on anything a visitor types: one lesson, some code, and the answer under it. */
function OwnLesson() {
  const [at, setAt] = useState(EXAMPLES[0]);
  const [lesson, setLesson] = useState(at.lesson);
  const [text, setText] = useState(at.code);
  const pick = (x) => { setAt(x); setLesson(x.lesson); setText(x.code); };
  const p = parseLessonLine(lesson);
  const lines = text.split('\n').map((t, i) => ({ kind: 'add', line: i + 1, text: t }));
  const aboutTicket = p.guard && !['code', 'value'].includes(p.guard.type);
  const r = p.guard && !aboutTicket ? evalGuard(p.guard, { code: [{ path: at.path, lines }] }) : null;
  const unchanged = lesson === at.lesson && text === at.code;
  const tone = r?.broken ? 'is-fail' : r?.applies || (r && p.guard.type === 'code' && p.guard.never) ? 'is-pass' : 'is-quiet';
  return (
    <section className="own" aria-labelledby="own-h">
      <h2 id="own-h" className="own-h">Now try your own lesson and your own code</h2>
      <p className="own-lead">Write the rule once, at the end of a lesson. Every later change is checked against it. No AI decides here.</p>
      <div className="own-pick" role="group" aria-label="Examples">
        {EXAMPLES.map((x) => <button key={x.id} className="btn btn-subtle" aria-pressed={at.id === x.id} onClick={() => pick(x)}>{x.label}</button>)}
      </div>
      <label className="own-label" htmlFor="own-lesson">The lesson, ending in its rule</label>
      <textarea id="own-lesson" className="own-lesson" rows={2} value={lesson} onChange={(e) => setLesson(e.target.value)} spellCheck={false} />
      <label className="own-label" htmlFor="own-code">The code or settings</label>
      <div className="own-code">
        <pre aria-hidden="true">{lines.map((l) => <span key={l.line} className={r?.broken && r.at?.line === l.line ? 'is-bad' : undefined}>{l.line}{'\n'}</span>)}</pre>
        <textarea id="own-code" rows={Math.min(18, Math.max(4, lines.length))} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} wrap="off" />
      </div>
      <div className={`own-answer ${tone}`} role="status">
        {p.guardError ? <p><strong>Flashback can’t read this rule.</strong> {p.guardError}</p>
          : !p.guard ? <p><strong>No rule yet.</strong> Without one, Flashback quotes the lesson on every change in the area, and a person decides. End it with <code>— guard: code "send_email(" needs "unsubscribe"</code> to check the code.</p>
          : aboutTicket ? <p><strong>This rule is about the Jira ticket,</strong> so there is no code to check: {guardText(p.guard)}.</p>
          : r.broken ? <><p><strong>✕ Stopped on line {r.at.line}.</strong> It breaks the lesson: needs {guardText(p.guard)}.</p>{at.note && unchanged && <p className="small">{at.note}</p>}</>
          : tone === 'is-pass' ? <p><strong>✓ Passes.</strong> The code follows the lesson: {guardText(p.guard)}.</p>
          : <p><strong>Nothing to check.</strong> This code doesn’t touch what the rule is about, so Flashback stays quiet.</p>}
      </div>
    </section>
  );
}
