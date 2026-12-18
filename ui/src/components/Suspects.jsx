import React, { useLayoutEffect, useRef, useState } from 'react';
import { router } from '@forge/bridge';
import { EASE, animate } from '../motion.js';

// R14 the bite scene: an incident with no cause link shows ≤ 3 changes that likely caused it. Ranked only by component
// and timing (engine/suspects.js); "flagged" and "risk accepted" are badges, never the order. Suggested: a person decides.

export default function Suspects({ data, busy, onLink }) {
  const ref = useRef(null);
  const [dismissed, setDismissed] = useState(false);
  // R13b moment 5, part 1: the rows rise in once (the list is complete from the first paint, just dimmer)
  useLayoutEffect(() => {
    [...(ref.current?.querySelectorAll('.suspect') ?? [])].forEach((el, i) =>
      animate(el, [{ transform: 'translateY(6px)', opacity: 0.35 }, { transform: 'none', opacity: 1 }], { duration: 200, delay: 120 + i * 40, easing: EASE.outBold, fill: 'backwards' }),
    );
  }, []);
  if (!data) return null;
  const { list, lag, area, more } = data;
  const span = `${lag.days} day${lag.days === 1 ? '' : 's'}`;
  const basis = lag.from ? `the longest gap between a ${area} release and the incident it caused so far` : 'no past cause links in this area yet, so the default';

  if (!list.length || dismissed) {
    return (
      <section className="suspects" aria-label="Likely causes">
        <h3 className="section-title">Likely cause</h3>
        <p className="muted small">
          {dismissed ? 'Noted: none of the suggestions. ' : `No likely cause found: nothing in ${area} shipped in the ${span} before this incident. `}
          If you know the change, link it to this incident as “is caused by”: Flashback then posts its decision record here.
        </p>
      </section>
    );
  }
  return (
    <section className="suspects" aria-label="Likely causes" ref={ref}>
      <h3 className="section-title">Likely cause? Suggested, you decide</h3>
      <p className="muted small">
        Changes in {area} that shipped within {span} before this incident ({basis}). Ranked only by component and timing.
      </p>
      <ul className="suspect-list">
        {/* moment 5, part 2: while one is being linked, the others fade back (CSS transition) */}
        {list.map((s) => (
          <li key={s.key} className={`suspect${busy && busy !== s.key ? ' is-other' : ''}`}>
            <div className="suspect-text">
              <button className="link" onClick={() => router.open(`/browse/${s.key}`)}>{s.key}</button> {s.summary}
              {s.badges.map((b) => <span key={b} className={`badge badge-${b.replace(' ', '-')}`}>{b}</span>)}
              <span className="block small muted">{s.reason}</span>
              {/* R20: the bite, readable before linking: who accepted which risk on this change, in their words */}
              {(s.accepted ?? []).map((a, i) => (
                <span key={`${a.at}-${i}`} className="block small suspect-accepted">
                  <span className="mention">@{a.byName ?? 'unknown'}</span> accepted “{a.title}”{a.reason ? <>: <q>{a.reason}</q></> : ''}
                </span>
              ))}
            </div>
            <button className={`btn ${s === list[0] ? 'btn-primary' : 'btn-subtle'}`} onClick={() => onLink(s.key)} disabled={!!busy}>
              {busy === s.key ? 'Linking…' : 'Link as cause'}
            </button>
          </li>
        ))}
      </ul>
      <p className="small">
        {more > 0 && <span className="muted">{more} more shipped in the window. </span>}
        <button className="link small" onClick={() => setDismissed(true)} disabled={!!busy}>None of these</button>
      </p>
    </section>
  );
}
