import React, { useEffect, useState } from 'react';
import { a11yState, onA11y, runA11y } from './a11yRunner.js';
import { A11Y_SCREENS } from './a11yScreens.js';

function useA11y() {
  const [s, setS] = useState(a11yState);
  useEffect(() => onA11y(setS), []);
  return s;
}

/** The card on the sandbox's admin page: one button, then the verdict and any issue with where it is. */
export function A11yCheck() {
  const s = useA11y();
  const r = s.result;
  return (
    <section className="card site-check" aria-labelledby="a11y-h">
      <div className="site-check-head">
        <h2 id="a11y-h" className="section-title">Every screen, light and dark</h2>
        <button className="btn btn-subtle" onClick={() => runA11y()} disabled={s.running}>{s.running ? 'Checking…' : r ? 'Run again' : 'Check every screen'}</button>
      </div>
      <p className="muted small">
        Runs axe-core in this browser on all {A11Y_SCREENS.length} sandbox screens, in light and dark: WCAG 2.2 A and AA plus best practice, colour contrast included. It takes about a minute and moves through the screens as it goes.
      </p>
      {r?.error && <p className="site-check-sum is-bad" role="status">The check stopped: {r.error}</p>}
      {r && !r.error && (
        <>
          <p className={`site-check-sum ${r.issues.length ? 'is-bad' : 'is-ok'}`} role="status">
            {r.issues.length
              ? `${r.issues.length} issue${r.issues.length === 1 ? '' : 's'} on ${r.checked} screen checks.`
              : `No accessibility issues on ${r.checked} screen checks (${r.screens} screens × light and dark), axe ${r.version}.`}
          </p>
          {r.issues.length > 0 && (
            <ul className="site-check-list">
              {r.issues.map((i, n) => (
                <li key={n} className="sc sc-fail">
                  <span className="sc-icon" aria-hidden="true">✕</span>
                  <span className="sc-text"><strong>{i.screen} ({i.theme})</strong> <span className="muted small">{i.help}: {i.where.join(', ')}</span></span>
                  <span className="small muted">{i.impact}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

/** While the check walks the screens, a small banner says where it is, so nobody thinks the sandbox went wild. */
export function A11yProgress() {
  const s = useA11y();
  if (!s.running) return null;
  return (
    <div className="sb-a11y-run" role="status">
      Checking accessibility: {s.step} of {s.of} · {s.label}
    </div>
  );
}
