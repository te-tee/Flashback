# Demo video script

**The story in one line: an incident report about Friday, read on Tuesday.**

The video opens on the report and ends on the same report, opened. Everything in between answers one question: who
would write an incident report before the incident? About 3 minutes 50 seconds. Devpost allows up to 5.

## The whole script

| # | Time | Scene | You say |
|---|---|---|---|
| 1 | 0:00 | **The report** | What broke. Where. What caused it. How long it took. This is an incident report about Friday's release. Today is Tuesday. Nothing has gone wrong. And I have to read it before I can say yes. |
| 2 | 0:18 | **Why** | Here is why. June 2022, GitLab.com, public records. A change slows down one server. The team writes it up and takes the change back. An hour later, the same change goes out again. The same server slows down again. It was already written down. It still went out. Every team writes the report after. Flashback shows it to you before. |
| 3 | 0:44 | **Blocked** | Flashback lives inside Jira. This is a ticket shop with a stadium sale on Friday. A developer cuts the seat hold from ten minutes to three. Last month, a hold that ended too early put 312 duplicate tickets at the gate. The team wrote a rule: never less than five minutes. So the change is blocked, in the team's own words. One click fixes the number. One more brings in the owner. |
| 4 | 1:12 | **Read it. Sign it.** | One old lesson is left: test it under heavy traffic first. There's no time before Friday. So I press Accept risk. *(two seconds of silence)* And there it is. What broke last time. How long it took. The lesson I'm about to skip. It isn't a prediction. Every line is copied from our own past. Only one line is empty: my plan. How would I notice, and what would I do? I write it. I sign it. And Flashback seals it on the change. |
| 5 | 1:55 | **Friday** | Friday. The sale opens, and fans see sold seats as free. Flashback suggests the change behind it. One click, and they're linked. *(two seconds of silence)* The seal opens. On the left, what I signed. On the right, what happened. Same place. Same change. My plan was waiting for an error alert. The seat map froze without a single error. So, did the plan work? No. It grades the plan, never the person. |
| 6 | 2:35 | **Never the same line twice** | That bad day should help the next team. Claude drafts a lesson from the facts, a person approves it, and from then on it guards the code. This is a real Bitbucket pull request. The build fails on the exact line that breaks a lesson. Promise it in a comment? Still no. We ran one lesson over sixty-five thousand real commits. Ninety-two percent of its stops were right. The teams later fixed some of those lines themselves. The middle one had waited 374 days. |
| 7 | 3:12 | **People and agents, one answer** | Coding agents have never read your incident reports. So Flashback is an MCP server too. Claude Code asks before it pushes, and gets the lesson. Rovo gives the same answer in chat. And the release manager gets one page: hold or go, and the shortest way to go. |
| 8 | 3:35 | **The report, again** | Rules decide. AI explains. And it all runs on Atlassian. One day, you'll have to write this report. Flashback lets you read it first. |

**What each scene is for.** 1 is the hook: a report from the future. 2 makes it real. 3 shows it works in one click.
4 is the turn of the video, so slow down. 5 pays it off. 6 proves it on real code. 7 shows the reach. 8 closes the
circle.

**If it runs long,** cut the second half of 7, then the number of commits in 6. Never cut 1, 4 or 5.

## Before you record (10 minutes)

1. **Reset demo:** Jira settings → Apps → Flashback → **Reset demo**. Wait for **Demo loaded. Start with TIX-…** and
   write that key down: it's the hero change. Then press **Run the check**.
2. **MCP on:** Atlassian Administration → Connected apps → Flashback → turn on **Expose tools to MCP-compatible apps**.
   Then run `/mcp` in Claude Code: Flashback should list its tools.
3. **Bitbucket:** push a branch named after the new hero (`TIX-…-shorten-seat-hold`) to the demo repository and open a
   pull request from it. The build should fail before you film it. Close the old pull requests; don't merge them.
4. **Wake the panel:** Jira hides an app's panel on a new issue until its icon is pressed once. Open the hero change and
   press the **Flashback** icon under the title. The panel should say **Blocked**.
5. **Clean screen:** full screen, zoom 125%, Jira sidebar collapsed, bookmarks hidden, notifications off, light theme.

**How to film:** one silent file per clip; the voice is added later. Stop for one second before and after every click.
Move the mouse slowly and in straight lines, then take your hand off it. A mistake is fine: wait two seconds and do that
step again in the same file.

## Film in this order

The order matters: the release page and Rovo only say **Hold** while the hero is still blocked.

