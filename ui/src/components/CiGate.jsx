import React, { useEffect, useState } from 'react';
import { call } from '../api.js';

// R30: turn on the CI gate for Bitbucket Pipelines or GitHub Actions. The token is shown once; only its hash is kept.
const PIPE = `- step:
    name: Flashback lesson check
    script:
      - curl -sSfo flashback-check.sh https://raw.githubusercontent.com/te-tee/Flashback/main/ci/flashback-check.sh
      - sh flashback-check.sh`;

export default function CiGate() {
  const [status, setStatus] = useState(null);
  const [projects, setProjects] = useState('');
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const load = () => call('ciStatus').then(setStatus, (e) => setError(e.message));
  useEffect(() => void load(), []);
  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      setCreated(await call('ciCreateToken', { projects }));
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const revoke = async () => {
    setBusy(true);
    try {
      await call('ciRevoke');
      setCreated(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="card">
      <h3 className="section-title">CI gate: Bitbucket Pipelines and GitHub Actions</h3>
      <p className="muted small">
        Your pipeline sends the branch's diff. A build fails only when the diff breaks a lesson the team wrote after an incident (for example
        <code> seat_hold_minutes: 3</code> against <code>guard: seat_hold_minutes &gt;= 5</code>), with the lesson shown on the line in the pull request.
        The app makes no outside call: the pipeline calls in.
      </p>
      {error && <p className="small st-text-must" role="alert">{error}</p>}
      {status && (
        <p className="small">
          {status.on ? (
            <>
              <strong>On</strong> since {String(status.createdAt ?? '').slice(0, 10)}
              {status.projects?.length ? ` for ${status.projects.join(', ')}` : ' for all projects'}.{' '}
              <button className="link small" disabled={busy} onClick={revoke}>Turn off</button>
            </>
          ) : (
            <strong>Off</strong>
          )}
        </p>
      )}
      {created ? (
        <div className="ci-created">
          <p className="small"><strong>Copy these now.</strong> The token is not shown again. Store both as secured variables in the repository.</p>
          <label className="small">FLASHBACK_URL<input readOnly value={created.url} onFocus={(e) => e.target.select()} /></label>
          <label className="small">FLASHBACK_TOKEN<input readOnly value={created.token} onFocus={(e) => e.target.select()} /></label>
          <p className="small muted">Then add this step to <code>bitbucket-pipelines.yml</code> (GitHub: see <code>ci/github/flashback.yml</code> in the Flashback repo):</p>
          <pre className="small">{PIPE}</pre>
        </div>
      ) : (
        <div className="row small">
          <label>
            Limit to projects (optional){' '}
            <input value={projects} placeholder="TIX, PAY" onChange={(e) => setProjects(e.target.value)} />
          </label>{' '}
          <button className="btn btn-primary" disabled={busy} onClick={create}>{status?.on ? 'Replace token' : 'Turn on and create token'}</button>
        </div>
      )}
    </section>
  );
}
