import React, { useEffect, useState } from 'react';
import Gadget from '../src/views/Gadget.jsx';

// R50 in the sandbox: a Jira dashboard with the Flashback gadget, configured for TIX. Configure opens the gadget's own
// settings form (the same component Jira shows); Save comes back here through the sandbox bridge's view.submit.
export default function Dashboard() {
  const [config, setConfig] = useState({ projectKey: 'TIX' });
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    const on = (e) => { setConfig(e.detail); setEditing(false); };
    window.addEventListener('sb-gadget-submit', on);
    return () => window.removeEventListener('sb-gadget-submit', on);
  }, []);
  return (
    <section aria-label="Dashboard" className="sb-dashboard">
      <h1 className="sb-h1">Release dashboard</h1>
      <p className="small muted">Any Jira dashboard can add the Flashback gadget. It shows the same sign-off as Release Radar for one project, so leads see it where they already look.</p>
      <div className="sb-gadget-grid">
        <article className="sb-gadget" aria-label="Flashback release sign-off gadget">
          <header className="sb-gadget-head">
            <h2>Flashback release sign-off{config.projectKey && !editing ? `: ${config.projectKey}` : ''}</h2>
            <button className="btn btn-subtle" onClick={() => setEditing((x) => !x)}>{editing ? 'Cancel' : 'Configure'}</button>
          </header>
          <Gadget key={`${editing}-${config.projectKey}`} context={{ extension: { type: 'jira:dashboardGadget', entryPoint: editing ? 'edit' : undefined, gadgetConfiguration: config } }} />
        </article>
        <article className="sb-gadget sb-gadget-placeholder" aria-label="Another gadget">
          <header className="sb-gadget-head"><h2>Assigned to me</h2></header>
          <p className="small muted">Your other dashboard gadgets sit alongside it.</p>
        </article>
      </div>
    </section>
  );
}
