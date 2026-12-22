# Submission checklist

Entries close **Tuesday 22 December 2026 at 12:00 PT (21:00 Berlin)**. Ticked steps are done. The open ones need
your own accounts, so they're yours. Leave the most time for the video.

## Done

- [x] **Merged to `main`** with merge commits (the pre-registration commit `122b6e6`, which the GitLab result links to,
  stays reachable). The push to `main` publishes the sandbox to https://te-tee.github.io/Flashback/. No branch was
  deleted.
- [x] **Deployed and installed.** Production 3.0.0 and development 5.0.0, each on Jira and Confluence, with
  `FLASHBACK_LEDGER_KEY` set, so decision records are signed.
- [x] **Runs on Atlassian.** `forge eligibility` passes for both environments. The CI gate is a static web trigger,
  which keeps it eligible ([docs/CI.md](CI.md)).
- [x] **Checked on the site.** The hero change is Blocked by the seat-hold lesson, and **Check this install** passes
  every required check.
- [x] **CI gate on Bitbucket.** Workspace `flashback-demo`, private repository `flashback-ci-demo`, Pipelines on, the
  five variables set. Pull request #1 from `TIX-251-shorten-seat-hold` fails with the lesson on line 4 of
  `config/booking.yml` ([screenshot](media/screens/16-bitbucket-pr-live.jpg)).

## 1. Walk the site once (20 minutes)

Admin page → **Reset demo**, then **Run the check**. Take a screenshot of the result for the Devpost gallery (the
sandbox doesn't have this card, because it checks a real site). Then walk "Test it as a judge" in the README. Check
these first, because only a real site shows them:

- The panel on the hero change and the lozenge in the side panel.
- Release Radar: **Outcomes**, **Timeline**, and **Sign-off** (Hold while the hero is blocked; **Publish to
  Confluence** creates a page in the demo space under your name).
- The change request "Friday stadium on-sale" in INC: the panel lists the four linked TIX changes.
- Link "Tickets showed the wrong start time for Tokyo shows" as caused by "Show event start times in the venue time
  zone": the receipt comment appears.
- **New today:** on the hero's INC-17 item press **Accept risk…**: the incident report you'd be writing appears. Sign it
  with a plan; **Sealed report** shows under Accepted risks.
- Release the hero, then create a booking incident: the panel suggests the hero. Link it, and **the sealed report opens**
  next to what happened, with **Did this plan work?** under it.
- **Dashboard gadget:** Dashboards → create one → Add gadget → **Flashback release sign-off** → Configure → TIX. It
  should say Hold, like the Sign-off tab.
- The Rovo agent: "Can TIX-… ship?" with the hero's key.

**After a reset the hero has a new key.** Rename the Bitbucket branch to match it and open a new pull request (the
commands are in `docs/DEMO_SCRIPT.md`, "Before you record").

Optional, for the "where the code stands" row: connect the Bitbucket workspace to the Jira site (Jira → Apps →
Bitbucket). The pull request then shows on the hero's panel.

Tell me anything that looks wrong, with a screenshot if you can.

## 2. Share the installation link

Developer console → Flashback → **Distribution** → start sharing. The form asks about privacy and security; the answers
are yours to give. What's true of the code is in `docs/SECURITY.md`: no egress, data in Jira properties and Forge
storage, the CI gate inbound only with a hashed token. Paste the link into the README and `docs/DEVPOST.md` (or send it
to me and I will).

## 3. Record the video

Follow `docs/DEMO_SCRIPT.md`. Under 5 minutes, YouTube, **public**, captions corrected. Put the link in the README and
`docs/DEVPOST.md`.

## 4. Optional: Marketplace bonus

Submitting a listing for review qualifies for "Best Marketplace published app" with the review ticket link. It needs a
partner account, a listing, a privacy policy and support contact, and accepting the Marketplace partner terms, which are
yours to read and accept.

## 5. Submit on Devpost

Copy from `docs/DEVPOST.md`, fill in the video and installation links, choose **Apps for Software Teams**, tick **Best
Agents** and **Best app with Atlassian MCP** (and **Teamwork Graph**, once you have seen the pull request row on the live panel), and add the GitHub link. Read the rules and terms on the form before you
agree to them, then submit before the deadline.