| Clip | For scene | Where | What you do |
|---|---|---|---|
| 1 `signoff` | 7 | TIX project → the **Release Radar** tab → **Sign-off** | Rest 3 seconds on **Hold** and the fewest steps to Go. Scroll slowly to the list of changes. Rest 3 seconds. |
| 2 `rovo` | 7 | **Ask Rovo** → the **Flashback** agent | Open the agent list with the small arrow next to **Rovo**, search "Flashback" and choose it. Press the starter **Can this week's TIX release go out?** (or type it). Wait for the whole answer. Rest 4 seconds. |
| 3 `blocked` | 3 | The hero change | Rest on the title. Scroll to the panel and rest 3 seconds on **Blocked**. Press **Set seat_hold_minutes to 5**. Wait. Press **Add … as reviewer**. Rest 3 seconds on **Ship with care**. |
| 4 `sign` | 1, 4 | The same page, the card "Seat map showed sold seats as free" | Press **Accept risk…**. **Hands off for 6 seconds**: this picture opens the video. Type the plan: `The seat-map error alert fires, so we switch to the queue-only page and roll back.` Rest 2 seconds. Press **Sign and accept risk**. Rest 3 seconds on the red seal. Press **Mark as released…**, then **Release**. |
| – | – | Off camera | Create an incident in INC: component **booking**, labels `incident` and `flashback-demo`, summary "Seat map froze under Friday's on-sale: fans saw sold seats as free", and the description below. Press the **Flashback** icon under its title, wait for the panel, then reload the page. |
| 5 `friday` | 5, 8 | The new incident | Rest 2 seconds on the title. Scroll to **Likely cause?** and rest 3 seconds. Press **Link as cause**. **Hands off for 6 seconds** while the seal opens. Type `The map froze without errors, so the alert never fired.` Press **Did not work**. Rest 5 seconds on the opened report: this picture ends the video. |
| – | – | Off camera | On the incident: status → **Resolve**, choose a **Resolution** (it's required), **Update**. Reload. |
| 6 `lesson` | 6 | The same incident, **Lessons from this incident** | Press **Draft from the facts with AI**. The draft takes about 15 seconds; the wait is cut later. Change one word. Press **Review**, then **Save lessons**. Rest 3 seconds. |
| 7 `pull-request` | 6 | The Bitbucket pull request | Rest 2 seconds on the failed build. Scroll to the red note under the changed line. Rest 5 seconds. |
| 8 `claude-code` | 7 | A terminal with Claude Code | Type `I'm about to push seat_hold_minutes = 3 for TIX-…. Check it with Flashback first.` Wait for the answer. Rest 4 seconds. |

**The incident's description** (the AI draft quotes from it, so it can't be empty):

```text
At ten times normal traffic the seat map stopped refreshing for 40 minutes and kept showing sold seats as free. No error was logged, so the error alert never fired. The change was not load-tested before release. We switched to the queue-only page and rolled back.
```

The GitLab story, "Try to fool it with a comment" and the graphs come from the
[sandbox](https://te-tee.github.io/Flashback/) and `docs/media/devpost/`, so they don't need filming.

If a live clip goes wrong and there's no time, film the same step in the sandbox. Its keys never change (TIX-61, INC-17,
INC-19), and its Friday is labelled as a simulation.

## Pictures and small text

| Scene | On screen | Small text |
|---|---|---|
| 1 | Only the report, large, on a dark background. Its lines appear one by one. "Today is Tuesday" stamps in. | A made-up ticket shop. Demo data. |
| 2 | Two red bars, 61 quiet minutes between them. Then the name Flashback. | Public incident records, one canary server. GitLab doesn't use Flashback. |
| 3 | Clip 3 | Forge app in Jira |
| 4 | Clip 4. On **Accept risk…** the page dims and the report from scene 1 comes back. | Copied from the old incident. Not a prediction. |
| 5 | Clip 5. The seal breaks, then left and right light up in turn. | Friday is simulated. |
| 6 | Clips 6 and 7, the comment trick, then 217 squares and the 374-day line. | 65,719 commits in Airflow, Zulip, Certbot and conda. 199 of 217 stops right. Not affiliated. |
| 7 | Clip 8, then 2, then 1 | Forge MCP · Rovo agent · Release sign-off |
| 8 | The report from scene 1, now with what really happened next to it. Then the name. | Read the incident report before you accept the risk. |

## Rules for the words

- Never say Flashback predicts incidents.
- Never say it would have stopped GitLab's second incident. That story shows the problem, not our result.
- 374 days is the middle of the 26 lines that were fixed later, not of all stops.
- If the incident is made on the same day as the signature, don't say how many days passed. The small text says that
  Friday is simulated.

## After filming

1. Voice, captions and quiet music go on in the edit. Many judges watch without sound, so captions stay on.
2. Upload to YouTube as **public**, with correct subtitles for Forge, Jira, Rovo, Bitbucket and Flashback.
3. Put the link in the README, `docs/DEVPOST.md` and on Devpost.
