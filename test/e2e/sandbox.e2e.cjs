// End-to-end smoke test of the judge sandbox: bundles ui/sandbox with esbuild, runs it in jsdom, and walks the tour the
// way a judge would (fix, add reviewer, pull request red then green, fast-forward to the bite, Rovo, Claude Code, Radar,
// GitLab proof). Fails on any React error or missing step. Run: npm run e2e (needs npm --prefix ui install first).
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const root = path.resolve(__dirname, '../..');
const out = path.join(require('os').tmpdir(), 'flashback-sandbox-e2e.js');
execFileSync(path.join(root, 'ui/node_modules/.bin/esbuild'), ['sandbox/main.jsx', '--bundle', '--format=iife', `--outfile=${out}`, '--alias:@forge/bridge=./sandbox/bridge.js', '--loader:.js=jsx', '--jsx=automatic', '--define:process.env.NODE_ENV="development"', '--log-level=warning'], { cwd: path.join(root, 'ui'), stdio: 'inherit' });
const html = '<!doctype html><html lang="en"><body><div id="root"></div></body></html>';
const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://example.test/#/browse/TIX-61' });
const w = dom.window;
const errors = [];
w.addEventListener('error', (e) => errors.push(e.message));
w.console.error = (...a) => errors.push(a.map(String).join(' ').slice(0, 300));
w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; w.crypto = globalThis.crypto; w.structuredClone = structuredClone;
w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
w.Element.prototype.scrollIntoView = function () {};
w.HTMLCanvasElement.prototype.getContext = () => null; // no canvas in jsdom: Fault lines shows its table instead
w.scrollTo = () => {};
w.CSS = w.CSS ?? { escape: (s) => String(s).replace(/[^a-zA-Z0-9_-]/g, (c) => '\\' + c) };
w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
w.Element.prototype.animate = function () { return { finished: Promise.resolve(), cancel() {}, onfinish: null }; };
w.eval(fs.readFileSync(out, 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = () => w.document.body.textContent.replace(/\s+/g, ' ');
const click = (label) => {
  const b = [...w.document.querySelectorAll('button, a')].find((x) => x.textContent.trim().startsWith(label));
  if (!b) throw new Error('no button: ' + label);
  b.click();
};
const results = [];
const check = (name, ok, detail = '') => { results.push([name, !!ok]); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`); };
const go = async (h) => { w.location.hash = h; await sleep(600); };
(async () => {
  await sleep(1500);
  w.eval(fs.readFileSync(path.join(root, 'ui/node_modules/axe-core/axe.min.js'), 'utf8'));
  const screens = await import(path.join(root, 'ui/sandbox/a11yScreens.js'));
  const midway = []; // the two screens that only exist part-way through the story
  const axeNow = async (name) => {
    const r = await w.axe.run(w.document, { runOnly: screens.A11Y_TAGS, rules: { 'color-contrast': { enabled: false } } });
    for (const v of r.violations) midway.push(`${name}: ${v.id} ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}`);
  };
  // R40: the tour sits in the issue's own column, never on top of the panel
  check('tour sits beside the panel, not over it', !!w.document.querySelector('.sb-issue-main .sb-tour') && !w.document.querySelector('.sb-panel .sb-tour'));
  const t = text();
  check('the memory strip shows the area’s past under the verdict', /booking had \d+ incidents in the last \d+ months, the latest \d+ days? ago/.test(text()) && w.document.querySelectorAll('.mstrip-mark').length >= 4);
  // the square nobody could name: every kind of mark drawn is in the key under the strip
  const kinds = new Set([...w.document.querySelectorAll('.mstrip-mark .ms-pop > *:first-child')].map((g) => g.getAttribute('class')));
  const keyed = [...w.document.querySelectorAll('.mstrip-key svg > *')].map((g) => g.getAttribute('class'));
  check('every mark on the strip is named in its key', kinds.size >= 4 && [...kinds].every((k) => keyed.includes(k)), [...kinds].join(', '));
  check('the tour outlines the next button', w.document.querySelector('[data-tour=next]')?.textContent === 'Set seat_hold_minutes to 5');
  click('Map'); await sleep(500);
  check('the map ripples out from the change, with a name on every ring', w.document.querySelectorAll('.map .wave').length === 3 && w.document.querySelectorAll('.ring-label').length === 3);
  check('panel leads with the broken lesson', /breaks the lesson from INC-19/.test(t));
  check('counts under the lead', /2 blockers before this can ship, 3 to review/.test(t));
  check('review items past the third fold', /more things? the team knows/.test(t));
  click('Set seat_hold_minutes to 5'); await sleep(2500);
  check('the tour ticks the task off and moves to the next one', w.document.querySelectorAll('.sb-tasks .is-done').length === 1 && w.document.querySelector('[data-tour=next]')?.textContent.startsWith('Add Robin Ito'));
  click('Add Robin Ito (demo) as reviewer'); await sleep(2500);
  check('two fixes make it Ship with care, and the tour moves on to signing', /Ship with care/.test(text()) && /Step 2 of 3 · Signed/.test(text()));
  // R53: the incident you're signing for
  const typeIn = (el, v) => { Object.getOwnPropertyDescriptor(el.tagName === 'INPUT' ? w.HTMLInputElement.prototype : w.HTMLTextAreaElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const card = [...w.document.querySelectorAll('.finding')].find((c) => c.querySelector('.finding-title')?.textContent.startsWith('INC-17'));
  [...card.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Accept risk…').click(); await sleep(300);
  const report = () => w.document.querySelector('.report')?.textContent.replace(/\s+/g, ' ') ?? '';
  check('accepting a risk first shows the incident report you would be writing, as an “if”', /If INC-17 happens again/.test(report()) && /Seat map showed sold seats as free after SDK upgrade, like INC-17/.test(report()) && /2 hours last time/.test(report()) && /It isn’t a prediction/.test(report()));
  typeIn(w.document.querySelector('.ack-form textarea'), 'The seat-map alert fires, so we switch to the queue page and roll back.'); await sleep(100);
  check('the plan is written into the report as it is typed', /switch to the queue page and roll back/.test(report()));
  await axeNow('report to sign');
  click('Sign and accept risk'); await sleep(2500);
  check('the signed report is sealed on the change', /Sealed report\. Opens on the incident if TIX-61 causes one/.test(text()));
  await go('#/pr');
  let p = text(); check('pull request check fails on seat_hold_minutes: 3', /Flashback lesson check failed/.test(p));
  check('annotations quote both lessons, the setting and the code', /needs seat_hold_minutes ≥ 5/.test(p) && /needs "is_unpaid" with every "release_seat\("/.test(p));
  // R54: every added line can be typed over, and the check answers at once
  const line = (label) => w.document.querySelector(`.pr-line[aria-label="${label}"]`);
  typeIn(line('config/booking.yml, line 3'), '  seat_hold_minutes: 6'); await sleep(200);
  check('typing a longer hold clears that line, and the code lesson still fails the build', /breaks 1 lesson from INC-19/.test(text()));
  typeIn(line('src/seat_holds.py, line 43'), '        release_seat(hold.seat)  # TODO: is_unpaid'); await sleep(200);
  check('a comment that names the check doesn’t pass for the check', /breaks 1 lesson from INC-19/.test(text()));
  typeIn(line('src/seat_holds.py, line 43'), '        if is_unpaid(hold.order_id): release_seat(hold.seat)'); await sleep(200);
  check('writing the real check turns the build green', /Flashback lesson check passed/.test(text()));
  const answer = () => w.document.querySelector('.own-answer').textContent;
  check('a real line from Airflow is stopped by the lesson about timeouts', /Stopped on line 4/.test(answer()) && /719 days later/.test(answer()));
  typeIn(w.document.querySelector('#own-code'), 'resp = requests.get(jwks_url, timeout=30)'); await sleep(200);
  check('and passes with the fix the project made', /Passes/.test(answer()));
  typeIn(w.document.querySelector('#own-lesson'), 'No prints in the pipeline. — guard: code never "print("'); typeIn(w.document.querySelector('#own-code'), 'x = 1\nprint(x)'); await sleep(200);
  check('a visitor’s own lesson stops the visitor’s own code', /Stopped on line 2/.test(answer()));
  await go('#/bite');
  check('bite step offers a fast-forward', text().includes('Fast-forward to Friday'));
  // with the tour closed, the page itself still has the way on
  click('Tour'); await sleep(200);
  check('the bite page has its own fast-forward when the tour is closed', !w.document.querySelector('.sb-tasks') && !!w.document.querySelector('.sb-bite-go button'));
  click('Tour'); await sleep(200);
  click('Fast-forward to Friday'); await sleep(2500);
  check('the bite follows the accepted load-test risk', /Seat map froze under Friday’s on-sale load/.test(w.document.querySelector('h1')?.textContent ?? ''), w.document.querySelector('h1')?.textContent);
  // R41: link the cause, then grade the signed plan from the incident
  click('Link as cause'); await sleep(2500);
  check('the incident shows the decision and its signed plan', /The decision that let it ship/.test(text()) && /signed a plan in case INC-17 happened again/.test(text()));
  const opened = w.document.querySelector('.opened')?.textContent.replace(/\s+/g, ' ') ?? '';
  check('the seal opens: expected next to what happened', /The sealed report, opened/.test(opened) && /Seat map showed sold seats as free after SDK upgrade, like INC-17Seat map froze/.test(opened) && /bookingbookingSame/.test(opened) && /TIX-61TIX-61Same/.test(opened) && /Still open/.test(opened));
  await axeNow('opened report');
  check('no accessibility issues on the report to sign and the opened report (axe)', midway.length === 0, midway.join(' | '));
  const note = w.document.querySelector('.plan-note');
  typeIn(note, 'The seat-map alert only watches errors; the map froze without errors.');
  await sleep(100); click('Did not work'); await sleep(800);
  check('the plan review is recorded on the decision', /Plan did not work/.test(text()) && /reviewed by You \(sandbox\)/.test(text()));
  check('the story ends here, and the lesson can be written on the incident', /Step 3 of 3 · It came back · done/.test(text()) && /write the lesson on this incident/.test(text()));
  click('Draft from the facts with AI'); await sleep(800);
  check('the AI draft learns from the failed plan', /pre-mortem plan for booking must say how it notices a failure that raises no error/.test(w.document.querySelector('textarea')?.value ?? ''));
  await go('#/browse/CHG-12'); await sleep(1500);
  check('a JSM change request counts only the work still going out, beside JSM’s own risk score', /3 work items going out · 1 already shipped/.test(text()) && /This release caused INC-22/.test(text()) && /Jira Service Management scores this change request/.test(text()));
  await go('#/browse/TIX-61'); await sleep(1200);
  check('a shipped change reads Shipped everywhere on its page', /Flashback: Shipped/.test(text()) && /This release caused INC-22/.test(text()) && !/still time to fix/.test(text()));
  await go('#/rovo'); click('Can TIX-61 ship'); await sleep(300);
  check('Rovo says what the shipped change did, not whether it can ship', /Shipped: This release caused INC-22/.test(text()) && !/before this can ship/.test(text()));
  click('Who accepted risks'); await sleep(300);
  check('Rovo lists decision records with outcomes', /accepted risks? (are|is) on record/.test(text()));
  click('How accurate'); await sleep(300); check('Rovo explains accuracy honestly', /warned before/.test(text()) && /did no better than simple baselines/.test(text()));
  await go('#/agent'); click('Let the agent push'); await sleep(300);
  check('the coding agent is stopped on the exact line', /src\/seat_holds\.py:43 breaks the lesson from INC-19/.test(text()));
  click('Let it fix the code'); await sleep(300);
  check('and passes once it follows the lessons', /No lesson broken\. Pushed/.test(text()));
  await go('#/browse/INC-21'); await sleep(1500);
  click('Draft from the facts with AI'); await sleep(800);
  const ta = w.document.querySelector('textarea');
  check('AI draft fills the lessons box, labelled as a stand-in', ta && ta.value.split('\n').length >= 2 && /fixed stand-in for Claude/.test(text()));
  const firstLesson = ta.value.split('\n').map((x) => x.replace(/^[-•*\s]+/, '').trim()).find(Boolean);
  click('Review'); await sleep(200); click('Save lessons'); await sleep(1200);
  await go('#/radar'); await sleep(2500); click('Loop'); await sleep(600);
  check('the Loop shows the lesson just saved for INC-21', !/No lessons \(write them[^“]*INC-21/.test(text()) && text().includes(`INC-21 “${firstLesson.slice(0, 30)}`), firstLesson);
  click('Timeline'); await sleep(800);
  check('Release Radar opens on the sign-off', w.document.querySelector('[role=tab]').textContent === 'Sign-off');
  check('Release Radar timeline renders', /Your incident history, replayed/.test(text()));
  click('Accuracy'); await sleep(800);
  check('Accuracy opens on the replay over real commits', /replayed over 65,719 real commits: 92% of its stops were right/.test(text()));
  click('GitLab.com incidents'); await sleep(300);
  check('Accuracy shows the GitLab.com study', /191 of 385/.test(text()));
  await go('#/radar'); await sleep(800); click('Outcomes'); await sleep(500);
  check('Outcomes counts the tested plan', /1 signed plan tested by a real incident: 1 did not work/.test(text()));
  click('Sign-off'); await sleep(800);
  check('Sign-off holds the release and names the blocked change', /Hold/.test(text()) && /changes are blocked\. TIX-63: Depends on unfinished work|TIX-6\d: /.test(text()));
  check('Sign-off names the fewest steps to Go, and never offers to move a change that is already live', /Fewest steps to Go\. To reach Go: roll back TIX-63 or fix forward, because it's already in production\./.test(text()) && !/TIX-63[^.]*move it to the next release/.test(text()));
  check('Sign-off offers Copy as Markdown', /Copy as Markdown/.test(text()));
  click('Publish to Confluence'); await sleep(500);
  check('publishing the sign-off previews the Confluence page', /Release sign-off: TIX, all open changes/.test(text()));
  await go('#/dashboard'); await sleep(800);
  check('the dashboard gadget shows the same decision', /Release dashboard/.test(text()) && /Hold/.test(text()) && /open changes · \d+ blocked/.test(text()));
  click('Configure'); await sleep(500);
  check('the gadget settings list the projects', /Stagedoor Ticketing \(TIX\)/.test(text()));
  await go('#/browse/INC-19'); await sleep(1000);
  check('an incident linked to an older change says so, instead of asking for the link', /Caused by TIX-46/.test(text()) && !/Link this incident to the change/.test(text()));
  await go('#/browse/TIX-63'); await sleep(1200);
  check('TIX-63 warns it is already in production while blocked', /Already in Production with 1 blocker/.test(text()));
  w.location.hash = ''; await sleep(600);
  check('an empty address opens the welcome screen', /read the incident report you’d be writing/.test(text()) && /374 days/.test(text()));
  check('the start page tells two true stories, with their sources', /Reverted\. An hour later/.test(text()) && /719 days to fix one line/.test(text()) && w.document.querySelectorAll('.story-src a').length === 4);
  await sleep(400);
  check('Fault lines starts, or shows the same numbers where a canvas can’t be drawn', !!w.document.querySelector('.fl canvas') || /Woodhouse/.test(text()));
  // R46: every sandbox screen passes axe (WCAG 2.2 A/AA and best practice), the structural rules at least. jsdom draws
  // nothing, so colour contrast is checked in a real browser by the sandbox's own "Check accessibility" button.
  const a11y = [];
  for (const sc of screens.A11Y_SCREENS) {
    w.location.hash = '#/x'; await sleep(50); await go(sc.hash); await sleep(700);
    if (sc.tab) { click(sc.tab); await sleep(700); }
    const r = await w.axe.run(w.document, { runOnly: screens.A11Y_TAGS, rules: { 'color-contrast': { enabled: false } } });
    for (const v of r.violations) a11y.push(`${sc.name}: ${v.id} x${v.nodes.length} ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}`);
  }
  if (process.env.A11Y_VERBOSE) console.log(a11y.join('\n'));
  check(`no accessibility issues on the ${screens.A11Y_SCREENS.length} sandbox screens (axe)`, a11y.length === 0, a11y.slice(0, 4).join(' | '));
  check('no React or runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  process.exit(results.every(([, ok]) => ok) ? 0 : 1);
})().catch((e) => { console.log('FAIL', e.message, errors.slice(0, 5)); process.exit(1); });
