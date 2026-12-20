import React, { useMemo } from 'react';
import { memoryStrip, stripLine } from '../../../src/engine/strip.js';
import { fmtDate } from '../format.js';

// R44 Memory strip: the area's past on one line under the verdict. On open, a playhead rewinds from today to the first
// thing the team knew, and each mark lights as it passes: the panel literally flashes back. Reduced motion: no sweep.

const KIND = { incident: 'Incident', lesson: 'Postmortem written', runbook: 'Runbook reviewed', risk: 'Risk accepted' };
const SWEEP = 1100; // ms

export default function MemoryStrip({ map, receipt, now }) {
  const s = useMemo(() => memoryStrip({ incidents: map?.incidents ?? [], pages: map?.pages ?? [], receipt, now }), [map, receipt, now]);
  if (s.empty) return null;
  const line = stripLine(s, map.area?.name ?? 'This area');
  // a postmortem written for an incident on this strip is joined to it by an arc: what the team learned from it
  const incidentX = new Map(s.marks.filter((m) => m.kind === 'incident').map((m) => [m.key, m.x]));
  const arcs = s.marks.filter((m) => m.kind === 'lesson' && incidentX.has(m.key)).map((m) => ({ from: incidentX.get(m.key), to: m.x, key: m.key }));
  return (
    <section className="mstrip" aria-label={`What the team has been through in ${map.area?.name ?? 'this area'}`}>
      <div className="mstrip-band" style={{ '--sweep': `${SWEEP}ms` }}>
        <span className="mstrip-base" aria-hidden="true" />
        <svg className="mstrip-arcs" viewBox="0 0 1000 56" preserveAspectRatio="none" aria-hidden="true">
          {arcs.map((a) => {
            const x1 = a.from * 1000;
            const x2 = Math.max(a.to * 1000, x1 + 6);
            return <path key={a.key + x2} className="mstrip-arc" style={{ animationDelay: `${(1 - a.from) * SWEEP}ms` }} d={`M${x1},30 C${x1},6 ${x2},6 ${x2},30`} vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
        <ul className="mstrip-marks">
          {s.marks.map((m, i) => (
            <li
              key={`${m.kind}-${m.key ?? ''}-${i}`}
              className={`mstrip-mark mstrip-${m.kind}${m.serious ? ' is-serious' : ''}`}
              style={{ left: `${m.x * 100}%`, animationDelay: `${(1 - m.x) * SWEEP}ms` }}
              title={`${KIND[m.kind]} · ${fmtDate(new Date(m.at).toISOString())}: ${m.label}`}
            >
              <span className="sr-only">{KIND[m.kind]}, {fmtDate(new Date(m.at).toISOString())}: {m.label}</span>
            </li>
          ))}
        </ul>
        <span className="mstrip-now" aria-hidden="true">Now</span>
        <span className="mstrip-head" aria-hidden="true" />
      </div>
      <p className="mstrip-line small">
        <span>{line}</span>
        <span className="mstrip-keys" aria-hidden="true">
          <span className="mstrip-key k-incident" /> incident <span className="mstrip-key k-lesson" /> postmortem <span className="mstrip-key k-risk" /> risk accepted
        </span>
      </p>
    </section>
  );
}
