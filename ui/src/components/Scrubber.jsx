import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import BlastMap from './BlastMap.jsx';
import { stateAt, stepFrom, daysWarned, quoteAt } from '../../../src/engine/flashback.js';
import { parseLessonLine } from '../../../src/engine/guards.js';
import { call } from '../api.js';
import { useWidth } from './useWidth.js';
import { filterCounts } from '../mapLinks.js';
import { rollIn } from '../motion.js';

// R2 timeline (R6 noun; was "scrubber"/"seismograph"): the project's history as one line. Releases are ticks under the line, incidents are quakes,
// arcs join an incident to the change that caused it. Drag the handle back to any day and the blast map rebuilds with
// only what was known that day: the warning Flashback would have given lights up before the quake.
// Hand-drawn SVG, no chart dependency. Keyboard: the handle is a slider (←/→ event by event, Shift = a week).

const MIN_W = 720; // narrowest layout; wider pages get a wider chart at 1 unit = 1 px (text never grows)
const H = 196;
const PAD = 18;
const BASE = 92; // timeline baseline
const TICK_Y = 124;
const AXIS_Y = 166;
const DAY = 864e5;
const VERDICT = { blocked: 'Blocked', care: 'Ship with care', ready: 'Ready' };
const HOLD = { warn: 2800, incident: 2400, other: 450 }; // autoplay pause per event (ms)
const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const fmt = (ms) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const fmtShort = (ms) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const days = (a, b) => Math.round((b - a) / DAY);
const laterText = (n) => (n < 1 ? 'Later that day' : n === 1 ? '1 day later' : `${n} days later`);

// Deterministic jitter so the line looks alive but never changes between renders.
const noise = (x) => Math.sin(x * 12.9898) * 0.6 + Math.sin(x * 0.37) * 0.4;
// A quake: a short ramp up, then a decaying oscillation.
function burst(dx, amp) {
  if (dx < -4 || dx > 26) return 0;
  const env = dx < 0 ? (dx + 4) / 4 : Math.exp(-dx / 7);
  return -amp * env * Math.sin(dx * 1.25 + 0.6);
}

