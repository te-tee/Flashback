# Flashback

### Teams keep shipping the change their own incident report warned about. Flashback stops that.

On 20 June 2022 a change slowed one of GitLab.com's canary servers. The team wrote it up and reverted it. **An hour
later, the same change went out again** ([first incident](https://gitlab.com/gitlab-com/gl-infra/production/-/issues/7284),
[second](https://gitlab.com/gitlab-com/gl-infra/production/-/issues/7286)). It isn't rare: on GitLab.com's public
tracker, **191 of 385 incidents caused by a change (49.6%) hit a service whose team had already written an incident
review** ([pre-registered study](docs/gitlab-result.md)). The lesson existed. Nobody saw it before the next change shipped.

Flashback puts that lesson in front of the next change in Jira, and on the exact line of code in the pull request. Before
anyone accepts a risk, it shows them **the incident report they'd be writing if it goes wrong**, copied from the last
time it did. They sign it with a plan. If an incident follows, the report opens on it, next to what really happened.

<p align="center">
  <a href="https://te-tee.github.io/Flashback/"><b>▶&nbsp;Try it in your browser</b></a> (nothing to install, guided tour)
  &nbsp;·&nbsp;
  <a href="https://developer.atlassian.com/console/install/3332a566-95bc-4ae4-8905-06125e71f431?signature=AYABeDZMe6NWNte91uHJB09ti48AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBgb9Gk5aGrNTNIsLpHU5ixQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLDJgUBYaugLBUbuAAIBEIA77wi4DJVTGK%2FU2FdShtMR%2Bvqxni4S8OuttHfUfxJ7AdlQotVp56UhqrDZetcyViFYZfqzyJ3KCZa%2BjGQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgE777NFbzbbYYzFlZlF9xDRAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMVgkY1VzL1O1mbhU4AgEQgDs%2BOO7jGURifDkh7NjFG001csh%2BxT05B8gzYAl18jBqJOYor9YfPYTtA2s%2BXG0VyYM5z4UC1hdrikySEQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAd5S6ocdzQ940yw9f0zXxSUAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzEYH82RQKaIW%2BzKXcCARCAO3%2BqQkt639CwGj0b1JoSxyZyLdAVyZmZQeTTcGkSaIRwAg9Xv8sLuGfV%2F3CI3pnp14v2GxejNX70prWeAgAAAAAMAAAQAAAAAAAAAAAAAAAAADOcbW2lQAPToGGOTaN9SaD%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIwkbcFkneIeOSb%2BBtDuNmoz1O007SrY4x2HDsuf7DH8G8%2FS62pG6jYBP6QnvCMyMJY%2BaR%2FiC%2BFllbH4elgfLqCqBQ%3D&product=jira&product=confluence"><b>Install on your Jira site</b></a>
  &nbsp;·&nbsp;
  <a href="JUDGES.md"><b>Judging? One page</b></a>
</p>

![A change blocked by a lesson, the incident report you sign before you accept a risk, that report opened when Friday goes wrong, and the same lesson on the line of a pull request](docs/media/story.gif)

<p align="center"><sub>A Forge app for Jira, Jira Service Management and Confluence. Runs on Atlassian: no egress, no outside backend.</sub></p>

## How it works

```mermaid
flowchart LR
  A["<b>1 Check</b><br/>every change against<br/>the team's history"] --> B["<b>2 Sign</b><br/>the incident report<br/>before accepting a risk"] --> C["<b>3 Bite</b><br/>the report opens<br/>on the incident"] --> D["<b>4 Learn</b><br/>lessons become<br/>checkable rules"] --> E["<b>5 Stop</b><br/>the next change, in Jira<br/>and in the pull request"]
```

| Step | What happens |
| --- | --- |
| **1 Check** | On every Jira issue, eight rules over the area's incidents, lessons and runbooks give one verdict: 🔴 **Blocked**, 🟡 **Ship with care** or 🟢 **Ready**. Every finding links its evidence. |
| **2 Sign** | **Accept risk…** shows the incident report you'd be writing: what broke last time, for how long, the lesson you'd skip, and one empty line for your plan. Every line is copied from real records; no AI writes it. Signing makes a **decision record**, signed and chained so an edit outside the app is detected. |
| **3 Bite** | Link an incident to the change that caused it and the sealed report opens on it: what was signed, next to what happened. Every record carries its outcome: **Bit back**, **Incident nearby**, **Held up** or **Watching**. |
| **4 Learn** | Write the lessons on the incident, or press **Draft from the facts with AI**. End a line with a rule, such as `guard: seat_hold_minutes >= 5` or `guard: code "release_seat(" needs "is_unpaid"`. A dry run shows which past changes it would have stopped. |
| **5 Stop** | Any change that breaks the rule is Blocked in Jira with a one-click fix, and the [CI gate](docs/CI.md) fails the pull request with the lesson on the exact line, in Bitbucket Pipelines or GitHub Actions. |

## See it

<table>
<tr>
<td width="50%" valign="top"><b>Blocked by a lesson</b><br/><img src="docs/media/screens/02-panel-blocked.png" alt="Issue panel: the hero change blocked by the lesson from an earlier incident, with the area's past under the verdict"/><br/>The change breaks a rule the team wrote after an incident. One click sets it back to 5.</td>
<td width="50%" valign="top"><b>The report you sign</b><br/><img src="docs/media/screens/19-report-to-sign.png" alt="Accept risk: the incident report you would be writing, copied from the last incident, with an empty line for your plan"/><br/>Accepting a risk means signing the report you'd write if it goes wrong.</td>
</tr>
<tr>
<td valign="top"><b>It came back</b><br/><img src="docs/media/screens/20-report-opened.png" alt="The sealed report opened on the incident it predicted, next to what happened"/><br/>The sealed report opens on the incident: what was signed, next to what happened.</td>
<td valign="top"><b>On the line of code</b><br/><img src="docs/media/screens/03-pr-check.png" alt="Pull request failed by two lessons, one on a setting and one on the code"/><br/>The same lessons fail the pull request, one on a setting and one on the code itself.</td>
</tr>
<tr>
<td valign="top"><b>Live on Bitbucket</b><br/><img src="docs/media/screens/16-bitbucket-pr-live.jpg" alt="A real Bitbucket pull request failed by the lesson on line 4"/><br/>A real pipeline run: the lesson shows on line 4.</td>
<td valign="top"><b>One page for the release</b><br/><img src="docs/media/screens/06-signoff.png" alt="Release sign-off: Go, Go with risks or Hold, with the fewest steps to Go"/><br/><b>Go</b>, <b>Go with risks</b> or <b>Hold</b>, with the fewest steps to Go.</td>
</tr>
<tr>
<td valign="top"><b>Replay the past</b><br/><img src="docs/media/screens/05-radar-timeline.png" alt="Release Radar timeline: warnings that came before incidents drawn as blue arcs"/><br/>Drag back to any day: the checks rebuild with only what the team knew then.</td>
<td valign="top"><b>Tested on real code</b><br/><img src="docs/media/screens/17-real-code.png" alt="A lesson about code replayed over 65,719 real commits"/><br/>One lesson replayed over 65,719 real commits.</td>
</tr>
<tr>
<td valign="top"><b>Rovo knows too</b><br/><img src="docs/media/screens/10-rovo-signoff.png" alt="Rovo agent answering whether the release can go out"/><br/>The Rovo agent and MCP tools give the same answer as the panel.</td>
<td valign="top"><b>Already in production</b><br/><img src="docs/media/screens/14-already-in-production.png" alt="Panel warning that a blocked change is already in production"/><br/>Still blocked but already deployed: roll back, or fix forward.</td>
</tr>
</table>

<details>
<summary><b>More screens</b></summary>

| | |
|---|---|
| ![Welcome](docs/media/screens/01-welcome.png) Start here: the idea, and two true stories | ![Map](docs/media/screens/18-map.png) Map: everything the check looked at |
| ![It bites](docs/media/screens/07-it-bites.png) A new incident suggests its likely cause | ![Bit back](docs/media/screens/08-decision-bit-back.png) The decision that let it ship, and its plan |
| ![Outcomes](docs/media/screens/09-outcomes.png) Every accepted risk and tested plan | ![Change request](docs/media/screens/04-change-request.png) A JSM change request |
| ![Accuracy](docs/media/screens/11-accuracy-gitlab.png) The GitLab.com study, per service | ![Dashboard gadget](docs/media/screens/15-dashboard-gadget.png) Sign-off as a dashboard gadget |
| ![Dark](docs/media/screens/12-panel-dark.png) Dark mode | ![Accessibility](docs/media/screens/13-check-accessibility.png) The sandbox checks its own accessibility |

</details>

## Measured on real data

- **Does a lesson written as a rule stop the right code?** One lesson, "every outgoing HTTP request needs a timeout",
  replayed over **65,719 real commits** in Airflow, Zulip, Certbot and conda: **199 of 217 stops were right (92%)**
  ([method](docs/code-rule-method.md), written before the run; [result](docs/code-rule-result.md), with what it got wrong).
- **How long does such a line wait without it?** The teams later fixed 26 of those lines themselves. The middle one had
  waited **374 days**.
- **Had the team already written it down?** For **49.6%** of GitLab.com's change-caused incidents, yes
  ([pre-registration](docs/prereg-2.md), [result](docs/gitlab-result.md)).
- **What didn't work, published too:** a lessons rule doesn't predict *which* change breaks (GitLab.com, short of the
  bar we set), and area history alone doesn't either ([Apache Flink](docs/apache-result.md)). So Flashback never
  scores how risky a change sounds. It quotes what your team wrote, and blocks only what breaks a written rule.
- On your own project, **Release Radar → Accuracy** puts every score next to chance and a naive baseline.

<details>
<summary><b>The demo's numbers</b> (synthetic data, the same in the app, the sandbox and here)</summary>

**Demo data (synthetic):** Flashback flags 59% of 17 changes; 40% of its flags went on to cause an incident, 1.36× the base rate and 1.20× the naive baseline.

| Rule | Flags | Caught | Precision | × base rate |
|---|---|---|---|---|
| Flashback | 59% (10) | 4 of 5 | 40% | 1.36× |
| Naive baseline | 53% (9) | 3 of 5 | 33% | 1.13× |
| Chance | any | in proportion | 29% | 1.00× |

The naive baseline flags a change if its area had an incident in the 90 days before. Pinned by
`test/proof-parity.test.js`. Every verdict carries a **rules hash**, so a past verdict can be traced to the rules of its day.

</details>

## Also in the box

- **Release sign-off** for a fix version, published to Confluence for the change board or copied as Markdown, and as a
  **dashboard gadget**.
- **JSM change requests**: which linked work a lesson blocks, and which risks were already accepted on it.
- **Grade the plan, not the person**: when an incident tests a signed plan, the responders mark whether it worked.
  Records are counted per change, never ranked per person.
- **Acceptances lapse when the evidence grows**: a new incident in the area and the acceptance stops counting, with what's new.
- **Where the code stands**: pull requests and deployments through the Teamwork Graph, and a red line when a blocked
  change is already in production.
- **Memory strip and Map**: the area's incidents, postmortems, runbooks and past risks at a glance.
- **Searchable verdict**: `flashbackVerdict = blocked` in any filter or board, plus a lozenge in the issue sidebar.
- **Rovo agent, three Rovo skills and an MCP server**: Claude Code can run `check-diff` before it pushes.
- **Workflow validator** that refuses the shipping transition while a blocker is open.
- **Confluence byline** on runbooks and postmortems, and **suggested causes** on a new incident.
- **Check this install**: ten checks on your own site in about a minute, each saying how to fix a failure.

## How it differs

| Kind of tool | What it usually does | What Flashback does instead |
|---|---|---|
| Release-readiness score | Asks a model how risky a change sounds | Rules over the team's own incidents decide; every finding links its evidence |
| Incident search | Finds similar past incidents | Checks the lesson against the change, and blocks it in Jira and in the pull request |
| Sign-off tracker | Records who approved | Signs the decision with the plan and evidence seen, and shows how it turned out |
| Pre-mortem | Asks what could go wrong | Writes the report from what did go wrong last time, and opens it on the incident that tests it |

## Architecture

```mermaid
flowchart LR
  subgraph Atlassian["Atlassian Cloud: everything runs here"]
    UI["Custom UI (React)<br/>issue panel · Release Radar<br/>admin · Confluence byline"]
    AI["Rovo agent<br/>MCP server"]
    VAL["Workflow validator"]
    CI["CI gate web trigger"]
    R["Forge functions"]
    E["Pure rule engine<br/>checkChange()"]
    D["Data layer<br/>Jira · JSM · Confluence REST<br/>as the user"]
    S[("Signed state in Jira properties<br/>Forge storage")]
  end
  P["Bitbucket Pipelines<br/>GitHub Actions"] -- "diff in, verdict out" --> CI
  UI --> R
  AI --> R
  VAL --> R
  CI --> R
  R --> D
  R --> E
  R <--> S
```

- **One engine, every surface.** Panel, validator, Radar, Rovo, MCP, CI gate, replay and sandbox all call `checkChange`.
- **Rules decide, AI explains.** Verdicts are testable, and text in an issue, diff or postmortem can't change them. The
  only model is Claude through Forge LLMs, and it only drafts lessons; each draft is checked against the facts.
- **As-of replay.** History is rebuilt with only what existed on each day, so the accuracy numbers can't peek ahead.
- **State lives in Jira, signed.** Decision records are HMAC-signed and chained; edits outside the app are detected.
- **Inbound only.** The pipeline calls the CI gate; the app makes no outside call, so it stays Runs on Atlassian.

| Folder | What's in it |
|---|---|
| `src/engine/` | the pure rule engine: checks, verdict, as-of replay, scorecard, ledger integrity, CI report (no Forge imports) |
| `src/data/` | gathers context over Jira, JSM and Confluence REST, as the user |
| `src/` | resolvers, Rovo and MCP actions, the CI gate web trigger, Radar, lessons |
| `src/seed/` | the step-by-step demo loader |
| `ui/` | the Custom UI for every module; `ui/sandbox/` runs it on an in-memory world for the browser demo |
| `ci/` | `flashback-check.sh` for Bitbucket Pipelines and GitHub Actions |
| `scripts/` | the real-data studies, and a local stand-in for the CI gate |

## Install

**On your site:** open the [installation link](https://developer.atlassian.com/console/install/3332a566-95bc-4ae4-8905-06125e71f431?signature=AYABeDZMe6NWNte91uHJB09ti48AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBgb9Gk5aGrNTNIsLpHU5ixQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLDJgUBYaugLBUbuAAIBEIA77wi4DJVTGK%2FU2FdShtMR%2Bvqxni4S8OuttHfUfxJ7AdlQotVp56UhqrDZetcyViFYZfqzyJ3KCZa%2BjGQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgE777NFbzbbYYzFlZlF9xDRAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMVgkY1VzL1O1mbhU4AgEQgDs%2BOO7jGURifDkh7NjFG001csh%2BxT05B8gzYAl18jBqJOYor9YfPYTtA2s%2BXG0VyYM5z4UC1hdrikySEQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAd5S6ocdzQ940yw9f0zXxSUAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzEYH82RQKaIW%2BzKXcCARCAO3%2BqQkt639CwGj0b1JoSxyZyLdAVyZmZQeTTcGkSaIRwAg9Xv8sLuGfV%2F3CI3pnp14v2GxejNX70prWeAgAAAAAMAAAQAAAAAAAAAAAAAAAAADOcbW2lQAPToGGOTaN9SaD%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIwkbcFkneIeOSb%2BBtDuNmoz1O007SrY4x2HDsuf7DH8G8%2FS62pG6jYBP6QnvCMyMJY%2BaR%2FiC%2BFllbH4elgfLqCqBQ%3D&product=jira&product=confluence), pick your site, and install on **Jira**, then on
**Confluence** (lessons, runbooks and postmortems live there). You need to be a site admin, and the site needs Jira,
Jira Service Management and Confluence; Rovo chat needs a site with Rovo.

**Or deploy your own copy** (Node 22 or later and the [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/)):

```bash
git clone https://github.com/te-tee/Flashback.git && cd Flashback
npm install && npm --prefix ui install
npm test                          # every test, no site needed
npm run build                     # builds the Custom UI
forge register                    # once: gives the app your own id
forge deploy -e development
forge install -p Jira -s your-site.atlassian.net -e development
forge install -p Confluence -s your-site.atlassian.net -e development
forge variables set --encrypt FLASHBACK_LEDGER_KEY <32+ random characters>   # turns on signed decision records
```

A [Forge demo site](https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/) has everything,
Rovo included.

Then, on the site:

1. **Jira settings → Apps → Flashback → Load demo scenario.** It creates Stagedoor, a fictional concert-ticketing team:
   a ticketing project, an incidents project and a Confluence space of runbooks and postmortems, all labelled
   `flashback-demo`. When it's done it names the change to start with.
2. **Check this install → Run the check**, at the top of the same page. Every required check should pass; a cross says
   what to fix.
3. Open the change it named. The **Flashback** panel is under the description.
4. Optional: **CI gate** on the same page creates a token for your pipeline. Follow [docs/CI.md](docs/CI.md).

## Test it as a judge

Issue keys depend on how often the demo was loaded, so the steps name each issue by its summary, with its sandbox key in
brackets.

1. Open _"Shorten seat hold from 10 to 3 minutes…"_ (TIX-61): **Blocked**, quoting the lesson from _"Same seat sold to
   two fans"_ (INC-19). Press **Set seat_hold_minutes to 5**, then **Add … as reviewer**: Ship with care.
   (On your own site the button carries your name, since you own the demo area; in the sandbox it is Robin Ito.)
2. On the card for _"Seat map showed sold seats as free"_ (INC-17) press **Accept risk…**: read the report you'd be
   writing, add your plan and sign. It's now sealed under **Accepted risks**.
3. Link _"Tickets showed the wrong start time for Tokyo shows"_ (INC-20) as caused by _"Show event start times in the
   venue time zone"_ (TIX-47): the risk accepted on TIX-47 **bit back**, and the report opens on the incident.
4. **Release Radar → Sign-off** holds the release while the hero is blocked. **Timeline → Play** draws the warnings
   that came before incidents. **Accuracy** switches between real code, GitLab.com and this project.
5. Open _"Order confirmation emails delayed 40 minutes during on-sale"_ (INC-21): **Write the lessons**, add one ending
   in a guard, read the dry run and save. The hero change now quotes it.
6. Rovo chat → **Flashback**: "Can TIX-… ship?" with the hero's key.
7. CI gate: open a pull request from a branch named after the hero (`TIX-…-shorten-seat-hold`) that sets
   `seat_hold_minutes: 3`. It fails with the lesson on that line, as in [this real run](docs/media/screens/16-bitbucket-pr-live.jpg).

No site? The [sandbox](https://te-tee.github.io/Flashback/) runs the same story, including the pull request, Rovo and
Claude Code views, and lets you type your own code and your own lesson.

More: [JUDGES.md](JUDGES.md) · [User manual](docs/USER_MANUAL.md) · [Security and data](docs/SECURITY.md)

## Develop

```bash
npm test                              # engine, CI gate, sandbox parity, injection and real-data reproducibility tests
npm run e2e                           # the judge's story through the sandbox, then axe on all 18 screens
npm --prefix ui run sandbox           # the sandbox in your browser
npm --prefix ui run build:sandbox     # static build in ui/sandbox-dist (what GitHub Pages serves)
TOKEN=fbci_test node scripts/ci-mock-server.mjs   # the CI gate offline; see docs/CI.md
```

## Data and privacy

All reads run as the current user, so Jira and Confluence permissions apply. The few entry points that can't (release
gate, byline, receipt trigger, CI gate) are listed with their guards in [docs/SECURITY.md](docs/SECURITY.md). App state
lives on Atlassian. The demo loader only assigns the person running it. All demo data is synthetic and labelled.

## License

MIT
