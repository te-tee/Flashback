# Demo video script

About 3 minutes 50 seconds; Devpost allows up to 5. Upload to YouTube as **public** and put the link in the README and
on Devpost. Many judges watch without sound, so turn on captions and correct the product names (Forge, Rovo, Jira,
Flashback, Bitbucket).

## Which issue is which

Issue keys on a live site change every time the demo is reset, so this script names each issue by what it is. The
admin page names the hero change after loading (**Demo loaded. Start with TIX-…**). The sandbox always uses the same keys.

| In this script | Summary | Sandbox | Live site today |
|---|---|---|---|
| The hero change | Shorten seat hold from 10 to 3 minutes before Friday's stadium on-sale | TIX-61 | TIX-251 |
| The seat-hold lesson | Same seat sold to two fans: 312 duplicate tickets at the gate | INC-19 | INC-82 |
| The load-test lesson | Seat map showed sold seats as free after SDK upgrade | INC-17 | INC-80 |
| The incident with no lessons yet | Order confirmation emails delayed 40 minutes during on-sale | INC-21 | INC-84 |
| The pull request | feat: shorten seat hold to 3 minutes (TIX-251) | PR #42 (`#/pr`) | [Bitbucket PR #1](https://bitbucket.org/flashback-demo/flashback-ci-demo/pull-requests/1) |

## Before you record

- **Site:** production install with `FLASHBACK_LEDGER_KEY` set, so records show as signed. On the day, press **Reset
  demo** on the admin page so the dates are fresh and the hero starts Blocked, then **Run the check**.
- **After a reset the hero gets a new key.** Rename the Bitbucket branch to match, so the pipeline finds the issue:
  ```bash
  cd flashback-ci-demo
  git branch -m TIX-251-shorten-seat-hold TIX-<new>-shorten-seat-hold
  git push origin TIX-<new>-shorten-seat-hold
  ```
  Then open a new pull request from it. Close the old one; don't merge it.
- **Bitbucket:** the CI gate is on (admin page), and the repository has the five variables from `docs/CI.md`. The
  failed check and the line note should be waiting on the pull request before you press record. To film it running,
  press **Rerun** on the pipeline.
- **Tabs, in order:** the sandbox's Start here; the hero change; the Bitbucket pull request; the incidents project;
  Release Radar; the change request "Friday stadium on-sale"; Rovo chat with the Flashback agent; a terminal for Claude
  Code; the sandbox at `#/` for the "already in production" shot.
- Browser zoom 110 to 125%, bookmarks and other tabs hidden. Rehearse once in the sandbox.
- Say "about half", not a sharper number, for the GitLab result. Never say Flashback predicts incidents.

## Scenes

### 1. The problem and who it's for (0:00–0:20)

On screen: the sandbox's **Start here** for five seconds while Fault lines plays (GitLab.com's incidents rising as a
3D city, blue where a review was on file, the counter ending at 191 of 385). Then the hero change with the panel
loading.

> Most outages start with a change, and the warning is usually already written down. On GitLab's public production
> tracker, about half the incidents caused by a change hit a service whose team had already written an incident review.
> Flashback is for the engineering manager who signs off Friday's release.

Small text on screen: "Google SRE Workbook, Appendix C" and "GitLab.com production tracker 2023–24, pre-registered".

### 2. Blocked, with the lesson quoted (0:20–0:50)

On screen: the panel says **Blocked**. Let the memory strip under the verdict rewind once: the incidents in booking,
the postmortems written after them, the risk accepted last time. Point at the seat-hold lesson: `seat_hold_minutes = 3
breaks the lesson from INC-… (needs ≥ 5)`, the postmortem quote, "Matched by exact guard". Press **Set
seat_hold_minutes to 5**, then **Add Robin Ito (demo) as reviewer**. The verdict slides to **Ship with care**.

> This change shortens the seat hold to three minutes before a stadium on-sale. Forty days ago the same kind of change
> sold one seat to two fans, and the postmortem wrote a rule: five minutes or more. Flashback blocks it and quotes the
> lesson. One click fixes it. One more adds the owner.

### 3. The same lesson in the pull request (0:50–1:15)

