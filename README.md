# Flashback

**Flashback remembers every risk you accepted, and tells you when it bites.**

Drag back to the day before your last outage, and watch the warning you missed light up.

Flashback is a pre-release check that lives inside Jira. Before a change ships, it answers one question:

> _"What do we already know that says this could break, and who accepted that risk?"_

It reads what your team already wrote (past incidents in Jira Service Management, postmortems and runbooks in
Confluence, owners and links in Jira) and turns it into one verdict on every change: 🔴 **Blocked**, 🟡 **Ship with
care** or 🟢 **Ready**. Explicit rules decide the verdict, and every finding links to its evidence. Before you have
to trust it, it **replays your own incident history** and shows what it would have caught.

Built on Atlassian Forge for **Codegeist 2026 (Apps for Software Teams)**. Runs on Atlassian: no egress, no remote
backend, no external LLM.

| | |
|---|---|
| 🕹️ **Try it without installing** | [te-tee.github.io/Flashback](https://te-tee.github.io/Flashback/): the real screens and engine run in your browser on synthetic demo data. Nothing is sent anywhere. |
| 📖 **User manual** | [docs/USER_MANUAL.md](docs/USER_MANUAL.md): what the product is, how it works (with diagrams), and step-by-step guides for every screen. |
| 🎬 **Demo video** | _link added at submission_ |

---

## The problem

Most outages come from **changes** to a live system. The warning signs are usually already written down:

- _"This area broke 40 days ago."_
- _"After that outage we wrote: re-check the seat hold is still unpaid before putting the seat back on sale."_
- _"The runbook for this service hasn't been reviewed in five months."_
- _"The person who owns this service isn't watching the change."_

Reviewers see the code, not this context. It is scattered across Jira, JSM and Confluence, and nobody has time to dig
for it before pressing release. When a risk gets waved through, nobody records who decided it was acceptable.

## What Flashback does

```mermaid
flowchart LR
  A["Your history<br/>incidents · postmortems<br/>runbooks · owners"] --> B["Flashback engine<br/>8 explicit rules"]
  B --> C["Verdict on every change<br/>🔴 Blocked · 🟡 Care · 🟢 Ready"]
  C --> D["One-click fixes<br/>or accept with a reason"]
  D --> E["Signed decision record<br/>who · what · why"]
  E -->|"incident happens anyway"| F["Write the lessons once"]
  F -->|"next change in that area quotes them"| A
```

### 1. Proves itself first: the timeline
**Release Radar → Timeline** shows your project's history as one line: releases as ticks, incidents as spikes,
arcs from each incident to the release that caused it. Drag the handle back to any day (or press ▶ Play, or use
←/→). The map rebuilds with **only what the team knew that day**. On the demo data, the release behind
_"Same seat sold to two fans"_ was already flagged a week before it shipped, quoting an earlier postmortem.

**Accuracy** puts a number on it: **4 of 5** past incidents would have been flagged (recall 80%, precision 40%), the
one miss with its honest reason, and which checks earn their keep. A **what-if** panel lets you change the rules and
watch recall and precision recompute instantly.

### 2. Checks every change: the issue panel
On every Jira issue, Flashback runs eight checks and decides one verdict. Everything is matched by **area**: the
issue's Jira component (or an `area:` label, or an admin's project mapping). Incidents, lessons and changes that share
an area are each other's history.

| Check | Default | Fires when |
|---|---|---|
| Active fire | must | An incident in the same area is open right now |
| Unfinished dependency | must | A "blocked by" issue isn't done |
| Lesson broken | must | The change sets a value a lesson forbids, e.g. `seat_hold_minutes = 3` against a lesson's guard `≥ 5` |
| Owner not involved | should* | The area's owner is neither assignee nor watcher |
| Lessons learned | should | A past incident in this area has postmortem lessons that apply |
| Area broke before | should | A serious incident hit this area recently and nobody wrote lessons |
| Stale runbook | should | The area's runbook is older than 180 days, or older than its last incident |
| No rollback plan | should | Neither the description nor the subtasks mention a rollback |

\* Becomes **must** when the area also has incident history.
**Any open must-fix → Blocked. Any open should → Ship with care. Nothing open → Ready.**

