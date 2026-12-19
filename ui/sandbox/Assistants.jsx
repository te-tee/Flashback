import React, { useState } from 'react';
import { session } from './session.js';
import { checkOut } from '../../src/engine/toolResult.js';
import { receiptStamp } from '../src/receipts.js';

// The sandbox's Rovo chat and Claude Code terminal. Both call the same resolvers the Rovo actions and MCP tools call;
// the sentences are a template over the tool output (on a site, Rovo or Claude writes them from that same output).

const ACTIONS = [
  ['check-change', 'the verdict on a work item, with every finding and its evidence'],
  ['check-diff', 'the lessons a diff or config value breaks, before it is pushed'],
  ['explain-finding', 'one finding in full: the incident, the lesson, the page it came from'],
  ['replay-incident', 'what Flashback would have said on the day a past change shipped'],
  ['acknowledge-finding', 'accept a risk with a reason and a signed plan'],
  ['mark-built-in', 'record that a lesson is now built into the code or process'],
  ['draft-lessons', 'draft lessons for an incident from its facts'],
  ['save-lessons', 'save them to Confluence, linked to the incident'],
  ['evaluate-project', 'how often Flashback warned before an incident here, with baselines'],
  ['release-signoff-summary', 'go, go with risks, or hold for a release, with every accepted risk'],
];

const STARTERS = [
  { q: 'Can TIX-61 ship before Friday?', a: () => answerCheck('TIX-61') },
  { q: 'Who accepted risks in booking, and how did they turn out?', a: () => answerOutcomes() },
  { q: 'How accurate is Flashback on this project?', a: () => answerAccuracy() },
  { q: 'Can this week’s release go out?', a: () => answerSignoff() },
];

// R34: the release sign-off, as the release-signoff-summary action returns it
function answerSignoff() {
  const v = session.resolvers().radarSignoff();
  const lines = [`**${v.headline}**`];
  for (const c of v.changes.filter((x) => x.blockers.length)) lines.push(`Blocked: ${c.key} ${c.summary}: ${c.blockers.join('; ')}.`);
  for (const r of v.risks) lines.push(`Accepted: ${r.key} “${r.title}” by ${r.byName}. ${r.plan ? `Signed plan: “${r.plan}”.` : 'No signed plan.'}`);
  for (const t of v.record) lines.push(t.sentence + (t.plans ? ` ${t.plans}.` : ''));
  lines.push('Release Radar → Sign-off publishes this to Confluence for the change board.');
  return lines;
}

function answerCheck(key) {
  const out = checkOut(session.resolvers().getCheck({ issueKey: key }));
  const lines = [`**${out.verdict}**: ${out.headline}.`];
  for (const f of out.findings.slice(0, 4)) {
    const lesson = f.lessons?.[0] ? ` The lesson: “${f.lessons[0]}”` : '';
    const state = f.accepted ? ` Accepted by ${f.accepted.by}: “${f.accepted.reason}”.` : f.oneClickFix ? ` One click fixes it: ${f.oneClickFix}.` : '';
    lines.push(`${f.number}. ${f.level === 'blocker' ? 'Blocker' : 'To review'}: ${f.title}.${lesson}${state}`);
  }
  lines.push('Rules decide the verdict; I only explain it, with the evidence linked in the issue panel.');
  return lines;
}

function answerOutcomes() {
  const acc = (session.resolvers().radarLedger() ?? []).filter((e) => e.kind === 'ack').slice(0, 4);
  if (!acc.length) return ['No accepted risks are on record in this project yet.'];
  return [
    `${acc.length} accepted risk${acc.length > 1 ? 's are' : ' is'} on record, newest first. Each is a signed decision record, counted per change, never ranked per person:`,
    ...acc.map((e, i) => `${i + 1}. ${e.issueKey}: “${e.title}”. Reason: “${e.reason}”. **${receiptStamp(e).label}**: ${receiptStamp(e).detail}`),
  ];
}