function seismoPath(quakes, from, to) {
  let d = '';
  for (let x = from; x <= to; x += 1.5) {
    const y = BASE + noise(x) * 1.4 + quakes.reduce((s, q) => s + burst(x - q.x, q.amp), 0);
    d += `${d ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
  }
  return d;
}

export function Scrubber({ timeline, IssueLink, openChanges = [], initialAt = null, records = [] }) {
  const start = Date.parse(timeline.start);
  const end = Date.parse(timeline.end);
  const span = Math.max(end - start, DAY);
  const [chartRef, W] = useWidth(MIN_W);
  const xOf = (ms) => PAD + ((ms - start) / span) * (W - 2 * PAD);
  const tOf = (x) => Math.min(end, Math.max(start, start + ((x - PAD) / (W - 2 * PAD)) * span));

  const events = useMemo(() => timeline.events.map((e) => ({ ...e, ms: Date.parse(e.at) })), [timeline]);
  const ships = events.filter((e) => e.type === 'ship');
  const incidents = events.filter((e) => e.type === 'incident');
  const quakes = useMemo(() => incidents.map((i) => ({ x: xOf(i.ms), amp: i.serious ? 46 : 26 })), [events, W]); // eslint-disable-line react-hooks/exhaustive-deps
  const path = useMemo(() => seismoPath(quakes, PAD, W - PAD), [quakes, W]);
  // Incident labels closer than ~44 px stack upwards so keys never overlap.
  const lift = useMemo(() => {
    const out = {};
    let lastX = -Infinity;
    let level = 0;
    for (const i of incidents) {
      const x = xOf(i.ms);
      level = x - lastX < 44 ? level + 1 : 0;
      out[i.key] = level * 14;
      lastX = x;
    }
    return out;
  }, [events, W]); // eslint-disable-line react-hooks/exhaustive-deps

  const [t, setT] = useState(() => (initialAt ? Math.min(end, Math.max(start, Date.parse(initialAt))) : end)); // R10 deep link
  const [playing, setPlaying] = useState(false);
  // R13: decision records sit under the release they were made on (the loop has its own tab).
  const recordsByShip = useMemo(() => {
    const m = new Map();
    for (const r of records) if (!m.has(r.issueKey)) m.set(r.issueKey, r);
    return m;
  }, [records]);
  const reduced = useMemo(reducedMotion, []);
  const svgRef = useRef(null);
  const knobRef = useRef(null);
  const anim = useRef(null);

  const iso = new Date(t).toISOString();
  const st = stateAt(timeline, iso);
  const hx = xOf(t);

  // Animate the handle to a time (eases; instant with reduced motion).
  const glide = (to, ms = 650) => {
    cancelAnimationFrame(anim.current);
    if (reduced) return setT(to);
    const from = t;
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      setT(from + (to - from) * e);
      if (k < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  };
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  // Autoplay: walk through every event from the start, pausing longer where the story is.
  const holdFor = (e) => (e.type === 'incident' ? HOLD.incident : e.flagged && e.snapshot ? HOLD.warn : HOLD.other);
  useEffect(() => {
    if (!playing) return undefined;
    const i = stepFrom(timeline, iso, 1);
    if (i < 0) {
      setPlaying(false);
      glide(end, 900);
      return undefined;
    }
    const ev = events[i];
    const prev = events[i - 1];
    const timer = setTimeout(() => glide(ev.ms), prev && prev.ms <= t ? holdFor(prev) : 300);
    return () => clearTimeout(timer);
  }, [playing, t]); // eslint-disable-line react-hooks/exhaustive-deps

  const play = () => {
    if (reduced) return jump(1);
    if (playing) return setPlaying(false);
    if (t >= end - DAY) setT(start);
    setPlaying(true);
  };
  const jump = (dir) => {
    setPlaying(false);
    const i = stepFrom(timeline, iso, dir);
    if (i >= 0) glide(events[i].ms, 450);
    else glide(dir > 0 ? end : start, 450);
  };

  // Pointer: click or drag anywhere on the chart.
  const fromPointer = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    setT(tOf(((e.clientX - r.left) / r.width) * W));
  };
  const onDown = (e) => {
    setPlaying(false);
    cancelAnimationFrame(anim.current);
    svgRef.current.setPointerCapture?.(e.pointerId);
    fromPointer(e);
    knobRef.current?.focus({ preventScroll: true });
  };
  const onMove = (e) => e.buttons === 1 && fromPointer(e);
  const onKey = (e) => {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      e.preventDefault();
      const dir = k === 'ArrowRight' ? 1 : -1;
      if (e.shiftKey) {
        setPlaying(false);
        setT((v) => Math.min(end, Math.max(start, v + dir * 7 * DAY)));
      } else jump(dir);
    } else if (k === 'Home' || k === 'End') {
      e.preventDefault();
      setPlaying(false);
      glide(k === 'Home' ? start : end, 450);
    } else if (k === ' ') {
      e.preventDefault();
      play();
    }
  };

  // The warning moment for each caught incident: the day its cause shipped.
  const jumps = incidents.filter((i) => i.warnedAt);
  const total = { caught: incidents.filter((i) => i.caught).length, caused: incidents.filter((i) => i.caught !== null).length, uncaused: incidents.filter((i) => i.caught === null).length };
  const months = useMemo(() => {
    const out = [];
    const d = new Date(start);
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + 1);
    while (d.getTime() < end) {
      out.push(d.getTime());
      d.setUTCMonth(d.getUTCMonth() + 1);
    }
    return out;
  }, [start, end]);

  const ship = st.ship;
  // "Right now": blocked open changes, the area of the latest caught incident first (that's where history repeats).
  const shipMs = ship ? Date.parse(ship.at) : null;
  const ahead = ship ? ship.caused.map((k) => events.find((e) => e.key === k)).filter(Boolean) : [];
  // One quiet announcement per release under the handle (not per animation frame).
  const [announce, setAnnounce] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setAnnounce(ship ? `${ship.key} ${ship.summary ?? ''}: Flashback would have said ${VERDICT[ship.verdict]}. Warned before ${st.caught} of ${st.causedTotal} incidents so far.` : ''), 400);
    return () => clearTimeout(id);
  }, [ship?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const valueText = `${fmt(t)}. ${ship ? `Last release: ${ship.key}, ${VERDICT[ship.verdict]}.` : 'Before the first release.'} ${st.incidents} incident${st.incidents === 1 ? '' : 's'} so far; warned before ${st.caught} of ${st.causedTotal}.${st.known.now ? ` Flashback knew ${st.known.then} things about the area that day, ${st.known.now} today.` : ''}`;

  return (
    <section className="fb" aria-labelledby="fb-title">
      <div className="fb-head">
        <div className="fb-titles">
          <h3 id="fb-title" className="fb-title">Your incident history, replayed</h3>
          <p className="small muted fb-sub">Drag back to the day before an incident. Only what the team knew that day counts.</p>
        </div>
        {/* the headline is the whole history and never moves; the running count while dragging is labelled "so far" */}
        <div className="fb-score">
          <span className="fb-score-num">{total.caught}<span className="fb-score-of">/{total.caused}</span></span>
          <span className="small">
            incidents caused by a release
            <br />
            had a warning first
            {t < end - DAY ? (
              <span className="block muted">so far on {fmtShort(t)}: <RollNum n={st.caught} roll={playing} /> of {st.causedTotal}</span>
            ) : (
              total.uncaused > 0 && <span className="block muted">{total.uncaused} more had no causing release, not counted</span>
            )}
          </span>
        </div>
      </div>

      <div className="fb-controls" role="group" aria-label="Timeline controls">
        <button className="btn btn-primary fb-play" onClick={play} aria-pressed={!reduced ? playing : undefined}>
          {reduced ? 'Next event →' : playing ? '❚❚ Pause' : t >= end - DAY ? '▶ Play the last months' : '▶ Play'}
        </button>
        <button className="btn btn-subtle" onClick={() => jump(-1)} aria-label="Previous event">←</button>
        <button className="btn btn-subtle" onClick={() => jump(1)} aria-label="Next event">→</button>
        <button className="btn btn-subtle" onClick={() => { setPlaying(false); glide(end, 450); }} disabled={t >= end - DAY}>Today</button>
      </div>
      <div className="fb-moments small" role="group" aria-label="Key moments">
        {jumps.length > 0 && <span className="muted">Key moments, the warning before:</span>}
        {jumps.map((i) => (
          <button key={i.key} className="link fb-jump" onClick={() => { setPlaying(false); glide(Date.parse(i.warnedAt)); }}>
            {i.key}
          </button>
        ))}
      </div>

      <div className="fb-chart" ref={chartRef}>
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} onPointerDown={onDown} onPointerMove={onMove} aria-hidden="true">
          <defs>
            <clipPath id="fb-past"><rect x="0" y="0" width={Math.max(0, hx)} height={H} /></clipPath>
            <clipPath id="fb-future"><rect x={hx} y="0" width={Math.max(0, W - hx)} height={H} /></clipPath>
          </defs>
          {months.map((m) => (
            <g key={m}>
              <line x1={xOf(m)} x2={xOf(m)} y1={20} y2={AXIS_Y - 10} className="fb-grid" />
              <text x={xOf(m) + 3} y={AXIS_Y} className="fb-axis">{new Date(m).toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' })}</text>
            </g>
          ))}
          <path d={path} className="fb-line fb-line-future" clipPath="url(#fb-future)" />
          <path d={path} className="fb-line fb-line-past" clipPath="url(#fb-past)" />

          {/* cause arcs: change → the incident it caused; solid when Flashback would have warned */}
          {incidents.filter((i) => i.causedBy && i.ms <= t).map((i) => {
            const s = ships.find((x) => x.key === i.causedBy);
            if (!s) return null;
            const x1 = xOf(s.ms);
            const x2 = xOf(i.ms);
            const top = BASE - 62;
            return <CauseArc key={`arc-${i.key}`} d={`M${x1},${TICK_Y - 8} C${x1},${top} ${x2},${top} ${x2},${BASE - 40}`} warned={!!i.caught} playing={playing} />;
          })}

          {ships.map((s) => {
            const past = s.ms <= t;
            const warns = s.flagged && s.caused.length > 0;
            return (
              <g key={s.key} transform={`translate(${xOf(s.ms)},${TICK_Y})`} className={`fb-ship fb-ship-${s.verdict}${past ? ' past' : ''}${s.source === 'reconstructed' ? ' recon' : ''}`}>
                {warns && past && <WarnRing live={st.ship?.key === s.key} playing={playing} />}
                {s.verdict === 'blocked' ? <rect x="-3.5" y="-11" width="7" height="22" rx="1" /> : s.verdict === 'care' ? <path d="M-3,-8 h6 v16 h-6 z M-3,-1 h6" /> : <rect x="-3" y="-4" width="6" height="8" rx="2" />}
                {past && recordsByShip.has(s.key) && <RecordMark r={recordsByShip.get(s.key)} shipMs={s.ms} t={t} />}
              </g>
            );
          })}

          {incidents.map((i) => {
            const past = i.ms <= t;
            return (
              <g key={i.key} transform={`translate(${xOf(i.ms)},${BASE - (i.serious ? 52 : 32)})`} className={`fb-inc${past ? ' past' : ''}${i.caught === null ? ' nocause' : ''}`}>
                <path d="M0,-7 L7,5 L-7,5 Z" />
                {past && <text y={-11 - (lift[i.key] ?? 0)} className="fb-inc-label">{i.key}</text>}
              </g>
            );
          })}

          <g className="fb-handle" transform={`translate(${hx},0)`}>
            <line y1={6} y2={H - 18} />
            <rect x={-38} y={H - 18} width={76} height={16} rx={8} className="fb-handle-tag" />
            <text y={H - 6.5} className="fb-handle-date">{fmtShort(t)}</text>
          </g>
        </svg>
        <div
          ref={knobRef}
          className="fb-knob"
          style={{ left: `${(hx / W) * 100}%` }}
          role="slider"
          tabIndex={0}
          aria-label="Point in time"
          aria-valuemin={start}
          aria-valuemax={end}
          aria-valuenow={Math.round(t)}
          aria-valuetext={valueText}
          onKeyDown={onKey}
          onPointerDown={onDown}
        />
        <div className="fb-legend small muted" aria-hidden="true">
          <span>Release: <i className="lg-tick lg-tick-ready" />ready <i className="lg-tick lg-tick-care" />with care{ships.some((x) => x.verdict === 'blocked') && <> <i className="lg-tick lg-tick-blocked" />blocked</>}</span>
          <span><i className="lg-inc" />Incident</span>
          {incidents.some((i) => i.caught === null) && <span><svg className="lg-inc-open" viewBox="-7.5 -8 15 14"><path d="M0,-7 L7,5 L-7,5 Z" /></svg>Incident, no release linked</span>}
          <span><i className="lg-ring" /><i className="lg-arc lg-arc-warned" />Flagged before it broke</span>
          {incidents.some((i) => i.causedBy && i.caught === false) && <span><i className="lg-arc lg-arc-missed" />Not flagged</span>}
          {recordsByShip.size > 0 && <span>Risk accepted: <LegendRec kind="nearby" />incident nearby <LegendRec kind="bit" />bit back</span>}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">{announce}</p>
      <AsOf t={t} ship={ship} shipMs={shipMs} ahead={ahead} IssueLink={IssueLink} atEnd={t >= end - DAY} st={st} playing={playing} />
    </section>
  );
}

// R13b moment 3: marks that appear while Play runs draw themselves in (a ring forms at a flagged release, the arc draws
// forward to the incident); marks already there on load or while dragging just are. Decided once, at mount.
function WarnRing({ live, playing }) {
  const [born] = useState(playing);
  return <circle r="11" className={`fb-warn-ring${live ? ' live' : ''}${born ? ' born' : ''}`} />;
}
function CauseArc({ d, warned, playing }) {
  const [born] = useState(playing);
  return <path d={d} pathLength={warned ? 100 : undefined} className={`fb-arc ${warned ? 'fb-arc-warned' : 'fb-arc-missed'}${born ? ' born' : ''}`} />;
}
/** The running count: the new number rolls in while Play runs. */
function RollNum({ n, roll }) {
  const ref = useRef(null);
  const was = useRef(n);
  useLayoutEffect(() => {
    if (roll && was.current !== n) rollIn(ref.current);
    was.current = n;
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  return <strong ref={ref} className="fb-roll">{n}</strong>;
}

/**
 * A decision record under its release: neutral until the outcome is known at the cursor (a bite only shows once the
 * incident has happened), then red for bit back, amber for an incident nearby, green for held up.
 */
const LegendRec = ({ kind }) => (
  <svg className={`lg-rec fb-rec-${kind}`} viewBox="-6 -6 12 12">
    <rect x="-5" y="-5" width="10" height="10" rx="2" />
    {kind === 'bit' && <path d="M-2.5,-2.5 L2.5,2.5 M2.5,-2.5 L-2.5,2.5" />}
  </svg>
);
function RecordMark({ r, shipMs, t }) {
  const k = r.stamp.kind;
  const incMs = r.stamp.incident ? shipMs + r.stamp.incident.daysAfter * DAY : null;
  const known = k === 'bit' || k === 'nearby' ? incMs !== null && incMs <= t : k === 'held' ? t >= shipMs + 30 * DAY : false;
  return (
    <g className={`fb-rec fb-rec-${known ? k : 'open'}`} transform="translate(0,22)">
      <rect x="-5" y="-5" width="10" height="10" rx="2" />
      {known && k === 'bit' && <path d="M-2.5,-2.5 L2.5,2.5 M2.5,-2.5 L-2.5,2.5" />}
    </g>
  );
}

const MAP_MAX = 8; // per ring, same cap as the stored snapshot

/**
 * R11: the as-of map plus the rest of the area's knowledge: items known by `t` lit, items learned after `t` greyed.
 * Snapshot items stay first (they are what the verdict was built from).
 */
export function mapAt(snapMap, st) {
  const add = (base, extra, idOf) => {
    const seen = new Set(base.map(idOf));
    return [...base, ...extra.filter((x) => !seen.has(idOf(x)) && seen.add(idOf(x)))].slice(0, MAP_MAX);
  };
  const laterOf = (xs) => xs.map((x) => ({ ...x, later: true }));
  return {
    ...snapMap,
    incidents: add(snapMap.incidents, [...st.knownThen.incidents, ...laterOf(st.learnedLater.incidents)], (i) => i.key),
    pages: add(snapMap.pages, [...st.knownThen.pages, ...laterOf(st.learnedLater.pages)], (p) => String(p.id)),
  };
}

/** Lesson text as the page read on the cursor day (Confluence page versions), once the cursor rests. */
function usePagesAt(day, pageIds, active) {
  const [cache, setCache] = useState({});
  const key = `${day}|${pageIds.join(',')}`;
  useEffect(() => {
    if (!active || !pageIds.length || cache[key]) return undefined;
    const id = setTimeout(() => {
      call('pageTextAt', { pageIds, at: `${day}T23:59:59.999Z` })
        .then((r) => setCache((c) => ({ ...c, [key]: r })))
        .catch(() => setCache((c) => ({ ...c, [key]: {} }))); // unknown → every quote says "text as of today"
    }, 500);
    return () => clearTimeout(id);
  }, [key, active]); // eslint-disable-line react-hooks/exhaustive-deps
  return cache[key] ?? null;
}

/**
 * The signature moment: the cursor sits on a release that later caused an incident Flashback would have caught. Say it
 * in one big line — how many days before, the exact warning, and that it shipped anyway — instead of leaving the judge
 * to assemble it from the verdict chip and the findings list.
 */
const calloutFor = (t, ahead, findings) => (findings?.length ? ahead.find((i) => i.caught && Date.parse(i.at) > t) ?? null : null);

function WarnedCallout({ t, ship, ahead, findings, IssueLink }) {
  const inc = calloutFor(t, ahead, findings);
  if (!inc) return null;
  const f = findings.find((x) => x.quotes?.length) ?? findings[0];
  const n = days(Date.parse(ship.at), Date.parse(inc.at));
  return (
    <div className="fb-callout" role="note">
      <p className="fb-callout-k">
        {n < 1 ? 'The same day as' : `${n} day${n === 1 ? '' : 's'} before`} <IssueLink k={inc.key} />, Flashback would have warned:
      </p>
      <p className="fb-callout-q">“{f.quotes?.[0] ?? f.title}”</p>
      <p className="small fb-callout-foot">
        {ship.key} shipped anyway. {n >= 1 ? `${n} day${n === 1 ? '' : 's'} later` : 'Later that day'}: {inc.summary}.
      </p>
    </div>
  );
}

function QuoteAt({ quote, lessons, pagesAt }) {
  const lesson = lessons.find((l) => l.text === quote);
  const todayLines = lesson?.pageId ? lessons.filter((l) => l.pageId === lesson.pageId).map((l) => l.text) : [];
  const q = pagesAt ? quoteAt(quote, todayLines, lesson?.pageId ? pagesAt[lesson.pageId] : undefined) : null;
  return (
    <span className="fb-quote">
      “{q?.text ?? quote}”
      {q?.asOfToday && <span className="fb-quote-note"> text as of today</span>}
      {q?.changed && <span className="fb-quote-note"> as the page read then (v{q.version}, {fmtShort(Date.parse(q.since))})</span>}
      {q?.missing && <span className="fb-quote-note"> added to the page after v{q.version}; text as of today</span>}
    </span>
  );
}

function AsOf({ t, ship, shipMs, ahead, IssueLink, atEnd, st, playing }) {
  const snap = ship?.snapshot;
  const result = useMemo(
    () => (snap?.map?.area ? { issue: { key: ship.key, summary: ship.summary }, map: mapAt(snap.map, st), findings: snap.findings.map((f) => ({ ...f, acknowledged: null })) } : null),
    [ship?.key, snap, st.known.then], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const lessons = useMemo(() => [...st.knownThen.lessons, ...st.learnedLater.lessons].filter((l) => l.text), [ship?.key, st.known.then]); // eslint-disable-line react-hooks/exhaustive-deps
  const quoted = new Set((snap?.findings ?? []).slice(0, 3).map((f) => f.quotes?.[0]).filter(Boolean));
  const pageIds = [...new Set(lessons.filter((l) => quoted.has(l.text) && l.pageId).map((l) => String(l.pageId)))].sort();
  const day = new Date(t).toISOString().slice(0, 10);
  const pagesAt = usePagesAt(day, pageIds, !playing && !atEnd);
  const laterLessons = st.learnedLater.lessons.filter((l) => l.text);
  const [selected, setSelected] = useState(null);
  const [lit, setLit] = useState(null);
  useEffect(() => setSelected(null), [ship?.key]);

  if (atEnd) {
    return (
      <div className="fb-asof fb-today">
        <p>
          <strong>Today.</strong> Replayed on this history, Flashback would have warned before <strong>{st.caught} of {st.causedTotal}</strong> incidents that a release caused.
          {st.uncaused.length > 0 && ` ${st.uncaused.join(' and ')} had no causing release in this project, so ${st.uncaused.length === 1 ? 'it is' : 'they are'} not counted.`}
          {' '}Drag back to any day to see what was known then.
        </p>
      </div>
    );
  }
  if (!ship) return <div className="fb-asof"><p className="muted">{fmt(t)}: nothing had shipped yet in this window.</p></div>;

  // Incidents this release caused that have already happened at `t` (others in the area aren't its story).
  const happened = ahead.filter((i) => Date.parse(i.at) <= t);
  return (
    <div className="fb-asof">
      <div className="fb-asof-text">
        <p className="small muted fb-asof-date">
          As of {fmt(t)}
          {st.known.now > 0 && (
            <span className="fb-known" title="Incidents, postmortems and runbooks about this area: what existed on this date, and what exists today">
              Flashback knew <strong>{st.known.then}</strong> things about {ship.area} that day · <strong>{st.known.now}</strong> today
            </span>
          )}
        </p>
        <WarnedCallout t={t} ship={ship} ahead={ahead} findings={snap?.findings ?? []} IssueLink={IssueLink} />
        <p className="fb-asof-ship">
          <IssueLink k={ship.key} /> {ship.summary}
          <span className="small muted block">shipped {fmt(shipMs)} · {ship.area}{ship.source === 'reconstructed' ? ' · verdict reconstructed from what was known that day' : ' · verdict recorded at release'}</span>
        </p>
        <p className="fb-said">
          Flashback would have said <span className={`verdict verdict-compact verdict-${ship.verdict}`}>{VERDICT[ship.verdict]}</span>
        </p>
        {snap?.findings?.length ? (
          <ul className="fb-findings">
            {snap.findings.slice(0, 3).map((f) => (
              <li key={f.id} tabIndex={0} aria-label={`${f.level === 'must' ? 'Blocker' : 'Review'}: ${f.title}. Highlights its evidence on the map.`} className={`fb-finding fb-finding-${f.level}`} onMouseEnter={() => setLit(f.evidence.map((e) => e.key))} onMouseLeave={() => setLit(null)} onFocus={() => setLit(f.evidence.map((e) => e.key))} onBlur={() => setLit(null)}>
                <span className={`fb-level fb-level-${f.level}`}>{f.level === 'must' ? 'Blocker' : 'Review'}</span>
                <strong>{f.title}</strong>
                {f.quotes?.[0] && <QuoteAt quote={f.quotes[0]} lessons={lessons} pagesAt={pagesAt} />}
              </li>
            ))}
          </ul>
        ) : (
          <p className="small muted">Nothing in the team's history pointed at this change.</p>
        )}
        {laterLessons.length > 0 && (
          <div className="fb-later">
            <p className="small muted">Learned later, not known on {fmtShort(t)}:</p>
            <ul>
              {laterLessons.slice(0, 3).map((l) => (
                <li key={`${l.incidentKey}|${l.text}`} className="small">
                  “{parseLessonLine(l.text).text}” <span className="muted">{l.incidentKey} · {fmtShort(Date.parse(l.at))}</span>
                </li>
              ))}
            </ul>
            {laterLessons.length > 3 && <p className="small muted">+{laterLessons.length - 3} more</p>}
          </div>
        )}
        {/* the incident the callout already tells is not repeated here */}
        {ahead.filter((i) => Date.parse(i.at) > t && i.key !== calloutFor(t, ahead, snap?.findings)?.key).map((i) => (
          <p key={i.key} className={`fb-ahead ${i.caught ? 'warned' : 'missed'}`}>
            {i.caught ? '⚠ ' : ''}<strong>{laterText(days(t, Date.parse(i.at)))}:</strong> <IssueLink k={i.key} /> {i.summary}
          </p>
        ))}
        {happened.map((fresh) => (
          <p key={fresh.key} className={`fb-ahead happened ${fresh.caught ? 'warned' : 'missed'}`}>
            <IssueLink k={fresh.key} /> {fresh.summary}
            <span className="small block">
              {fresh.caught ? `Flashback's warning came ${daysWarned(fresh) === 1 ? '1 day' : `${daysWarned(fresh)} days`} earlier.` : 'No warning: nothing in the history pointed at it.'}
            </span>
          </p>
        ))}
      </div>
      {result && (
        <div className="fb-asof-map">
          <BlastMap
            compact
            key={ship.key}
            result={result}
            filter="all"
            onFilter={() => {}}
            counts={filterCounts(result.findings)}
            selected={selected}
            onSelect={(id) => setSelected(id)}
            lit={lit}
            onHoverNode={() => {}}
          />
        </div>
      )}
    </div>
  );
}
