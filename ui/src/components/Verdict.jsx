import React, { useLayoutEffect, useRef } from 'react';
import { DUR, EASE, animate } from '../motion.js';

// Shape + colour + word, so the verdict never relies on colour alone.
const ICON = {
  blocked: <rect x="1" y="1" width="8" height="8" rx="1.5" />,
  care: <path d="M5 0.5 L9.5 9 H0.5 Z" />,
  ready: <circle cx="5" cy="5" r="4.2" />,
  shipped: <path d="M1.5 5.2 L4 7.6 L8.6 2.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />,
};
const META = { blocked: 'Blocked', care: 'Ship with care', ready: 'Ready to ship', shipped: 'Shipped' };

export function Verdict({ verdict, compact }) {
  const v = META[verdict] ? verdict : 'ready';
  // R13b moment 2: when a fix moves the verdict, the chip slides from its old width and colour to the new ones.
  const ref = useRef(null);
  const was = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const now = { v, width: el.offsetWidth, bg: getComputedStyle(el).backgroundColor };
    const prev = was.current;
    was.current = now;
    if (prev && prev.v !== v) animate(el, [{ width: `${prev.width}px`, backgroundColor: prev.bg }, { width: `${now.width}px`, backgroundColor: now.bg }], { duration: DUR.medium, easing: EASE.outBold });
  }, [v]);
  return (
    <span ref={ref} className={`verdict verdict-${v} ${compact ? 'verdict-compact' : ''}`} role="status">
      <svg aria-hidden="true" className="verdict-icon" viewBox="0 0 10 10" width="10" height="10" fill="currentColor">{ICON[v]}</svg>
      {META[v]}
    </span>
  );
}

/** One plain-English sentence summarising the verdict. `live`: its code is already in production (R48). */
export function verdictCopy(result, live = false) {
  const open = result.findings.filter((f) => !f.acknowledged);
  const must = open.filter((f) => f.level === 'must').length;
  const should = open.length - must;
  const accepted = result.findings.length - open.length;
  const review = should ? `, ${should} to review` : '';
  const blockers = `${must} blocker${must > 1 ? 's' : ''}`;
  if (result.verdict === 'blocked') return live ? `Already in production with ${blockers}${review}` : `${blockers} before this can ship${review}`;
  if (result.verdict === 'care') return `${should} thing${should > 1 ? 's' : ''} the team already knows about this area`;
  return accepted ? `Ready, with ${accepted} accepted risk${accepted > 1 ? 's' : ''} on record` : 'Ready to ship';
}
