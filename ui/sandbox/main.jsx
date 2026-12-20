import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Panel from '../src/views/Panel.jsx';
import Radar from '../src/views/Radar.jsx';
import PullRequest from './PullRequest.jsx';
import { Rovo, Agent } from './Assistants.jsx';
import FaultLines from '../src/components/FaultLines.jsx';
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

/** Step 4's incident: the one that just bit, once its plan is reviewed; otherwise INC-21, which nobody wrote lessons for. */
const lessonKey = () => (session.bite()?.linked && session.planReviewed() ? session.bite().key : 'INC-21');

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
    is: (r) => r.view === 'bite' || (r.view === 'issue' && r.key === session.bite()?.key && !session.planReviewed()),
    todo: () =>
      !session.bite()
        ? session.progress('TIX-61').released
          ? 'You shipped TIX-61 with a risk accepted. Fast-forward to Friday’s stadium on-sale. This is a simulation, labelled as one: Flashback never predicts incidents.'
          : 'TIX-61 isn’t shipped yet. Go back and ship it yourself, or fast-forward: Flashback applies both fixes, accepts the INC-17 load-test lesson with a plan, and releases it, exactly as a teammate would.'
        : session.bite().linked
        ? session.planReviewed()
          ? 'That’s the loop on a decision: the risk you accepted, the plan you signed, and now whether the plan held up. The Outcomes tab shows both, so the next person accepting this kind of risk sees how such plans turned out.'
          : 'That’s the record arriving when it matters: who accepted which risk and the plan they signed. Now answer the one question Flashback asks: did the plan work? It grades the plan, never the person.'
        : 'Friday’s stadium on-sale went wrong (simulated). Flashback suggests the changes that most likely caused it, ranked only by component and timing, never by who accepted what. Link TIX-61 as the cause.',
    done: () => !!session.bite()?.linked && session.planReviewed(),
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
    // R41: after the bite, the lesson is written on the incident that just happened, and the AI draft reads the plan review
    get href() {
      return `#/browse/${lessonKey()}`;
    },
    label: 'Write a lesson',
    get sub() {
      return lessonKey();
    },
    is: (r) => r.view === 'issue' && r.key === lessonKey() && (r.key !== session.bite()?.key || session.planReviewed()),
    todo: () =>
      lessonKey() === 'INC-21'
        ? 'INC-21 was resolved last week, but nobody wrote down what it taught. Click “Write the lessons”, type one (or click “Try an example”), review the dry run and save. Every later change in booking is now checked against it.'
        : `Now write what ${lessonKey()} taught. Press “Draft from the facts with AI”: the draft rests on the incident’s own facts, including your note on why the plan failed. Edit it, review and save. Every later change in booking is checked against it.`,
    done: () => session.progress('TIX-61').freshLesson,
  },
  {
    href: '#/radar',
    label: 'Release Radar',
    sub: 'replay the history',
    is: (r) => r.view === 'radar',
    todo: 'The proof, on your own history: press Play. A ring means Flashback would have flagged the release; a blue arc means the warning came before the incident. Then open Outcomes (every accepted risk, whether it bit back, whether its plan worked) and Sign-off: the one page a release manager signs, ready for the change board in Confluence.',
  },
];

