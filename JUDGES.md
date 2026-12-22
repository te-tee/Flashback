# For judges

**Flashback** puts the lesson your team already wrote after an incident in front of the next change, blocks a change
that breaks it, and keeps a signed record of every risk someone chose to accept, so the incident that follows already
knows who decided what, and why. On GitLab.com's real production tracker, **191 of 385 incidents caused by a change
(49.6%) hit a service whose team had already written an incident review.** One lesson, written as a rule about code and replayed over **65,719 real commits**, was
right in 92% of its stops.

## Three minutes, nothing to install

The [browser sandbox](https://te-tee.github.io/Flashback/) runs the app's real engine and screens on Stagedoor, a
fictional ticketing company, with an in-memory Jira, Jira Service Management and Confluence. Nothing leaves the page.

| Time | Where | What to look for |
|---|---|---|
| 0:00 | **Start here** | Fault lines: GitLab.com's two years of change-caused incidents rise as a 3D city, blue where a review was already on file. **Explore it** opens the full view; drag to turn, select a plate. |
| 0:30 | **TIX-61** | Blocked by the INC-19 lesson. The strip under the verdict shows the area's past, oldest first: incidents, postmortems, the risk accepted last time. Press **Map** for everything the check looked at. **Set seat_hold_minutes to 5**, then **Add Robin Ito (demo) as reviewer**. |
| 1:00 | **Pull request #42** | Two lessons from one incident fail the pipeline, each on its own line: a setting and a missing check in the code. Fix both and push: green. |
| 1:20 | **It bites** | Fast-forward to Friday. The accepted load-test risk comes back; the incident suggests its cause. **Link as cause**, then grade the signed plan: **Did not work**. |
| 1:50 | **TIX-63** | Still blocked, but its code is **already in production**: the panel says so in red, with the pull request and the deploy, read from the Teamwork Graph on a real site. |
| 2:00 | **Release Radar** | **Timeline → Play** (warnings before 4 of 5 incidents), **Outcomes**, **Sign-off** (Hold, the fewest steps to Go, publish to Confluence or copy as Markdown), **Accuracy** (a code lesson replayed over 65,719 real commits, and the GitLab.com study). |
| 2:30 | **Dashboard gadget** | The same sign-off on a Jira dashboard. **Configure** shows its project picker. |
| 2:40 | **Check accessibility** | **Check every screen**: axe-core on all 18 screens in light and dark, colour contrast included, in your own browser. |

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
| Technical implementation | One Forge app on Jira, JSM and Confluence: issue panel and side-panel lozenge, a searchable verdict property, workflow validator, Release Radar, a dashboard gadget, admin page, Confluence byline, pull requests and deployments from the Teamwork Graph, a Rovo agent with ten actions and three skills, an MCP server, and a CI gate web trigger for Bitbucket and GitHub ([manifest.yml](manifest.yml)). One pure engine ([src/engine](src/engine)) behind every surface and the sandbox. Decision records are HMAC-signed and chained. `npm test`: 307 tests; `npm run e2e`: 45 end-to-end checks of the judge's story plus axe on every screen. Every number is checked by a test: [FACTS.md](FACTS.md). |
| Design | Atlassian Design System tokens in light and dark; no automated accessibility issues (axe 4.14, WCAG 2.2 A and AA plus best practice) on 18 screens in either theme, checked in the judge's own browser. The panel leads with one reason and one button. Motion respects reduced-motion settings. |
| Potential impact | Most outages start with a change (37% binary, 31% configuration in Google's postmortem analysis). The release manager gets one signed page per release; the developer gets the lesson in Jira and on the exact line of the pull request. |
| Innovation | Replay as of each day, so accuracy can't peek ahead. Accepted risks become signed decision records with outcomes; each covers only the evidence its owner saw and lapses when that grows, and the incident that tests a plan grades it. Lessons written as rules, about a setting or the code itself, travel from a postmortem to the line that breaks them. |
| Presentation | The sandbox tour, the [demo script](docs/DEMO_SCRIPT.md), this page, the README and [FACTS.md](FACTS.md) (every number, what checks it, and what was seen working versus only tested). |

## Every number, and where it comes from

| Claim | Number | Proof |
|---|---|---|
| GitLab.com incidents caused by a change that hit a service with a review on file (pre-registered) | **191 of 385 (49.6%)**, 95% interval 44.6 to 54.6% | [gitlab-result.md](docs/gitlab-result.md), [prereg-2.md](docs/prereg-2.md); recomputed by `test/gitlab-proof.test.js`; the 3D view's data by `test/gitlab-quakes.test.js` |
| Can a lessons rule predict which GitLab.com change breaks? | **No-go:** 1.497× the naive baseline, bar 1.5× | same |
| A lesson about code, replayed over 65,719 real commits in four open-source projects | **199 of 217 stops right (92%)**; 225 of 243 bad calls caught | [code-rule-result.md](docs/code-rule-result.md), [method](docs/code-rule-method.md); `test/code-rule-proof.test.js` |
| Demo replay | Warned before 4 of 5 incidents a release caused | `test/proof-parity.test.js` |

Flashback doesn't claim to predict which change breaks. It claims what the data supports: about half of these
incidents hit a service that already had an incident review. That isn't special to changes (incidents with other causes:
48.0%), and a review of the same service isn't always the same lesson. Flashback's job is to put it in front of the next
change.
