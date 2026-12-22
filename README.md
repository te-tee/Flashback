<h1 align="center">Flashback</h1>

<p align="center"><b>Read the incident report before the incident.</b></p>

<p align="center">
  <a href="https://youtu.be/FF1Ag87xvQg">Watch the video</a> (3:20) ·
  <a href="https://te-tee.github.io/Flashback/">Try it in your browser</a> ·
  <a href="https://developer.atlassian.com/console/install/3332a566-95bc-4ae4-8905-06125e71f431?signature=AYABeDZMe6NWNte91uHJB09ti48AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBgb9Gk5aGrNTNIsLpHU5ixQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLDJgUBYaugLBUbuAAIBEIA77wi4DJVTGK%2FU2FdShtMR%2Bvqxni4S8OuttHfUfxJ7AdlQotVp56UhqrDZetcyViFYZfqzyJ3KCZa%2BjGQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgE777NFbzbbYYzFlZlF9xDRAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMVgkY1VzL1O1mbhU4AgEQgDs%2BOO7jGURifDkh7NjFG001csh%2BxT05B8gzYAl18jBqJOYor9YfPYTtA2s%2BXG0VyYM5z4UC1hdrikySEQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAd5S6ocdzQ940yw9f0zXxSUAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzEYH82RQKaIW%2BzKXcCARCAO3%2BqQkt639CwGj0b1JoSxyZyLdAVyZmZQeTTcGkSaIRwAg9Xv8sLuGfV%2F3CI3pnp14v2GxejNX70prWeAgAAAAAMAAAQAAAAAAAAAAAAAAAAADOcbW2lQAPToGGOTaN9SaD%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIwkbcFkneIeOSb%2BBtDuNmoz1O007SrY4x2HDsuf7DH8G8%2FS62pG6jYBP6QnvCMyMJY%2BaR%2FiC%2BFllbH4elgfLqCqBQ%3D&product=jira&product=confluence">Install it</a> ·
  <a href="JUDGES.md">For judges</a>
</p>

![A change blocked by a lesson, the incident report you sign before you accept a risk, that report opened when Friday goes wrong, and the same lesson on the line of a pull request](docs/media/story.gif)

It's Tuesday. The release is on Friday, and there's no time for the load test. Someone says: *"We'll risk it."*

In Jira, Flashback answers with one page: **the incident report you'd be writing if it goes wrong.** What broke last time.
How long it took. Which lesson you're about to skip. One line is empty: your plan. You fill it in and sign.

If it does go wrong, that report opens on the incident, next to what really happened.

Flashback is a Forge app for Jira, Jira Service Management and Confluence. It runs on Atlassian and calls nothing outside.

## One week with Flashback

Stagedoor is a made-up ticket shop with a stadium sale on Friday. Each picture is the real app with demo data.

### Tuesday, 10:00. Blocked.

<img align="right" width="46%" src="docs/media/week/tuesday-blocked.png" alt="The Flashback panel: Blocked, the area's past incidents on a time line, and the lesson the change breaks">

A developer cuts the seat hold from ten minutes to three. Last month, a hold that ended too early put 312 duplicate
tickets at the gate, and the team wrote: *never hold a seat for less than 5 minutes*.

Flashback puts that sentence in front of the change and blocks it. **One click sets the number back to 5.** One more
brings in the owner of the booking area.

Every verdict comes from rules over the team's own incidents, lessons and runbooks, and links to its evidence.

<br clear="both">

### Tuesday, 10:05. Signed.

<img align="right" width="46%" src="docs/media/week/tuesday-signed.png" alt="Accept risk: the incident report you would be writing, copied from the last incident, with an empty line for your plan">

One old lesson is left: load-test the seat map first. There's no time, so you press **Accept risk…** and get the report.

Each line is copied from the old incident. No AI writes it, and it's an "if", not a forecast. You add your plan: how would
you notice, and what would you do?

Your signature seals the report on the change. Each signed decision is chained to the one before, so an edit made outside
the app shows.

<br clear="both">

### Friday, 19:00. It came back.

<img align="right" width="46%" src="docs/media/week/friday-opened.png" alt="The sealed report, opened on the incident, next to what happened">

The seat map freezes. Flashback suggests which change did it, by area and timing. One click links them, and **the seal
opens**: on the left what was signed, on the right what happened.

Then one question: **did the plan work?** It grades the plan, never the person. Nobody gets ranked.

<br clear="both">

### The next Monday. Never the same line twice.

<img align="right" width="46%" src="docs/media/week/monday-pull-request.png" alt="A real Bitbucket pull request failed by the lesson on line 4">

The team writes the lesson down. Claude can draft it from the incident's facts, and a person approves it. If the line ends
in a rule, Flashback checks it from then on.

Break it, and the pull request fails **on that exact line**. The picture is a real Bitbucket run. It works in GitHub
Actions too ([setup](docs/CI.md)).

<br clear="both">

```text
Never hold a seat for less than 5 minutes — guard: seat_hold_minutes >= 5
Check the order is unpaid first — guard: code "release_seat(" needs "is_unpaid"
```

