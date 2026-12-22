# For judges

**Flashback** shows you the incident report you'd be writing before you accept a risk, and opens it on the incident if the
risk comes true: what you signed, next to what happened. It also puts the lessons your team wrote after past incidents in
front of the next change, and stops a change that breaks one, in Jira and on the line of code. On GitLab.com's real production tracker, **191 of 385 incidents caused by a change
(49.6%) hit a service whose team had already written an incident review.** One lesson, written as a rule about code and replayed over **65,719 real commits**, was
right in 92% of its stops.

Rather watch first? The [demo video](https://youtu.be/FF1Ag87xvQg) takes 3:20.

## Three minutes, nothing to install

The [browser sandbox](https://te-tee.github.io/Flashback/) runs the app's real engine and screens on Stagedoor, a
fictional ticketing company, with an in-memory Jira, Jira Service Management and Confluence. Nothing leaves the page.

The first three rows are the story, and the tour on the page walks you through them.

| Time | Where | What to look for |
|---|---|---|
| 0:00 | **Start here** | The idea in one sentence, and two true stories from public records: GitLab.com shipping the same bad change twice in an evening, and a line in Apache Airflow that took 719 days to fix. |
| 0:20 | **TIX-61**, blocked, then signed | The INC-19 lesson blocks it. **Set seat_hold_minutes to 5**, then **Add Robin Ito (demo) as reviewer**. On the INC-17 card press **Accept risk…**: this is **the incident report you'd be writing**. Add a plan, sign, and release. |
| 1:10 | **Friday's incident** | Simulated, and labelled so. **Link as cause**: the sealed report opens, what you signed next to what happened. Then grade the plan: **Did not work**. |
| 1:40 | **Type your own code** | A pull request you can type in. The check answers on every keystroke. Try to fool it with a comment, then bring your own lesson and your own code further down. |
| 2:20 | **Release sign-off** | Hold, and the fewest steps to Go. Its other tabs: **Outcomes**, **Timeline → Play** (warnings before 4 of 5 incidents), **Accuracy** (a code lesson replayed over 65,719 real commits, and the GitLab.com study). |
| Later | **More** | TIX-63 (blocked, but already in production), a JSM change request, Rovo, Claude Code, the dashboard gadget, and **Check accessibility**: axe-core on all 18 screens in light and dark, in your own browser. |

## On your own site (10 minutes)

**You need** Jira, Jira Service Management and Confluence as a site admin; Rovo for the agent (a
[Forge demo site](https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/) has all of them).

1. **Install** from the installation link in the README (Jira, then Confluence).
2. **Load the demo:** Jira settings → Apps → Flashback → **Load demo scenario** (a minute or two). When it's done, the
   page says **Demo loaded. Start with TIX-…**: that is the hero change, the sandbox's TIX-61. Keys on a site depend on
   how often the demo was loaded, so the steps below name issues by what they are.
3. **Check it:** **Check this install** at the top of the same page: **Run the check**. Expect every required check to
   pass; AI drafting and the CI gate are optional and say how to turn them on.
4. **Try it:** the seven steps in [Test it as a judge](README.md#test-it-as-a-judge), starting on the hero change.
5. **Rovo:** Ask Rovo → **Flashback** → "Can TIX-… ship?" with the hero's key. **MCP:** the same ten actions as tools
   for your coding agent.
6. **Pipeline:** admin page → CI gate token, then the step in [docs/CI.md](docs/CI.md) on Bitbucket Pipelines or
   GitHub Actions. A real run, failing on the exact line:
   [a real Bitbucket pull request](docs/media/screens/16-bitbucket-pr-live.jpg).

## The five criteria, and where each shows

| Criterion | Where to look |
|---|---|
| Technical implementation | One Forge app on Jira, JSM and Confluence: issue panel and side-panel lozenge, a searchable verdict property, workflow validator, Release Radar, a dashboard gadget, admin page, Confluence byline, pull requests and deployments from the Teamwork Graph, a Rovo agent with ten actions and three skills, an MCP server, and a CI gate web trigger for Bitbucket and GitHub ([manifest.yml](manifest.yml)). One pure engine ([src/engine](src/engine)) behind every surface and the sandbox. Decision records are HMAC-signed and chained. `npm test`: 326 tests; `npm run e2e`: 57 end-to-end checks of the judge's story plus axe on every screen. Every number is checked by a test: [FACTS.md](FACTS.md). |
| Design | Atlassian Design System tokens in light and dark; no automated accessibility issues (axe 4.14, WCAG 2.2 A and AA plus best practice) on 18 screens in either theme, checked in the judge's own browser. The panel leads with one reason and one button. Motion respects reduced-motion settings. |
| Potential impact | Most outages start with a change (37% binary, 31% configuration in Google's postmortem analysis). GitLab.com's own records show the same bad change going out twice in one evening. The release manager gets one signed page per release; the developer gets the lesson in Jira and on the exact line of the pull request. |
| Innovation | Replay as of each day, so accuracy can't peek ahead. You read the incident report before you accept the risk; it is signed, sealed, and opened by the incident that tests it, expected next to actual. Each acceptance covers only the evidence its owner saw and lapses when that grows, and the incident grades the plan, not the person. Lessons written as rules, about a setting or the code itself, travel from a postmortem to the line that breaks them. |
| Presentation | The sandbox tour, the [demo script](docs/DEMO_SCRIPT.md), this page, the README and [FACTS.md](FACTS.md) (every number, what checks it, and what was seen working versus only tested). |

## Every number, and where it comes from

| Claim | Number | Proof |
|---|---|---|
| GitLab.com incidents caused by a change that hit a service with a review on file (pre-registered) | **191 of 385 (49.6%)**, 95% interval 44.6 to 54.6% | [gitlab-result.md](docs/gitlab-result.md), [prereg-2.md](docs/prereg-2.md); recomputed by `test/gitlab-proof.test.js`; the 3D view's data by `test/gitlab-quakes.test.js` |
| Can a lessons rule predict which GitLab.com change breaks? | **No-go:** 1.497× the naive baseline, bar 1.5× | same |
| A lesson about code, replayed over 65,719 real commits in four open-source projects | **199 of 217 stops right (92%)**; 225 of 243 bad calls caught | [code-rule-result.md](docs/code-rule-result.md), [method](docs/code-rule-method.md); `test/code-rule-proof.test.js` |
| How long the 26 of those lines that were fixed later had waited | Middle value **374 days**, 14 of them over a year | [code-rule-result.md](docs/code-rule-result.md); `test/code-rule-proof.test.js` |
| Two true stories: GitLab.com on 20 June 2022, and one line in Apache Airflow | 123 minutes, reverted, the same change back after 61 minutes for another 73; 719 days until the timeout was added | Links on the sandbox's start page; `test/stories.test.js` checks both against the snapshots in `data/` |
| Demo replay | Warned before 4 of 5 incidents a release caused | `test/proof-parity.test.js` |

Flashback doesn't claim to predict which change breaks. It claims what the data supports: about half of these
incidents hit a service that already had an incident review. That isn't special to changes (incidents with other causes:
48.0%), and a review of the same service isn't always the same lesson. Flashback's job is to put it in front of the next
change.
