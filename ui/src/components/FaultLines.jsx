import { createScene } from './faultScene.js';
import React, { useEffect, useRef, useState } from 'react';
import data from '../proof/gitlab-quakes.json';

// R43 Fault lines: the GitLab.com study as a place you can walk around. The scene is plain Canvas 2D (no WebGL), so it
// draws in any browser; where a canvas can't be drawn the same numbers show as a list.

const FROM = Date.parse(`${data.from}T00:00:00Z`);
const monthOf = (d) => new Date(FROM + d * 864e5).toLocaleDateString(undefined, { month: 'short', year: 'numeric', timeZone: 'UTC' });
const nameOf = (s) => (s.id === 'needed' ? 'Service not named yet' : s.name);
const pct = (k, n) => (n ? `${Math.round((k / n) * 100)}%` : '–');
const TOP = data.services.slice(0, 8);

function reduced() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function FaultLinesList({ limit = 12 }) {
  return (
    <table className="fl-table">
      <caption className="small muted">The busiest services, by change-caused incidents in 2023–24</caption>
      <thead>
        <tr><th scope="col">Service</th><th scope="col">Incidents</th><th scope="col">Review on file first</th><th scope="col">Reviews</th></tr>
      </thead>
      <tbody>
        {data.services.slice(0, limit).map((s) => (
          <tr key={s.id}><th scope="row">{nameOf(s)}</th><td>{s.incidents}</td><td>{s.warned} ({pct(s.warned, s.incidents)})</td><td>{s.reviews}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

export default function FaultLines({ compact = false, autoPlay = true, onExplore = null }) {
  const host = useRef(null);
  const sceneRef = useRef(null);
  const labels = useRef({});
  const [failed, setFailed] = useState(false);
  const [state, setState] = useState({ day: 0, total: 0, warned: 0, reviews: 0 });
  const [playing, setPlaying] = useState(false);
  const [picked, setPicked] = useState(null);
  const done = state.day >= data.days;

  useEffect(() => {
    let alive = true;
    let raf = 0;
    const rm = reduced();
    // a static import: the scene is 8 KB, and a separate chunk left an empty box on a slow first load
    Promise.resolve()
      .then(() => {
        if (!alive || !host.current) return;
        const sc = createScene(host.current, data, {
          reducedMotion: rm,
          fill: compact ? 1.35 : 1,
          onPick: (p) => setPicked(p),
          onFrame: (s, on) => {
            setState(s);
            setPlaying(on);
          },
        });
        sceneRef.current = sc;
        if (rm) {
          sc.seek(data.days);
        } else if (autoPlay) {
          sc.play(0);
          setPlaying(true);
        }
        const tick = () => {
          raf = requestAnimationFrame(tick);
          // labels above their stacks; one that would overlap a label already placed waits its turn
          const placed = [];
          for (const s of TOP) {
            const el = labels.current[s.id];
            const at = sc.screenOf(s.id);
            if (!el) continue;
            const w = el.offsetWidth || 80;
            const box = at && { l: at.x - w / 2 - 4, r: at.x + w / 2 + 4, t: at.y - 22, b: at.y };
            const clash = box && placed.some((p) => box.l < p.r && box.r > p.l && box.t < p.b && box.b > p.t);
            if (!box || clash) el.style.opacity = '0';
            else {
              placed.push(box);
              el.style.opacity = '1';
              el.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, -100%)`;
            }
          }
        };
        if (!compact) tick();
      })
      .catch((e) => {
        console.warn('Fault lines could not start', e);
        if (alive) setFailed(String(e?.message ?? e).slice(0, 160));
      });
    // theme changes (the sandbox's toggle, or Atlassian's) repaint the scene
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(() => sceneRef.current?.retheme()) : null;
    mo?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-color-mode', 'data-theme', 'class'] });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      mo?.disconnect();
      try {
        sceneRef.current?.dispose();
      } catch {
        /* WebGL context already gone */
      }
      sceneRef.current = null;
    };
  }, [compact, autoPlay]);

  const toggle = () => {
    const sc = sceneRef.current;
    if (!sc) return;
    if (playing) {
      sc.pause();
      setPlaying(false);
    } else {
      sc.play(done ? 0 : null);
      setPlaying(true);
    }
  };
  const choose = (id) => sceneRef.current?.select(id);

  if (failed) {
    return (
      <div className="fl fl-failed">
        <p className="small muted" title={typeof failed === 'string' ? failed : undefined} data-reason={typeof failed === 'string' ? failed : undefined}>This browser can’t draw the 3D view, so here are the same numbers.</p>
        <FaultLinesList />
      </div>
    );
  }

  return (
    <figure className={`fl${compact ? ' fl-compact' : ''}`} aria-label="Fault lines: GitLab.com’s change-caused incidents of 2023 and 2024, replayed">
      <div className="fl-stage" ref={host}>
        {!compact &&
          TOP.map((s) => (
            <button key={s.id} ref={(el) => (labels.current[s.id] = el)} className={`fl-label${picked?.id === s.id ? ' is-on' : ''}`} onClick={() => choose(s.id)} tabIndex={-1}>
              {nameOf(s)}
            </button>
          ))}
        <div className="fl-hud" aria-live="polite">
          <p className="fl-when">{monthOf(Math.min(state.day, data.days))}</p>
          <p className="fl-count">
            <strong>{state.warned}</strong> of {state.total}
          </p>
          <p className="fl-what">change-caused incidents hit a service with an incident review already on file</p>
        </div>
        {picked && !compact && (
          <div className="fl-pick" role="status">
            <p className="fl-pick-name">{nameOf(picked)}</p>
            <p className="small">
              {picked.incidents} change-caused incident{picked.incidents === 1 ? '' : 's'} · {picked.warned} with a review already on file ({pct(picked.warned, picked.incidents)}) ·{' '}
              {picked.reviews} review{picked.reviews === 1 ? '' : 's'} written
            </p>
            <button className="link small" onClick={() => choose(null)}>Close</button>
          </div>
        )}
      </div>
      <div className="fl-bar">
        <button className="btn btn-primary" onClick={toggle} aria-pressed={playing}>{playing ? '❚❚ Pause' : done ? '↺ Replay' : '▶ Play'}</button>
        {!compact && (
          <input
            className="fl-slider"
            type="range"
            min="0"
            max={data.days}
            value={Math.min(state.day, data.days)}
            onChange={(e) => {
              sceneRef.current?.seek(Number(e.target.value));
              setPlaying(false);
            }}
            aria-label="Day"
            aria-valuetext={monthOf(state.day)}
          />
        )}
        <span className="fl-legend small">
          <span className="fl-key fl-key-warned" /> review on file <span className="fl-key fl-key-missed" /> none yet <span className="fl-key fl-key-beacon" /> review written
        </span>
        {compact && onExplore && (
          <button className="btn btn-subtle" onClick={onExplore}>Explore it →</button>
        )}
      </div>
      {!compact && (
        <figcaption className="small muted">
          Each plate is a GitLab.com service; each block an incident caused by a change. Drag to turn, scroll to zoom, select a plate for its numbers.{' '}
          <span className="fl-services">
            Busiest:{' '}
            {TOP.slice(0, 5).map((s, i) => (
              <React.Fragment key={s.id}>
                {i > 0 && ', '}
                <button className="link small" onClick={() => choose(s.id)}>{nameOf(s)}</button>
              </React.Fragment>
            ))}
            .
          </span>{' '}
          {data.source}
        </figcaption>
      )}
    </figure>
  );
}
