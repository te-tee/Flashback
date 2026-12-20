# Demo video script

About 3 minutes 50 seconds; Devpost allows up to 5. Upload to YouTube as **public** and put the link in the README and
on Devpost. Many judges watch without sound, so turn on captions and correct the product names (Forge, Rovo, Jira,
Flashback, Bitbucket).

## Before you record

- Use a site with the app installed (README, Run it) and `FLASHBACK_LEDGER_KEY` set, so records show as signed. On
  the day you record, press **Reset demo** on the admin page so dates are fresh and TIX-61 starts Blocked.
- Turn on the CI gate on the admin page and set up a small Bitbucket repository with `config/booking.yml` and the step
  from `docs/CI.md`. Push a branch `TIX-61-shorten-seat-hold` that sets `seat_hold_minutes: 3` and open a pull request,
  so the failed check and the annotation are waiting. If that isn't possible, record scene 3 in the sandbox
  (`#/pr`) and say on screen that it's the sandbox.
- Tabs, in order: the sandbox's Start here (or the cover image); TIX-61; the Bitbucket pull request; the INC project (to open the new incident);
  Release Radar; the change request "Friday stadium on-sale"; Rovo chat with the Flashback agent; a terminal for Claude Code.
- Browser zoom 110 to 125%, bookmarks and other tabs hidden. Rehearse once in the sandbox.
- Say "about half", not a sharper number, for the GitLab result. Never say Flashback predicts incidents.

## Scenes

### 1. The problem and who it's for (0:00–0:20)

On screen: the sandbox's **Start here** for five seconds while Fault lines plays (GitLab.com's incidents rising as a
3D city, blue where a review was on file, the counter ending at 191 of 385). Then TIX-61 with the panel loading. If the
sandbox isn't live yet, use Release Radar → Accuracy → **GitLab.com (real)** on the site: the same view.

> Most outages start with a change, and the warning is usually already written down. On GitLab's public production
> tracker, about half the incidents caused by a change hit a service whose team had already written an incident review.
> Flashback is for the engineering manager who signs off Friday's release.

Small text on screen: "Google SRE Workbook, Appendix C" and "GitLab.com production tracker 2023–24, pre-registered".

### 2. Blocked, with the lesson quoted (0:20–0:50)

On screen: the panel says **Blocked**. Point at the INC-19 card: `seat_hold_minutes = 3 breaks the lesson from INC-19
(needs ≥ 5)`, the postmortem quote, "Matched by exact guard". Press **Set seat_hold_minutes to 5**, then **Add Robin
Ito (demo) as reviewer**. The verdict slides to **Ship with care**. Before the first click, let the memory strip under
the verdict rewind once: four incidents in booking, the postmortems written after them, the risk accepted on TIX-59.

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

### 5. It bites, and the plan is graded (1:40–2:20)

Off camera, right after scene 4: create an incident in INC with component **booking**, label `incident` and the summary
"Seat map froze under Friday's on-sale load: fans saw sold seats as free". (Or record this scene in the sandbox: step 3,
**Fast-forward to Friday's on-sale**.)

On screen: the new incident. The panel suggests TIX-61, shipped the same day, with the risk you just accepted. Press
**Link as cause**. **Bit back** stamps the record, and the decision that let it ship appears with its signed plan. Type
"The seat map froze without errors, so the alert never fired" and press **Did not work**.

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
the page. Cut to the **Flashback release sign-off** gadget on a Jira dashboard, then to TIX-63: still blocked, and the
panel's red line says its code is already in production. Then, for two
seconds, the change request "Friday stadium on-sale" in INC with the same verdicts beside JSM's risk score.

> The release manager gets one page: go, go with risks, or hold, with every accepted risk and how those calls turned out
> before. It goes to Confluence for the change board, and it sits next to Jira Service Management's own risk score on the
> change request. It sits on the team's dashboard too. And when a change slips out before the check, Flashback says so:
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
