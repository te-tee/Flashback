import React, { useEffect, useState } from 'react';
import { router, view } from '@forge/bridge';
import { call } from '../api.js';
import { Verdict } from '../components/Verdict.jsx';
import { pathToGo } from '../../../src/engine/pathToGo.js';

// R50 Dashboard gadget: the release sign-off for one project, where leads already look (a Jira dashboard). Same
// engine and the same words as Release Radar's Sign-off tab: decision, what blocks it, the fewest steps to Go.
// Counts per change, never per person.

const WORD = { hold: 'Hold', 'go-with-risks': 'Go, with care', go: 'Go' };
const TONE = { hold: 'bad', 'go-with-risks': 'care', go: 'ok' };

export default function Gadget({ context }) {
  const ext = context?.extension ?? {};
  if (ext.entryPoint === 'edit') return <GadgetEdit config={ext.gadgetConfiguration ?? {}} />;
  return <GadgetView projectKey={ext.gadgetConfiguration?.projectKey ?? null} />;
}

function GadgetView({ projectKey }) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    if (!projectKey) return setState({});
    let live = true;
    call('radarSignoff', { projectKey })
      .then((data) => live && setState({ data }))
      .catch((e) => live && setState({ error: e.message }));
    return () => { live = false; };
  }, [projectKey]);

  if (!projectKey) return <div className="pc gadget small muted">Pick a project: open this gadget’s menu and choose Configure.</div>;
  if (state.loading) return <div className="pc gadget small muted">Checking every open change in {projectKey}…</div>;
  if (state.error) return <div className="pc gadget"><p className="notice error small">Couldn't check {projectKey}: {state.error}</p></div>;
  const v = state.data;
  const c = v.counts;
  const path = pathToGo(v);
  const pct = (x) => (c.changes ? `${(x / c.changes) * 100}%` : '0%');
  const show = v.changes.slice(0, 4);
  return (
    <div className="pc gadget">
      <section className={`gadget-decision signoff-${TONE[v.decision]}`} aria-label={`Release decision for ${projectKey}`}>
        <p className="gadget-word">{WORD[v.decision]}</p>
        <p className="small">{v.reason}</p>
      </section>
      <div className="gadget-bar" role="img" aria-label={`${c.blocked} blocked, ${c.care} ship with care, ${c.ready} ready, of ${c.changes} open changes`}>
        <span className="gb-blocked" style={{ width: pct(c.blocked) }} />
        <span className="gb-care" style={{ width: pct(c.care) }} />
        <span className="gb-ready" style={{ width: pct(c.ready) }} />
      </div>
      <p className="small muted gadget-counts">{c.changes} open changes · {c.blocked} blocked · {c.care} with care · {c.ready} ready · {v.risks.length} accepted risk{v.risks.length === 1 ? '' : 's'}</p>
      {path && <p className="small gadget-path">{path.sentence}</p>}
      <ul className="gadget-list">
        {show.map((x) => (
          <li key={x.key}>
            <Verdict verdict={x.verdict} compact />
            <button className="link small" onClick={() => router.open(`/browse/${x.key}`)}>{x.key}</button>
            <span className="small gadget-summary">{x.blockers[0] ?? x.summary}</span>
          </li>
        ))}
      </ul>
      {v.changes.length > show.length && <p className="small muted">And {v.changes.length - show.length} more on Release Radar → Sign-off in {projectKey}.</p>}
    </div>
  );
}

function GadgetEdit({ config }) {
  const [projects, setProjects] = useState(null);
  const [key, setKey] = useState(config.projectKey ?? '');
  const [error, setError] = useState(null);
  useEffect(() => {
    call('gadgetProjects').then(setProjects).catch((e) => setError(e.message));
  }, []);
  const save = async (e) => {
    e.preventDefault();
    if (!key) return;
    try {
      await view.submit({ projectKey: key });
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <form className="pc gadget gadget-edit" onSubmit={save}>
      <label className="small">
        Project to sign off
        <select value={key} onChange={(e) => setKey(e.target.value)} disabled={!projects}>
          <option value="">{projects ? 'Choose a project' : 'Loading projects…'}</option>
          {(projects ?? []).map((p) => (
            <option key={p.key} value={p.key}>{p.name} ({p.key})</option>
          ))}
        </select>
      </label>
      {error && <p className="notice error small">{error}</p>}
      <button className="btn btn-primary" type="submit" disabled={!key}>Save</button>
    </form>
  );
}