## Why we built it

![Slow for 123 minutes, quiet for 61, then slow again for 73 minutes, because the same change was deployed twice](docs/media/devpost/graph-gitlab.png)

On 20 June 2022, a change slowed down one of GitLab.com's canary servers. The team wrote it up and took it back. An hour
later the same change went out again ([first incident](https://gitlab.com/gitlab-com/gl-infra/production/-/issues/7284),
[second](https://gitlab.com/gitlab-com/gl-infra/production/-/issues/7286)).

It isn't rare. On GitLab.com's public tracker, **191 of 385 incidents caused by a change (49.6%)** hit a service whose team
had already written an incident review ([study](docs/gitlab-result.md)). The lesson existed. It just wasn't there when
the next change went out.

## Does it work?

We wrote one lesson as a rule, *every web request needs a timeout*, and ran it over **65,719 real commits** in Airflow,
Zulip, Certbot and conda. **199 of 217 stops were right (92%)**. The method was written before the run
([method](docs/code-rule-method.md), [result and mistakes](docs/code-rule-result.md)).

![26 dots on a time line from the same day to 7 years. The middle one is at 374 days.](docs/media/devpost/graph-374-days.png)

The teams later fixed 26 of those lines themselves. The middle one had waited **374 days**. Flashback stops the line on the
day it's written.

**And what doesn't work.** We also tested whether old incidents can tell you *which* change will break. They can't, not well
enough ([GitLab.com](docs/gitlab-result.md), [Apache Flink](docs/apache-result.md)). So Flashback never scores how risky a
change sounds.

## One set of rules, wherever you ask

- **On the issue:** the panel, a searchable verdict (`flashbackVerdict = blocked`), and a workflow check that can refuse
  the release while a blocker is open.
- **On the release:** one page says Go or Hold, with [the fewest steps to Go](docs/media/screens/06-signoff.png). Publish it
  to Confluence, or put it on a Jira dashboard.
- **On a change request:** which linked work is blocked, and which risks were already signed for.
- **In the pull request:** Bitbucket Pipelines and GitHub Actions.
- **In Rovo:** ask the agent *"Can this week's release go out?"* It has ten actions and three Rovo skills.
- **In a coding agent:** over MCP, Claude Code runs `check-diff` before it pushes. The
  [skill file](skills/flashback-precheck/SKILL.md) tells it when.
- **Back in time:** drag [the timeline](docs/media/screens/05-radar-timeline.png) to any day and see only what the team knew
  then.

<details>
<summary><b>Six more pictures</b></summary>

| | |
|---|---|
| ![Release sign-off](docs/media/screens/06-signoff.png) Go or Hold, with the fewest steps to Go | ![Timeline](docs/media/screens/05-radar-timeline.png) Warnings that came before incidents |
| ![Outcomes](docs/media/screens/09-outcomes.png) Every signed risk, and how it ended | ![Change request](docs/media/screens/04-change-request.png) A Jira Service Management change request |
| ![Already in production](docs/media/screens/14-already-in-production.png) Still blocked, but already live | ![Dark mode](docs/media/screens/12-panel-dark.png) Dark mode |

</details>

## Fair questions

**Does AI decide what gets blocked?** No. Rules decide. Claude, through Forge LLMs, only drafts lessons. A draft that
doesn't quote the incident's facts is dropped.

**Will it block everything?** No. Four things can block: a broken written rule, unfinished work the change depends on, a
live incident in the same area, or a missing owner in an area that broke before. The rest is for a person to judge, and an
admin can change each level.

**What if I accept a risk and then things change?** A new incident in the same area ends the acceptance, and Flashback
says what's new.

**How is it different from a risk score?** A score asks a model how risky a change sounds. Flashback shows you the sentence
your team wrote, and the incident behind it.

**Where does our data go?** It stays in Jira, Confluence and Forge storage. The app makes no outside calls; your pipeline
calls the app. If you connect an AI tool over MCP, that tool gets the answers it asks for. Reads run with the current
user's permissions ([security and data](docs/SECURITY.md)).

## Try it

**Two minutes, nothing to install.** The [sandbox](https://te-tee.github.io/Flashback/) runs the real rules and screens in
your browser, with a guided tour. Then type your own code into its pull request and try to fool it.

**Ten minutes, on your site.** You need to be an admin of a site with Jira, Jira Service Management and Confluence. The
agent also needs Rovo.

1. Open the [installation link](https://developer.atlassian.com/console/install/3332a566-95bc-4ae4-8905-06125e71f431?signature=AYABeDZMe6NWNte91uHJB09ti48AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBgb9Gk5aGrNTNIsLpHU5ixQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLDJgUBYaugLBUbuAAIBEIA77wi4DJVTGK%2FU2FdShtMR%2Bvqxni4S8OuttHfUfxJ7AdlQotVp56UhqrDZetcyViFYZfqzyJ3KCZa%2BjGQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgE777NFbzbbYYzFlZlF9xDRAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMVgkY1VzL1O1mbhU4AgEQgDs%2BOO7jGURifDkh7NjFG001csh%2BxT05B8gzYAl18jBqJOYor9YfPYTtA2s%2BXG0VyYM5z4UC1hdrikySEQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAd5S6ocdzQ940yw9f0zXxSUAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzEYH82RQKaIW%2BzKXcCARCAO3%2BqQkt639CwGj0b1JoSxyZyLdAVyZmZQeTTcGkSaIRwAg9Xv8sLuGfV%2F3CI3pnp14v2GxejNX70prWeAgAAAAAMAAAQAAAAAAAAAAAAAAAAADOcbW2lQAPToGGOTaN9SaD%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIwkbcFkneIeOSb%2BBtDuNmoz1O007SrY4x2HDsuf7DH8G8%2FS62pG6jYBP6QnvCMyMJY%2BaR%2FiC%2BFllbH4elgfLqCqBQ%3D&product=jira&product=confluence). Install on **Jira**, then on **Confluence**.
2. **Jira settings → Apps → Flashback → Load demo scenario.** When it's done it says which change to start with. Press
   **Run the check**: every required check should pass.
3. Open that change, _"Shorten seat hold from 10 to 3 minutes…"_: **Blocked**. Press **Set seat_hold_minutes to 5**, then
   **Add … as reviewer**: Ship with care.
4. On the card _"Seat map showed sold seats as free"_ press **Accept risk…**, read the report, add a plan and sign. Then
   **Mark as released…**.
5. In the INC project, create an incident with the component `booking` and the label `incident`. Press the **Flashback**
   icon under its title, then **Link as cause**. The report opens.
6. **Release Radar** in the TIX project: Sign-off, Outcomes, Timeline and Accuracy.
7. Rovo chat → **Flashback**: "Can this week's TIX release go out?"

No panel on an issue? Jira hides an app's panel until its icon is pressed once. More steps are in [JUDGES.md](JUDGES.md)
and the [user manual](docs/USER_MANUAL.md).

## Under the hood

```mermaid
flowchart LR
  subgraph Atlassian["Atlassian Cloud: everything runs here"]
    UI["Custom UI (React)<br/>issue panel · Release Radar<br/>admin · Confluence byline"]
    AI["Rovo agent<br/>MCP server"]
    VAL["Workflow validator"]
    CI["CI gate web trigger"]
    R["Forge functions"]
    E["Pure rule engine<br/>checkChange()"]
    D["Data layer<br/>Jira · JSM · Confluence REST<br/>as the user"]
    S[("Signed state in Jira properties<br/>Forge storage")]
  end
  P["Bitbucket Pipelines<br/>GitHub Actions"] -- "diff in, verdict out" --> CI
  UI --> R
  AI --> R
  VAL --> R
  CI --> R
  R --> D
  R --> E
  R <--> S
```

Everything calls one pure function, `checkChange`, so the panel, Rovo, MCP and the pipeline can't disagree. Text in an
issue or a diff can't change a verdict. **326 tests and 57 end-to-end checks** cover it, and every sandbox screen is checked
for accessibility in light and dark.

`src/engine/` holds the rules (no Forge imports) · `src/data/` reads Jira and Confluence · `src/` has the resolvers, Rovo,
MCP and the CI gate · `src/seed/` loads the demo · `ui/` is the interface and the sandbox · `ci/` is the pipeline script ·
`scripts/` has the studies.

<details>
<summary><b>Run your own copy</b></summary>

You need Node 22 or later and the [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/).

```bash
git clone https://github.com/te-tee/Flashback.git && cd Flashback
npm install && npm --prefix ui install
npm test                          # every test, no site needed
npm run e2e                       # the whole story through the sandbox
npm --prefix ui run sandbox       # the sandbox on your machine
npm run build                     # builds the interface
forge register                    # once: gives the app your own id
forge deploy -e development
forge install -p Jira -s your-site.atlassian.net -e development
forge install -p Confluence -s your-site.atlassian.net -e development
forge variables set --encrypt FLASHBACK_LEDGER_KEY <32+ random characters>   # turns on signed decisions
```

To try the pipeline check without a site: `TOKEN=fbci_test node scripts/ci-mock-server.mjs` ([docs/CI.md](docs/CI.md)).

</details>

<details>
<summary><b>The demo's own numbers</b> (made-up data, the same in the app, the sandbox and here)</summary>

**Demo data (synthetic):** Flashback flags 59% of 17 changes; 40% of its flags went on to cause an incident, 1.36× the base rate and 1.20× the naive baseline.

| Rule | Flags | Caught | Precision | × base rate |
|---|---|---|---|---|
| Flashback | 59% (10) | 4 of 5 | 40% | 1.36× |
| Naive baseline | 53% (9) | 3 of 5 | 33% | 1.13× |
| Chance | any | in proportion | 29% | 1.00× |

The naive baseline flags a change if its area had an incident in the 90 days before. Pinned by
`test/proof-parity.test.js`. Every verdict carries a **rules hash**, so a past verdict can be traced to the rules of its day.

</details>

Every number on this page, and what checks it: [FACTS.md](FACTS.md). MIT license. Not affiliated with GitLab, Apache
Airflow, Zulip, Certbot or conda.
