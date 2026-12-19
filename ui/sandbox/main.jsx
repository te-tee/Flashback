import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Panel from '../src/views/Panel.jsx';
import Radar from '../src/views/Radar.jsx';
import PullRequest from './PullRequest.jsx';
import { Rovo, Agent } from './Assistants.jsx';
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

const STEPS = [
  {
    href: '#/browse/TIX-61',
    label: 'The change',
    sub: 'TIX-61',
    is: (r) => r.view === 'issue' && r.key === 'TIX-61',
    // the card follows the change: blocked → ship with care → released (the finale is the signed release, not "all green":
    // review items are meant to be fixed or accepted by a person, not cleared for the demo)
    todo: (p) =>
      p.released
        ? 'Released. The verdict, both fixes and your accepted risk are in TIX-61’s signed ledger: if this change ever causes an incident, the incident will show exactly who accepted what. Next: let it bite.'
        : p.verdict === 'blocked'
          ? 'TIX-61 sets the seat hold to 3 minutes. After INC-19 the team wrote that it must stay at 5 or more, so Flashback blocks it. Click “Set seat_hold_minutes to 5”, then “Add Robin Ito (demo) as reviewer”, and watch the verdict change.'
          : p.accepted === 0 && p.verdict !== 'ready'
            ? 'No blocker left: Ship with care. Friday’s on-sale won’t wait for a load test, so on “INC-17 already taught us something about booking” click “Accept risk…” and write your plan. It becomes a signed decision record with your name.'
            : 'Now press “Mark as released…” at the bottom of the panel. Flashback records the verdict and every decision in the ledger.',
    done: (p) => p.released,
  },
  {
    // R30: the same lesson in the code review. The pipeline runs the real CI gate engine on the diff.
    href: '#/pr',
    label: 'Pull request',
    sub: 'the lesson in Bitbucket',
    is: (r) => r.view === 'pr',
    todo: () =>
      session.prFixed()
        ? 'Green. The lesson travelled from a postmortem in Confluence to a line in a pull request, and nobody had to remember it. Next: ship it and fast-forward to Friday.'
        : 'The Jira ticket can say 5, but the code says 3. The pipeline’s Flashback check fails on line 3 with the INC-19 lesson attached. Change the value to 5 or more and push again.',
    done: () => session.prFixed(),
  },
  {
    // R14 the bite scene: the on-sale after you shipped goes wrong (simulated); the incident suggests its likely causes
    href: '#/bite',
    label: 'It bites',
    sub: 'Friday’s on-sale',
    is: (r) => r.view === 'bite' || (r.view === 'issue' && r.key === session.bite()?.key),
    todo: () =>
      !session.bite()
        ? session.progress('TIX-61').released
          ? 'You shipped TIX-61 with a risk accepted. Fast-forward to Friday’s stadium on-sale. This is a simulation, labelled as one: Flashback never predicts incidents.'
          : 'TIX-61 isn’t shipped yet. Go back and ship it yourself, or fast-forward: Flashback applies both fixes, accepts the INC-17 load-test lesson with a plan, and releases it, exactly as a teammate would.'
        : session.bite().linked
        ? 'That’s the record arriving when it matters: who accepted which risk, the plan they signed, and the one-click fix that was on the table. The Outcomes tab now stamps your accepted risk Bit back.'
        : 'Friday’s stadium on-sale went wrong (simulated). Flashback suggests the changes that most likely caused it, ranked only by component and timing, never by who accepted what. Link TIX-61 as the cause.',
    done: () => !!session.bite()?.linked,
    // the step's own button, instead of "Next", while the incident doesn't exist yet
    action: () =>
      session.bite() ? null : session.progress('TIX-61').released ? (
        <button className="btn btn-primary sb-next" onClick={() => (window.location.hash = `#/browse/${session.simulate()}`)}>Simulate Friday’s on-sale →</button>
      ) : (
        <span className="sb-actions">
          <button className="btn btn-primary sb-next" onClick={() => { session.fastForward('TIX-61'); window.location.hash = `#/browse/${session.simulate()}`; }}>Fast-forward to Friday’s on-sale →</button>
          <a className="btn btn-subtle sb-next" href="#/browse/TIX-61">Ship it myself</a>
        </span>
      ),
  },
  {
    href: '#/browse/INC-21',
    label: 'Write a lesson',
    sub: 'INC-21',
    is: (r) => r.view === 'issue' && r.key === 'INC-21',
    todo: 'INC-21 was resolved last week, but nobody wrote down what it taught. Click “Write the lessons”, type one (or click “Try an example”), review the dry run and save. Every later change in booking is now checked against it.',
    done: () => session.progress('TIX-61').freshLesson,
  },
  {
    href: '#/radar',
    label: 'Release Radar',
    sub: 'replay the history',
    is: (r) => r.view === 'radar',
    todo: 'The proof, on your own history: press Play. A ring means Flashback would have flagged the release; a blue arc means the warning came before the incident. Then open Outcomes: every accepted risk, and whether it bit back.',
  },
];

