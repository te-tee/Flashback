# Flashback

**Flashback remembers every risk you accepted, and tells you when it bites.**

Before anyone accepts a risk, Flashback shows them **the incident report they would be writing if it goes wrong**, copied
from the last time it did. They add a plan and sign it. If an incident follows, the report opens on it, next to what
really happened. And when a change breaks a lesson your team wrote after an incident, Flashback stops it, in Jira and on
the line of code in the pull request.

Built on Atlassian Forge for **Codegeist 2026, Apps for Software Teams**. Runs on Atlassian: no egress, no outside
backend; the only model is Claude through Forge LLMs. Rules decide, AI drafts and explains.

| | |
|---|---|
| 🧑‍⚖️ **Judging?** | [JUDGES.md](JUDGES.md): three minutes in the sandbox, ten on your own site, and where each criterion shows |
| 🕹️ **Try it without installing** | [te-tee.github.io/Flashback](https://te-tee.github.io/Flashback/): the real engine and screens on a fictional company, in your browser, with a guided tour. Nothing is sent anywhere. |
| 🎬 **Demo video** | _link added at submission_ |
| 📖 **User manual** | [docs/USER_MANUAL.md](docs/USER_MANUAL.md) |
| 🔒 **Security and data** | [docs/SECURITY.md](docs/SECURITY.md) |

![Flashback](docs/media/cover-light.png)

**The story in 20 seconds:** a change blocked by a lesson, the incident report you sign before you accept a risk, that
report opened when Friday goes wrong, and the same lessons on the lines of a pull request.

![The Flashback loop](docs/media/story.gif)

<details>
<summary><strong>Screens</strong> (from the sandbox, light and dark, and one live Bitbucket run)</summary>

| | |
|---|---|
| ![Welcome](docs/media/screens/01-welcome.png) Start here: the idea, and two true stories | ![Blocked](docs/media/screens/02-panel-blocked.png) TIX-61 blocked by the INC-19 lesson, the area's past under the verdict |
| ![The report to sign](docs/media/screens/19-report-to-sign.png) Accept a risk: the incident report you'd be writing | ![The report opened](docs/media/screens/20-report-opened.png) It came back: what was signed, next to what happened |
| ![Pull request](docs/media/screens/03-pr-check.png) Type your own code: two lessons fail the pull request, one on a setting, one on the code | ![Change request](docs/media/screens/04-change-request.png) A JSM change request |
| ![It bites](docs/media/screens/07-it-bites.png) The incident suggests its likely cause | ![Bit back](docs/media/screens/08-decision-bit-back.png) The decision that let it ship, and its plan |
| ![Outcomes](docs/media/screens/09-outcomes.png) Outcomes: every accepted risk and tested plan | ![Sign-off](docs/media/screens/06-signoff.png) Release sign-off |
| ![Timeline](docs/media/screens/05-radar-timeline.png) Replay of the project's history | ![Accuracy](docs/media/screens/11-accuracy-gitlab.png) The GitLab.com study: select a service for its numbers |
| ![Real code](docs/media/screens/17-real-code.png) A lesson about code, replayed over 65,719 real commits | ![Map](docs/media/screens/18-map.png) One press on Map: everything the check looked at |
| ![Rovo](docs/media/screens/10-rovo-signoff.png) Rovo answers the release question | ![Dark](docs/media/screens/12-panel-dark.png) Dark mode |
| ![Already in production](docs/media/screens/14-already-in-production.png) Still blocked, already in production: the panel says so | ![Dashboard gadget](docs/media/screens/15-dashboard-gadget.png) The release sign-off as a dashboard gadget, with the fewest steps to Go |
| ![Check accessibility](docs/media/screens/13-check-accessibility.png) The sandbox checks its own accessibility | ![Bitbucket](docs/media/screens/16-bitbucket-pr-live.jpg) Live: a real Bitbucket pull request, failed by the lesson on line 4 |

</details>

## Why

Most outages start with a change. In Google's analysis of thousands of postmortems from 2010 to 2017, binary pushes
triggered 37% of outages and configuration pushes another 31% ([SRE Workbook, Appendix C](https://sre.google/workbook/postmortem-analysis)).

And the lesson often comes too late. On 20 June 2022 a change slowed one of GitLab.com's canary servers. The team wrote
it up, reverted it and paused deploys there. **An hour later, the same change went out again**
([first incident](https://gitlab.com/gitlab-com/gl-infra/production/-/issues/7284),
[second](https://gitlab.com/gitlab-com/gl-infra/production/-/issues/7286)). In March 2024 a line was merged into Apache
Airflow that could wait forever. It took [719 days](https://github.com/apache/airflow/commit/a15deac82c7dd31714c9416725caf6cc13e4232d)
until someone added the timeout; a lesson written as one Flashback rule stops
[that line](https://github.com/apache/airflow/commit/7776e9154d6f3577100b534b08f4131321360a0f) on day one. Neither project uses Flashback or is
affiliated with it.

And about half the time, the team has already written up an earlier incident in the same service. **We measured it on real data.** On GitLab.com's public production
tracker, **191 of 385 incidents caused by a change (49.6%, 95% interval 44.6 to 54.6%) hit a service whose team had
already written an incident review** before it happened. The study was [pre-registered](docs/prereg-2.md) before any
data was fetched, and the [results](docs/gitlab-result.md) include the part that didn't work. **Fault lines**, on the
sandbox's start page and in Release Radar's Accuracy tab, replays those two years as a 3D city: one plate per service,
one block per incident, blue where a review was already on file.

Reviewers see the code, not that history. It's spread across Jira, Jira Service Management and Confluence. And when
someone waves a risk through before Friday's release, nobody records who decided it was fine, so nobody ever learns
whether they were right.

**Who it's for:** the engineering manager or release manager who signs off a release, and the developer who ships it.

## What it does

### 1. Checks every change, with evidence
On every Jira issue, eight explicit checks give one verdict: 🔴 **Blocked**, 🟡 **Ship with care** or 🟢 **Ready**. The
demo's hero change, _"Shorten seat hold from 10 to 3 minutes before Friday's stadium on-sale"_, is Blocked: after
_"Same seat sold to two fans: 312 duplicate tickets at the gate"_ the team wrote a lesson that ends
`guard: seat_hold_minutes >= 5`. One click sets it to 5.

| Check | Default | Fires when |
|---|---|---|
| Lesson broken | Blocker | The change sets a value a lesson forbids (`seat_hold_minutes = 3` against `>= 5`) |
| Active fire | Blocker | An incident in the same area is open right now |
| Unfinished dependency | Blocker | A "blocked by" issue isn't done |
| Owner not involved | Review* | The area's owner is neither assignee nor watcher |
| Lessons learned | Review | A past incident in this area has postmortem lessons that apply |
| Area broke before | Review | A serious incident hit this area recently and nobody wrote lessons |
| Stale runbook | Review | The area's runbook is older than 180 days, or older than its last incident |
| No rollback plan | Review | Neither the description nor the subtasks mention a rollback |

\* Becomes a blocker when the area also has incident history. Every finding says how it matched ("the lesson's own rule", "same
component", "component lead") and links its evidence.

### 2. Shows you the incident report before you accept the risk
Press **Accept risk…** on a finding that comes from an old incident, and Flashback puts **the incident report you'd be
writing** in front of you: what broke, where, how long it lasted last time, the lesson you'd be skipping, and one empty
line, your plan ("how would you notice, and what would you do?"). Every line is copied from the old incident, the lesson
and this change. It is an "if", never a prediction, and no AI writes it.

Sign it, and it becomes a **decision record**, HMAC-signed and chained, so an edit made outside Flashback is detected.
The report stays **sealed** on the change, and anyone can read it. Blockers can't be signed away. Records are counted per
change, never ranked per person.
An acceptance covers **what the person saw**: the evidence behind it is signed with it, and when new evidence turns up
later (another incident in the area, lessons written for the incident they accepted), the acceptance stays on record
but stops counting, and the card says what is new. Less evidence never undoes an acceptance.

### 3. Opens it when it bites
When an incident is linked to the change that caused it, **the sealed report opens on the incident**: what was signed on
one side, what happened on the other. Only what is literally the same is marked. Around it stands the record: who
accepted what, the plan they signed, the fix that was on the table. Every decision record carries its outcome: **Bit back**, **Incident
nearby**, **Held up** or **Watching** ("until 7 Jan: booking broke 5 to 7 days after past ships").

### 4. Lessons that check themselves, in Jira and in the pull request
Write the lessons once, on the incident, or press **Draft from the facts with AI**: Claude on Forge LLMs drafts them
from the incident's own facts and proposes a checkable rule where the causing change set a value. Every draft is checked
before you see it (each line must quote the facts; a rule must be on a setting the cause set, and must have stopped it).
End a lesson with a rule, and Flashback checks it for you:

| The lesson is about | Rule at the end of the line |
|---|---|
| a setting | `guard: seat_hold_minutes >= 5` |
| code | `guard: code "release_seat(" needs "is_unpaid"` or `guard: code never "SELECT *"`, with `in path/` if it only applies there |
| the change itself | `guard: needs label pci-reviewed`, `guard: needs subtask /load test/` |

A dry run shows which past changes a rule would have flagged. You approve; from then on:

- **Jira:** any change that sets a lower value is Blocked, with the lesson quoted and a one-click fix.
- **Bitbucket Pipelines and GitHub Actions:** settings and code. The [CI gate](docs/CI.md) fails the build when the diff breaks a lesson,
  with the lesson on the exact line: a Code Insights report and annotation on Bitbucket, an inline error on GitHub.
  A word in a comment doesn't count: `release_seat(seat)  # TODO is_unpaid` still fails.
  History alone never fails a build, because both real-data studies say it doesn't predict which change breaks.
- **Coding agents:** `check-diff` over MCP lets Claude Code ask before it pushes, or as a git pre-push hook.

### 5. Proves itself on your own history first
**Release Radar → Timeline** replays your project: drag back to any day and the checks rebuild with only what the team
knew then. On the demo data, 4 of 5 incidents caused by a release had a warning first; the miss was the first incident
ever in that area, and Flashback says so. **Accuracy** puts every score next to chance and a naive baseline, for
your own project, beside the replay over real commits and the GitLab.com study.

### 6. Grades the plan, not the person
When an incident tests a signed plan, the incident panel asks the people handling it: **did this plan work?** Worked,
partly or did not work, with a note, signed into the change's ledger. **Outcomes** counts tested plans ("1 signed plan
tested by a real incident: 1 did not work"), and **Draft from the facts with AI** turns a failed plan into a lesson for the
next pre-mortem in that area, such as _"a plan must say how it notices a failure that raises no error"_.

### 7. One page for the release manager
**Release Radar → Sign-off** gives **Go**, **Go with risks** or **Hold** for everything going out (or one fix version),
with each change's verdict, every accepted risk and its signed plan, and how risks accepted in those areas turned out
before. On a Hold it names the **fewest steps to Go**: fix each blocked change's blockers, or move it to the next
release. **Publish to Confluence for the change board** writes it as a page under your name, and **Copy as Markdown**
pastes it into a chat or a pull request. The **Flashback release sign-off dashboard gadget** puts the same decision on
any Jira dashboard. Rovo answers the same
question ("Can this week's TIX release go out?") through the `release-signoff-summary` action.

### 8. Beside Jira Service Management's change requests
On a JSM **change request** the panel reads the linked work items and shows which ones a team lesson blocks and which
risks were already accepted on them. JSM's own risk assessment stays where it is: Atlassian scores how risky a change
looks, Flashback says who already decided that risk was fine and what happened next. See
[docs/ATLASSIAN_FIT.md](docs/ATLASSIAN_FIT.md).

### 9. Same answer everywhere
Ten actions power a **Rovo agent**, three reusable **Rovo skills** (release sign-off, lessons after an incident,
the coding-agent pre-check) and an **MCP server**. Panel, release gate, Radar, Rovo, Claude Code and the CI gate
all run the same rules on the same evidence. One difference is on purpose: a pipeline fails only when the diff breaks a
written lesson, so a build can pass while Jira still says Blocked for another reason, such as an owner who isn't involved.

**Also:** a verdict lozenge in the issue's side panel and a searchable verdict (`flashbackVerdict = blocked` in any
filter or board), kept current in the background whenever a change is created or edited, a Confluence byline on runbooks and postmortems, an optional workflow validator that refuses the
shipping transition while a blocker is open, suggested causes on a new incident, and a one-click demo seeder.

### 10. Knows when "before release" is already too late
The panel shows **where the code stands**: the pull requests and deployments linked to the change through the
Teamwork Graph, read as you, as a four-step track (in review, merged, deployed, in production). A change that
Flashback still blocks but that is **already in production** gets one red line: roll back, or fix forward on this
change. Not in production yet: there is still time. Nothing linked: the row stays out.

### 11. Shows a change's past at a glance, and checks its own install
Under the verdict, a **memory strip** draws the area's history from left to right, oldest first: every incident, the
postmortem written after it, the runbook review and the risk accepted last time, each named in the key below, with one
line such as _"booking had 4 incidents in the last 7 months, the latest 9 days ago. The team wrote down what 2 of them
taught."_ One press on **Map** shows the same area as a ripple: what broke, what we learned, who and what else. On the admin page, **Check this install** runs the ten checks a judge would make by hand (demo loaded, the
verdict, Confluence lessons, signed records, JQL search, replay, sign-off, the change request, AI drafting, the CI gate),
one call each, and says how to fix anything that fails. It runs on your site, so it lives only in the installed app.
The sandbox instead has **Check accessibility**: axe-core on all 18 of its screens in light and dark, in your own
browser.

## How it differs

Many Codegeist entries in this track touch the same question. By kind of tool, not by name:

| Kind of tool | What it usually does | What Flashback does instead |
|---|---|---|
| Release-readiness score | Scores fields and statuses, or asks a model how risky a change sounds | Rules over the team's own incidents, lessons and runbooks decide; every finding links its evidence; AI only drafts lessons |
| Incident search | Finds similar past incidents and postmortems by text | Quotes the lesson, checks it against the change (a setting, or the code itself), and blocks when it is broken, in Jira and in the pull request |
| Sign-off tracker | Records who approved | Signs and chains each decision with its reason, plan and the evidence it saw; it lapses when that evidence grows, and shows how it turned out |
| Pull-request gate | Checks the code against general rules | Checks the code against what the team learned from incidents, with the same lesson rules as the Jira panel |
| Pre-mortem or decision log | Asks what could go wrong, and files the answer | Writes the report from what did go wrong last time, asks for the plan, and opens both on the incident that tests them |
| Anything before release | Stops at the release | Knows when the code is already in production, links incidents to the decisions that let them ship, and tests its own rules on real data, publishing the results that failed too |

## Proof on real data

**Does a lesson written as a rule work on real code?** We took one lesson, "every outgoing HTTP request needs a timeout",
wrote it as a guard, and replayed it over **65,719 real commits** in Airflow, Zulip, Certbot and conda, through the same
check that runs on a pull request. **199 of 217 stops were right (92%)**, and it caught 225 of the 243 calls added without
a timeout. The [method](docs/code-rule-method.md) was written before the run; the [result](docs/code-rule-result.md) lists
what it got wrong. Those are the first run's numbers. The rule as it ships today makes three fewer wrong stops (199 of
214).

| Data | Question | Result |
|---|---|---|
| **65,719 commits** in four open-source projects ([method](docs/code-rule-method.md), [result](docs/code-rule-result.md)) | Does a lesson about code stop the right line? | **Yes.** 199 of 217 stops were right (92%); 18 wrong stops in all |
| **GitLab.com** production tracker, 2023–24 ([prereg](docs/prereg-2.md), [result](docs/gitlab-result.md)) | Did the service already have an incident review? | **Go.** 191 of 385 change-caused incidents (49.6%) hit a service with an earlier incident review |
| GitLab.com, same data | Can a lessons rule predict which change breaks? | **No-go.** 1.91× the base rate, but 1.497× the naive baseline, short of the 1.5× bar |
| Demo data (synthetic) | Replay of the last 5 incidents | 4 of 5 warned before; numbers pinned by `test/proof-parity.test.js` |

An earlier pre-registered study asked whether area history alone predicts regressions in Apache Flink. It doesn't
([result](docs/apache-result.md)), which is why Flashback quotes what a team wrote down instead of scoring areas.

**What this means:** Flashback doesn't claim to predict which change will break. It puts the lesson your team already
wrote in front of the next change, blocks a change that breaks a lesson written as a check, and keeps an honest record
of every risk someone chose to accept.

### The numbers in full

On your own project, every score sits next to the **base rate** (what flagging at random would hit) and a **naive baseline** (flag a change
if its area had an incident in the 90 days before). Same numbers in the app's Accuracy tab, the sandbox and here
(pinned by `test/proof-parity.test.js`).

**Demo data (synthetic):** Flashback flags 59% of 17 changes; 40% of its flags went on to cause an incident, 1.36× the base rate and 1.20× the naive baseline.

| Rule | Flags | Caught | Precision | × base rate |
|---|---|---|---|---|
| Flashback | 59% (10) | 4 of 5 | 40% | 1.36× |
| Naive baseline | 53% (9) | 3 of 5 | 33% | 1.13× |
| Chance | any | in proportion | 29% | 1.00× |

Every verdict and release entry carries a **rules hash** (8 hex chars of the check levels and settings that decided
it), so a past verdict can be traced to the rules of its day.

## How it's built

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

```
src/engine/     pure rule engine: checks, verdict, as-of replay, scorecard, proof, ledger integrity, CI report (no Forge imports)
src/data/       gathers context over Jira / JSM / Confluence REST, as the user
src/            resolvers, orchestration, Rovo/MCP tools, CI gate web trigger, Radar, lessons, storage
src/seed/       step-wise demo seeder (each step fits the 25 s function limit)
ui/             Custom UI (React + Vite): panel, map, Release Radar, admin, byline
ui/sandbox/     judge sandbox: the same UI and engine on an in-memory world, plus pull request, Rovo and Claude Code views
ci/             flashback-check.sh for Bitbucket Pipelines and GitHub Actions (POSIX sh and curl)
scripts/        the real-data studies (fetch and evaluate) and a local stand-in for the CI gate
```

Key decisions:
- **One engine, every surface.** Panel, validator, Radar, Rovo, MCP, CI gate, replay and sandbox all call `checkChange`.
- **Rules decide, AI explains.** Verdicts are testable, and text in an issue, diff or postmortem can't change them.
- **As-of replay.** History is rebuilt with only what existed on each day, so the accuracy claim can't peek ahead.
- **State lives in Jira, signed.** Jira and Confluence installations read the same records; edits outside the app are detected.
- **Inbound only.** The pipeline calls the CI gate; the app makes no outside call, so it stays Runs on Atlassian.

## Test it as a judge

With the app installed and the demo loaded (Jira settings → Apps → Flashback → Load demo scenario), press **Run the
check** on the same page first: every required check should pass. Issue keys on a site depend on how often the demo was
loaded, so the steps name each issue by its summary, with its sandbox key in brackets. The admin page names the hero
change when loading finishes (**Demo loaded. Start with TIX-…**).

1. Open the hero change _"Shorten seat hold from 10 to 3 minutes…"_ (TIX-61): **Blocked**, quoting the lesson from
   _"Same seat sold to two fans"_ (INC-19). Press **Set seat_hold_minutes to 5**, then **Add Robin Ito (demo) as
   reviewer**: Ship with care.
2. On the card for _"Seat map showed sold seats as free"_ (INC-17, "already taught us something about booking") press
   **Accept risk…**: you see the incident report you'd be writing. Add your plan and sign. The report is now sealed under
   **Accepted risks**. Then **Mark as released…**. To see it open, create an incident in the incidents project with the
   component `booking` and link it to the hero as **is caused by**.
3. **Release Radar → Outcomes**: every decision record with its stamp. **Sign-off** holds the release while the hero is
   blocked; **Publish to Confluence** writes the page for the change board. Open the change request _"Friday stadium
   on-sale: booking and ticket release"_ in the incidents project (CHG-12) to see the same verdicts on a JSM change
   request. Link _"Tickets showed the wrong start time for Tokyo shows"_ (INC-20) as caused by _"Show event start times
   in the venue time zone"_ (TIX-47): Flashback posts a receipt comment, and the risk accepted on TIX-47 **bit back**.
4. **Release Radar → Timeline**: press **Play**. Blue arcs are warnings that came before incidents. **Accuracy**: switch
   between real code, GitLab.com's incidents and this project.
5. Open _"Order confirmation emails delayed 40 minutes during on-sale"_ (INC-21): **Write the lessons**, try an example
   with a guard, read the dry run, save. The hero change now quotes it.
6. Rovo chat → **Flashback**: "Can TIX-… ship?" with the hero's key, then "Who accepted risks in booking, and how did
   they turn out?"
7. Admin page → **CI gate**: create a token, add the step from [docs/CI.md](docs/CI.md) to a Bitbucket repository, and
   open a pull request from a branch named after the hero (`TIX-…-shorten-seat-hold`) that sets
   `seat_hold_minutes: 3`. It fails with the lesson on that line, as in
   [this real run](docs/media/screens/16-bitbucket-pr-live.jpg).

No site? The [sandbox](https://te-tee.github.io/Flashback/) runs the same steps, including the pull request, Rovo and
Claude Code views. Its tour also fast-forwards to Friday's on-sale: the accepted load-test risk bites, the incident
suggests TIX-61 as its cause, the sealed report opens, and you grade the plan that was signed for it. In its pull request
you can type your own code and your own lesson.

## Run it

Prerequisites: Node 22 or later, the [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/), and
an Atlassian Cloud site with Jira, Jira Service Management and Confluence where you are an admin. Rovo chat needs a site
with Rovo (a [Forge demo site](https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/) has it).

```bash
npm install && npm --prefix ui install
npm test                      # engine, CI gate, sandbox parity, story, injection and real-data reproducibility tests
npm run e2e                   # the judge's story through the sandbox, then axe on all 18 screens
npm run build                 # build the Custom UI
forge register                # first time only: your own app id
forge deploy -e development
forge install                 # pick your site; repeat for Jira and Confluence
forge variables set --encrypt FLASHBACK_LEDGER_KEY <32+ random characters>   # turns on signed decision records
```

Then **Jira settings → Apps → Flashback → Load demo scenario**. It creates Stagedoor, a fictional concert-ticketing
team: a ticketing project, an incidents project with past incidents linked to their causes, and a Confluence space with
runbooks and postmortems. Everything is labelled `flashback-demo` and marked synthetic. **Reset demo** starts the story
from Blocked again.

Sandbox only: `npm --prefix ui run sandbox` (dev server) or `npm --prefix ui run build:sandbox` (static files in
`ui/sandbox-dist`, published to GitHub Pages from `main`). CI gate offline: `TOKEN=fbci_test node scripts/ci-mock-server.mjs`,
then `FLASHBACK_URL=http://localhost:8787/ FLASHBACK_TOKEN=fbci_test sh ci/flashback-check.sh` on a branch named after
an issue.

## Data and privacy

All reads run as the current user, so Jira and Confluence permissions apply. The few entry points that can't (release
gate, byline, receipt trigger, CI gate) are listed with their guards in [docs/SECURITY.md](docs/SECURITY.md). App state
lives on Atlassian. The demo seeder only assigns the person running it and never mentions other real users. All demo
data is synthetic and labelled.

## License

MIT
