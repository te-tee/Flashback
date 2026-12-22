# Devpost submission text

Copy each section into the matching Devpost field. Fill in the link marked TO FILL once you have it. "About the project"
is everything from **Inspiration** to **Built with**. Its graphs load from this repository's main branch, so push the
pictures first.

- **Project name:** Flashback
- **Tagline:** Read the incident report before you accept the risk. If it happens, Jira opens it next to the real one.
- **Thumbnail:** `docs/media/devpost/1-thumbnail.png`. All pictures are 3:2, the shape Devpost shows, and under 5 MB.
- **Gallery**, all in `docs/media/devpost`, in this order, with a caption for each:
  1. `1-thumbnail.png`: Read the incident report before the incident.
  2. `2-how-it-works.png`: Five steps, all inside Jira.
  3. `3-blocked.png`: A change that breaks an old lesson is blocked. One click fixes it.
  4. `4-read-and-sign.png`: Before you accept a risk, you read and sign the report you'd be writing.
  5. `5-it-came-back.png`: The sealed report opens on the incident, next to what really happened.
  6. `6-outcomes.png`: Every accepted risk, and how it ended.
  7. `7-pull-request.png`: The same lesson on the exact line of a pull request.
  8. `8-real-bitbucket.png`: A real Bitbucket pull request, stopped on line 4.
  9. `9-release-signoff.png`: Go or hold, with the fewest steps to go.
  10. `10-gitlab-city.png`: Two years of real GitLab.com incidents.
  11. `11-rovo-agent.png`: The Flashback agent in Rovo.
  12. `12-mcp-claude-code.png`: Claude Code gets the lesson before it pushes, over MCP.
- **Category:** Apps for Software Teams
- **Bonus prizes:** Best Agents (`rovo:agent` with ten actions and three reusable `rovo:skill` modules); Best app with
  Atlassian MCP (`rovo:mcp` with the same ten tools, plus a SKILL.md for Claude Code); Best use of Teamwork Graph (the
  panel reads the change's pull requests and deployments from the graph; tick it once you have seen that row on the live
  site). Add Best Marketplace published app only if the listing was submitted (review ticket link).
- **Video:** TO FILL (public YouTube link, under 5 minutes)
- **Installation link:** https://developer.atlassian.com/console/install/3332a566-95bc-4ae4-8905-06125e71f431?signature=AYABeDZMe6NWNte91uHJB09ti48AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBgb9Gk5aGrNTNIsLpHU5ixQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLDJgUBYaugLBUbuAAIBEIA77wi4DJVTGK%2FU2FdShtMR%2Bvqxni4S8OuttHfUfxJ7AdlQotVp56UhqrDZetcyViFYZfqzyJ3KCZa%2BjGQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgE777NFbzbbYYzFlZlF9xDRAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMVgkY1VzL1O1mbhU4AgEQgDs%2BOO7jGURifDkh7NjFG001csh%2BxT05B8gzYAl18jBqJOYor9YfPYTtA2s%2BXG0VyYM5z4UC1hdrikySEQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAd5S6ocdzQ940yw9f0zXxSUAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzEYH82RQKaIW%2BzKXcCARCAO3%2BqQkt639CwGj0b1JoSxyZyLdAVyZmZQeTTcGkSaIRwAg9Xv8sLuGfV%2F3CI3pnp14v2GxejNX70prWeAgAAAAAMAAAQAAAAAAAAAAAAAAAAADOcbW2lQAPToGGOTaN9SaD%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIwkbcFkneIeOSb%2BBtDuNmoz1O007SrY4x2HDsuf7DH8G8%2FS62pG6jYBP6QnvCMyMJY%2BaR%2FiC%2BFllbH4elgfLqCqBQ%3D&product=jira&product=confluence
- **Code:** https://github.com/te-tee/Flashback
- **Try it without a site:** https://te-tee.github.io/Flashback/

## Inspiration

On 20 June 2022, a change slowed down one of GitLab.com's servers. The team wrote it up and took the change back. **An hour later, the same change went out again.** It broke again.

