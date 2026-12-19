# Demo video script

About 3 minutes 20 seconds; Devpost allows up to 5. Upload to YouTube as **public** and put the link in the README and
on Devpost. Many judges watch without sound, so turn on captions and correct the product names (Forge, Rovo, Jira,
Flashback, Bitbucket).

## Before you record

- Use a site with the app installed (README, Run it) and `FLASHBACK_LEDGER_KEY` set, so records show as signed. On
  the day you record, press **Reset demo** on the admin page so dates are fresh and TIX-61 starts Blocked.
- Turn on the CI gate on the admin page and set up a small Bitbucket repository with `config/booking.yml` and the step
  from `docs/CI.md`. Push a branch `TIX-61-shorten-seat-hold` that sets `seat_hold_minutes: 3` and open a pull request,
  so the failed check and the annotation are waiting. If that isn't possible, record scene 3 in the sandbox
  (`#/pr`) and say on screen that it's the sandbox.
- Tabs, in order: the cover image; TIX-61; the Bitbucket pull request; INC-20 (unlinked, for the live receipt);
  Release Radar; INC-21; Rovo chat with the Flashback agent; a terminal for Claude Code.
- Browser zoom 110 to 125%, bookmarks and other tabs hidden. Rehearse once in the sandbox.
- Say "about half", not a sharper number, for the GitLab result. Never say Flashback predicts incidents.

## Scenes

### 1. The problem and who it's for (0:00–0:20)

On screen: cover for two seconds, then TIX-61 with the panel loading.

> Most outages start with a change, and the warning is usually already written down. On GitLab's public production
> tracker, about half the incidents caused by a change hit a service whose team had already written an incident review.
> Flashback is for the engineering manager who signs off Friday's release.

Small text on screen: "Google SRE Workbook, Appendix C" and "GitLab.com production tracker 2023–24, pre-registered".

### 2. Blocked, with the lesson quoted (0:20–0:50)

On screen: the panel says **Blocked**. Point at the INC-19 card: `seat_hold_minutes = 3 breaks the lesson from INC-19
(needs ≥ 5)`, the postmortem quote, "Matched by exact guard". Press **Set seat_hold_minutes to 5**, then **Add Robin
Ito (demo) as reviewer**. The verdict slides to **Ship with care**.

> This change shortens the seat hold to three minutes before a stadium on-sale. Forty days ago the same kind of change
> sold one seat to two fans, and the postmortem wrote a rule: five minutes or more. Flashback blocks it and quotes the
> lesson. One click fixes it. One more adds the owner.

### 3. The same lesson in the pull request (0:50–1:15)

On screen: the Bitbucket pull request. The pipeline step **Flashback lesson check** failed; the annotation sits on line 3
of `config/booking.yml`. Change it to 6, push; the check turns green.

> The ticket can say five while the code says three. The same lesson runs in Bitbucket Pipelines and fails the build on
> the exact line. History alone never fails a build: only a lesson the diff breaks.

### 4. Accepting a risk is a decision (1:15–1:40)

On screen: back on TIX-61, on "INC-17 already taught us something about booking" press **Accept risk…**. Type the plan:
"Seat-map error alert fires, switch to the queue-only page and roll back." Sign. Then **Mark as released…**.

> No time for a load test before Friday. Fine, but that's now a decision with a name, a reason and a plan, signed so
> nobody can quietly edit it later.

### 5. It bites (1:40–2:10)

On screen: INC-20 "Tickets showed the wrong start time for Tokyo shows". The panel suggests causes, ranked by component
and timing. Press **Link as cause** on TIX-47. The receipt appears: who accepted which risk, their reason, the fix that
was on the table. Then Release Radar → **Outcomes**: TIX-47's record gets its **Bit back** stamp.

> When an incident is linked to its cause, the record arrives when it matters: who accepted what, and why. Every accepted
> risk ends up with an outcome. This one bit back four days after release. It's counted per change, never per person.

### 6. Write the lesson once (2:10–2:30)

On screen: INC-21, **Write the lessons**, **Try an example** with a guard, the dry run ("would have flagged 2 of 8 past
changes; 1 caused an incident"), save.

> The team writes the lesson once. The dry run shows what it would have caught, and from now on every change and every
> pull request in that area is checked against it.

### 7. Proof before trust (2:30–2:55)

On screen: Release Radar → **Timeline**, press **Play**; arcs light up. Then **Accuracy**, switch to **GitLab.com (real)**.

> Before you trust it, Flashback replays your own history as of each day: four of five incidents had a warning first,
> and it says why it missed the fifth. On real public data we pre-registered the test and published it either way: the
> lesson was usually written down, and Flashback doesn't pretend to predict the rest.

### 8. Same answer everywhere, and close (2:55–3:20)

On screen: Rovo: "Can TIX-61 ship?" The answer matches the panel. Then the terminal: Claude Code's pre-push check
blocks `seat_hold_minutes = 3`. End on the tagline.

> The same verdict in Rovo, in Claude Code before a push, and in the pipeline. Rules decide; AI explains. Everything
> runs on Atlassian. Flashback remembers every risk you accepted, and tells you when it bites.

If a scene runs long, shorten scene 6 first, then scene 8.
