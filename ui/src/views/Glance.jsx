import React, { useEffect, useState } from 'react';
import { call } from '../api.js';
import { Verdict } from '../components/Verdict.jsx';
import { verdictLozenge } from '../../../src/engine/glance.js';
import { isShipped, shippedText } from '../../../src/engine/shipState.js';

// R19 verdict glance (jira:issueContext): the verdict at a glance in the issue's right column. Collapsed, Jira shows the
// lozenge from the indexed verdict; opened, this runs a fresh check as the viewer and names the first thing to do.
// The Flashback issue panel stays the full view (map, findings, fixes); the glance only points to it.

export default function Glance() {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    call('getCheck')
      .then((data) => setState({ data }))
      .catch((e) => setState({ error: e.message }));
  }, []);

  if (state.loading) return <div className="pc glance muted small">Checking…</div>;
  if (state.error) return <div className="pc glance"><div className="notice error small">Couldn't check this issue: {state.error}</div></div>;
  const r = state.data;
  if (r.incident) return <div className="pc glance small muted">An incident: open the Flashback panel to see its likely cause and write its lessons.</div>;
  if (r.noArea) return <div className="pc glance small muted">No component (area) on this change, so there is nothing to compare it against yet.</div>;

  const open = r.findings.filter((f) => !f.acknowledged);
  const first = open.find((f) => f.level === 'must') ?? open[0];
  const label = verdictLozenge(r)?.value.label;
  const shipped = isShipped(r);
  return (
    <div className="pc glance">
      <div className="glance-head">
        <Verdict verdict={shipped ? 'shipped' : r.verdict} compact />
        {label && label.includes('·') && <span className="small muted">{label.split('·')[1].trim()}</span>}
      </div>
      {shipped ? (
        <p className="small glance-first">{shippedText(r)}.</p>
      ) : first ? (
        <p className="small glance-first">
          <span className="muted">{first.level === 'must' ? 'Blocker first: ' : 'Review: '}</span>
          {first.title}
        </p>
      ) : (
        <p className="small muted">Nothing open. Flashback checked {r.searched?.incidents ?? 0} incidents in {r.map?.area?.name ?? 'this area'}.</p>
      )}
      <p className="small muted">Full check, fixes and the map: the <strong>Flashback</strong> panel on this issue.</p>
    </div>
  );
}