The panel opens on the **last risk accepted in this area** and how it turned out ("Robin accepted 'INC-19 already
taught us…' on TIX-59 → Incident nearby, 24 days after release"), then the must-fix cards. The **map** (folded by
default, one click to open) draws the search itself, ring by ring from the change outward: _what broke_ (incidents), _what we
learned_ (postmortems, runbooks) and _who_ (owner, related changes, and a decision-record icon for each accepted risk). Press play for
a guided tour of every risk, or click any node to jump to its finding.

**At a glance and in filters:** a collapsed "Flashback · Verdict" box in the issue's right column shows a lozenge
("Blocked · 1 must-fix"), and every checked change carries a searchable verdict: `flashbackVerdict = blocked` or
`flashbackMustFix >= 1` in any Jira filter, board or Rovo answer. It is the verdict from the last check (panel, Radar or
release gate), written only when it changes.

Every finding says **how it matched** ("Matched by exact guard", "same component", "same area label", "cause link",
"component lead"), so a weak match reads as one. If the area has incidents you aren't allowed to open, the map says
"1 more incident in this area you can't open" instead of silently showing less: a count only, never the issue.

### 3. Makes risk accountable
- **One-click fixes:** add the owner as reviewer, turn postmortem lessons into a checklist subtask, link the
  incidents, create a runbook-review task.
- **Accept with a reason:** a review-level risk can be accepted with a written reason. That becomes a **decision
  record**: what was flagged, the reason, the date, and an @mention of who decided. Records are never counted or
  ranked per person; they exist so the team can calibrate, not blame. Must-fix risks can't be signed away.
- **Release gate:** an optional workflow validator refuses the shipping transition while a must-fix is open. It
  fails open if Flashback itself errors.
- **Tamper-evident ledger:** every fix, acceptance and release is HMAC-signed with a key only the app holds and
  chained to the previous entry. If someone edits an acceptance behind Flashback's back, the chain breaks and the
  forged entry stops counting.
- **Outcomes:** months later, each decision record shows how it turned out: _Bit back_, _Incident nearby_,
  _Held up_ or _Watching_.

### 4. Learns from every incident
When an incident is linked to the change that caused it, the incident shows the full story: what was checked, who
accepted what, and the verdict it shipped with. **Write the lessons** (draft them with Rovo, approve them yourself),
and the next change in that area is checked against them. **Release Radar → Timeline → Loop** draws the whole chain:
change → incident → lesson → next change flagged.

- **Lessons that check themselves:** end a lesson with `— guard: seat_hold_minutes >= 5` and any later change whose
  description sets a lower value is Blocked, with the line quoted and a one-click "Set seat_hold_minutes to 5". (Also
  `needs label X` and `needs subtask /text/`.) No AI reads prose: only `key = number` lines count.
- **Dry run before you save:** while you type a guard, Flashback runs it over the area's shipped changes: "This guard
  would have flagged 2 of the 8 past changes in booking; 1 of them caused an incident", each change linked. The change
  behind the incident you're writing about is held out, so a guard is never scored on the answer it was copied from.
- **Built in:** once a shipped change enforces a lesson, mark it "built in" by that change. Flashback stops warning
  about it, and brings it back as must-fix if the area breaks again. Warnings get rarer as the team actually fixes
  things.
- **Every decision record has an outcome:** built-in lessons get stamps like accepted risks (Came back / Held up /
  Watching). "Watching" quotes the area's history instead of guessing: "Until 7 Jan (booking broke 5–7 days after past
  ships)". The Loop says how soon each lesson was written, and a postmortem's Confluence byline shows what its lessons
  did since: "Flagged 2 changes · 1 fixed before ship · no booking incident since". Counts of changes, never people;
  never "prevented".

### 5. Same answer everywhere: Rovo and MCP
Nine actions (`check-change`, `check-diff`, `explain-finding`, `replay-incident`, `acknowledge-finding`,
`mark-built-in`, `draft-lessons`, `save-lessons`, `evaluate-project`) power both a **Rovo agent** and an **MCP server**
for clients like Claude Code. They
all call the same engine, so the panel, Rovo and Claude Code give the same verdict. **Rules decide, AI explains:** the
AI can't add, drop or soften a finding, and accepting a risk needs the user's own reason.

Connect Claude Code: an admin enables "Expose tools to MCP-compatible apps" for the app in Atlassian Administration →
Connected apps, then run `claude mcp add --transport http flashback https://mcp.atlassian.com/forge/<appId>` and `/mcp`.

#### Check a diff from Claude Code
Before a coding agent opens a PR, it can ask Flashback about the exact values it is about to ship:

```
check-diff  issueKey: TIX-167  snippet: "+seat_hold_minutes = 3"
→ Blocked: seat_hold_minutes = 3 breaks the lesson from INC-54 (needs ≥ 5). Matched line: seat_hold_minutes = 3

check-diff  issueKey: TIX-167  snippet: "+seat_hold_minutes = 6"
→ the guard passes (the remaining findings are the usual review items)
```

The snippet can be plain settings or a unified diff (only added lines count; comments are ignored). Same engine, same
verdict as the issue panel; nothing is saved. Copy [`skills/flashback-precheck/SKILL.md`](skills/flashback-precheck/SKILL.md)
into your repo's `.claude/skills/` so Claude Code runs the check on its own before a PR.

**As a pre-push hook** (no Bitbucket app needed): save as `.git/hooks/pre-push` and make it executable. It takes the
issue key from the branch name and stops the push when the verdict is Blocked.

```sh
#!/bin/sh
key=$(git rev-parse --abbrev-ref HEAD | grep -oE '[A-Z][A-Z0-9]+-[0-9]+' | head -1)
[ -z "$key" ] && exit 0
out=$(git diff origin/main...HEAD | claude -p --allowedTools "mcp__flashback__check-diff" \
  "Call check-diff for $key with this diff as the snippet. Answer with the verdict line only.")
echo "Flashback $key: $out"
case "$out" in *Blocked*) exit 1 ;; esac
```

A merge check inside Bitbucket isn't possible yet: a Forge app installed on a Bitbucket workspace can't read the Jira
site's lessons without leaving Atlassian (see DECISIONS, R16).

**Also included:** a Confluence byline on runbooks ("out of date since the last incident"), an admin page for check
levels, time windows and area mapping (plus "Link incidents to their causes": recent incidents with no cause link and
their most likely cause, one click each), a "Loop gaps" line on the Loop tab (incidents with no cause link or lessons,
lessons with no guard), and a one-click demo seeder.

## How it's built

```mermaid
flowchart LR
  subgraph Atlassian["Atlassian Cloud: everything runs here"]
    UI["Custom UI (React)<br/>issue panel · Release Radar<br/>admin · Confluence byline"]
    AI["Rovo agent<br/>MCP server"]
    VAL["Workflow validator"]
    R["Forge functions<br/>(resolvers)"]
    E["Pure rule engine<br/>checkChange()"]
    D["Data layer<br/>Jira · JSM · Confluence REST<br/>as the user"]
    S[("Signed state in Jira properties<br/>KVS: seed + replay cache")]
  end
  UI --> R
  AI --> R
  VAL --> R
  R --> D
  R --> E
  R <--> S
```

```
src/engine/     pure rule engine: checks, verdict, as-of replay, scorecard, timeline, ledger integrity (no Forge imports)
src/data/       gathers context over Jira / JSM / Confluence REST, as the user (viewers only see what they may see)
src/            resolvers (index.js), orchestration (service.js), Rovo/MCP tools (rovo.js), Radar, lessons, storage
src/seed/       step-wise demo seeder: each step fits the 25 s function limit and resumes from KVS
ui/             Custom UI (React + Vite): panel, ripple map, Release Radar, admin, byline
ui/sandbox/     judge sandbox: the same UI with @forge/bridge swapped for an in-memory world from the seed scenario
```

