# Flashback roadmap

What comes next, ordered by how much each milestone moves the Codegeist 2026 score. Each one has acceptance criteria
that someone else can check. Milestone names continue the series in the branch history (M3 to M13, then R5 to R20). Rewritten on 19 Dec around a 90+ target.

**Deadline: Tuesday 22 December 2026, 12:00 PT (21:00 Berlin).** Judging runs 5 January to 3 February 2027. Five
criteria count 20% each: Technological implementation, Design, Potential impact, Innovation/idea, Presentation.
Judges test through the installation link and watch a video of under 5 minutes.

## Where Flashback stands

Target: **90 or more of 100**. Scores are 0 to 10 per criterion, 20% each, judged honestly against the published
rubric and the four judge types (executive, design, senior engineer, security).

| Criterion | 18 Dec (`ba31586`) | 19 Dec morning | 19 Dec evening | 19 Dec night | 19 Dec late | With Phyo's steps done | What still moves it |
|---|---|---|---|---|---|---|---|
| Technological implementation | 8 | 8.5 | 8.5 | 9 | 9.5 | 9.5 | Check this install passing on an installed site, and `forge eligibility` passing |
| Design | 6 | 7.5 | 8.5 | 9 | 9 | 9 | The panel on a real site checked against the sandbox's look |
| Potential impact | 5 | 7.5 | 8.5 | 8.5 | 9 | 9.5 | The video shows a release manager's decision, start to finish |
| Innovation / idea | 6 | 8 | 9 | 9 | 9.5 | 9.5 | The plan graded by the incident that tests it, and a failed plan turned into the next lesson |
| Presentation | 4 | 7 | 7.5 | 8.5 | 8.5 | 9.5 | Live sandbox after the merge, the install link and the video |
| **Total (of 100)** | **58** | **77** | **84** | **88** | **91** | **94** | |

**Honest reading (19 Dec late).** After reading 24 competing repositories in this track, the gaps were live
development data, a dashboard surface for leads, decisions that notice when they go stale, and a single page of checked
facts. All four are built now, in the app and in the sandbox: pull requests and deployments from the Teamwork Graph
with a red line when a blocked change is already in production, a release sign-off dashboard gadget, accepted risks
that lapse when their evidence grows, the fewest steps to Go with Markdown copy, and FACTS.md with a test over every
count in the docs. That earns about 91 now. The strongest competitor still leads on live proof (a recorded video and a
working install) and on test volume; the install, **Run the check**, a live Teamwork Graph check and the video close the
first, which is why the column with Phyo’s steps reads about 94. I would not claim more before judges see the video.

