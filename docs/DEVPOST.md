# Devpost submission text

Copy each part into the matching Devpost field. The story's graphs load from this repository's main branch.

- **Project name:** Flashback
- **Elevator pitch:** Before you accept a risk in Jira, read the incident report you'd be writing if it goes wrong. Sign it. If it happens, the report opens next to what really happened.
- **Category:** Apps for Software Teams
- **Bonus prize:** Best app with Atlassian MCP
- **Video:** https://youtu.be/FF1Ag87xvQg
- **Code:** https://github.com/te-tee/Flashback
- **Try it without a site:** https://te-tee.github.io/Flashback/
- **Installation link:** https://developer.atlassian.com/console/install/3332a566-95bc-4ae4-8905-06125e71f431?signature=AYABeDZMe6NWNte91uHJB09ti48AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBgb9Gk5aGrNTNIsLpHU5ixQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLDJgUBYaugLBUbuAAIBEIA77wi4DJVTGK%2FU2FdShtMR%2Bvqxni4S8OuttHfUfxJ7AdlQotVp56UhqrDZetcyViFYZfqzyJ3KCZa%2BjGQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgE777NFbzbbYYzFlZlF9xDRAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMVgkY1VzL1O1mbhU4AgEQgDs%2BOO7jGURifDkh7NjFG001csh%2BxT05B8gzYAl18jBqJOYor9YfPYTtA2s%2BXG0VyYM5z4UC1hdrikySEQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAd5S6ocdzQ940yw9f0zXxSUAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzEYH82RQKaIW%2BzKXcCARCAO3%2BqQkt639CwGj0b1JoSxyZyLdAVyZmZQeTTcGkSaIRwAg9Xv8sLuGfV%2F3CI3pnp14v2GxejNX70prWeAgAAAAAMAAAQAAAAAAAAAAAAAAAAADOcbW2lQAPToGGOTaN9SaD%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIwkbcFkneIeOSb%2BBtDuNmoz1O007SrY4x2HDsuf7DH8G8%2FS62pG6jYBP6QnvCMyMJY%2BaR%2FiC%2BFllbH4elgfLqCqBQ%3D&product=jira&product=confluence

## Pictures

All in `docs/media/devpost`, 3:2 and under 5 MB. `1-thumbnail.png` goes into the thumbnail field only. The `graph-*`
pictures are already in the story and are too wide for the gallery.

| # | File | Caption |
|---|---|---|
| 1 | `4-read-and-sign.png` | Before you accept a risk, you read and sign the incident report you'd be writing. |
| 2 | `5-it-came-back.png` | When it happens, the signed report opens next to what really happened. |
| 3 | `3-blocked.png` | A change that breaks an old lesson is blocked. One click fixes it. |
| 4 | `8-real-bitbucket.png` | A real Bitbucket pull request, stopped on the exact line. |
| 5 | `12-mcp-claude-code.png` | Claude Code gets the lesson before it pushes (sandbox screen, real check). |
| 6 | `9-release-signoff.png` | One page for the release: Go or Hold, with the fewest steps to Go. |
| 7 | `11-rovo-agent.png` | The Flashback agent in Rovo gives the same answer as the panel. |

## Inspiration

On 20 June 2022, a change slowed down one of GitLab.com's servers. The team wrote it up and took the change back. **An hour later, the same change went out again.** It broke again.