![Slow for 123 minutes, quiet for 61, then slow again for 73 minutes, because the same change was deployed twice.](https://raw.githubusercontent.com/te-tee/Flashback/main/docs/media/devpost/graph-gitlab.png)

The lesson was already written down. Nobody saw it before the next release.

You may know the moment. Friday is close. Someone says: "No time for the load test. We'll risk it." Nobody pictures the incident report they will be writing on Saturday.

**So we show them that report first.**

## What it does

**Flashback shows you the incident report you'd be writing, before you accept the risk. If it happens, the report opens on the real incident.**

![Five steps in a loop: blocked, read, signed, it came back, did it work. What went wrong becomes a lesson for the next change.](https://raw.githubusercontent.com/te-tee/Flashback/main/docs/media/devpost/graph-steps.png)

### Step 1: Blocked

- You open a change in Jira. Flashback checks it against your team's old incidents and the lessons written after them.
- Example: after 312 duplicate tickets, the team wrote "never hold a seat for less than 5 minutes". This change says 3.
- **It's blocked, and one click fixes it.**

### Step 2: Read

- Some risks you can accept. First you read the incident report you'd be writing: what broke, how long it took, which lesson you skip.
- Every line is copied from the old incident. It's an "if", never a prediction.

### Step 3: Sign

- You write one line: how would you notice, and what would you do?
- You sign with your name. **The report is sealed on the change.**

### Step 4: It came back

- An incident happens, and someone links it to the change. **The seal opens.**
- On one side, what you signed. On the other, what really happened.

### Step 5: Did the plan work?

- The people on the incident answer: worked, partly, or did not work.
- It grades the plan, never the person.
- What went wrong becomes a lesson, and the next change is checked against it.

### It's there where you already work

- **Pull requests:** the same lesson fails the build on the exact line, in Bitbucket and GitHub.
- **Release sign-off:** one page says Go or Hold, with the fewest steps to Go. One button publishes it to Confluence.
- **Jira Service Management:** a change request shows which of its work items are blocked, and which risks were accepted.
- **Rovo:** ask the Flashback agent "Can this ship?". Rules decide the answer. The agent explains it.
- **Claude Code:** over MCP, a coding agent gets the lesson before it pushes.
- **Teamwork Graph:** if a blocked change is already in production, the panel says so in red.

## Does it work?

We wrote one lesson as a rule: *every web request needs a timeout*. Then we ran it over **65,719 real commits** in Airflow, Zulip, Certbot and conda. **It was right in 92% of its stops.**

![217 squares, one for each stop: 199 right, 18 wrong.](https://raw.githubusercontent.com/te-tee/Flashback/main/docs/media/devpost/graph-92-percent.png)

The teams later fixed 26 of those lines themselves. The middle one had waited **374 days**. Flashback stops the line on the day it's written.

![26 dots on a time line from the same day to 7 years. The middle one is at 374 days.](https://raw.githubusercontent.com/te-tee/Flashback/main/docs/media/devpost/graph-374-days.png)

We also tested if old incidents can predict the next one. [They can't, not well enough](https://github.com/te-tee/Flashback/blob/main/docs/gitlab-result.md). So **Flashback never guesses** how risky a change is. And a build fails only for a lesson your team wrote down.

## How we built it

![The Jira panel, pull requests, the Rovo agent and the MCP server all ask one Forge app, which reads Jira, Confluence and the Teamwork Graph. Claude drafts lessons.](https://raw.githubusercontent.com/te-tee/Flashback/main/docs/media/devpost/graph-architecture.png)

- **One engine.** The panel, the release gate, Rovo, MCP and the pipeline ask the same rules, so they always agree.
- **Rules decide, AI helps.** Claude, through Forge LLMs, drafts lessons from the facts of an incident. Each line must quote those facts, or it's dropped. A person approves it.
- **Signed decisions.** Each accepted risk is signed and chained to the one before. A change made outside the app is noticed.
- **It stays on Atlassian.** The app makes no outside calls. Your pipeline calls the app, not the other way round.
- **Tested.** 323 tests and 57 end-to-end checks. Every sandbox screen is checked for accessibility, in light and dark.

## Challenges we ran into

- **Being honest about prediction.** Our first idea was to score risky changes from history. Our own study said no. We published it and changed the product.
- **No cheating with hindsight.** To replay the past, we rebuilt what the team knew on each day, and nothing more.
- **Lessons in the pipeline.** A Bitbucket app can't read your Jira site without going outside. So the pipeline asks Jira.

## Accomplishments that we're proud of

- The report you sign on Tuesday opens on Friday, next to what really happened.
- A lesson written once stops the exact line, months later.
- Try to fool it with a comment. It still says no.

## What we learned

The best warning isn't a clever score. **It's what your team already wrote down.** It just has to show up at the right moment.

## What's next

- Areas from Compass components and CODEOWNERS, not only Jira components.
- The last pipeline result on the Jira panel.
- Export of the signed decisions for audits.

## Built with

Forge, Forge LLMs, Claude, Jira, Jira Service Management, Confluence, Rovo, MCP, Teamwork Graph, Bitbucket Pipelines, GitHub Actions, React, Vite, Node.js

## Testing instructions (for the judges' field)

1. Install with the installation link on a site with Jira, Jira Service Management, Confluence and Rovo (a Forge demo
   site has all four). Install on both Jira and Confluence.
2. Jira settings → Apps → Flashback → **Load demo scenario** (a minute or two). It creates Stagedoor, a fictional
   ticketing company: projects TIX and INC and a Confluence space, all labelled `flashback-demo`. When it finishes, the
   page names the hero change (**Start with TIX-…**). Then press **Run the check** on the same page: every required
   check should pass. Keys depend on how often the demo was loaded, so the steps below name issues by summary, with the
   sandbox's key in brackets.
3. Open the hero change, "Shorten seat hold from 10 to 3 minutes…" (TIX-61): Blocked, quoting the lesson from "Same
   seat sold to two fans" (INC-19). Press **Set seat_hold_minutes to 5** and **Add … as reviewer** (on
   your own site the button carries your name): Ship with care. On the "Seat map showed sold seats as free" (INC-17) item press **Accept risk…**, read the incident report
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