function answerAccuracy() {
  const rp = session.resolvers().radarReplay();
  const e = rp.evaluation;
  return [
    `Replayed as of each release day, Flashback warned before **${rp.caught} of ${rp.total}** incidents that a release caused (recall ${e.recall.pct}%). ${e.precision.causedIncident} of ${e.precision.flagged} flagged releases went on to cause one (precision ${e.precision.pct}%).`,
    'On real public data (Apache Flink, GitLab.com), history alone did no better than simple baselines at predicting which change breaks, and Flashback says so. What it does reliably: put the written lesson in front of the next change, and block a change that breaks one.',
  ];
}

export function Rovo({ step }) {
  const [log, setLog] = useState([]);
  const ask = (s) => setLog((l) => [...l, { who: 'you', text: [s.q] }, { who: 'agent', text: s.a() }]);
  return (
    <div className="asst">
      {step}
      <h1 className="sb-h1">Rovo: Flashback agent</h1>
      <p className="small muted">Ten actions, the same engine as the issue panel. Also an MCP server for Claude Code and other clients.</p>
      <div className="chat" aria-live="polite">
        {log.length === 0 && <p className="muted small">Pick a question.</p>}
        {log.map((m, i) => (
          <div key={i} className={`chat-msg chat-${m.who}`}>
            {m.text.map((t, j) => <p key={j} dangerouslySetInnerHTML={{ __html: md(t) }} />)}
          </div>
        ))}
      </div>
      <div className="chat-starters">
        {STARTERS.map((s) => <button key={s.q} className="btn btn-subtle" onClick={() => ask(s)}>{s.q}</button>)}
      </div>
      <details className="rovo-actions small">
        <summary>The ten actions Rovo and MCP clients can call</summary>
        <ul>
          {ACTIONS.map(([k, d]) => <li key={k}><code>{k}</code> {d}</li>)}
        </ul>
        <p className="muted">The three that write (acknowledge-finding, mark-built-in, save-lessons) run only after the person approves, and each write is signed with their name.</p>
      </details>
      <p className="small muted">In the sandbox these replies are written by a template from the tool output. On a site, Rovo writes them from the same output and cannot add, drop or soften a finding.</p>
    </div>
  );
}

// minimal and safe: escape everything, then only **bold**
const md = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

export function Agent({ step }) {
  const [value, setValue] = useState('3');
  const [runs, setRuns] = useState([]);
  const run = () => {
    const snippet = `+seat_hold_minutes = ${value}`;
    const r = session.resolvers().ciCheck({ issueKey: 'TIX-61', diff: snippet });
    const b = r.brokenLessons[0];
    setRuns((x) => [...x, { value, pass: r.pass, line: b ? `Blocked: seat_hold_minutes = ${value} breaks the lesson from ${b.lessonFrom} (needs ${b.rule.replace('seat_hold_minutes ', '')}).` : `Passes: no written lesson broken. ${r.headline}.` }]);
  };
  return (
    <div className="asst">
      {step}
      <h1 className="sb-h1">Claude Code: check before you push</h1>
      <p className="small muted">A coding agent calls Flashback’s <code>check-diff</code> tool over MCP with the values it is about to ship. The same check runs as a git pre-push hook.</p>
      <div className="term" role="log" aria-live="polite">
        <p><span className="term-p">$</span> git push origin TIX-61-shorten-seat-hold</p>
        <p className="term-dim">pre-push: asking Flashback about TIX-61…</p>
        {runs.map((r, i) => (
          <React.Fragment key={i}>
            <p className="term-dim">  check-diff  issueKey: TIX-61  snippet: "+seat_hold_minutes = {r.value}"</p>
            <p className={r.pass ? 'term-ok' : 'term-bad'}>  → {r.line}</p>
            <p className={r.pass ? 'term-ok' : 'term-bad'}>{r.pass ? 'Pushed.' : 'error: failed to push: Flashback said Blocked'}</p>
          </React.Fragment>
        ))}
      </div>
      <div className="pr-edit">
        <label className="small" htmlFor="ag-value">The agent sets</label>
        <code>seat_hold_minutes =</code>
        <input id="ag-value" type="number" min="0" max="120" value={value} onChange={(e) => setValue(e.target.value)} />
        <button className="btn btn-primary" onClick={run}>Run the pre-push check</button>
      </div>
    </div>
  );
}