![Slow for 123 minutes, quiet for 61, then slow again for 73 minutes, because the same change was deployed twice.](https://raw.githubusercontent.com/te-tee/Flashback/main/docs/media/devpost/graph-gitlab.png)

The lesson was already written down. It just wasn't in front of the next release.

Every team writes the incident report **after**. We wanted to know what happens if you read it **before**.

## What it does

**Flashback shows you the incident report you'd be writing, before you accept the risk.**

![Five steps in a loop: blocked, read, signed, it came back, did it work. What went wrong becomes a lesson for the next change.](https://raw.githubusercontent.com/te-tee/Flashback/main/docs/media/devpost/graph-steps.png)

1. **Blocked.** A change in Jira breaks a lesson your team wrote. One click fixes it.
2. **Read.** For a risk you can accept, you first read the report: what broke last time, how long it took, which lesson you skip. Every line is copied from the old incident. It's never a prediction.
3. **Sign.** You add one line, your plan, and sign. The report is sealed on the change.
4. **It came back.** If an incident follows, the seal opens: what you signed, next to what really happened.
5. **Did the plan work?** The team grades the plan, never the person. The answer becomes a lesson for the next change.

The same lessons fail a pull request on the exact line, answer in Rovo, and reach Claude Code over MCP before it pushes.

## How we built it

One Forge app for Jira, Jira Service Management and Confluence. The panel, the release page, Rovo, MCP and the pipeline all ask **one set of rules**, so they always agree.

![The Jira panel, pull requests, the Rovo agent and the MCP server all ask one Forge app, which reads Jira, Confluence and the Teamwork Graph. Claude drafts lessons.](https://raw.githubusercontent.com/te-tee/Flashback/main/docs/media/devpost/graph-architecture.png)

**Rules decide, AI helps.** Claude, through Forge LLMs, drafts lessons from an incident's facts. A line that doesn't quote those facts is dropped, and a person approves the rest. The app calls nothing outside Atlassian.

## Challenges we ran into

- **Our first idea was wrong.** We wanted to score risky changes from history. Our own study said it [doesn't work well enough](https://github.com/te-tee/Flashback/blob/main/docs/gitlab-result.md). We published that and changed the product.
- **No cheating with hindsight.** To replay the past, we rebuilt what the team knew on each day, and nothing more.
- **Lessons in the pipeline.** A Bitbucket app can't read your Jira site without going outside Atlassian. So the pipeline asks Jira.

## Accomplishments that we're proud of

We wrote one lesson as a rule, *every web request needs a timeout*, and ran it over **65,719 real commits** in Airflow, Zulip, Certbot and conda. **It was right in 92% of its stops.**

![217 squares, one for each stop: 199 right, 18 wrong.](https://raw.githubusercontent.com/te-tee/Flashback/main/docs/media/devpost/graph-92-percent.png)

The teams later fixed 26 of those lines themselves. The middle one had waited **374 days**. Flashback stops the line on the day it's written.

## What we learned

The best warning isn't a clever score. **It's what your team already wrote down**, at the moment someone is about to say "we'll risk it".

## What's next for Flashback

- Areas from Compass components and CODEOWNERS, not only Jira components.
- The last pipeline result on the Jira panel.
- An export of the signed decisions for audits.

## Built with

Forge, Forge LLMs, Claude, Jira, Jira Service Management, Confluence, Rovo, MCP, Teamwork Graph, Bitbucket Pipelines, GitHub Actions, React, Vite, Node.js

## Form answers

**Start date:** 01.12.2026. **New or existing:** New.

**App ID:** `ari:cloud:ecosystem::app/3332a566-95bc-4ae4-8905-06125e71f431`

### Testing instructions

```text
YOU NEED
A site where you are an admin, with Jira, Jira Service Management and Confluence. Rovo is needed only for the agent. A Forge demo site has all of them.

SET UP (about 5 minutes)
1. Open the installation link. Install on Jira, then again on Confluence.
2. Jira settings > Apps > Flashback > Load demo scenario. It makes Stagedoor, a fictional ticket shop: projects TIX and INC, and a Confluence space.
3. When it says "Demo loaded. Start with TIX-...", note that key. Press Run the check. Every required check should pass.

TRY IT (about 5 minutes)
1. Open the change it named: "Shorten seat hold from 10 to 3 minutes". The Flashback panel says Blocked. If you don't see the panel, press the Flashback icon under the title.
2. Press "Set seat_hold_minutes to 5", then "Add ... as reviewer". It now says Ship with care.
3. On the card "Seat map showed sold seats as free" press "Accept risk...". Read the incident report you'd be writing. Add a plan, sign, then press "Mark as released...".
4. In project INC, create an incident with the component "booking" and the label "incident". Press the Flashback icon under its title. Press "Link as cause". The sealed report opens next to what happened. Answer "Did this plan work?".
5. Project TIX > Release Radar > Sign-off: Go or Hold for the release, with the fewest steps to Go.

ROVO
Open Rovo chat, choose the Flashback agent and ask: "Can this week's TIX release go out?"

MCP (Claude Code)
1. Atlassian Administration > Connected apps > Flashback > turn on "Expose tools to MCP-compatible apps".
2. Run: claude mcp add --transport http flashback https://mcp.atlassian.com/forge/3332a566-95bc-4ae4-8905-06125e71f431
3. Run /mcp and sign in. Then ask: "I'm about to push seat_hold_minutes = 3 for TIX-... Check it with Flashback first."

NO SITE?
https://te-tee.github.io/Flashback/ runs the same rules and screens in your browser, with a guided tour. Nothing to install. There, the Rovo and Claude Code replies are scripted; the checks behind them are real.
```

### Main technology requirement

```text
Forge: the whole app runs on Forge (Custom UI, functions, storage, workflow validator, web trigger, dashboard gadget).
Jira: an issue panel checks every change against old incidents and lessons. Release Radar shows Go or Hold for a release.
Jira Service Management: incidents open the signed report, and change requests show which linked work is blocked.
Confluence: lessons and runbooks are read from Confluence pages, and new lessons and sign-off pages are written there.
Rovo: one agent with ten actions and three Rovo skills.
Atlassian MCP: the same ten actions as MCP tools, so Claude Code can check its own code before it pushes.
Forge LLMs: Claude drafts lessons from an incident's facts. A person approves them.
```

### Why this track

```text
Flashback is for the people who ship software: developers, reviewers and release managers. It works where they already decide: on the Jira change, on the pull request, in the coding agent and on the release page. It takes what the team learned from past incidents and puts it in front of the next change, before it ships.
```

### Why this bonus prize (Best app with Atlassian MCP)

```text
Coding agents write more and more code, but they have never read a team's incident reports. Flashback gives them those lessons over Atlassian MCP. Claude Code sends the lines it is about to push. The check-diff tool answers with the exact line that breaks a lesson, the incident behind it and the fix. The ten MCP tools use the same rules as the Jira panel, the pull request check and Rovo, so an agent can't get a softer answer than a person. A SKILL.md in the repository teaches the agent when to ask.
```

### Experience with Forge

```text
WHAT WORKED WELL
- One function layer serves many places. The same check answers the Jira panel, the workflow validator, Rovo, MCP and the pipeline.
- Rovo actions become MCP tools with a few lines in the manifest.
- Forge LLMs need no API key, and the app stays "Runs on Atlassian".

WHAT WE STRUGGLED WITH
- Jira hides an app's issue panel until someone presses its icon on that issue. A new user can think the app is missing.
- A dynamic web trigger costs the "Runs on Atlassian" badge. We had to use fixed answers and save the full result on the issue.
- A Bitbucket app can't read a Jira site without going outside Atlassian, so our check runs in the pipeline instead.
- Creating a Jira Service Management project takes most of the 25-second limit, so our demo loader runs in small steps.
- Some Confluence v1 endpoints now answer 410. Moving to v2 needed new scopes, and so a new major version.

WHAT WE WOULD IMPROVE
- Let an app show its issue panel by default, with the admin's consent.
- Let one app work across Jira and Bitbucket.
- Show in the developer console when an admin still has to turn on MCP access.
```

### AI tools used

```text
Claude Code: helped write code, tests and documentation. The rules are covered by tests.
Claude through Forge LLMs: inside the app, it drafts lessons from an incident's facts. It never decides a verdict, and a person approves every lesson.
Rovo: the Flashback agent explains results in chat. The rules decide them.
Kokoro (open-source text to speech, run locally): the voice in the demo video.
```
