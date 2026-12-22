# Devpost submission text

Copy each section into the matching Devpost field. Fill in the links marked TO FILL.

- **Project name:** Flashback
- **Tagline:** Read the incident report before you accept the risk. If it happens, Jira opens it next to the real one.
- **Category:** Apps for Software Teams
- **Bonus prizes:** Best Agents (`rovo:agent` with ten `action` modules and three reusable `rovo:skill` modules), Best app with Atlassian MCP (`rovo:mcp` with
  the same ten tools, plus a SKILL.md for Claude Code), Best use of Teamwork Graph (the panel reads the change's pull
  requests and deployments from the graph, as the viewer, and warns when a blocked change is already in production; tick it once you have seen that row on the live
  site). Add Best Marketplace published app only if the listing was
  submitted (review ticket link).
- **Cover image:** `docs/media/cover-light.png`. Gallery, from `docs/media/screens/` in this order: 19 the
  incident report you'd be writing, 20 the report opened on the incident, 01 the start page with two true stories, 02 panel Blocked with the memory strip, 18 the ripple map, 14 still blocked but already in production, 03 a pull request you can type in, with two lessons on the lines that break them, 08 the
  decision that let it ship (Bit back, plan graded), 09 Outcomes, 06 release sign-off, 15 the dashboard gadget, 04 JSM change request,
  17 a lesson replayed over 65,719 real commits, 11 Accuracy (GitLab.com), 16 a real Bitbucket pull request failed on line 4, Check this install on your site (take it after installing), 13 the
  sandbox's accessibility check, 10 Rovo, 12 dark mode.
- **Video:** TO FILL (public YouTube link, under 5 minutes)
- **Installation link:** TO FILL (developer console → Distribution)
- **Code:** https://github.com/te-tee/Flashback
- **Try it without a site:** https://te-tee.github.io/Flashback/

## Inspiration

On 20 June 2022, a change slowed one of GitLab.com's canary servers. The team wrote the incident up, reverted the change
and paused deploys there. An hour later the same change went out again, and it broke again. Both incidents are public.
In March 2024, a line was merged into Apache Airflow that could wait forever. The timeout came 719 days later.

Most outages start with a change. In Google's analysis of thousands of postmortems, binary and configuration pushes
triggered 68% of outages (SRE Workbook, Appendix C). And about half the time, the team has already written up an earlier incident in the same service: when we replayed
GitLab.com's public production tracker for 2023 and 2024, 191 of 385 incidents caused by a change (49.6%) hit a service
whose team had already written an incident review. Incidents with other causes look the same (48.0%): reviews pile up where
things keep breaking, and nobody puts them in front of the next change.

