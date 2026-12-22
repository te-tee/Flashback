# Demo video script

About 4 minutes 10 seconds; Devpost allows up to 5. Upload to YouTube as **public** and put the link in the README and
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
- Never say Flashback predicts incidents, and never say it would have stopped GitLab's second incident: it wasn't there.
  The GitLab story shows the problem; the Airflow line is the one our rule really stops.

## Scenes

The story in one line: **a bad change that went out twice, then a team that reads the report first.**

### 1. A true story (0:00–0:25)

On screen: the sandbox's **Start here**, the GitLab.com story with its two red bars. Point at the gap between them.

> June 2022. One change slows down a server at GitLab.com. The team writes it up, reverts it and pauses deploys there.
> An hour later, the same change goes out again, and the same server slows down again. It was already written down. It
> still went out. That happens to every team that ships.

Small text on screen: "Public incident records, one canary server. GitLab doesn't use Flashback."

### 2. Blocked by a lesson (0:25–0:55)

On screen: the hero change. **Blocked**, and right under it the seat-hold card with the postmortem's own words. Press
**Set seat_hold_minutes to 5**, then **Add … as reviewer** (your own name on the live site, Robin Ito in the sandbox). The verdict slides to **Ship with care**.

> This is Flashback, inside Jira, for the person who signs off Friday's release. A developer shortens a seat hold to
> three minutes. Last time a hold ran out too early, one seat was sold to two fans, and the team wrote down why.
> Flashback puts that lesson in front of this change and blocks it. One click fixes the setting. One more brings in the owner.

### 3. The report you'd be writing (0:55–1:40)

This is the turn of the video. Slow down.

On screen: on the load-test lesson card press **Accept risk…**. Hold on the report for three full seconds before you speak
again. Then type the plan: "The seat-map error alert fires, so we switch to the queue-only page and roll back." Sign. Open
**Sealed report** under Accepted risks. Then **Mark as released…**.

> One lesson is left: load-test it first. There's no time before Friday. So I press Accept risk. And before I can say yes,
> I read this: the incident report I'd be writing if it goes wrong. What broke. How long it lasted last time. The lesson
> I'm about to skip. It isn't a prediction. It's what already happened to us. One line is empty: my plan. I fill it in, I
> sign it, and it's sealed on the change.

### 4. It came back (1:40–2:25)

Off camera, right after scene 3: create an incident in INC with component **booking**, label `incident` and the summary
"Seat map froze under Friday's on-sale load: fans saw sold seats as free". Jira shows an app's panel on a new issue only
after its icon is pressed once, so press the **Flashback** icon under the title before you record. (Or record this scene in the sandbox: step 3,
**Simulate Friday's on-sale**, which is labelled as a simulation.)

On screen: the new incident suggests the hero change. Press **Link as cause**. **Bit back** stamps the record and **the
sealed report opens**: signed on the left, what happened on the right. Type "The seat map froze without errors, so the
alert never fired" and press **Did not work**.

> Friday. The seat map freezes. Flashback suggests which change did it, and one click links it. The seal opens. On the
> left, what was signed before the release. On the right, what happened. Same place, same cause. And the plan? It waited
> for an error alert, and the map froze without a single error. So we grade the plan, not the person.

If the incident is created the same day you accept the risk, don't say how many days have passed.

### 5. The same lessons, on the line of code (2:25–3:05)

On screen: the real Bitbucket pull request, failed, with the notes under `seat_hold_minutes: 3` and `release_seat(hold.seat)`.
Then the sandbox's **Type your own code**: press **Try to fool it with a comment**. Still red. Type the real check. Green.

> The same lessons run on every pull request, and stop the exact line. This one isn't even about a number: check that the
> order is unpaid before you give the seat away. Promise it in a comment, and it still says no. We replayed one rule like
> this over sixty-five thousand real commits. Ninety-two percent of its stops were right. One of them is a line in Apache
> Airflow that took 719 days to fix.

Small text on screen: "65,719 commits: Airflow, Zulip, Certbot, conda. 199 of 217 stops right. Not affiliated."

### 6. The next lesson, and the release manager (3:05–3:40)

On screen: on the incident press **Draft from the facts with AI**, edit one word, save. Then Release Radar → **Sign-off**:
**Hold**, the fewest steps to Go. Press **Publish to Confluence for the change board** and open the page.

> Claude drafts the lessons from the incident's own facts, and a person approves them. From now on every change to
> booking is checked against them. And whoever signs off the release gets one page: go or hold, the fewest steps to
> get to go, and every risk someone signed for.

### 7. The same answer everywhere, and close (3:40–4:10)

On screen: Claude Code tries to push the hero's code and is stopped, fixes it and pushes. Then Rovo: "Can this week's TIX
release go out?" End on the opened report from scene 4 with the tagline over it.

> Coding agents write more of our code every month, and they've never read your postmortems. With Flashback they get the
> lesson before they push. The same rules in Rovo, in the pipeline and in Jira, all running on Atlassian. Rules decide, AI
> explains. Flashback: read the incident report before you accept the risk.

If it runs long, cut scene 6 first, then the Claude Code half of scene 7. Keep scenes 1, 3 and 4 whole: they are the
heart of it.
