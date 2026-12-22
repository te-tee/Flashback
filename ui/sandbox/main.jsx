import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Panel from '../src/views/Panel.jsx';
import Radar from '../src/views/Radar.jsx';
import PullRequest from './PullRequest.jsx';
import { Rovo, Agent } from './Assistants.jsx';
import { MorePlaces, STEPS, Tour } from './tour.jsx';
import FaultLines from '../src/components/FaultLines.jsx';
import { AirflowStory, GitLabStory } from '../src/components/TrueStories.jsx';
import { A11yCheck, A11yProgress } from './A11yCheck.jsx';
import Dashboard from './Dashboard.jsx';
import { session } from './session.js';
import '../src/styles.css';
import './sandbox.css';
import { lozengeFromRecord } from '../../src/engine/glance.js';

// Judge sandbox shell: a minimal Jira-like frame around the app's real components (issue panel, Release Radar).
// Routes live in the hash (#/browse/TIX-61, #/radar) so links can be shared and the back button works.

const TAGLINE = 'Flashback remembers every risk you accepted, and tells you when it bites.';
const REPO = 'https://github.com/te-tee/Flashback';
// shaped like a Forge localId so the panel's "Release Radar" link resolves (session.go maps it to #/radar)
const SANDBOX_LOCAL_ID = 'ari:cloud:ecosystem::extension/00000000-0000-0000-0000-000000000000/00000000-0000-0000-0000-000000000000/static/sandbox';

