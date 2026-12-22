# Flashback roadmap

What was built, what is left before the deadline, and what comes after. Each milestone has acceptance criteria that
someone else can check. Milestone names continue the series in the branch history (M3 to M13, then R5 to R54).

**Deadline: Tuesday 22 December 2026, 12:00 PT (21:00 Berlin).** Judging runs 5 January to 3 February 2027.

What Flashback is built around:

1. **You read the incident report before you accept the risk.** It is signed with your name and plan, and opened by the
   incident that tests it.
2. **Lessons that check themselves, in Jira and in the pull request.** A postmortem line blocks the exact line of a diff.
3. **Honest proof.** Replay as of each day; real-data studies written down before they were run, published either way.

### Does Bitbucket help? Yes, through the pipeline, not a Bitbucket app

A Forge app installed in Bitbucket can't read the Jira site's lessons without leaving Atlassian (it would need egress,
which costs Runs on Atlassian). So the lesson reaches Bitbucket the other way round: Bitbucket Pipelines calls a Forge
web trigger with the diff, and the result comes back as a Code Insights report and an annotation on the exact line of
the pull request. Same for GitHub Actions. The lesson travels from a postmortem to a line of code, where the change happens. Done in R30.

## Done on 22 Dec

| Milestone | What landed | Verified by |
|---|---|---|
| R53 The incident you're signing for | Accepting a risk shows the incident report you would have to write if the old incident happened again, copied from that incident, the lesson and the change. It is signed with your plan and sealed on the change. When an incident is linked to the change, the report opens next to what really happened | `test/expected.test.js`, e2e, real browser in light and dark |
| R54 Type your own code | The sandbox's pull request takes typing and checks every keystroke; a second box runs any lesson against any code | `test/codeguards.test.js`, e2e, real browser |
| Two true stories | GitLab.com, 20 June 2022, and one line in Apache Airflow, each linked to its public record | `test/stories.test.js` checks dates and minutes against the snapshots in `data/` |
| Three opening scenes | Blocked, signed, it came back; every other screen sits under More. Release Radar opens on Sign-off | e2e, real browser |
| Comments don't satisfy a lesson | `release_seat(x)  # TODO is_unpaid` no longer passes. The 65,719-commit replay was run again: same stops as after the first correction | `test/codeguards.test.js`; [result](code-rule-result.md) |

## Done from 19 to 22 Dec

| Milestone | What landed | Verified by |
|---|---|---|
| R43 Fault lines | GitLab.com's 2023–24 change-caused incidents as a 3D city on the welcome screen and in Accuracy: play, scrub, turn, select a service | `test/gitlab-quakes.test.js` (parity with the study), e2e, checked by eye in light and dark |
| R44 Memory strip | The area's incidents, postmortems, runbook reviews and accepted risks on one rewinding line under the verdict | `test/strip.test.js`, e2e, checked by eye |
| R45 Check this install | Ten checks on the admin page, one call each, with how to fix anything that fails | `test/siteCheck.test.js`; seen passing on the live site |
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
| R34 | Release sign-off for a fix version: open blockers, accepted risks with owner and plan, how earlier ones turned out; publishes to Confluence | `test/signoff.test.js`, e2e |
| R35 | Flashback's verdict and strongest lesson on a JSM change request, beside Atlassian's own risk assessment | `test/changeRequest.test.js`, e2e |
| R31 | The panel leads with the strongest reason; review items past the third card fold | `test/panel.test.js`, e2e |
| R30 | CI gate: web trigger, hashed token, project limit, `ci/flashback-check.sh`, Bitbucket Code Insights and GitHub annotations | `test/ci.test.js`, `test/ciauth.test.js`, and a local pipeline run against `scripts/ci-mock-server.mjs` |

## Still to do before the deadline, in order

Steps marked **(Phyo)** need Phyo's accounts, voice or site.

### R22 The video (under 5:00)

The script is in [DEMO_SCRIPT.md](DEMO_SCRIPT.md).

- [ ] Uploaded public to YouTube **(Phyo)**; captions corrected for Forge, Rovo, Jira, Flashback.
- [ ] Problem and audience stated in the first 20 seconds.
- [ ] Recorded on an installed site, not only the sandbox; anything simulated is labelled on screen.
- [ ] Browser zoom 110 to 125%, readable on a phone; no personal data or real colleagues on screen.

### R28 The install path, and Marketplace

- [ ] On a fresh Forge demo site: install from the shared link, Load demo, hero issue Blocked, in under 5 minutes.
  Demo loader shows a step checklist with progress.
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

## Later: the bigger product

| Milestone | What it adds | Why it matters |
|---|---|---|
| R36 Lessons as code | Check rules live in the repo (`.flashback/lessons.yml`) and run in CI on the real diff, through MCP or a small CLI | Meets developers where config changes happen; works for GitHub, GitLab and Bitbucket |
| R37 Merge check | Bitbucket merge check once a Forge app can read the Jira site's lessons without leaving Atlassian | The lesson stops the merge itself, not only the build |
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
