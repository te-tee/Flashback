import React, { useState } from 'react';
import { call } from '../api.js';
import { summarise } from '../../../src/engine/siteCheck.js';

// R45: one button that proves the install works, check by check, the way a judge would test it by hand.
const ICON = { pass: '✓', warn: '!', fail: '✕', skip: '–', run: '…' };

export default function SiteCheck({ level = 3 }) {
  const H = `h${level}`;
  const [rows, setRows] = useState(null);
  const [running, setRunning] = useState(false);
  const run = async () => {
    setRunning(true);
    try {
      const list = await call('siteChecks');
      setRows(list.map((c) => ({ ...c, status: 'run', detail: c.why })));
      for (const c of list) {
        let r;
        try {
          r = await call('siteCheck', { id: c.id });
        } catch (e) {
          r = { id: c.id, name: c.name, status: 'fail', detail: e.message };
        }
        setRows((prev) => prev.map((x) => (x.id === c.id ? { ...x, ...r } : x)));
      }
    } finally {
      setRunning(false);
    }
  };
  const done = rows && !rows.some((r) => r.status === 'run');
  const sum = done ? summarise(rows) : null;
  return (
    <section className="card site-check" aria-labelledby="site-check-h">
      <div className="site-check-head">
        <H id="site-check-h" className="section-title">Check this install</H>
        <button className="btn btn-primary" onClick={run} disabled={running}>{running ? 'Checking…' : rows ? 'Run again' : 'Run the check'}</button>
      </div>
      <p className="muted small">Ten checks, about a minute, nothing changed: the demo, the verdict, Confluence, signing, search, Release Radar, sign-off, the change request, AI drafting and the CI gate.</p>
      {sum && <p className={`site-check-sum ${sum.ok ? 'is-ok' : 'is-bad'}`} role="status">{sum.line}</p>}
      {rows && (
        <ol className="site-check-list">
          {rows.map((r) => (
            <li key={r.id} className={`sc sc-${r.status}`}>
              <span className="sc-icon" aria-hidden="true">{ICON[r.status]}</span>
              <span className="sc-text">
                <strong>{r.name}</strong>
                <span className="small muted"> {r.detail}</span>
              </span>
              <span className="sr-only">{r.status === 'run' ? 'running' : r.status}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