Key decisions (details in the [user manual](docs/USER_MANUAL.md#7-design-decisions)):
- **One engine, every surface.** Panel, validator, Radar, Rovo, MCP, replay and sandbox all call `checkChange`.
- **Rules decide, AI explains.** Verdicts are testable and every finding has evidence; Rovo only explains.
- **As-of replay.** History is rebuilt with only the data that existed on each day, so the accuracy claim is honest.
- **State lives in Jira, signed.** Both installations (Jira and Confluence) read the same record; edits outside the
  app are detected.

## Run it

Prerequisites: Node 24, [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/), and an
Atlassian Cloud site with Jira, JSM and Confluence where you are an admin.

```bash
npm install && npm --prefix ui install
npm test                      # 123 engine and UI-logic tests (node:test)
npm run build                 # build the Custom UI
forge register                # first time only: creates your own app id
forge deploy -e development
forge install                 # pick your site; repeat for Jira and Confluence
forge variables set --encrypt FLASHBACK_LEDGER_KEY <32+ random characters>   # turns on ledger signing
```

Then open **Jira settings → Apps → Flashback → Load demo scenario**. It creates Stagedoor, a fictional
concert-ticketing team: a ticketing project (TIX), an incidents project with past incidents linked to their causing
changes, and a Confluence space with runbooks and postmortems. Every demo item is labelled `flashback-demo` and
marked as synthetic data. **Reset demo** (same page) replays the story from Blocked; old demo items are retired, not
deleted. The [user manual](docs/USER_MANUAL.md#3-getting-started) walks through it.

Sandbox only (no Atlassian site needed): `npm --prefix ui run sandbox` (dev server) or `npm --prefix ui run
build:sandbox` (static files in `ui/sandbox-dist`). `.github/workflows/sandbox.yml` publishes it to GitHub Pages on
every push to `main`.

## Results (demo data)

| What | Result |
|---|---|
| Hero change _"Shorten seat hold from 10 to 3 minutes before Friday's stadium on-sale"_ | **Blocked** (1 must fix, 4 to review), quoting the lesson from the double-sold-seats postmortem |
| Same verdict in three places | Issue panel, Rovo chat and Claude Code via MCP |
| Replay of the last 5 incidents | **4 of 5** would have been flagged. The miss was the first incident ever in `booking`: nothing earlier to learn from |
| Scorecard over 17 shipped changes | Recall 4/5 (80%), precision 4/10 (40%) |
| Loop | 4 full loops: change → incident → lesson → later change flagged |
| Outcomes | One "Bit back" (incident 4 days later), one "Incident nearby" (same area, not caused) |
| Full flow on the demo site | Blocked → fix → fix → accept → Ready → released, and the follow-up incident shows the recorded history |
| Tests | 227 (`npm test`): every check incl. lesson guards, guard dry-runs and built-in lessons, decision-record outcomes and blameless wording, evidence words, hidden-incident counts, verdict rules, as-of reconstruction, replay, scorecard, what-if, ledger integrity, outcomes, check-diff parsing, suspect ranking, proof parity, sandbox parity |

## Proof: next to chance and a naive baseline

Every score sits next to the **base rate** (what flagging at random would hit) and a **naive baseline** (flag a change
if its area had an incident in the 90 days before). Same numbers in the app's Accuracy tab, the sandbox and here
(pinned by `test/proof-parity.test.js`).

**Demo data (synthetic):** Flashback flags 59% of 17 changes; 40% of its flags went on to cause an incident, 1.36× the base rate and 1.20× the naive baseline.

| Rule | Flags | Caught | Precision | × base rate |
|---|---|---|---|---|
| Flashback | 59% (10) | 4 of 5 | 40% | 1.36× |
| Naive baseline | 53% (9) | 3 of 5 | 33% | 1.13× |
| Chance | any | in proportion | 29% | 1.00× |

**Real data, Apache Flink (offline snapshot 2026-12-12, names removed, not affiliated with the ASF):** The history half of Flashback on real Flink data: it flags 83% of 3,099 changes and does no better than chance (0.97× the base rate, 1.03× the naive baseline).

| Rule | Flags | Caught | Precision | × base rate |
|---|---|---|---|---|
| Flashback (history checks only) | 83% (2,562) | 8 of 10 | 0.31% | 0.97× |
| Naive baseline | 96% (2,979) | 9 of 10 | 0.30% | 0.94× |
| Chance | any | in proportion | 0.32% | 1.00× |

Scope: lessons and guards can't run on Apache (no postmortems), so only the history checks ran. Pre-registered in
[`docs/prereg.md`](docs/prereg.md) at commit `9da8d07`, before any data was fetched; a **no-go** by its own bar and
published anyway ([`docs/apache-result.md`](docs/apache-result.md)). Reading: "this area broke recently" is noise at
scale, which is why Flashback quotes what the team wrote down instead of scoring areas.

Every verdict and release entry carries a **rules hash** (8 hex chars of the check levels and settings that decided
it), so a past verdict can be traced to the rules of its day.

## Data and privacy

- All reads run as the current user, so Jira and Confluence permissions apply. One exception: the map's "N more
  incidents you can't open" runs the incident search once as the app and keeps only the count.
- App state lives on Atlassian: signed issue and app properties in Jira, plus Forge storage. Nothing leaves the site.
- The demo seeder only assigns the person running it as owner and never mentions other real users. All demo data is
  synthetic and labelled.
