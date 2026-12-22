import React, { useEffect, useState } from 'react';
import { router } from '@forge/bridge';
import { call } from '../api.js';
import { shipState } from '../../../src/engine/shipState.js';

// R48 Where the code stands: the pull requests and deployments linked to this work item (Teamwork Graph, read as you).
// A blocked change already in production is the one case that turns the panel's advice around, so it leads in red.
// Nothing linked, or the graph unavailable: the row stays out.

const STAGE = { 'in-review': 'In review', merged: 'Merged', deployed: 'Deployed', 'in-production': 'In production' };
const STEPS = ['in-review', 'merged', 'deployed', 'in-production'];

/** The linked code, read once the panel shows a checked change. */
export function useLinkedCode(on) {
  const [code, setCode] = useState(null);
  useEffect(() => {
    if (!on) return undefined;
    let live = true;
    call('linkedCode').then((c) => live && setCode(c)).catch(() => live && setCode(null));
    return () => { live = false; };
  }, [on]);
  return code;
}

/** `lead`: only the red case, above the findings. Otherwise the calm ones, below them. */
export default function ShipState({ code, verdict, blockers, released = false, lead = false }) {
  const s = shipState(code, { verdict, blockers, released });
  if (!s || (s.tone === 'negative') !== lead) return null;
  const at = STEPS.indexOf(s.stage);
  return (
    <section className={`ship-state ship-${s.tone}`} aria-label="Where the code stands">
      <ol className="ship-steps" aria-hidden="true">
        {STEPS.map((st, i) => (
          <li key={st} className={i < at ? 'is-past' : i === at ? 'is-now' : ''}>{STAGE[st]}</li>
        ))}
      </ol>
      <p className="ship-line small">
        <strong>{STAGE[s.stage]}.</strong> {s.line}
      </p>
      {s.warning && <p className={`ship-warning small ship-warning-${s.tone}`} role={s.tone === 'negative' ? 'alert' : 'note'}>{s.warning}</p>}
      {s.pullRequests.length > 0 && (
        <ul className="ship-prs small">
          {s.pullRequests.map((p, i) => (
            <li key={`${p.id ?? p.title}-${i}`}>
              <span className={`pr-status pr-${p.status}`}>{p.status}</span>{' '}
              {p.url ? <button className="link" onClick={() => router.open(p.url)}>{p.id ? `${p.id} ` : ''}{p.title}</button> : <span>{p.id ? `${p.id} ` : ''}{p.title}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
