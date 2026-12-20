# Submission checklist

Entries close **Tuesday 22 December 2026 at 12:00 PT (21:00 Berlin)**. Each step needs your own accounts, so it's
yours to do. Leave the most time for the video.

## 1. Merge the pull request

Merge **#29** into `main` with **Create a merge commit** (it keeps the pre-registration commit `122b6e6` reachable, which
the GitLab result links to). The push to `main` publishes the sandbox to https://te-tee.github.io/Flashback/ (Settings →
Pages → Source: GitHub Actions, already set up). Open it once and walk the tour. After that, the `sandbox-preview`
branch (a preview I used to check every screen before the merge) can be deleted.

## 2. Deploy and install

From the repository folder, on `main`:

```bash
npm install && npm --prefix ui install && npm test && npm run build
forge deploy -e development            # or -e production for the shared link
forge install -e development --upgrade # Jira, then the same for Confluence
forge variables set --encrypt FLASHBACK_LEDGER_KEY <32+ random characters>
forge deploy -e development            # variables take effect on the next deploy
```

This version adds a web trigger (the CI gate). Read the scopes the install shows before you confirm; they are the ones in
`manifest.yml`, explained in `docs/SECURITY.md`.

## 3. Check Runs on Atlassian

```bash
forge eligibility -e development
```

If it passes, the video and Devpost can say "Runs on Atlassian". If not, send me what it printed.

## 4. Try it on the site

Admin page → **Reset demo** (or Load demo scenario), then press **Run the check** at the top of the same page. Every
required check should pass; if one doesn't, its line says what to fix, and I'd like to see it. Take a screenshot of the
result for the Devpost gallery; the sandbox doesn't have this card, because it checks a real site. Then walk "Test it as a
judge" in the README. Check these first,
because only a real site shows them: the panel on TIX-61, the lozenge in the side panel, Release Radar's Outcomes and
Timeline, linking INC-20 to TIX-47 (the receipt comment), the admin page's **Signed decision records: on**, the CI gate
token, and the Rovo agent. Then the three newest parts:

- **Sign-off** tab on Release Radar: Hold while TIX-61 is blocked, and **Publish to Confluence** creates a page in the
  demo space under your name.
- The change request "Friday stadium on-sale" in INC (the seeder creates it with JSM's Change type, or as a labelled
  request if the project has none): the panel lists the four linked TIX changes.
- After you accept a risk on TIX-61 and release it, create a booking incident: the panel suggests TIX-61, and once you
  link it, **Did this plan work?** appears on the decision.
- **Dashboard gadget:** Dashboards → create one → Add gadget → **Flashback release sign-off** → Configure → TIX. It
  should say Hold, like the Sign-off tab.
- **Decisions that lapse:** accept "booking broke … days ago" on TIX-61, then write INC-21's lessons in its panel. Back
  on TIX-61, the new lessons card says "Accepted before, no longer counts".

Tell me anything that looks wrong, with a screenshot if you can.

## 5. CI gate on Bitbucket (for the video)

Create a small Bitbucket repository with `config/booking.yml` (`seat_hold_minutes: 10`), add `FLASHBACK_URL` and
`FLASHBACK_TOKEN` as secured variables and the step from `docs/CI.md`. Push a branch `TIX-61-shorten-seat-hold` that sets
`seat_hold_minutes: 3` and open a pull request. The pipeline should fail with the lesson on line 3.

Then connect that repository to the Jira site (Jira → Apps → Bitbucket, or Toolchain) so the pull request shows on
TIX-61. Flashback's panel should then show **Where the code stands** with that pull request. If the repository has a
deployment step with `deployment: production`, the row moves to In production, and on a blocked change it turns red.
That row needs the app's new Teamwork Graph scopes, so run `forge install --upgrade` after the deploy and accept them.

## 6. Share the installation link

Developer console → Flashback → **Distribution** → start sharing. The form asks about privacy and security; the answers
are yours to give. What's true of the code is in `docs/SECURITY.md`: no egress, data in Jira properties and Forge
storage, the CI gate inbound only with a hashed token. Copy the installation link into the README and DEVPOST.md.

## 7. Record the video

Follow `docs/DEMO_SCRIPT.md`. Under 5 minutes, YouTube, **public**, captions corrected. Put the link in the README.

## 8. Optional: Marketplace bonus

Submitting a listing for review qualifies for "Best Marketplace published app" with the review ticket link. It needs a
partner account, a listing, a privacy policy and support contact, and accepting the Marketplace partner terms, which are
yours to read and accept.

## 9. Submit on Devpost

Copy from `docs/DEVPOST.md`, fill in the video and installation links, choose **Apps for Software Teams**, tick **Best
Agents** and **Best app with Atlassian MCP**, and add the GitHub link. Read the rules and terms on the form before you
agree to them, then submit before the deadline.