On screen: the Bitbucket pull request, **Files changed**. Under `seat_hold_minutes: 3` on line 4 of
`config/booking.yml` sits Flashback's note: **High: Breaks the lesson from INC-…: needs seat_hold_minutes ≥ 5**. Cut to
the pipeline log for two seconds: `Flashback TIX-…: FAIL`. Then change the value to 6, commit, push, and show the
check turning green (cut the wait).

> The ticket can say five while the code says three. The same lesson runs in Bitbucket Pipelines and fails the build on
> the exact line. History alone never fails a build: only a lesson the diff breaks.

### 4. Accepting a risk is a decision (1:15–1:40)

On screen: back on the hero change, on the load-test lesson card ("INC-… already taught us something about booking")
press **Accept risk…**. Type the plan: "Seat-map error alert fires, switch to the queue-only page and roll back." Sign.
Then **Mark as released…**.

> No time for a load test before Friday. Fine, but that's now a decision with a name, a reason and a plan, signed so
> nobody can quietly edit it later.

### 5. It bites, and the plan is graded (1:40–2:20)

Off camera, right after scene 4: create an incident in INC with component **booking**, label `incident` and the summary
"Seat map froze under Friday's on-sale load: fans saw sold seats as free". (Or record this scene in the sandbox: step 3,
**Fast-forward to Friday's on-sale**.)

On screen: the new incident. The panel suggests the hero change, shipped the same day, with the risk you just accepted.
Press **Link as cause**. **Bit back** stamps the record, and the decision that let it ship appears with its signed
plan. Type "The seat map froze without errors, so the alert never fired" and press **Did not work**.

> Friday comes. The panel already knows which change shipped into booking that day, and who accepted the risk. One
> click links it, and the decision comes back with the plan we signed. The plan relied on an error alert, and this
> failure raised no errors. So we grade the plan, not the person, and it goes on the record.

### 6. The lesson writes itself from the facts (2:20–2:40)

On screen: on the same incident press **Draft from the facts with AI**. The draft includes a lesson about plans that
must notice failures that raise no errors. Edit one word, save.

> Claude drafts the lessons from the incident's own facts, including the plan that failed. A person edits and approves.
> From now on every change in booking is checked against them.

### 7. One page for the release manager (2:40–3:05)

On screen: Release Radar → **Sign-off**: **Hold**, with the blocked changes, accepted risks and how risks in these
areas turned out before, and the fewest steps to Go. Press **Publish to Confluence for the change board**, then open
the page. Cut to the **Flashback release sign-off** gadget on a Jira dashboard, then for two seconds to the change
request "Friday stadium on-sale" in INC with the same verdicts beside JSM's risk score. Last, the sandbox's TIX-63:
still blocked, and the panel's red line says its code is already in production (on a site this needs Bitbucket or
GitHub deployments linked to Jira).

> The release manager gets one page: go, go with risks, or hold, with every accepted risk and how those calls turned out
> before. It goes to Confluence for the change board, it sits on the team's dashboard, and it sits next to Jira Service
> Management's own risk score on the change request. And when a change slips out before the check, Flashback says so:
> already in production, roll back or fix forward.

### 8. Proof before trust (3:05–3:30)

On screen: Release Radar → **Timeline**, press **Play**; arcs light up. Then **Accuracy**, switch to **GitLab.com
(real)**, drag Fault lines a little and select the **Woodhouse** plate (23 incidents, 17 with a review already on file).

> Before you trust it, Flashback replays your own history as of each day: four of five incidents had a warning first,
> and it says why it missed the fifth. On real public data we pre-registered the test and published it either way: the
> lesson was usually written down, and Flashback doesn't pretend to predict the rest.

### 9. Same answer everywhere, and close (3:30–3:50)

On screen: Rovo: "Can this week's TIX release go out?" The answer matches the sign-off. Then the terminal: Claude
Code's pre-push check blocks `seat_hold_minutes = 3`. End on the tagline.

> The same answer in Rovo, in Claude Code before a push, and in the pipeline. Rules decide; AI explains. Everything
> runs on Atlassian. Flashback remembers every risk you accepted, and tells you when it bites.

If a scene runs long, shorten scene 8 first, then scene 6. Keep scene 5 whole: it is the moment the product is about.
