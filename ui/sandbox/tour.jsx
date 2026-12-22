import React, { useEffect, useRef, useState } from 'react';
import { session } from './session.js';

// The guided tour. Every step says why in a sentence or two, then lists the few things to press. A task ticks itself
// off when it is really done (read from the sandbox's own state), the next button is outlined on the page, and "Show me"
// brings it into view when it is off screen. Nothing is locked: a judge can skip, go back or wander off at any time.

const REPO = 'https://github.com/te-tee/Flashback';
const seen = new Set(); // things only the page knows: which pictures and tabs were opened
session.onReset(() => seen.clear());

const $$ = (sel) => [...document.querySelectorAll(sel)];
const button = (label) => $$('main button').find((b) => !b.disabled && b.textContent.trim().replace(/^[▶▾]\s*/, '').startsWith(label));
const hero = () => session.progress('TIX-61');
const allSeen = (...ids) => ids.every((id) => seen.has(id));

/** Step 4's incident: the one that just bit, once its plan is reviewed; otherwise INC-21, which nobody wrote lessons for. */
const lessonKey = () => (session.bite()?.linked && session.planReviewed() ? session.bite().key : 'INC-21');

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
    label: 'The change',
    line: 'A change breaks a lesson from an old incident. Fix it in one click, and sign for the risk you keep.',
    is: (r) => r.view === 'issue' && r.key === 'TIX-61',
    why: () => {
      const p = hero();
      if (p.released) return 'Shipped. The verdict, both fixes and the risk you accepted are in its signed record. Next, the same lesson in the code.';
      if (p.verdict === 'blocked') return 'TIX-61 cuts the seat hold to 3 minutes. After INC-19 the team wrote: never below 5. Flashback puts that lesson in front of the change, and blocks it.';
      if (!p.accepted) return 'Nothing blocks it any more. One old lesson still asks for a load test, and there is no time before Friday. That is allowed, if someone signs for it.';
      return 'Your name and your plan are on record. Now ship it.';
    },
    tasks: () => {
      const p = hero();
      return [
        { text: <>Press <b>Map</b> to see everything it checked</>, done: seen.has('map') || p.released, find: () => $$('.area-view .seg button')[1] },
        { text: <>Press <b>Set seat_hold_minutes to 5</b></>, done: !p.lessonBroken, find: () => button('Set seat_hold_minutes') },
        { text: <>Press <b>Add Robin Ito (demo) as reviewer</b></>, done: !p.ownerMissing, find: () => button('Add Robin Ito') },
        {
          text: <>On the <b>INC-17</b> card, press <b>Accept risk…</b> and sign a plan</>,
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
    // R30: the same lesson in the code review. The pipeline runs the real CI gate engine on the diff.
    href: '#/pr',
    label: 'Pull request',
    line: 'Two lessons stop the build, each on the exact line of code that breaks it.',
    is: (r) => r.view === 'pr',
    why: () =>
      session.prFixed()
        ? 'Green. Two lessons went from a postmortem in Confluence to the exact lines of a pull request, and nobody had to remember them.'
        : session.lastPr().value >= 5
          ? 'One line left: seats go back on sale without checking they are unpaid, the bug behind INC-19. That lesson is about code, not a number, and it stops the build too.'
          : 'The ticket is only half of it. In the code the hold is still 3, and seats go back on sale without checking they are unpaid: the bug behind INC-19. The build stops on both lines.',
    tasks: () => {
      const last = session.lastPr();
      return [
        { text: <>Type <b>5</b> in the box and press <b>Push and re-run</b></>, done: last.value >= 5, find: () => (Number(document.querySelector('#pr-value')?.value) >= 5 ? button('Push and re-run') : document.querySelector('#pr-value')) },
        { text: <>Press <b>Add the unpaid check and push</b></>, done: last.checked, find: () => button('Add the unpaid check') },
      ];
    },
    done: () => session.prFixed(),
  },
  {
    // R14 the bite scene: the on-sale after you shipped goes wrong (simulated); the incident suggests its likely causes
    href: '#/bite',
    label: 'It bites',
    line: 'Friday goes wrong. The incident already knows who accepted what, and what their plan was.',
    is: (r) => r.view === 'bite' || (r.view === 'issue' && r.key === session.bite()?.key && !session.planReviewed()),
    why: () => {
      const b = session.bite();
      if (!b) return hero().released ? 'You shipped TIX-61 with one risk accepted. Jump ahead to Friday’s on-sale. This is a simulation: Flashback never predicts incidents.' : 'TIX-61 isn’t shipped yet. Jump ahead anyway: the sandbox makes the fixes, signs the risk and ships it for you, then Friday comes. A simulation: Flashback never predicts incidents.';
      if (!b.linked) return 'Friday’s on-sale went wrong. Flashback suggests which change did it, by area and timing, never by who accepted what.';
      return 'The decision comes back with the incident: who accepted the risk, and the plan they signed. One question is left: did the plan work? It grades the plan, never the person.';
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
  {
    // R41: after the bite, the lesson is written on the incident that just happened, and the AI draft reads the plan review
    get href() {
      return `#/browse/${lessonKey()}`;
    },
    label: 'Write a lesson',
    line: 'Write it once, or let AI draft it from the facts. Every later change is checked against it.',
    is: (r) => r.view === 'issue' && r.key === lessonKey(),
    why: () =>
      hero().freshLesson
        ? 'Saved to Confluence under your name. From now on, every change to booking is checked against it.'
        : lessonKey() === 'INC-21'
          ? 'INC-21 was fixed last week, but nobody wrote down what it taught. The AI draft uses only the incident’s own facts. You edit it, and you approve it.'
          : `The next person who accepts this kind of risk will see how the plan turned out. Now write down what ${lessonKey()} taught, once. The AI draft uses the incident’s own facts, even why the plan failed. You edit it, and you approve it.`,
    tasks: () => {
      const saved = hero().freshLesson;
      const confirm = () => button('Save lessons');
      const text = () => document.querySelector('.lessons textarea')?.value.trim();
      return [
        { text: <>Press <b>Draft from the facts with AI</b></>, done: saved || !!confirm() || !!text(), find: () => button('Draft from the facts') ?? document.querySelector('.lessons textarea') },
        { text: <>Read it, change a word if you like, press <b>Review</b></>, done: saved || !!confirm(), find: () => button('Review') },
        { text: <>Press <b>Save lessons</b></>, done: saved, find: confirm },
      ];
    },
    done: () => hero().freshLesson,
  },
  {
    href: '#/radar',
    label: 'Release Radar',
    line: 'The whole project replayed: which incidents had a warning first, and how accepted risks turned out.',
    is: (r) => r.view === 'radar',
    enter: () => seen.add('radar'),
    why: () =>
      allSeen('play', 'outcomes', 'signoff')
        ? 'That is the whole project on one page: what was known before each incident, how each accepted risk turned out, and whether the next release can go.'
        : 'The whole project, replayed day by day. A blue arc is a release Flashback would have flagged before it caused an incident.',
    tasks: () => [
      { text: <>Press <b>Play the last months</b></>, done: seen.has('play'), find: () => button('Play the last months') },
      { text: <>Open <b>Outcomes</b>: how each accepted risk turned out</>, done: seen.has('outcomes'), find: () => $$('main [role=tab]').find((b) => b.textContent === 'Outcomes') },
      { text: <>Open <b>Sign-off</b>: the one page a release manager signs</>, done: seen.has('signoff'), find: () => $$('main [role=tab]').find((b) => b.textContent === 'Sign-off') },
    ],
    done: () => allSeen('play', 'outcomes', 'signoff'),
  },
];

/** What a page outside the five steps is for, so nobody lands on one and wonders. */
const EXTRAS = {
  'TIX-63': 'This change is blocked, and its code is already in production. Flashback says so in red, with the pull request and the deploy.',
  'TIX-62': 'A harmless change. Nothing to flag, so Flashback says one green line and stays out of the way.',
  'CHG-12': 'A change request in Jira Service Management: one verdict for all the work behind it.',
  'INC-19': 'The incident behind the seat-hold lesson. Both of its lessons are written as rules, so a change can be checked against them.',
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
  const [, rerender] = useState(0);
  // tabs and pictures opened: only the page knows, so listen for the click
  useEffect(() => {
    const on = (e) => {
      const label = e.target.closest?.('button')?.textContent.trim() ?? '';
      const id = label === 'Map' ? 'map' : label.includes('Play the last months') ? 'play' : { Outcomes: 'outcomes', 'Sign-off': 'signoff' }[label];
      if (id && !seen.has(id)) { seen.add(id); rerender((n) => n + 1); }
    };
    document.addEventListener('click', on, true); // before the button changes its own label
    return () => document.removeEventListener('click', on, true);
  }, []);
  if (!step) {
    const back = STEPS.find((st) => !st.done()) ?? STEPS[0];
    return (
      <div className="sb-step">
        <p className="sb-step-k small">Extra · not part of the tour</p>
        <p className="sb-step-todo">{EXTRAS[route.key ?? route.view] ?? 'Look around: every issue key is a link.'}</p>
        <a className="btn btn-primary sb-next" href={back.href}>Back to the tour: {back.label} →</a>
      </div>
    );
  }
  // after the last step: once a lesson is saved, the tour ends on TIX-61 with what to do next
  if (route.key === 'TIX-61' && seen.has('radar') && hero().freshLesson) return <Finale lesson />;
  step.enter?.();
  const next = STEPS[i + 1];
  const done = step.done();
  const last = hero().freshLesson ? { href: STEPS[0].href, label: 'See your lesson on TIX-61' } : { href: '#/finish', label: 'Finish the tour' };
  return (
    <div className={`sb-step${done ? ' is-done' : ''}`}>
      <p className="sb-step-k small">Step {i + 1} of {STEPS.length} · {step.label}{done ? ' · done ✓' : ''}</p>
      <p className="sb-step-todo">{step.why()}</p>
      {!done && <Tasks key={step.label} step={step} />}
      {step.action?.() ?? (
        <a className={`btn ${done ? 'btn-primary' : 'btn-subtle'} sb-next`} href={next?.href ?? last.href} data-tour={done ? 'next' : undefined}>
          {next ? `${done ? 'Next' : 'Skip to'}: ${next.label}` : last.label} →
        </a>
      )}
    </div>
  );
}

/** The end: the loop closed. Say what the judge just saw and where to go next. */
export function Finale({ lesson = false }) {
  return (
    <div className="sb-step is-done sb-finale">
      <p className="sb-step-k small">Tour complete ✓</p>
      <p className="sb-step-todo">
        {lesson ? <>Your lesson is now on TIX-61, marked <strong>New lesson</strong>. </> : null}
        That’s the loop: a change ships, an incident happens, the team writes the lesson once, and every later change in that area is checked against it.
      </p>
      {lesson && <p className="sb-step-todo">The same answer also comes from <a href="#/rovo">Rovo</a>, from <a href="#/agent">Claude Code before it pushes</a>, and on a <a href="#/dashboard">Jira dashboard</a>.</p>}
      <p className="sb-finale-links">
        <a className="btn btn-primary" href={REPO}>Source on GitHub</a>
        <button className="btn btn-subtle" onClick={() => { session.reset(); window.location.hash = '#/browse/TIX-61'; }}>Start over</button>
      </p>
    </div>
  );
}

/** Under the end card when the tour ends without a lesson: the same answer in the other places it shows up. */
export function MorePlaces() {
  return (
    <section aria-labelledby="sb-more-h">
      <h1 id="sb-more-h" className="sb-h1">The same answer, where people already work</h1>
      <ul className="sb-more">
        <li><a href="#/rovo"><strong>Ask Rovo</strong><span>“Can TIX-61 ship before Friday?”</span></a></li>
        <li><a href="#/agent"><strong>Claude Code</strong><span>A coding agent gets the lesson before it pushes.</span></a></li>
        <li><a href="#/browse/CHG-12"><strong>Jira Service Management</strong><span>One verdict for all the work behind a change request.</span></a></li>
        <li><a href="#/dashboard"><strong>Jira dashboard</strong><span>Go or hold for the next release, on a gadget.</span></a></li>
      </ul>
    </section>
  );
}

function Steps({ route }) {
  return (
    <ol className="sb-tour-steps" aria-label="Tour steps">
      {STEPS.map((st, n) => {
        const done = st.done();
        return (
          <li key={st.label}>
            <a href={st.href} aria-current={st.is(route) ? 'step' : undefined} className={done ? 'is-done' : undefined} title={st.label}>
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