**Honest reading (19 Dec night).** The repository earns about 88 now. What moved it since the evening: a first screen
that shows the real-data result instead of describing it (Fault lines), the area's history rewinding under every verdict
(the memory strip), an install that checks itself (ten checks, one button), and accessibility proven rather than
claimed (axe-core on all 17 screens in light and dark, zero issues, in the judge's own browser and in every e2e run),
plus a one-page judge guide. With PR #29 merged, the app installed with **Run the check** passing, `forge eligibility`
passing and the video recorded, it reaches about 92. I would still not claim 95 for any entry before judges see it: the
last points are in the video and in how the real-site panel looks next to the sandbox.

**Earlier reading (19 Dec evening).** The repository earned about 84: everything is built, tested (272 unit tests
and a 28-step end-to-end run of the sandbox story) and checked by eye on a published preview, but judges can't see it
yet without the merge, and there is no video or install link. With PR #29 merged, the app installed and verified, and
the video recorded to `docs/DEMO_SCRIPT.md`, it reaches about 89. The step from 89 to 92 or more is the video itself
(Presentation 9.5 needs a clear, captioned, under-4-minute story with the bite and the plan review at its centre) and
the real-site panel matching the sandbox's look (Design 9). I would not claim 95 for any entry before judges see it.

What changed on 19 Dec night, by criterion:

- **Design:** R43 Fault lines (GitLab.com's 385 change-caused incidents as a 3D city on a plain 2D canvas, with a table
  fallback), R44 the memory strip on the panel, and R46 zero axe issues on 17 screens in both themes after fixing six
  (a duplicated heading, loop node names, small targets, links inside dark stamps, heading order).
- **Technological implementation:** R45 Check this install (ten probes, one resolver each, admin only, never throws)
  on the installed app's admin page, and R46 the accessibility check in e2e and in the sandbox. 277 unit tests, 31
  e2e steps.
- **Presentation:** JUDGES.md, a story GIF that opens on the real data and ends on the install check, refreshed
  screenshots, and the demo script opening on Fault lines.

What changed on 19 Dec evening, by criterion:

- **Innovation:** R41 plan review. When an incident tests a signed plan, the people handling it grade it (worked,
  partly, did not work); the grade is signed into the change's ledger, counted on Outcomes, and a failed plan becomes a
  drafted lesson for the next pre-mortem. No change-risk tool we found closes this loop.
- **Impact:** R34 release sign-off (go, go with risks, hold; publish to Confluence; a Rovo action) and R35 the JSM
  change request view, which sits beside Atlassian's own risk assessment instead of competing with it
  (`docs/ATLASSIAN_FIT.md`).
- **Design:** welcome screen, a tour docked in the page instead of floating over buttons, every screen checked by eye
  on a published preview, 12 screenshots and a story GIF.
- **Presentation:** README gallery and story GIF, a demo script built around the bite and the plan review, and an
  updated Devpost text and checklist.

What only Flashback has, and what every milestone should make easier to see:

1. **Who accepted which risk, and whether it bit back.** Signed decision records with outcomes.
2. **Lessons that check themselves, in Jira and in the pull request.** A postmortem line blocks the exact line of a diff.
3. **Honest proof.** Replay as of each day; two pre-registered real-data studies, published either way.

Positioning line for every surface: _Atlassian tells you a change looks risky. Flashback tells you who already decided
that exact risk was fine last time, and what happened._

### Does Bitbucket help? Yes, through the pipeline, not a Bitbucket app

A Forge app installed in Bitbucket can't read the Jira site's lessons without leaving Atlassian (it would need egress,
which costs Runs on Atlassian). So the lesson reaches Bitbucket the other way round: Bitbucket Pipelines calls a Forge
web trigger with the diff, and the result comes back as a Code Insights report and an annotation on the exact line of
the pull request. Same for GitHub Actions. It moves Innovation (the lesson travels from a postmortem to a line of code),
Impact (it meets developers where config changes happen) and Technological implementation (a real, tested path, not a
demo). Done in R30.

## Done in PR #29 (19 Dec)

| Milestone | What landed | Verified by |
|---|---|---|
| R43 Fault lines | GitLab.com's 2023–24 change-caused incidents as a 3D city on the welcome screen and in Accuracy: play, scrub, turn, select a service | `test/gitlab-quakes.test.js` (parity with the study), e2e, checked by eye in light and dark |
| R44 Memory strip | The area's incidents, postmortems, runbook reviews and accepted risks on one rewinding line under the verdict | `test/strip.test.js`, e2e, checked by eye |
| R45 Check this install | Ten checks on the admin page, one call each, with how to fix anything that fails | `test/siteCheck.test.js`; admin page of the installed app only; not yet run on a real site |
| R46 Accessibility | axe-core on every sandbox screen in e2e (18 now), and a button that runs it in the browser in light and dark | e2e; zero issues in a real browser on every screen check |
| R47 Decisions that lapse | An accepted risk signs the evidence it saw; new evidence later (an incident, lessons for the incident it covered) keeps it on record but stops it counting, and the card says what is new | `test/basis.test.js`, sandbox flow in a real browser |
| R48 Where the code stands | Pull requests and deployments from the Teamwork Graph, as the viewer; a blocked change already in production gets a red line | `test/shipState.test.js`, e2e, real browser |
| R49 Fewest steps to Go | Sign-off names which blocked changes to fix or move; Copy as Markdown; Rovo returns the same path | `test/pathToGo.test.js`, e2e |
| R50 Dashboard gadget | One project's release sign-off on any Jira dashboard, with a project picker | e2e, real browser |
| R51 Facts | FACTS.md, what was seen working versus only tested, and a test over every count in the docs; a comparison by kind of tool in the README | `test/facts.test.js` |
| R52 Lessons about code | A lesson can end with `code "a" needs "b"` or `code never "a"`: the pull request and `check-diff` stop on the exact line. Replayed over 65,719 real commits: 199 of 217 stops right. Panel, welcome page and phone layout made shorter | `test/codeguards.test.js`, `test/code-rule-proof.test.js`; [result](code-rule-result.md) |
| R24 (study 2) | Pre-registered GitLab.com study: Q1 go (191 of 385, 49.6%), Q2 narrow no-go (1.497× the baseline, bar 1.5×); in the Accuracy tab | `test/gitlab-proof.test.js` recomputes from the snapshot |
| R21 (most) | README rewrite, DEVPOST.md, DEMO_SCRIPT.md, SUBMISSION_CHECKLIST.md, CI.md, SECURITY.md, LICENSE | Proof numbers pinned by `test/proof-parity.test.js` |
| R23 | The sandbox's incident follows the accepted risk; fixes never raise the count; tour step 2 fast-forwards; "Blocker" replaces "Must fix" everywhere, Rovo and MCP included | `test/story.test.js` |
| R25 | Sandbox with a project sidebar, floating tour, light and dark toggle, and pull request, Rovo and Claude Code views on the real engine | Builds; not yet checked by eye |
| R27 | SECURITY.md, signing status on the admin page, prompt-injection tests and agent instruction | `test/injection.test.js` |
| R29 | Background re-check on issue create and edit keeps `flashbackVerdict` current | `test/autocheck.test.js` |
| R33 | Draft lessons with AI: Claude on Forge LLMs, validated against the incident's facts, guards only on a setting the cause set; sandbox stand-in labelled | `test/aiLessons.test.js`, e2e |
| R31 | The panel leads with the strongest reason; review items past the third card fold | `test/panel.test.js`, e2e |
| R30 | CI gate: web trigger, hashed token, project limit, `ci/flashback-check.sh`, Bitbucket Code Insights and GitHub annotations | `test/ci.test.js`, `test/ciauth.test.js`, and a local pipeline run against `scripts/ci-mock-server.mjs` |

## Still to do before the deadline, in order

Steps marked **(Phyo)** need Phyo's accounts, voice or site.

### R22 The video (under 3:30)

Presentation (20%), and it is how most judges meet Design and Impact.

Storyboard, one idea per scene:

| Time | Scene | On screen | Line |
|---|---|---|---|
| 0:00 | Problem | Cover, then one sourced number | "Most outages start with a change. The warning is usually already written down, in last quarter's postmortem." |
| 0:15 | Who | Jira issue TIX-61 | "This is for the engineering manager who signs off Friday's release." |
| 0:25 | Blocked | Panel: Blocked, lesson quoted | "Flashback found the lesson from the double-sold seats and blocked the change." |
| 0:50 | Fix and accept | One-click fix; accept a review item with a plan | "Fixes are one click. Anything else needs a reason and a name." |
| 1:20 | It bites | Simulated on-sale incident, suggested cause, the receipt | "Days later, the risk that was signed for came back. The incident already knows who accepted it, and why." |
| 1:50 | Learn | Write the lesson with a guard, dry run | "The team writes the lesson once. The dry run shows it would have flagged 2 of 8 past changes, one of which caused an incident." |
| 2:15 | Proof | Timeline Play, arcs light up | "Before you trust it, it replays your own history: 4 of 5 incidents had a warning first." |
| 2:40 | Everywhere | Rovo answer, then Claude Code `check-diff` stops a push | "Same verdict in Rovo and in your coding agent." |
| 3:05 | Close | Tagline, real-data result, what's next | "Flashback remembers every risk you accepted, and tells you when it bites." |

- [ ] Under 3:30, uploaded public to YouTube **(Phyo)**; captions corrected for Forge, Rovo, Jira, Flashback.
- [ ] Problem and audience stated in the first 20 seconds.
- [ ] Recorded on an installed site, not only the sandbox; anything simulated is labelled on screen.
- [ ] Every number on screen matches the README and DEVPOST.md (add a test like `proof-parity` for the script's
  numbers if they come from code).
- [ ] Browser zoom 110 to 125%, readable on a phone; no personal data or real colleagues on screen.
- [ ] Screenshots for the README gallery and Devpost, checked by eye in light and dark (needs a browser that can open
  the sandbox: the published sandbox after merge, or a local headless browser).

### R28 The judge's install path, and Marketplace

Technological implementation (judges test installs), bonus prize.

- [ ] On a fresh Forge demo site: install from the shared link, Load demo, hero issue Blocked, in under 5 minutes.
  Demo loader shows a step checklist with progress (as asked-and-answered's).
- [ ] The loader's last step links the three issues the judge should open first.
- [ ] Rovo agent conversation starters match the testing steps.
- [ ] Installation link created in the developer console **(Phyo)**; answers on the distribution form are Phyo's.
- [ ] Optional bonus: Marketplace listing submitted for review, with listing copy, privacy page and support contact
  drafted in `docs/marketplace.md`; Phyo reads and accepts the partner terms and submits **(Phyo)**. The review
  ticket link goes in Devpost.
- [x] `forge deploy` and `forge eligibility` pass with the new web trigger and issue triggers (Dec 20: the web trigger had to become static to stay Runs on Atlassian; dev 5.0.0, prod 3.0.0).

### R26 Fewer, sharper flags: measured, and dropped for now

Measured on 19 Dec on the demo replay (17 shipped changes): turning **Stale runbook** and **No rollback plan** off
changes nothing (still 10 flags, 4 of 5 caught), because other checks already flag the same changes. Turning **Area
broke before** off cuts flags to 9 but loses INC-17 (3 of 5). All three off: 6 flags (35%), precision 50%, but 3 of 5.
So the defaults stay. Teams tune them on their own history with the what-if panel, which recomputes recall and precision
as they go. The CI gate already follows the real-data result: history never fails a build.

### R31 The panel opens on one sentence and one button

Design (executive and design judges see the panel first).

- [ ] Above the fold at 1280 x 800: the verdict, one sentence naming the strongest reason ("This change repeats the
  INC-19 lesson: seat hold must stay at 5 or more"), one primary button.
- [ ] At most three cards open; the rest folded under "3 more things the team knows about booking".
- [ ] The accepted-risk box quotes the person's reason first, then the finding title.
- [ ] Panel tests assert the first sentence and the fold.

### R32 Teamwork Graph: the pull request and the deployment behind a change

Technological implementation, Innovation, Teamwork Graph bonus. Needs a site to verify **(Phyo)**.

Checked on 19 Dec against Forge's docs ([call the Teamwork Graph API](https://developer.atlassian.com/platform/forge/call-the-teamwork-graph-api/)):
the API is in Preview, new apps can't send raw Cypher (only curated or saved queries), each object type needs its own
`read:graph:*` scope that an admin grants, and a missing scope returns an empty result rather than an error. So this
can't be built blind: it needs a site to save the query on and confirm results, and a deploy that adds scopes.

- [ ] Read pull requests and deployments linked to the work item through the Teamwork Graph; show them in the map's
  "who and what" ring and use the deploy time, when present, for suspects and outcomes.
- [ ] Show the CI gate's last result for the linked pull request in the panel ("PR #42: Flashback check failed on line 3").
- [ ] Degrades to today's behaviour when the graph has nothing, with a test.

### R33 Lessons drafted from prose, rules still decide

Innovation.

- [ ] On "Write the lessons", Claude through Forge LLMs proposes check rules from the postmortem's own sentences
  (`seat_hold_minutes >= 5`), each quoting its sentence. Nothing is saved until a person approves.
- [ ] Every proposal runs the existing dry run first; proposals that quote nothing are dropped.
- [ ] Works the same without the model (manual entry).

### R34 One page for the release sign-off

Impact (executive judges).

- [x] Release Radar gains "Sign-off" for a fix version: open blockers, every accepted risk with its owner and plan, and
  how past accepted risks in those areas turned out. One button publishes it as a Confluence page for the change board.
- [x] Counts per change, never per person. (`test/signoff.test.js`, e2e)

### R35 Beside Atlassian's own risk assessment

Impact, Atlassian judges.

- [x] When a JSM change request links to a Jira change, Flashback's verdict and strongest lesson appear on it, so it
  complements Prevention Center rather than competing with it. (`test/changeRequest.test.js`, e2e; the seeder opens one)

## Tier 3: the bigger product (for the pitch's "What's next", built after judging)

| Milestone | What it adds | Why it matters |
|---|---|---|
| R36 Lessons as code | Check rules live in the repo (`.flashback/lessons.yml`) and run in CI on the real diff, through MCP or a small CLI | Meets developers where config changes happen; works for GitHub, GitLab and Bitbucket |
| R37 Merge check | Bitbucket merge check once a Forge app can read the Jira site's lessons without leaving Atlassian | Closes the gap Precedent fills today |
| R38 Areas without components | Areas from Compass components, CODEOWNERS paths and services, not only Jira components | Most teams don't keep Jira components tidy |
| R39 Checks that calibrate | Each check's weight learns from its own outcomes on this site, shown as "earned 3 of 4" | Fewer false alarms every month; a visible learning loop |
| R40 Audit evidence | Export the signed ledger as change-management evidence for SOC 2 and ISO 27001 reviews | A buyer with a budget: compliance and security leads |
| R42 Across the organisation | Rollup of accepted risks and outcomes across projects, counts only | The engineering director's view |

## Done before 19 Dec

| Milestone | What shipped |
|---|---|
| M3 to M13 | Incident backlink, interactive map, reset demo, Release Radar, Rovo and MCP, Confluence byline, tamper-evident ledger, demo moments, risk trend, learning loop, evaluation scorecard |
| R5 to R11 | Judge sandbox, rebrand to Flashback, time scrubber, one vocabulary, pre-mortem plan, lesson guards, check-diff, incident-first receipt, known then and known now |
| R13 to R15 | Radar story order, motion moments, bite scene, proof view beside chance and a naive baseline, Apache Flink pre-registered test |
| R17 to R20 | Guard dry run, evidence words, hidden incident count, outcomes for every decision record, verdict glance and searchable verdict, cause suggestions, polish and accessibility |
