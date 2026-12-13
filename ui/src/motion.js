// R13b: motion that explains cause and effect, once per screen. CSS + the Web Animations API, no library.
// Rules: the screen is complete before any sequence starts; a sequence is ≤ 1.2 s, never loops, never blocks a click;
// reduced motion = jump to the final state. Timing mirrors the CSS tokens in styles.css (--motion-*, --ease-*).
// @atlaskit/tokens 1.61 has no motion tokens yet, so these follow the Atlassian motion guidance by hand.

export const DUR = { short: 150, medium: 250, long: 400 };
export const EASE = { outBold: 'cubic-bezier(0.2, 0, 0, 1)', in: 'cubic-bezier(0.4, 0, 1, 1)', stamp: 'cubic-bezier(0.3, 0, 0.2, 1)' };

export const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** One WAAPI animation as a promise that always resolves (cancelled or unsupported = done). */
export function animate(el, keyframes, opts) {
  if (!el?.animate || reducedMotion()) return Promise.resolve();
  try {
    return el.animate(keyframes, { fill: 'none', ...opts }).finished.then(() => {}, () => {});
  } catch {
    return Promise.resolve();
  }
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, reducedMotion() ? 0 : ms));

/**
 * The finding the panel's load trace points at: the first open must-fix, else the first open finding, and the evidence
 * node on the map it rests on (an incident first, since "it broke before" is the strongest reason). Pure, for tests.
 */
export function traceTarget(findings, nodeIds) {
  const open = (findings ?? []).filter((f) => !f.acknowledged);
  const f = open.find((x) => x.level === 'must') ?? open[0];
  if (!f) return null;
  const on = new Set(nodeIds);
  const keys = (f.evidence ?? []).filter((e) => on.has(e.key));
  const node = (keys.find((e) => e.type === 'incident') ?? keys[0])?.key ?? null;
  return { findingId: f.id, nodeId: node };
}

/** Does a finding leave the open list after an action (so its card should fold away)? */
export const leavesOpenList = (id, findings) => !(findings ?? []).some((x) => x.id === id && !x.acknowledged);

const SVG = 'http://www.w3.org/2000/svg';

/**
 * Moment 1, panel load: a trace runs from the change to the top finding's evidence (an overlay line draws over the
 * spoke, so the spoke itself is there from the first paint), the node pulses once, the card lights; the other cards
 * rise in 40 ms apart (max 4). ~1.05 s.
 */
export async function traceVerdict(root, { nodeId, card, rest = [] }) {
  if (!root || reducedMotion()) return;
  rest.slice(0, 4).forEach((el, i) =>
    animate(el, [{ transform: 'translateY(6px)', opacity: 0.35 }, { transform: 'none', opacity: 1 }], { duration: 200, delay: 120 + i * 40, easing: EASE.outBold, fill: 'backwards' }),
  );
  const spoke = nodeId && root.querySelector(`.map line[data-to="${CSS.escape(nodeId)}"]`);
  if (spoke) {
    const trace = document.createElementNS(SVG, 'line');
    for (const a of ['x1', 'y1', 'x2', 'y2']) trace.setAttribute(a, spoke.getAttribute(a));
    trace.setAttribute('class', `trace trace-${spoke.dataset.status ?? 'must'}`);
    trace.setAttribute('pathLength', '100');
    spoke.parentNode.insertBefore(trace, spoke.nextSibling);
    await animate(trace, [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: DUR.medium, delay: DUR.short, easing: EASE.outBold, fill: 'backwards' });
    const shapes = root.querySelectorAll(`.map [data-node="${CSS.escape(nodeId)}"] .node > :is(circle, path, rect):not(.hit)`);
    const pulse = Promise.all([...shapes].map((s) => animate(s, [{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: DUR.medium, easing: EASE.outBold })));
    animate(trace, [{ opacity: 1 }, { opacity: 0 }], { duration: DUR.long, delay: DUR.medium, easing: EASE.in }).then(() => trace.remove());
    await pulse;
  }
  await animate(card, [{ boxShadow: '0 0 0 0 transparent' }, { boxShadow: '0 0 0 4px var(--glow, rgba(201,55,44,.25))' }, { boxShadow: '0 0 0 0 transparent' }], { duration: DUR.long, easing: EASE.outBold });
}

/** Moment 2: the card folds away (height and padding to 0, then gone). The caller removes it from the list after. */
export function foldAway(card) {
  if (!card) return Promise.resolve();
  const h = card.offsetHeight;
  return animate(
    card,
    [
      { height: `${h}px`, opacity: 1, overflow: 'hidden' },
      { height: '0px', opacity: 0, paddingTop: '0px', paddingBottom: '0px', marginTop: '0px', marginBottom: '0px', borderWidth: '0px', overflow: 'hidden' },
    ],
    { duration: DUR.medium, easing: EASE.in, fill: 'forwards' },
  );
}

/** Moment 2: new text rolls in from below (the verdict sentence after a fix changed the count). */
export const rollIn = (el) => animate(el, [{ transform: 'translateY(6px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: DUR.short, easing: EASE.outBold });

/** Moment 4: "N days later" fades in, then the Bit back stamp presses in (the only overshoot) with a 1 px impact. */
export async function pressStamp({ later, stamp, card }) {
  if (!stamp || reducedMotion()) return;
  stamp.style.opacity = '0';
  if (later) later.style.opacity = '0';
  await sleep(250);
  if (later) {
    later.style.opacity = '';
    await animate(later, [{ opacity: 0 }, { opacity: 1 }], { duration: DUR.short });
  }
  await sleep(200);
  stamp.style.opacity = '';
  animate(
    stamp,
    [
      { transform: 'rotate(-10deg) scale(1.5)', opacity: 0 },
      { transform: 'rotate(-1.5deg) scale(.96)', opacity: 1, offset: 0.7 },
      { transform: 'rotate(-1.5deg) scale(1)', opacity: 1 },
    ],
    { duration: DUR.long, easing: EASE.stamp },
  );
  await sleep(280);
  await animate(card, [{ transform: 'none' }, { transform: 'translateY(1px)' }, { transform: 'none' }], { duration: 120 });
}
