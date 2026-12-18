import React, { useEffect, useState } from 'react';
import { router } from '@forge/bridge';
import { call } from '../api.js';

// R19 cold start: recent incidents with no "is caused by" link, each with its most likely cause (same ranking as the
// incident panel: component match, then timing; badges never reorder it). One click links it, as you; Flashback then
// posts the change's decision record on the incident. Nothing is linked without that click.

export default function CauseSuggestions() {
  const [state, setState] = useState({ loading: true });
  const [linked, setLinked] = useState({});
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    call('causeSuggestions')
      .then((data) => setState({ data }))
      .catch((e) => setState({ error: e.message }));
  }, []);

  const link = async (s) => {
    setBusy(s.incident.key);
    try {
      await call('linkCause', { issueKey: s.incident.key, changeKey: s.suspect.key });
      setLinked((x) => ({ ...x, [s.incident.key]: s.suspect.key }));
    } catch (e) {
      setLinked((x) => ({ ...x, [s.incident.key]: { error: e.message } }));
    } finally {
      setBusy(null);
    }
  };
  const open = (key) => router.open(`/browse/${key}`);

  if (state.loading) return <section className="card"><h3 className="section-title">Link incidents to their causes</h3><p className="muted small">Looking for incidents with no cause link…</p></section>;
  if (state.error) return <section className="card"><h3 className="section-title">Link incidents to their causes</h3><div className="notice error small">{state.error}</div></section>;
  const d = state.data;
  if (!d.suggestions.length && !d.noSuspect.length) return null; // every recent incident is linked: nothing to do

  return (
    <section className="card">
      <h3 className="section-title">Link incidents to their causes</h3>
      <p className="muted small">
        {d.linked === 0
          ? `None of your ${d.checked} most recent resolved incidents is linked to the change that caused it, so Flashback can't show what was known before they shipped. Start here:`
          : `${d.unlinked} of your ${d.checked} most recent resolved incidents ${d.unlinked === 1 ? 'has' : 'have'} no cause link.${d.suggestions.length ? ' Likely causes, ranked by component and timing only:' : ''}`}
      </p>
      {d.suggestions.length > 0 && <ul className="cause-suggestions">
        {d.suggestions.map((s) => {
          const done = linked[s.incident.key];
          return (
            <li key={s.incident.key} className="small">
              <button className="link small" onClick={() => open(s.incident.key)}>{s.incident.key}</button>
              <span className="muted">{s.incident.summary}</span>
              <span>
                likely <button className="link small" onClick={() => open(s.suspect.key)}>{s.suspect.key}</button> {s.suspect.summary}
                <span className="muted"> · {s.suspect.reason}</span>
              </span>
              {typeof done === 'string' ? (
                <span className="fix-done" role="status">✓ Linked {done}</span>
              ) : (
                <button className="btn btn-subtle" disabled={busy === s.incident.key} onClick={() => link(s)}>
                  {busy === s.incident.key ? 'Linking…' : 'Link as cause'}
                </button>
              )}
              {done?.error && <span className="notice error small" role="alert">{done.error}</span>}
            </li>
          );
        })}
      </ul>}
      {d.noSuspect.length > 0 && (
        <p className="muted small">
          No likely cause for {d.noSuspect.map((i) => i.key).join(', ')}: nothing shipped in their area shortly before. Link them by hand if you know the change.
        </p>
      )}
    </section>
  );
}