function parse(hash) {
  const m = hash.match(/^#\/browse\/([A-Z][A-Z0-9]*-\d+)$/);
  if (m && session.has(m[1])) return { view: 'issue', key: m[1] };
  if (hash === '#/radar') return { view: 'radar' };
  if (hash === '#/a11y' || hash === '#/admin') return { view: 'a11y' };
  if (hash === '#/radar/gitlab') return { view: 'radar', initial: { tab: 'accuracy', data: 'gitlab' } };
  if (hash === '#/dashboard') return { view: 'dashboard' };
  if (hash === '#/pr') return { view: 'pr' };
  if (hash === '#/rovo') return { view: 'rovo' };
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
      <div className="sb-bite-plan">
        <p className="small sb-bite-k">What a fast-forward does, in the same calls a teammate’s clicks make</p>
        <ol className="sb-bite-steps">
          <li><strong>Fixes both findings on TIX-61.</strong> <span className="muted">The seat hold goes back to 5 minutes, and the booking owner is added as a reviewer.</span></li>
          <li><strong>Accepts one risk, with a signed plan.</strong> <span className="muted">The INC-17 lesson asks for a load test. There is no time before Friday, so the plan reads: “Seat-map error rate alert fires, so switch the on-sale to the queue-only page and roll back the seat hold.”</span></li>
          <li><strong>Releases TIX-61.</strong> <span className="muted">The release, the verdict and the decision are signed into the change’s ledger.</span></li>
          <li><strong>Friday’s on-sale.</strong> <span className="muted">The seat map freezes. A new booking incident opens, and Flashback asks whether TIX-61 caused it, then whether the plan worked.</span></li>
        </ol>
      </div>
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

/**
 * The tour sits beside the work, never on top of it: in the issue's own column on an issue (the panel's buttons stay
 * free to click), and as a bar above the page everywhere else. Hiding it leaves a small "Show the tour" button in place.
 */
function Tour({ route, open, setOpen, docked }) {
  if (!open) {
    return (
      <div className={`sb-tour-closed${docked ? ' is-docked' : ''}`}>
        <button className="btn btn-subtle" onClick={() => setOpen(true)}>Show the guided tour</button>
      </div>
    );
  }
  return (
    <aside className={`sb-tour${docked ? ' is-docked' : ''}`} aria-label="Guided tour">
      <div className="sb-tour-head">
        <Steps route={route} />
        <button className="sb-tour-x" aria-label="Hide the tour" title="Hide the tour" onClick={() => setOpen(false)}>×</button>
      </div>
      <StepCard route={route} />
    </aside>
  );
}

/** R40: the first screen a judge sees. The problem, the proof, who it's for and the way in, before any Jira chrome. */
function Welcome({ onStart }) {
  return (
    <section className="sb-welcome" aria-labelledby="sb-welcome-h">
      <div className="sb-hero">
        <div className="sb-hero-text">
          <p className="sb-welcome-k">Codegeist 2026 · Apps for Software Teams · built on Atlassian Forge</p>
          <h1 id="sb-welcome-h" className="sb-welcome-h">Your team already wrote down why the last outage happened.<br />Flashback makes the next change read it.</h1>
          <p className="sb-welcome-sub">
            Flashback checks every Jira change against the lessons from past incidents, blocks the ones that break a lesson,
            and keeps a signed record of every risk someone chose to accept, so the incident that follows already knows who
            decided what, and why.
          </p>
        </div>
        <div className="sb-hero-viz">
          <FaultLines compact onExplore={() => { window.location.hash = '#/radar/gitlab'; }} />
          <p className="small muted sb-hero-cap">Real data: every incident a change caused on GitLab.com in 2023 and 2024, replayed. Blue means the service’s team had already written an incident review.</p>
        </div>
      </div>
      <div className="sb-welcome-stats">
        <div className="sb-stat">
          <p className="sb-stat-n">49.6%</p>
          <p className="sb-stat-t">of 385 change-caused incidents on GitLab.com hit a service whose team had <strong>already written an incident review</strong>.</p>
          <p className="sb-stat-s small">Pre-registered study on GitLab’s public production tracker, 2023 to 2024.</p>
        </div>
        <div className="sb-stat">
          <p className="sb-stat-n">1 click</p>
          <p className="sb-stat-t">fixes a change that breaks a lesson. Anything else needs <strong>a name, a reason and a plan</strong>.</p>
          <p className="sb-stat-s small">Blockers can’t be signed away. Records are signed, so an edit outside Flashback shows.</p>
        </div>
        <div className="sb-stat">
          <p className="sb-stat-n">6 places</p>
          <p className="sb-stat-t">give the same verdict: the Jira panel, release gate, Bitbucket and GitHub pipelines, Rovo and Claude Code.</p>
          <p className="sb-stat-s small">One rules engine. AI drafts and explains; rules decide.</p>
        </div>
      </div>
      <div className="sb-welcome-who">
        <p><strong>For</strong> the engineering or release manager who signs off Friday’s release, and the developer who ships it.</p>
      </div>
      <ol className="sb-welcome-steps" aria-label="What the tour shows">
        {STEPS.map((st, n) => (
          <li key={st.href}><span className="sb-step-n" aria-hidden="true">{n + 1}</span><span><strong>{st.label}</strong> <span className="muted">{WELCOME_LINES[n]}</span></span></li>
        ))}
      </ol>
      <p className="sb-welcome-go">
        <a className="btn btn-primary btn-lg" href="#/browse/TIX-61" onClick={onStart}>Start the 3-minute tour →</a>
        <a className="btn btn-subtle btn-lg" href="#/radar">Explore on my own</a>
      </p>
      <p className="small muted">The app’s real engine and screens, on Stagedoor, a fictional ticketing company. All data is synthetic and nothing leaves your browser.</p>
    </section>
  );
}

const WELCOME_LINES = [
  'A change before Friday’s on-sale breaks a lesson from an incident. Fix it in one click, accept a risk with a plan.',
  'The same lesson fails the build on the exact line of the pull request.',
  'Friday’s on-sale goes wrong. The incident already knows who accepted what.',
  'Write the lesson once, or let AI draft it from the facts. Every later change is checked against it.',
  'Replay the project’s history: which incidents had a warning first, and how every accepted risk turned out.',
];

const NAV = [
  { group: 'Flashback', items: [
    { href: '#/welcome', label: 'Start here', icon: '★', is: (r) => r.view === 'welcome' },
    { href: '#/a11y', label: 'Check accessibility', icon: '✓', is: (r) => r.view === 'a11y' },
  ] },
  { group: 'Stagedoor Ticketing', items: [
    { href: '#/browse/TIX-61', label: 'TIX-61 Shorten seat hold', icon: '◆', is: (r) => r.key === 'TIX-61' && r.view === 'issue' },
    { href: '#/browse/TIX-63', label: 'TIX-63 Gate number on tickets', icon: '◆', is: (r) => r.key === 'TIX-63' },
    { href: '#/browse/TIX-62', label: 'TIX-62 Button text', icon: '◆', is: (r) => r.key === 'TIX-62' },
    { href: '#/radar', label: 'Release Radar', icon: '◎', is: (r) => r.view === 'radar' },
    { href: '#/dashboard', label: 'Dashboard gadget', icon: '▦', is: (r) => r.view === 'dashboard' },
  ] },
  { group: 'Stagedoor Service Desk', items: [
    { href: '#/browse/CHG-12', label: 'CHG-12 Change request', icon: '⇄', is: (r) => r.key === 'CHG-12' },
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
    const titles = { welcome: 'Start here', radar: 'Release Radar', bite: 'It bites', pr: 'Pull request #42', rovo: 'Ask Rovo', agent: 'Claude Code', a11y: 'Check accessibility', dashboard: 'Dashboard gadget' };
    document.title = `${titles[route.view] ?? route.key} · Flashback sandbox`;
    window.scrollTo(0, 0);
  }, [route]);
  const tour = <Tour route={route} open={tourOpen} setOpen={setTourOpen} docked={route.view !== 'issue'} />;
  const view =
    route.view === 'welcome' ? <Welcome onStart={() => setTourOpen(true)} /> :
    route.view === 'bite' ? <Bite route={route} /> :
    route.view === 'a11y' ? (
      <section aria-label="Sandbox checks" className="sb-admin">
        <h1 className="sb-h1">Check accessibility</h1>
        <p className="small muted">The sandbox checks its own screens with axe-core, in your browser. On an installed site, the admin page (Jira settings → Apps → Flashback) has <strong>Check this install</strong> instead: ten checks on the real site, one button.</p>
        <A11yCheck />
      </section>
    ) :
    route.view === 'radar' ? <section aria-label="Release Radar" className="sb-radar"><Radar key={route.initial ? 'gitlab' : 'radar'} initial={route.initial} context={{ extension: { type: 'jira:projectPage', project: { key: 'TIX' } } }} /></section> :
    route.view === 'dashboard' ? <Dashboard /> :
    route.view === 'pr' ? <PullRequest /> :
    route.view === 'rovo' ? <Rovo /> :
    route.view === 'agent' ? <Agent /> :
    <Issue key={route.key} k={route.key} route={route} tour={tour} />;
  return (
    <>
      <A11yProgress />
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
          {!['issue', 'bite', 'welcome'].includes(route.view) && tour}
          {view}
        </main>
      </div>
    </>
  );
}

createRoot(document.getElementById('root')).render(<Shell />);
