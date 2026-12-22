import React, { useEffect, useMemo, useState } from 'react';
import { layoutStrip, memoryStrip, stripLine } from '../../../src/engine/strip.js';
import { fmtDate } from '../format.js';

// R44 Memory strip: the area's past on one line, read left to right like a sentence: the oldest thing the team knows
// first, today last. Above the line, what broke; below it, what the team wrote down or decided. It plays once in that
// order, and every kind of mark on it is in the key underneath. Reduced motion: it is simply there.

const KIND = { incident: 'Incident', lesson: 'Postmortem', runbook: 'Runbook reviewed', risk: 'Risk accepted' };
const SWEEP = 1700; // ms, oldest mark to today
const H = 106;
const LINE = 56;
const PAD = 26; // room for a centred label at the left end
const END = 52; // room for "Today" at the right end

/** The marks' shapes, the same ones the map uses: triangle = incident, page = written down, ticked page = decision. */
function Mark({ kind }) {
  if (kind === 'incident') return <path className="ms-incident" d="M0,-8 L8.5,7 L-8.5,7 Z" />;
  if (kind === 'risk')
    return (
      <g className="ms-risk">
        <path d="M-6,-8 h8 l4,4 v12 h-12 Z" />
        <path className="ms-ink" d="M-3,1 l2.5,2.5 l4,-5" />
      </g>
    );
  return (
    <g className={`ms-${kind}`}>
      <rect x="-6" y="-8" width="12" height="16" rx="2" />
      <path className="ms-ink" d="M-3,-3 h6 M-3,1 h6" />
    </g>
  );
}

const Key = ({ kind }) => (
  <span className="mstrip-key">
    <svg viewBox="-10 -10 20 20" width="14" height="14"><Mark kind={kind} /></svg>
    {KIND[kind]}
  </span>
);

export default function MemoryStrip({ map, receipt, now }) {
  const s = useMemo(() => memoryStrip({ incidents: map?.incidents ?? [], pages: map?.pages ?? [], receipt, now }), [map, receipt, now]);
  const [el, setEl] = useState(null);
  const [width, setWidth] = useState(460);
  const [hover, setHover] = useState(null);
  useEffect(() => {
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => e.contentRect.width && setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  const inner = width - PAD - END;
  const { broke, wrote } = useMemo(() => layoutStrip(s.marks, inner), [s, inner]);
  const area = map?.area?.name ?? 'This area';
  if (s.empty) return <p className="muted small mstrip-empty">Nothing on record in {area} yet: no incident, postmortem or runbook.</p>;

  const when = (m) => fmtDate(new Date(m.at).toISOString());
  const delay = (x) => ({ animationDelay: `${Math.round((x / inner) * SWEEP)}ms` });
  const mark = (m, i, y) => (
    <g key={`${m.kind}-${m.key ?? ''}-${m.at}-${i}`} transform={`translate(${PAD + m.px},${y})`} className="mstrip-mark" onMouseEnter={() => setHover(m)} onMouseLeave={() => setHover(null)} onClick={() => setHover(m)}>
      <circle r="12" className="ms-hit" />
      <g className="ms-pop" style={delay(m.px)}>
        <Mark kind={m.kind} />
        {m.row != null && <text className="ms-label" y={-13 - m.row * 12}>{m.key}</text>}
      </g>
    </g>
  );
  const kinds = ['incident', 'lesson', 'runbook', 'risk'].filter((k) => s.marks.some((m) => m.kind === k));
  return (
    <div className="mstrip" style={{ '--sweep': `${SWEEP}ms`, '--run': `${inner}px` }}>
      <svg className="mstrip-band" ref={setEl} viewBox={`0 0 ${width} ${H}`} height={H} aria-hidden="true">
        <line className="ms-line" x1={PAD - 12} x2={width - END} y1={LINE} y2={LINE} pathLength="100" />
        {wrote.filter((m) => m.from != null).map((m, i) => (
          <path key={`t-${m.key}-${i}`} className="ms-tie" style={delay(m.px)} d={`M${PAD + m.from},${LINE - 8} V${LINE + 6} Q${PAD + m.from},${LINE + 22} ${PAD + m.px},${LINE + 14}`} />
        ))}
        {broke.map((m, i) => mark(m, i, LINE - 10))}
        {wrote.map((m, i) => mark(m, i, LINE + 22))}
        <text className="ms-end" x={PAD - 12} y={H - 5}>{new Date(s.marks[0].at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</text>
        <g className="ms-today" transform={`translate(${width - END},${LINE})`}>
          <circle r="4.5" />
          <text x="9" y="4">Today</text>
        </g>
        <line className="ms-head" x1={PAD} x2={PAD} y1={LINE - 34} y2={LINE + 32} />
      </svg>
      <ul className="sr-only">
        {s.marks.map((m, i) => (
          <li key={i}>{KIND[m.kind]}, {when(m)}: {m.label}</li>
        ))}
      </ul>
      <p className="mstrip-line small">
        {hover ? <><strong>{KIND[hover.kind]}, {when(hover)}.</strong> {hover.label}</> : stripLine(s, area)}
      </p>
      <p className="mstrip-keys small" aria-hidden="true">{kinds.map((k) => <Key key={k} kind={k} />)}</p>
    </div>
  );
}
