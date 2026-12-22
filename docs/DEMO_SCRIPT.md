# Demo video script

About 4 minutes 15 seconds; Devpost allows up to 5. Upload to YouTube as **public** and put the link in the README and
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
  demo** on the admin page (after deploying this version, so the code lesson is loaded too) so the dates are fresh and the hero starts Blocked, then **Run the check**.
- **After a reset the hero gets a new key.** Rename the Bitbucket branch to match, so the pipeline finds the issue:
  ```bash
  cd flashback-ci-demo
  git branch -m TIX-251-shorten-seat-hold TIX-<new>-shorten-seat-hold
  git push origin TIX-<new>-shorten-seat-hold
  ```
  Then open a new pull request from it. Close the old one; don't merge it.
- **Bitbucket:** the CI gate is on (admin page), and the repository has the five variables from `docs/CI.md`. The
  pull request needs both files: `seat_hold_minutes: 3` in `config/booking.yml`, and in `src/seat_holds.py` a loop that
  calls `release_seat(hold.seat)` with no `is_unpaid` near it (copy the two diffs from the sandbox's pull request). The
  failed check and both line notes should be waiting on the pull request before you press record. To film it running,
  press **Rerun** on the pipeline.
- **Tabs, in order:** the sandbox's Start here; the hero change; the Bitbucket pull request; the incidents project;
  Release Radar; Rovo chat with the Flashback agent; a terminal for Claude Code (or the sandbox's Claude Code screen).
- Browser zoom 110 to 125%, bookmarks and other tabs hidden. Rehearse once in the sandbox.
- Say "about half", not a sharper number, for the GitLab result. Never say Flashback predicts incidents.

## Scenes

### 1. It came back (0:00–0:25)

On screen: the new incident "Seat map froze under Friday's on-sale load" with the red **Bit back** stamp and the
decision under it (this is the end of scene 5, recorded once and used twice). Then cut to the hero change.

> Friday, stadium on-sale. The seat map freezes. And Jira already knows something nobody on the call remembers: four
> days ago, someone accepted this exact risk. Here is who, why, and the plan they signed. This is Flashback. It
> remembers every risk your team accepts, and tells you when it bites. Let's go back four days.

If the incident is created the same day you accept the risk, say "earlier this week" instead of "four days ago".

### 2. Blocked by a lesson (0:25–0:55)

On screen: the hero change. **Blocked**, and right under it the seat-hold card with the postmortem's own words. Press
**Set seat_hold_minutes to 5**, then **Add Robin Ito (demo) as reviewer**. The verdict slides to **Ship with care**.

> A developer shortens the seat hold to three minutes. The last time a hold ran out too early, one seat was sold to two
> fans, and the team wrote down why. Flashback puts that lesson in front of this change and blocks it. One click fixes
> the setting. One more brings in the owner.

### 3. The same lessons, on the line of code (0:55–1:30)

On screen: the pull request. First the note under `seat_hold_minutes: 3`. Scroll to the code: `release_seat(hold.seat)`
with the second note, **needs "is_unpaid" with every "release_seat("**. Fix both, push, green check.

> The ticket now says five. The code still says three. The pull request fails on that exact line. And the second lesson
> isn't about a number at all: check that the order is unpaid before you give the seat away. That's a line of code that
> isn't there, and Flashback stops the build for it. We replayed one rule like this over sixty-five thousand real
> commits from four open-source projects. Ninety-two percent of its stops were right.

Small text on screen: "65,719 commits: Airflow, Zulip, Certbot, conda. 199 of 217 stops right."

### 4. Accepting a risk is a decision (1:30–2:00)

On screen: back on the hero change, on the load-test lesson card press **Accept risk…**. Type the plan: "Seat-map error
alert fires, switch to the queue-only page and roll back." Sign. Then **Mark as released…**.

> There's no time for a load test before Friday. That happens. But now it's a decision with a name, a reason and a plan
> for when it goes wrong, signed so nobody can quietly edit it later.

### 5. It bites, and the plan is graded (2:00–2:45)

Off camera, right after scene 4: create an incident in INC with component **booking**, label `incident` and the summary
"Seat map froze under Friday's on-sale load: fans saw sold seats as free". (Or record this scene in the sandbox: step 3,
**Fast-forward to Friday's on-sale**.)

On screen: the new incident suggests the hero change. Press **Link as cause**. **Bit back** stamps the record. Type "The
seat map froze without errors, so the alert never fired" and press **Did not work**.

> Friday comes. Flashback suggests which change did this. One click links it, and the decision comes back with its plan.
> The plan was waiting for an error alert. The map froze without a single error. So we grade the plan, not the person.

### 6. The next lesson (2:45–3:05)

On screen: on the same incident press **Draft from the facts with AI**. Edit one word, save.

> Claude drafts the lessons from the incident's own facts, including the plan that failed. A person edits and approves.
> From now on, every change to booking is checked against them.

### 7. One page for the release manager (3:05–3:30)

On screen: Release Radar → **Sign-off**: **Hold**, the fewest steps to Go, the accepted risks. Press **Publish to
Confluence for the change board** and open the page.

> The release manager gets one page: go, or hold, and the fewest steps to get to go. Every accepted risk is on it, with
> how risks like that turned out before.

### 8. Is this a real problem? (3:30–3:50)

On screen: the sandbox's **Start here**, Fault lines playing up to 191 of 385.

> We checked on real data. On GitLab's public tracker, about half the incidents caused by a change hit a service whose
> team had already written an incident review. The knowledge was there. Nobody had put it in front of the next change.

### 9. The same answer everywhere, and close (3:50–4:15)

On screen: Claude Code tries to push the hero's code and is stopped with both lessons, fixes it and pushes. Then Rovo:
"Can this week's TIX release go out?" End on the tagline.

> Coding agents write more of our code every month, and they have never read your postmortems. With Flashback they get
> the lesson before they push. The same rules in Rovo, in the pipeline and in Jira, all running on Atlassian. Rules
> decide, AI explains. Flashback remembers every risk you accepted, and tells you when it bites.

If it runs long, cut scene 6 first, then scene 8. Keep scenes 1 and 5 whole: they are what no other app does.