function parse(hash) {
  const m = hash.match(/^#\/browse\/([A-Z][A-Z0-9]*-\d+)$/);
  if (m && session.has(m[1])) return { view: 'issue', key: m[1] };
  if (hash === '#/radar') return { view: 'radar' };
  if (hash === '#/pr') return { view: 'pr' };
  if (hash === '#/rovo') return { view: 'rovo' };
  if (hash === '#/agent') return { view: 'agent' };
  if (hash === '#/bite') return session.bite() ? { view: 'issue', key: session.bite().key } : { view: 'bite' };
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

function Issue({ k, route }) {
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
          {incident ? 'Stagedoor Incidents' : 'Stagedoor Ticketing'} <span aria-hidden="true">/</span> {k}
        </p>
        <h1 className="sb-h1">{i.summary}</h1>
        <p className="sb-meta">
          <span className={`sb-status ${i.done ? 'done' : 'progress'}`}>{i.done ? 'Done' : 'In Progress'}</span>
          <span className="small muted">Component: {i.area}</span>
          {i.priority && <span className="small muted">Priority: {i.priority}</span>}
          {/* R19: the collapsed glance's lozenge, from the same indexed verdict Jira shows (and JQL searches) */}
          {lozengeFromRecord(i.verdictProp) && (
            <span className={`sb-lozenge sb-lozenge-${i.verdictProp.verdict}`} title="Flashback verdict (searchable: flashbackVerdict = blocked)">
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
      </article>
      <aside className="sb-panel" aria-label="Flashback issue panel">
        <p className="sb-panel-title">Flashback</p>
        <Panel key={k} context={{ localId: SANDBOX_LOCAL_ID, sandbox: true, extension: { type: 'jira:issuePanel', issue: { key: k } } }} />
      </aside>
    </div>
  );
}

function StepCard({ route }) {
  const i = STEPS.findIndex((st) => st.is(route));
  if (i < 0) {
    return (
      <div className="sb-step">
        <p className="sb-step-k small">Exploring</p>
        <p className="sb-step-todo">Every issue key is a link. When you are done looking around, pick up the tour again.</p>
        <a className="btn btn-primary sb-next" href={STEPS[0].href}>Back to step 1: {STEPS[0].sub} →</a>
      </div>
    );
  }
  const next = STEPS[i + 1];
  const p = route.view === 'issue' ? session.progress(route.key) : null;
  const todo = typeof STEPS[i].todo === 'function' ? STEPS[i].todo(p) : STEPS[i].todo;
  const done = STEPS[i].done?.(p);
  // after the last step: once a lesson is saved, the tour ends on TIX-61 with what to do next
  if (route.key === 'TIX-61' && p?.freshLesson) return <Finale />;
  return (
    <div className={`sb-step${done ? ' is-done' : ''}`}>
      <p className="sb-step-k small">Step {i + 1} of {STEPS.length} · {STEPS[i].label}{done ? ' · done ✓' : ''}</p>
      <p className="sb-step-todo">{todo}</p>
      {STEPS[i].action?.() ?? (next ? (
        <a className={`btn ${done || i > 0 ? 'btn-primary' : 'btn-subtle'} sb-next`} href={next.href}>Next: {next.label} →</a>
      ) : session.progress('TIX-61').freshLesson ? (
        <a className="btn btn-primary sb-next" href={STEPS[0].href}>Back to TIX-61 to see your lesson →</a>
      ) : null)}
    </div>
  );
}

/** R14: before the incident exists: just the step card (it holds the one button). */
function Bite({ route }) {
  return (
    <section className="sb-bite" aria-label="It bites">
      <StepCard route={route} />
    </section>
  );
}

/** End of the tour: the loop closed. Say what the judge just saw and where to go next. */
function Finale() {
  return (
    <div className="sb-step is-done sb-finale">
      <p className="sb-step-k small">Tour complete ✓</p>
      <p className="sb-step-todo">
        Your lesson is now on TIX-61, marked <strong>New lesson</strong>. That’s the loop: a change ships, an incident happens, the team writes the lesson once,
        and every later change in that area is checked against it.
      </p>
      <p className="sb-finale-links">
        <a className="btn btn-primary" href={REPO}>Source on GitHub</a>
        <a className="btn btn-subtle" href="#/radar">Explore Release Radar</a>
        <button className="btn btn-subtle" onClick={() => { session.reset(); window.location.hash = '#/browse/TIX-61'; }}>Start over</button>
      </p>
    </div>
  );
}

function Steps({ route }) {
  return (
    <ol className="sb-tour-steps" aria-label="Tour steps">
      {STEPS.map((st, n) => {
        const p = st.href.startsWith('#/browse/') ? session.progress(st.href.split('/').pop()) : null;
        const done = st.done?.(p);
        return (
          <li key={st.href}>
            <a href={st.href} aria-current={st.is(route) ? 'step' : undefined} className={done ? 'is-done' : undefined} title={`${st.label}: ${st.sub}`}>
              <span className="sb-step-n" aria-hidden="true">{done ? '✓' : n + 1}</span>
              <span className="sb-step-label">{st.label}</span>
            </a>
          </li>
        );
      })}
    </ol>
  );
}

/** The tour floats over the page (as a guided tour does in a product), so every view keeps its real layout. */
function Tour({ route, open, setOpen }) {
  if (!open) {
    return (
      <button className="sb-tour-fab btn btn-primary" onClick={() => setOpen(true)}>
        Show the tour
      </button>
    );
  }
  return (
    <aside className="sb-tour" aria-label="Guided tour">
      <div className="sb-tour-head">
        <Steps route={route} />
        <button className="sb-tour-x" aria-label="Hide the tour" onClick={() => setOpen(false)}>×</button>
      </div>
      <StepCard route={route} />
    </aside>
  );
}

const NAV = [
  { group: 'Stagedoor Ticketing', items: [
    { href: '#/browse/TIX-61', label: 'TIX-61 Shorten seat hold', icon: '◆', is: (r) => r.key === 'TIX-61' && r.view === 'issue' },
    { href: '#/browse/TIX-63', label: 'TIX-63 Gate number on tickets', icon: '◆', is: (r) => r.key === 'TIX-63' },
    { href: '#/browse/TIX-62', label: 'TIX-62 Button text', icon: '◆', is: (r) => r.key === 'TIX-62' },
    { href: '#/radar', label: 'Release Radar', icon: '◎', is: (r) => r.view === 'radar' },
  ] },
  { group: 'Stagedoor Incidents', items: [
    { href: '#/browse/INC-21', label: 'INC-21 Emails delayed', icon: '▲', is: (r) => r.key === 'INC-21' },
    { href: '#/browse/INC-19', label: 'INC-19 Same seat sold twice', icon: '▲', is: (r) => r.key === 'INC-19' },
  ] },
  { group: 'Code and agents', items: [
    { href: '#/pr', label: 'Pull request #42', icon: '⑂', is: (r) => r.view === 'pr' },
    { href: '#/rovo', label: 'Ask Rovo', icon: '✦', is: (r) => r.view === 'rovo' },
    { href: '#/agent', label: 'Claude Code pre-push', icon: '›_', is: (r) => r.view === 'agent' },
  ] },
];

function Sidebar({ route }) {
  return (
    <nav className="sb-side" aria-label="Sandbox navigation">
      {NAV.map((g) => (
        <div key={g.group} className="sb-side-group">
          <p className="sb-side-h">{g.group}</p>
          {g.items.filter((it) => !it.href.startsWith('#/browse/') || session.has(it.href.split('/').pop())).map((it) => (
            <a key={it.href} href={it.href} aria-current={it.is(route) ? 'page' : undefined}>
              <span className="sb-side-ico" aria-hidden="true">{it.icon}</span>
              {it.label}
            </a>
          ))}
        </div>
      ))}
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
    const titles = { radar: 'Release Radar', bite: 'It bites', pr: 'Pull request #42', rovo: 'Ask Rovo', agent: 'Claude Code' };
    document.title = `${titles[route.view] ?? route.key} · Flashback sandbox`;
    window.scrollTo(0, 0);
  }, [route]);
  const view =
    route.view === 'bite' ? <Bite route={route} /> :
    route.view === 'radar' ? <section aria-label="Release Radar" className="sb-radar"><Radar context={{ extension: { type: 'jira:projectPage', project: { key: 'TIX' } } }} /></section> :
    route.view === 'pr' ? <PullRequest /> :
    route.view === 'rovo' ? <Rovo /> :
    route.view === 'agent' ? <Agent /> :
    <Issue key={route.key} k={route.key} route={route} />;
  return (
    <>
      <header className="sb-top">
        <a className="sb-brand" href="#/browse/TIX-61">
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
          <p className="sb-note small">
            <strong className="sb-tagline-narrow">{TAGLINE} </strong>
            Stagedoor is a fictional ticketing company; all data is synthetic.
          </p>
          {view}
        </main>
      </div>
      {route.view !== 'bite' && <Tour route={route} open={tourOpen} setOpen={setTourOpen} />}
    </>
  );
}

createRoot(document.getElementById('root')).render(<Shell />);