Nobody reads last quarter's postmortem before Friday's release. And when someone waves a risk through ("no time for
the load test"), nobody pictures the incident report they would be writing on Saturday. So we put that report in front of
them, before they say yes.

## What it does

Flashback is a pre-release check inside Jira. It answers one question on every change: *what do we already know that
says this could break, and who accepted that risk?*

- **You read the incident report before you accept the risk.** Press Accept risk on a finding from an old incident, and
  Flashback shows the report you would be writing: what broke, where, how long it lasted last time, the lesson you'd be
  skipping, and one empty line for your plan. Every line is copied from the old incident, the lesson and the change. It
  is an "if", never a prediction. You sign it, and it stays sealed on the change.
- **If it happens, the report opens on the incident.** What you signed on one side, what really happened on the other,
  and one question for the people handling it: did the plan work?
- **A verdict on every change, with evidence.** Eight explicit checks over Jira, Jira Service Management and
  Confluence give Blocked, Ship with care or Ready. Every finding links the incident, postmortem, runbook or person it
  came from and says how it matched.
- **Lessons drafted from the facts, then checked.** Claude through Forge LLMs drafts an incident's lessons from its
  own facts and proposes a guard where the causing change set a value. Each line must quote the facts and each guard
  must have stopped the cause, or it is dropped before anyone sees it. A person edits and approves.
- **Lessons that check themselves.** A postmortem lesson can end with a rule about a setting (`seat_hold_minutes >= 5`)
  or about the code itself (`code "release_seat(" needs "is_unpaid"`). For settings, a dry run shows which past changes it would have flagged. After that, any change that sets a lower value is Blocked, with the
  lesson quoted and a one-click fix.
- **The same lesson in the pull request.** A CI gate for Bitbucket Pipelines and GitHub Actions fails the build when
  the diff breaks a lesson, with a Code Insights report and an annotation on the exact line. A comment can't fool it. History alone never fails a
  build. Seen working on a real Bitbucket pull request against the production install.
- **Accepting a risk is a decision with a name and a plan.** Review items can be accepted with a reason and a
  pre-mortem plan. Each becomes a signed decision record, chained so an edit outside the app is detected. Blockers
  can't be signed away, and records are counted per change, never ranked per person. An acceptance covers what the
  person saw: when new evidence turns up later, it stays on record but stops counting, and the card says what is new.
- **It tells you when it bites.** When an incident is linked to its cause, the incident shows who accepted what and
  the plan they signed. Every decision record carries its outcome: Bit back, Incident nearby, Held up or Watching.
- **It grades the plan, not the person.** The incident asks the people handling it whether the signed plan worked.
  The answer is signed into the change's record, counted on Outcomes, and a failed plan becomes a lesson for the next
  pre-mortem in that area.
- **One page for the release manager.** Release sign-off says Go, Go with risks or Hold for everything going out, with
  every accepted risk, its plan and how risks in those areas turned out before. On a Hold it names the fewest steps to
  Go. One button publishes it to Confluence for the change advisory board, another copies it as Markdown, a dashboard
  gadget shows it on any Jira dashboard, and Rovo answers the same question.
- **It knows when "before release" is too late.** The panel shows the change's pull requests and deployments from the
  Teamwork Graph, read as you. A change Flashback still blocks that is already in production gets one red line: roll
  back, or fix forward.
- **Beside Jira Service Management's own risk score.** On a JSM change request, the panel shows which linked work
  items a team lesson blocks and which risks were already accepted on them. Atlassian scores how risky a change looks;
  Flashback says who already decided that risk was fine and what happened next.
- **It shows the evidence as a picture.** Fault lines replays GitLab.com's two years of change-caused incidents as a 3D
  city you can turn and click: one plate per service, one block per incident, blue where a review was already on file.
  On each change, a memory strip under the verdict draws the area's own past, oldest first: incidents, the postmortems written
  after them, the risk accepted last time. A ripple map shows everything the check looked at.
- **It proves itself first.** Release Radar replays the project as of each day: 4 of 5 incidents in the demo had a
  warning first, and the miss is explained. And one lesson about code, replayed over
  65,719 real commits in four open-source projects, was right in 92% of its stops.
- **Same answer everywhere.** A Rovo agent and an MCP server share ten actions with the panel, so Rovo, Claude Code
  (`check-diff` before a push) and the CI gate run the same rules. A pipeline fails only on a broken lesson; other blockers stay in Jira. Rules decide; the AI explains.
- **It checks its own install.** One button on the admin page runs the ten checks a judge would make by hand, one
  call each, and says how to fix anything that fails. The sandbox runs axe-core on every one of its screens in light and
  dark instead.
- **Native reach:** a searchable verdict (`flashbackVerdict = blocked`) and a lozenge in the issue's side panel, a
  workflow validator that refuses the shipping transition while a blocker is open, a Confluence byline on runbooks and
  postmortems, suggested causes on a new incident.

## How we built it

Flashback is a Forge app with Custom UI (React and Vite): a Jira issue panel and issue context, a project page
(Release Radar), an admin page, a Confluence byline, a workflow validator, an entity property for JQL, an issue-link
trigger, a web trigger for CI, a Rovo agent with ten actions, and a `rovo:mcp` server.

At its centre is one pure rule engine (`checkChange`) with no Forge imports. Every surface calls it: the panel, the
validator, Release Radar, Rovo, MCP, the CI gate, the as-of replay and the browser sandbox. The replay rebuilds each past
release with only the incidents, lessons and pages that existed that day, so the accuracy numbers can't peek ahead.
Decision records live in Jira issue properties, HMAC-signed with a key only the app holds and chained to the entry
before. The CI gate is inbound only: the pipeline calls a Forge web trigger with an admin-issued token (only its hash is
stored), so the app makes no outside call and stays Runs on Atlassian.

We test with Node's test runner: 316 tests cover every check, guards and dry runs, the verdict rules, as-of replay, the
scorecard and proof, ledger integrity, rules about code, the CI gate's diff parsing and outputs, prompt injection, sandbox parity with the
Forge build and the published numbers of the real-data studies. The same engine runs in a browser sandbox on GitHub Pages,
so anyone can try it without a site, and an end-to-end script drives the whole sandbox story (56 end-to-end checks, from
the blocked change to the published sign-off) in a headless DOM on every run, then runs axe-core
on all 18 screens. In a real browser the sandbox's own accessibility check finds no issues on any screen, light or dark,
colour contrast included. Fault lines is drawn on a plain 2D canvas with its own projection, so it works where WebGL
doesn't, and falls back to a table where no canvas can be drawn.

## How it meets the requirements

- Built on Forge, integrating Jira, Jira Service Management (incidents), Confluence (postmortems, runbooks, byline) and Rovo.
- Rovo: three `rovo:skill` modules any agent can use (`release-signoff`, `lessons-after-incident`,
  `flashback-precheck`), and `rovo:agent` "Flashback" with ten `action` modules (check-change, check-diff, explain-finding,
  replay-incident, acknowledge-finding, mark-built-in, draft-lessons, save-lessons, evaluate-project,
  release-signoff-summary). Changes are made
  only after the user gives their own reason.
- MCP: `rovo:mcp` exposes the same ten tools to MCP clients; `skills/flashback-precheck/SKILL.md` makes Claude Code
  run `check-diff` before it opens a pull request.
- No egress: everything runs on Atlassian. Built during the submission period.

## Challenges we ran into

- **Not pretending to predict.** We pre-registered two real-data studies. About half the time the service already had an incident review, but
  history didn't predict which change breaks well enough to clear our own bar. We published both and changed the product:
  history informs, only a broken lesson blocks a build. Then we tested that part on 65,719 real commits.
- **Replay without hindsight.** Rebuilding what the team knew on each day meant versioned pages, incidents resolved
  later and lessons written after the fact, all filtered by date.
- **Getting lessons into CI without leaving Atlassian.** A Bitbucket-installed Forge app can't read the Jira site's
  lessons without egress, so we turned it around: the pipeline calls a web trigger.
- **Accountability without blame.** Records name who decided so the team can calibrate, but they are never counted or
  ranked per person, and blockers can't be signed away.

## Accomplishments that we're proud of

- One engine, every surface (panel, change request, sign-off, validator, Radar, Rovo, MCP, CI gate), one set of rules.
- The report someone signed on Tuesday, opened on Friday's incident next to what happened, and the plan graded: the loop closes.
- A lesson written once in a postmortem that blocks the exact line in a pull request months later.
- A plain-text rule that reads real code: 92% of its stops right over 65,719 commits, with 18 wrong stops in all.

## What we learned

The strongest signal isn't a clever score; it's what the team already wrote down. The most useful thing an AI can do
here is explain a deterministic verdict and draft lessons for a person to approve, not decide.

## What's next

- Show the last pipeline result for the linked pull request on the issue panel, from the saved CI result.
- Areas from Compass components and CODEOWNERS, not only Jira components.
- Checks that calibrate themselves from their own outcomes on each site.
- Export the signed ledger as change-management evidence for SOC 2 and ISO 27001 reviews.

## Built with

Forge, Forge LLMs, Claude, Jira, Jira Service Management, Confluence, Rovo, MCP, Bitbucket Pipelines, GitHub Actions, React, Vite, Node.js

## Testing instructions (for the judges' field)

1. Install with the installation link on a site with Jira, Jira Service Management, Confluence and Rovo (a Forge demo
   site has all four). Install on both Jira and Confluence.
2. Jira settings → Apps → Flashback → **Load demo scenario** (a minute or two). It creates Stagedoor, a fictional
   ticketing company: projects TIX and INC and a Confluence space, all labelled `flashback-demo`. When it finishes, the
   page names the hero change (**Start with TIX-…**). Then press **Run the check** on the same page: every required
   check should pass. Keys depend on how often the demo was loaded, so the steps below name issues by summary, with the
   sandbox's key in brackets.
3. Open the hero change, "Shorten seat hold from 10 to 3 minutes…" (TIX-61): Blocked, quoting the lesson from "Same
   seat sold to two fans" (INC-19). Press **Set seat_hold_minutes to 5** and **Add Robin Ito (demo) as reviewer**: Ship
   with care. On the "Seat map showed sold seats as free" (INC-17) item press **Accept risk…**, read the incident report
   you'd be writing, add a plan and sign, then **Mark as released…**. To see the report open, create an incident in the
   incidents project with the component `booking` and link it to the hero as "is caused by".
4. **Release Radar** (project sidebar): Sign-off (Hold while the hero is blocked; Publish to Confluence), Outcomes,
   Timeline (press Play), Accuracy (real code, then GitLab.com incidents). The change request "Friday stadium on-sale"
   in INC shows the same verdicts on a JSM change request.
5. Open "Order confirmation emails delayed 40 minutes during on-sale" (INC-21): Write the lessons, try an example with
   a guard, read the dry run, save.
6. Rovo chat → **Flashback**: "Can TIX-… ship?" with the hero's key.
7. Optional: admin page → CI gate → create a token, then follow docs/CI.md on any Bitbucket repository, with a branch
   named after the hero (`TIX-…-shorten-seat-hold`) that sets `seat_hold_minutes: 3`.

No site? https://te-tee.github.io/Flashback/ runs the same story with a guided tour in three scenes: blocked, signed,
it came back. Then type your own code and your own lesson into its pull request. The sign-off, Rovo, Claude Code,
Fault lines and an accessibility check of every screen are there too. A one-page guide is in JUDGES.md. In the sandbox the Rovo replies are written by a template from the tool output.
