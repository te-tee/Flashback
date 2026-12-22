// R46: the sandbox checks its own accessibility, in the judge's real browser. It walks every screen in A11Y_SCREENS in
// light and dark, runs axe-core (WCAG 2.2 A/AA and best practice, colour contrast included) and keeps the result.
// axe is loaded only when the button is pressed, so the sandbox stays small.
import { A11Y_SCREENS, A11Y_TAGS } from './a11yScreens.js';

let state = { running: false, step: 0, of: 0, label: '', result: null };
const subs = new Set();
const set = (patch) => {
  state = { ...state, ...patch };
  subs.forEach((f) => f(state));
};
export const a11yState = () => state;
export function onA11y(f) {
  subs.add(f);
  return () => subs.delete(f);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Check the settled screen: a background tab pauses entrance animations, and a half-faded card fails on contrast. */
const settled = async () => {
  for (const a of document.getAnimations()) {
    try { a.finish(); } catch { /* endless ones can't be finished, and don't fade text */ }
  }
  await sleep(50);
};
const pressTab = (label) => {
  const b = [...document.querySelectorAll('main button, main [role=tab]')].find((x) => x.textContent.trim().startsWith(label));
  b?.click();
  return !!b;
};

export async function runA11y({ themes = ['light', 'dark'], settle = 1500 } = {}) {
  if (state.running) return;
  const startHash = window.location.hash;
  const startTheme = document.documentElement.dataset.theme;
  const of = themes.length * A11Y_SCREENS.length;
  set({ running: true, step: 0, of, label: 'Loading axe-core…', result: null });
  const issues = [];
  let checked = 0;
  let passes = 0;
  try {
    const axe = (await import('axe-core')).default;
    for (const theme of themes) {
      document.documentElement.dataset.theme = theme;
      for (const sc of A11Y_SCREENS) {
        set({ step: checked + 1, label: `${sc.name}, ${theme}` });
        window.location.hash = sc.hash === window.location.hash ? '#/x' : window.location.hash;
        await sleep(30);
        window.location.hash = sc.hash;
        await sleep(settle);
        if (sc.tab) {
          pressTab(sc.tab);
          await sleep(settle);
        }
        await settled();
        const r = await axe.run({ exclude: [['.sb-a11y-run']] }, { runOnly: A11Y_TAGS, resultTypes: ['violations'] });
        passes += r.passes?.length ?? 0;
        for (const v of r.violations) {
          issues.push({ screen: sc.name, theme, id: v.id, impact: v.impact, help: v.help, count: v.nodes.length, where: v.nodes.slice(0, 2).map((n) => n.target.join(' ')) });
        }
        checked += 1;
      }
    }
    set({ result: { at: new Date().toISOString(), screens: A11Y_SCREENS.length, themes, checked, issues, version: axe.version } });
  } catch (e) {
    set({ result: { error: String(e?.message ?? e), checked, issues } });
  } finally {
    document.documentElement.dataset.theme = startTheme;
    set({ running: false, label: '' });
    window.location.hash = startHash || '#/a11y';
  }
}
