import React, { useEffect, useRef, useState } from 'react';
import { session } from './session.js';

// The guided tour. Every step says why in a sentence or two, then lists the few things to press. A task ticks itself
// off when it is really done (read from the sandbox's own state), the next button is outlined on the page, and "Show me"
// brings it into view when it is off screen. Nothing is locked: a judge can skip, go back or wander off at any time.

const REPO = 'https://github.com/te-tee/Flashback';
const $$ = (sel) => [...document.querySelectorAll(sel)];
const button = (label) => $$('main button').find((b) => !b.disabled && b.textContent.trim().replace(/^[▶▾]\s*/, '').startsWith(label));
const hero = () => session.progress('TIX-61');
const onHero = (r) => r.view === 'issue' && r.key === 'TIX-61';

const EXAMPLE_PLAN = 'The seat-map error alert fires, so we switch to the queue-only page and roll back.';
const planField = () => document.querySelector('.finding .ack-form textarea');
function typePlan() {
  const el = planField();
  if (!el) return;
  Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set.call(el, EXAMPLE_PLAN);
  el.dispatchEvent(new window.Event('input', { bubbles: true }));
}

export const STEPS = [
  {
    href: '#/browse/TIX-61',
    label: 'Blocked',
    line: 'A change breaks a lesson from an old incident. Each blocker is one click to fix.',
    is: (r) => onHero(r) && hero().verdict === 'blocked' && !hero().released,
    why: () => 'TIX-61 cuts the seat hold to 3 minutes. After INC-19 the team wrote: never below 5. Flashback puts that lesson in front of the change, and blocks it.',
    tasks: () => {
      const p = hero();
      return [
        { text: <>Press <b>Set seat_hold_minutes to 5</b></>, done: !p.lessonBroken, find: () => button('Set seat_hold_minutes') },
        { text: <>Press <b>Add Robin Ito (demo) as reviewer</b></>, done: !p.ownerMissing, find: () => button('Add Robin Ito') },
      ];
    },
    done: () => hero().released || hero().verdict !== 'blocked',
  },
  {
    // R53: the incident you're signing for
    href: '#/browse/TIX-61',
    label: 'Signed',
    line: 'To accept a risk, you sign the incident report you’d have to write if it goes wrong.',
    is: (r) => onHero(r),
    why: () => {
      const p = hero();
      if (p.released) return 'Shipped, with the report sealed on it. Now jump ahead to Friday.';
      if (p.accepted) return 'Signed and sealed: your name, your plan, and what you’d expect to go wrong. Now ship it.';
      return 'Nothing blocks it now. One old lesson still asks for a load test, and there’s no time before Friday. You can accept that, but first you see the incident report you’d be writing.';
    },
    tasks: () => {
      const p = hero();
      return [
        {
          text: <>On the <b>INC-17</b> card, press <b>Accept risk…</b>, read the report and add your plan</>,
          done: p.accepted > 0 || p.released,
          find: () => {
            const field = planField();
            if (field) return field.value.trim().length < 5 ? field : field.closest('form').querySelector('button[type=submit]:not([disabled])') ?? field;
            const cards = $$('.finding');
            const card = cards.find((c) => c.querySelector('.finding-title')?.textContent.startsWith('INC-17')) ?? cards.find((c) => /Accept risk…/.test(c.textContent));
            return card && [...card.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Accept risk…');
          },
          help: () => (planField() && !planField().value.trim() ? { label: 'Type an example plan for me', run: typePlan } : null),
        },
        { text: <>Press <b>Mark as released…</b>, then <b>Release</b></>, done: p.released, find: () => $$('.sb-panel button').find((b) => b.textContent.trim() === 'Release') ?? button('Mark as released') },
      ];
    },
    done: () => hero().released,
  },
  {
    // R14 the bite scene: the on-sale after you shipped goes wrong (simulated); the incident suggests its likely causes
    href: '#/bite',
    label: 'It came back',
    line: 'Friday goes wrong. The seal opens on the incident: what you expected, next to what happened.',
    is: (r) => r.view === 'bite' || (r.view === 'issue' && !!r.key && r.key === session.bite()?.key),
    why: () => {
      const b = session.bite();
      if (!b) return hero().released ? 'You shipped TIX-61 with one risk accepted. Jump ahead to Friday’s on-sale. This is a simulation: Flashback never predicts incidents.' : 'TIX-61 isn’t shipped yet. Jump ahead anyway: the sandbox makes the fixes, signs the risk and ships it for you, then Friday comes. A simulation: Flashback never predicts incidents.';
      if (!b.linked) return 'Friday’s on-sale went wrong. Flashback suggests which change did it, by area and timing, never by who accepted what.';
      if (!session.planReviewed()) return 'The seal is open: what was expected, next to what happened. One question is left: did the plan work? It grades the plan, never the person.';
      return 'The next person who accepts this kind of risk will see how it turned out. If you like, write the lesson on this incident: every later change is checked against it.';
    },
    tasks: () => {
      const b = session.bite();
      return [
        { text: <>Jump to <b>Friday’s on-sale</b></>, done: !!b },
        { text: <>Press <b>Link as cause</b></>, done: !!b?.linked, find: () => button('Link as cause') },
        { text: <>Did the plan work? Press <b>Did not work</b></>, done: !!b?.linked && session.planReviewed(), find: () => button('Did not work') },
      ];
    },
    done: () => !!session.bite()?.linked && session.planReviewed(),
    // the step's own button, instead of "Next", while the incident doesn't exist yet
    action: () =>
      session.bite() ? null : hero().released ? (
        <button className="btn btn-primary sb-next" data-tour="next" onClick={() => (window.location.hash = `#/browse/${session.simulate()}`)}>Simulate Friday’s on-sale →</button>
      ) : (
        <button className="btn btn-primary sb-next" data-tour="next" onClick={() => { session.fastForward('TIX-61'); window.location.hash = `#/browse/${session.simulate()}`; }}>Fast-forward to Friday’s on-sale →</button>
      ),
  },
];

/** What a page outside the three scenes is for, so nobody lands on one and wonders. */
const EXTRAS = {
  'TIX-63': 'This change is blocked, and its code is already in production. Flashback says so in red, with the pull request and the deploy.',
  'TIX-62': 'A harmless change. Nothing to flag, so Flashback says one green line and stays out of the way.',
  'CHG-12': 'A change request in Jira Service Management: one verdict for all the work behind it.',
  'INC-19': 'The incident behind the seat-hold lesson. Both of its lessons are written as rules, so a change can be checked against them.',
  'INC-21': 'Fixed last week, but nobody wrote down what it taught. Draft the lesson from the facts, edit it and save it. Every later booking change is checked against it.',
  pr: 'The same lessons, on the lines of code that break them. Type over a green line and watch the check, or bring your own lesson further down.',
  radar: 'The release manager’s page: can this release go, and what is the shortest way there? The other tabs show the history behind it.',
  rovo: 'Pick a question. Rovo answers from the same checks as the panel, and cannot add or soften a finding.',
  agent: 'Press “Let the agent push”. A coding agent gets the lesson before its code leaves the laptop.',
  dashboard: 'The same go or hold as Release Radar’s Sign-off, on any Jira dashboard.',
  a11y: 'One button checks every screen of this sandbox for accessibility, in your own browser.',
};

const reduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Outlines the button the current task is about, and tells whether it is off screen. Re-reads the page a few times a second. */
function useSpotlight(getTasks) {
  const [state, setState] = useState({ sig: '', off: false, help: null });
  const get = useRef(getTasks);
  get.current = getTasks;
  const target = useRef(null);
  useEffect(() => {
    const clear = () => target.current?.removeAttribute('data-tour');
    const look = () => {
      const tasks = get.current();
      const cur = tasks.find((t) => !t.done);
      const el = cur?.find?.() ?? null;
      if (el !== target.current) clear();
      target.current = el;
      if (el && !el.hasAttribute('data-tour')) el.setAttribute('data-tour', 'next');
      const r = el?.getBoundingClientRect();
      const off = !!r && (r.bottom < 60 || r.top > window.innerHeight - 24);
      const help = cur?.help?.()?.label ?? null;
      const sig = tasks.map((t) => (t.done ? 1 : 0)).join('');
      setState((s) => (s.sig === sig && s.off === off && s.help === help ? s : { sig, off, help }));
    };
    look();
    const t = setInterval(look, 300);
    return () => { clearInterval(t); clear(); };
  }, []);
  return { ...state, show: () => { target.current?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' }); target.current?.focus?.({ preventScroll: true }); } };
}

function Tasks({ step }) {
  const spot = useSpotlight(step.tasks);
  const tasks = step.tasks();
  const at = tasks.findIndex((t) => !t.done);
  const help = at >= 0 ? tasks[at].help?.() : null;
  return (
    <ol className="sb-tasks" aria-label="What to do here">
      {tasks.map((t, i) => (
        <li key={i} className={t.done ? 'is-done' : i === at ? 'is-now' : ''} aria-current={i === at ? 'step' : undefined}>
          <span className="sb-task-n" aria-hidden="true">{t.done ? '✓' : i + 1}</span>
          <span>
            {t.text}
            {t.done && <span className="sr-only"> (done)</span>}
            {i === at && help && <button className="link sb-task-go" onClick={help.run}>{help.label}</button>}
            {i === at && !help && spot.off && <button className="link sb-task-go" onClick={spot.show}>Show me</button>}
          </span>
        </li>
      ))}
    </ol>
  );
}

function StepCard({ route }) {
  const i = STEPS.findIndex((st) => st.is(route));
  const step = STEPS[i];
  if (!step) {
    const back = STEPS.find((st) => !st.done());
    return (
      <div className="sb-step">
        <p className="sb-step-k small">More to try</p>
        <p className="sb-step-todo">{EXTRAS[route.key ?? route.view] ?? 'Look around: every issue key is a link.'}</p>
        {back ? <a className="btn btn-primary sb-next" href={back.href}>Back to the tour: {back.label} →</a> : <a className="btn btn-primary sb-next" href="#/finish">See what else it does →</a>}
      </div>
    );
  }
  const next = STEPS[i + 1];
  const done = step.done();
  return (
    <div className={`sb-step${done ? ' is-done' : ''}`}>
      <p className="sb-step-k small">Step {i + 1} of {STEPS.length} · {step.label}{done ? ' · done ✓' : ''}</p>
      <p className="sb-step-todo">{step.why()}</p>
      {!done && <Tasks key={step.label} step={step} />}
      {step.action?.() ?? ((done || next?.href !== step.href) && (
        <a className={`btn ${done ? 'btn-primary' : 'btn-subtle'} sb-next`} href={next?.href ?? '#/finish'} data-tour={done ? 'next' : undefined}>
          {next ? `${done ? 'Next' : 'Skip to'}: ${next.label}` : 'See what else it does'} →
        </a>
      ))}
    </div>
  );
}

/** The end: what the visitor just saw, in one breath. */
export function Finale() {
  return (
    <div className="sb-step is-done sb-finale">
      <p className="sb-step-k small">That’s the story ✓</p>
      <p className="sb-step-todo">A lesson stopped a change. A person signed for the risk that was left. When it came back, the incident already knew who, why and what the plan was.</p>
      <p className="sb-finale-links">
        <a className="btn btn-primary" href="#/pr">Type your own code →</a>
        <a className="btn btn-subtle" href={REPO}>Source on GitHub</a>
        <button className="btn btn-subtle" onClick={() => { session.reset(); window.location.hash = '#/browse/TIX-61'; }}>Start over</button>
      </p>
    </div>
  );
}

/** Under the end card: the same answer in the other places it shows up. */
export function MorePlaces() {
  return (
    <section aria-labelledby="sb-more-h">
      <h1 id="sb-more-h" className="sb-h1">The same rules, where people already work</h1>
      <ul className="sb-more">
        <li><a href="#/pr"><strong>Pull request</strong><span>Type your own code, or bring your own lesson.</span></a></li>
        <li><a href="#/radar"><strong>Release sign-off</strong><span>Go or hold, and the fewest steps to go.</span></a></li>
        <li><a href="#/agent"><strong>Claude Code</strong><span>A coding agent gets the lesson before it pushes.</span></a></li>
        <li><a href="#/rovo"><strong>Ask Rovo</strong><span>“Can TIX-61 ship before Friday?”</span></a></li>
        <li><a href="#/browse/CHG-12"><strong>Jira Service Management</strong><span>One verdict for all the work behind a change request.</span></a></li>
        <li><a href="#/radar/gitlab"><strong>Real incidents</strong><span>Two years of GitLab.com’s, in 3D.</span></a></li>
      </ul>
    </section>
  );
}

function Steps({ route }) {
  const at = STEPS.findIndex((st) => st.is(route)); // the first two scenes share an address
  return (
    <ol className="sb-tour-steps" aria-label="Tour steps">
      {STEPS.map((st, n) => {
        const done = st.done();
        return (
          <li key={st.label}>
            <a href={st.href} aria-current={n === at ? 'step' : undefined} className={done ? 'is-done' : undefined} title={st.label}>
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
export function Tour({ route, open, setOpen, docked }) {
  const card = useRef(null);
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!open || !card.current || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setAway(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: '-52px 0px 0px 0px' });
    io.observe(card.current);
    return () => { io.disconnect(); setAway(false); };
  }, [open, route]);
  if (!open) {
    return (
      <div className={`sb-tour-closed${docked ? ' is-docked' : ''}`}>
        <button className="btn btn-subtle" onClick={() => setOpen(true)}>Show the guided tour</button>
      </div>
    );
  }
  return (
    <aside ref={card} className={`sb-tour${docked ? ' is-docked' : ''}`} aria-label="Guided tour">
      <div className="sb-tour-head">
        <Steps route={route} />
        <button className="sb-tour-x" aria-label="Hide the tour" title="Hide the tour" onClick={() => setOpen(false)}>×</button>
      </div>
      {route.view === 'finish' ? <Finale /> : <StepCard route={route} />}
      {/* scrolled past the card (long pages, phones): one small way back to it */}
      {away && <button className="btn sb-tour-back" onClick={() => card.current.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' })}>↑ Back to the tour</button>}
    </aside>
  );
}