function parse(hash) {
  const m = hash.match(/^#\/browse\/([A-Z][A-Z0-9]*-\d+)$/);
  if (m && session.has(m[1])) return { view: 'issue', key: m[1] };
  if (hash === '#/radar') return { view: 'radar' };
  if (hash === '#/a11y' || hash === '#/admin') return { view: 'a11y' };
  if (hash === '#/radar/code') return { view: 'radar', initial: { tab: 'accuracy', data: 'code' } };
  if (hash === '#/radar/gitlab') return { view: 'radar', initial: { tab: 'accuracy', data: 'gitlab' } };
  if (hash === '#/dashboard') return { view: 'dashboard' };
  if (hash === '#/pr') return { view: 'pr' };
  if (hash === '#/rovo') return { view: 'rovo' };
  if (hash === '#/finish') return { view: 'finish' };
  if (hash === '#/agent') return { view: 'agent' };
  if (hash === '#/bite') return session.bite() ? { view: 'issue', key: session.bite().key } : { view: 'bite' };
  if (hash === '' || hash === '#' || hash === '#/' || hash === '#/welcome') return { view: 'welcome' };
  return { view: 'issue', key: 'TIX-61' };
}

function useRoute() {
  const [route, setRoute] = useState(() => parse(window.location.hash));
  useEffect(() => {
    const on = () => setRoute(parse(window.location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

function Issue({ k, route, tour }) {
  const [, rerender] = useState(0);
  useEffect(() => session.onChange(() => rerender((n) => n + 1)), []);
  const i = session.issue(k);
  session.setIssue(k);
  const incident = i.labels.includes('incident');
  const [desc] = i.description.split('\n\n— Synthetic');
  return (
    <div className="sb-issue">
      <article className="sb-issue-main">
        <p className="sb-crumb small">
          {incident ? 'Stagedoor Incidents' : i.changeRequest ? 'Stagedoor Service Desk · Normal change' : 'Stagedoor Ticketing'} <span aria-hidden="true">/</span> {k}
        </p>
        <h1 className="sb-h1">{i.summary}</h1>
        <p className="sb-meta">
          <span className={`sb-status ${i.done ? 'done' : 'progress'}`}>{i.done ? 'Done' : 'In Progress'}</span>
          {i.area && <span className="small muted">Component: {i.area}</span>}
          {i.priority && <span className="small muted">Priority: {i.priority}</span>}
          {/* R19: the collapsed glance's lozenge, from the same indexed verdict Jira shows (and JQL searches) */}
          {lozengeFromRecord(i.verdictProp) && (
            <span className={`sb-lozenge sb-lozenge-${i.verdictProp.verdict}`} title={`Flashback verdict, searchable in any filter: flashbackVerdict = ${i.verdictProp.verdict}`}>
              Flashback: {lozengeFromRecord(i.verdictProp).value.label}
            </span>
          )}
        </p>
        <h2 className="sb-h2">Description</h2>
        <p className="sb-desc">{desc}</p>
        <p className="small muted">Synthetic demo data.</p>
        {i.links.length > 0 && (
          <>
            <h2 className="sb-h2">Linked work items</h2>
            <ul className="sb-links">
              {i.links.map((l) => (
                <li key={l.key}>
                  <span className="small muted">{l.relation}</span> <a href={`#/browse/${l.key}`}>{l.key}</a> {session.issue(l.key)?.summary}
                </li>
              ))}
            </ul>
          </>
        )}
        {tour}
      </article>
      <aside className="sb-panel" aria-label="Flashback issue panel">
        <p className="sb-panel-title">Flashback</p>
        <Panel key={k} context={{ localId: SANDBOX_LOCAL_ID, sandbox: true, extension: { type: 'jira:issuePanel', issue: { key: k } } }} />
      </aside>
    </div>
  );
}

/** R14: before the incident exists, what jumping ahead to Friday will do. With the tour closed, the way on is here. */
function Bite({ tourOpen }) {
  const shipped = session.progress('TIX-61').released;
  return (
    <section className="sb-bite" aria-labelledby="sb-bite-h">
      <h1 id="sb-bite-h" className="sb-h1">Friday, the stadium on-sale</h1>
      <p className="sb-bite-lead muted">{shipped ? 'You shipped TIX-61. This is what comes next.' : 'What happens when you jump ahead'}</p>
      <ol className="sb-bite-steps">
        {!shipped && (
          <>
            <li><strong>TIX-61 gets its two fixes.</strong> <span className="muted">The seat hold goes back to 5 minutes, and the booking owner is added as a reviewer.</span></li>
            <li><strong>One risk is accepted, and its report is signed and sealed.</strong> <span className="muted">There is no time for the load test INC-17 asks for, so the plan reads: “Seat-map error rate alert fires, so switch the on-sale to the queue-only page and roll back the seat hold.”</span></li>
            <li><strong>TIX-61 ships.</strong> <span className="muted">The release, the verdict and the decision go into its signed record.</span></li>
          </>
        )}
        <li><strong>The on-sale goes wrong.</strong> <span className="muted">A new booking incident opens.</span></li>
        <li><strong>Flashback suggests the change behind it.</strong> <span className="muted">You confirm it with one click.</span></li>
        <li><strong>The seal opens.</strong> <span className="muted">What the signer expected, next to what happened, and one question: did the plan work?</span></li>
      </ol>
      {!tourOpen && <p className="sb-bite-go">{STEPS.find((st) => st.href === '#/bite').action()}</p>}
    </section>
  );
}

/** R40: the first screen a judge sees: what it does, two true stories, the three scenes, and the evidence. */
function Welcome({ onStart }) {
  return (
    <section className="sb-welcome" aria-labelledby="sb-welcome-h">
      <div className="sb-hero">
        <div className="sb-hero-text">
          <p className="sb-welcome-k">Codegeist 2026 · Apps for Software Teams · built on Atlassian Forge</p>
          <h1 id="sb-welcome-h" className="sb-welcome-h">Before you accept a risk, read the incident report you’d be writing.</h1>
          <p className="sb-welcome-sub">
            Flashback checks every change against what your team already learned, and blocks one that breaks a lesson. If you accept
            the risk that’s left, you sign that report and it’s sealed. If it ever happens, the seal opens on the incident.
          </p>
          <p className="sb-welcome-go">
            <a className="btn btn-primary btn-lg" href="#/browse/TIX-61" onClick={onStart}>See it in three scenes →</a>
            <a className="btn btn-subtle btn-lg" href="#/pr">Type your own code</a>
          </p>
          <p className="small muted sb-welcome-note">The app’s real engine and screens, on a fictional ticketing company. Nothing leaves your browser.</p>
        </div>
        <ol className="sb-scenes" aria-label="The three scenes">
          {STEPS.map((st, n) => (
            <li key={st.label}><span className="sb-step-n" aria-hidden="true">{n + 1}</span><span><strong>{st.label}</strong><span className="muted">{st.line}</span></span></li>
          ))}
        </ol>
      </div>
      <div>
        <p className="sb-band-h">It happens to good teams</p>
        <div className="stories"><GitLabStory /><AirflowStory /></div>
        <p className="small muted sb-band-note">Neither project uses Flashback or is affiliated with it. The first shows the problem, not something we claim to have stopped.</p>
      </div>
      <div className="sb-proof">
        <div className="sb-hero-viz">
          <FaultLines compact onExplore={() => { window.location.hash = '#/radar/gitlab'; }} />
          <p className="small muted sb-hero-cap">Every incident a change caused on GitLab.com in 2023 and 2024. Blue means that team had already written an incident review: about half, the same as for other incidents.</p>
        </div>
        <div className="sb-proof-text">
          <p className="sb-band-h">What we measured</p>
          <dl className="sb-facts">
            <div><dt>374 days</dt><dd>is how long a risky line stayed in the code before its own team fixed it: the middle of 26 later fixes in the replay below. <strong>One written lesson stops it on day one.</strong></dd></div>
            <div><dt>92%</dt><dd>of its stops were right when one lesson, written as a rule about code, was replayed over <strong>65,719 real commits</strong>.</dd></div>
            <div><dt>6 places</dt><dd><strong>run the same rules</strong>: the Jira panel, release gate, Bitbucket and GitHub pipelines, Rovo and Claude Code. A pipeline stops only for a broken lesson.</dd></div>
          </dl>
        </div>
      </div>
    </section>
  );
}

// The story, then one thing to try, then everything else behind "More".
const NAV = [
  { group: 'The story', items: [
    { href: '#/welcome', label: 'Start here', icon: '★', is: (r) => r.view === 'welcome' },
    { href: '#/browse/TIX-61', label: 'TIX-61 The change', icon: '◆', is: (r) => r.key === 'TIX-61' && r.view === 'issue' },
    { href: '#/bite', label: 'Friday’s incident', icon: '▲', is: (r) => r.view === 'bite' || (!!r.key && r.key === session.bite()?.key) },
  ] },
  { group: 'Try it yourself', items: [
    { href: '#/pr', label: 'Type your own code', icon: '✎', is: (r) => r.view === 'pr' },
    { href: '#/radar', label: 'Release sign-off', icon: '◎', is: (r) => r.view === 'radar' },
  ] },
  { group: 'More', fold: true, items: [
    { href: '#/agent', label: 'Claude Code pre-push', icon: '›_', is: (r) => r.view === 'agent' },
    { href: '#/rovo', label: 'Ask Rovo', icon: '✦', is: (r) => r.view === 'rovo' },
    { href: '#/browse/CHG-12', label: 'CHG-12 Change request', icon: '⇄', is: (r) => r.key === 'CHG-12' },
    { href: '#/dashboard', label: 'Dashboard gadget', icon: '▦', is: (r) => r.view === 'dashboard' },
    { href: '#/browse/INC-21', label: 'INC-21 Write a lesson', icon: '▲', is: (r) => r.key === 'INC-21' },
    { href: '#/browse/INC-19', label: 'INC-19 Its lessons', icon: '▲', is: (r) => r.key === 'INC-19' },
    { href: '#/browse/TIX-63', label: 'TIX-63 Already live', icon: '◆', is: (r) => r.key === 'TIX-63' },
    { href: '#/browse/TIX-62', label: 'TIX-62 Nothing to flag', icon: '◆', is: (r) => r.key === 'TIX-62' },
    { href: '#/a11y', label: 'Check accessibility', icon: '✓', is: (r) => r.view === 'a11y' },
  ] },
];

function Sidebar({ route }) {
  return (
    <nav className="sb-side" aria-label="Sandbox navigation">
      {NAV.map((g) => {
        const links = g.items.filter((it) => !it.href.startsWith('#/browse/') || session.has(it.href.split('/').pop())).map((it) => (
          <a key={it.href} href={it.href} aria-current={it.is(route) ? 'page' : undefined}>
            <span className="sb-side-ico" aria-hidden="true">{it.icon}</span>
            {it.label}
          </a>
        ));
        return g.fold ? (
          <details key={g.group} className="sb-side-group sb-side-more" open={g.items.some((it) => it.is(route)) || undefined}>
            <summary className="sb-side-h">{g.group}</summary>
            {links}
          </details>
        ) : (
          <div key={g.group} className="sb-side-group">
            <p className="sb-side-h">{g.group}</p>
            {links}
          </div>
        );
      })}
      <p className="sb-side-foot small">The app’s real engine and screens, on a fictional company. Nothing leaves your browser.</p>
    </nav>
  );
}

function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('fb-theme') ?? (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    } catch {
      return 'light';
    }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('fb-theme', theme);
    } catch {
      /* private mode */
    }
  }, [theme]);
  return [theme, setTheme];
}

function Shell() {
  const route = useRoute();
  const [gen, setGen] = useState(0);
  const [, rerender] = useState(0);
  const [tourOpen, setTourOpen] = useState(true);
  const [theme, setTheme] = useTheme();
  useEffect(() => session.onReset(() => setGen((g) => g + 1)), []);
  useEffect(() => session.onChange(() => rerender((n) => n + 1)), []);
  useEffect(() => {
    const titles = { welcome: 'Start here', radar: 'Release Radar', bite: 'It came back', finish: 'What else it does', pr: 'Type your own code', rovo: 'Ask Rovo', agent: 'Claude Code', a11y: 'Check accessibility', dashboard: 'Dashboard gadget' };
    document.title = `${titles[route.view] ?? route.key} · Flashback sandbox`;
    window.scrollTo(0, 0);
  }, [route]);
  const tour = <Tour route={route} open={tourOpen} setOpen={setTourOpen} docked={route.view !== 'issue'} />;
  const view =
    route.view === 'welcome' ? <Welcome onStart={() => setTourOpen(true)} /> :
    route.view === 'bite' ? <Bite tourOpen={tourOpen} /> :
    route.view === 'a11y' ? (
      <section aria-label="Sandbox checks" className="sb-admin">
        <h1 className="sb-h1">Check accessibility</h1>
        <p className="small muted">The sandbox checks its own screens with axe-core, in your browser. On an installed site, the admin page (Jira settings → Apps → Flashback) has <strong>Check this install</strong> instead: ten checks on the real site, one button.</p>
        <A11yCheck />
      </section>
    ) :
    route.view === 'radar' ? <section aria-label="Release Radar" className="sb-radar"><Radar key={route.initial?.data ?? 'radar'} initial={route.initial ?? { data: 'code' }} context={{ extension: { type: 'jira:projectPage', project: { key: 'TIX' } } }} /></section> :
    route.view === 'dashboard' ? <Dashboard /> :
    route.view === 'finish' ? <MorePlaces /> :
    route.view === 'pr' ? <PullRequest /> :
    route.view === 'rovo' ? <Rovo /> :
    route.view === 'agent' ? <Agent /> :
    <Issue key={route.key} k={route.key} route={route} tour={tour} />;
  return (
    <>
      <A11yProgress />
      <header className="sb-top">
        <a className="sb-brand" href="#/welcome">
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M10 5v5l3.5 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          Flashback <span className="sb-chip">Sandbox</span>
        </a>
        <span className="sb-tagline">{TAGLINE}</span>
        <span className="sb-top-actions">
          <button className="btn btn-subtle" onClick={() => setTourOpen((o) => !o)} aria-pressed={tourOpen}>Tour</button>
          <button className="btn btn-subtle" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>{theme === 'dark' ? 'Light' : 'Dark'}</button>
          <button className="btn btn-subtle" onClick={() => session.reset()}>Reset</button>
          <a className="btn btn-subtle" href={REPO}>GitHub</a>
        </span>
      </header>
      <div className="sb-frame">
        <Sidebar route={route} />
        <main className="sb-main" key={gen}>
          {route.view !== 'welcome' && (
            <p className="sb-note small">
              <strong className="sb-tagline-narrow">{TAGLINE} </strong>
              Stagedoor is a fictional ticketing company; all data is synthetic.
            </p>
          )}
          {!['issue', 'welcome'].includes(route.view) && tour}
          {view}
        </main>
      </div>
    </>
  );
}

createRoot(document.getElementById('root')).render(<Shell />);
