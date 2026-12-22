# CI gate: lessons in the pull request

Flashback's CI gate fails a Bitbucket Pipelines or GitHub Actions build when the branch's diff breaks a lesson your team
wrote after an incident, and puts that lesson on the exact line of the pull request.

```
Flashback TIX-251: FAIL (fails only on a broken lesson)
Verdict on the issue: Blocked. 2 blockers before this can ship, 3 to review.
  BROKEN LESSON from INC-82: seat_hold_minutes: 3 (needs seat_hold_minutes ≥ 5) at config/booking.yml:4
  Blocker on the issue (not from this diff): booking owner isn't on this change
  To review: INC-80 already taught us something about booking
  To review: booking broke 12 days ago
  To review: Runbook "booking" is out of date
```

That is a real run on a Bitbucket pull request ([screenshot](media/screens/16-bitbucket-pr-live.jpg))
in a demo repository, against the Flashback production install. On the pull request's **Files changed** tab the same
lesson sits under line 4: *High: Breaks the lesson from INC-82: needs seat_hold_minutes ≥ 5*.

## What fails a build, and what doesn't

| Mode | Fails the build when | Use it when |
|---|---|---|
| `lessons` (default) | The diff breaks a written lesson's guard: a value, e.g. `seat_hold_minutes: 3` against `guard: seat_hold_minutes >= 5`, or code, e.g. `release_seat(` added without `is_unpaid` beside it against `guard: code "release_seat(" needs "is_unpaid"` | Always. It is exact: a lesson either holds on that line or it doesn't |
| `strict` | Any blocker is open on the issue (also history ones, like the owner not watching) | A team that wants the release gate's rules in CI too |

History alone ("this area broke recently") never fails a build in the default mode. Two pre-registered studies on real
data ([GitLab.com](gitlab-result.md), [Apache Flink](apache-result.md)) found that history doesn't predict which change
breaks, so Flashback reports it and leaves the call to a person in Jira.

Values are read from added lines only (`+` lines of the diff), in any of these forms: `key = 3`, `key: 3`, `"key": 3`,
with an optional unit (`5m`, `30s`). Comments are ignored. A key needs an underscore or a dot, so prose isn't read as config.

## Set it up

1. **Turn it on.** Jira settings → Apps → Flashback → **CI gate** → *Turn on and create token*. Optionally limit it to
   some projects. Copy the URL and the token: the token is shown once, and only its SHA-256 is kept.
2. **Add the two required variables** to the repository (Bitbucket: Repository settings → Pipelines → Repository
   variables; GitHub: Settings → Secrets and variables → Actions): `FLASHBACK_URL` and `FLASHBACK_TOKEN`, the token
   secured. That is enough to pass or fail the build.
3. **For the full report** (which lesson, on which line, Code Insights on the pull request) also add `FLASHBACK_SITE`
   (`https://your-site.atlassian.net`), `FLASHBACK_JIRA_EMAIL` and `FLASHBACK_JIRA_TOKEN`, secured (a classic
   [Jira API token](https://id.atlassian.com/manage-profile/security/api-tokens) of an account that can see the issues).
   Without them the log says PASS or FAIL and points to the issue, where the panel shows why.

   "Secured" only hides a value in the logs; the script reads secured and plain variables the same way.
4. **Add the step.**

Bitbucket Pipelines (`bitbucket-pipelines.yml`):

```yaml
pipelines:
  pull-requests:
    '**':
      - step:
          name: Flashback lesson check
          image: atlassian/default-image:4
          script:
            - curl -sSfo flashback-check.sh https://raw.githubusercontent.com/te-tee/Flashback/main/ci/flashback-check.sh
            - sh flashback-check.sh
```

Bitbucket asks for two-step verification on your account before it turns Pipelines on (Repository settings →
Pipelines → Settings). If the switch stays grey after you turn it on, log out of Bitbucket and back in.

On Bitbucket the script also posts a **Code Insights report** ("Flashback: Failed") and one **annotation per broken
lesson** on its line, through the pipeline's own authentication proxy. No Bitbucket token is needed (the Jira token from
step 3 is, to read the report).

GitHub Actions: copy [`ci/github/flashback.yml`](../ci/github/flashback.yml) to `.github/workflows/`. Broken lessons show
as inline errors on the diff and a table in the job summary.

The issue key comes from the branch name (`TIX-251-shorten-seat-hold`). Branches without one are skipped.

## Options

| Variable | Default | Meaning |
|---|---|---|
| `FLASHBACK_ISSUE` | first `KEY-123` in the branch name | The Jira issue the change belongs to |
| `FLASHBACK_MODE` | `lessons` | `strict` fails on any open blocker on the issue |
| `FLASHBACK_BASE` | `origin/<PR destination branch>` | What to diff against |
| `FLASHBACK_FAIL_OPEN` | `0` | `1` passes the build if Flashback can't be reached |

## How it works, and why it stays on Atlassian

The script sends `{"issueKey", "diff", "mode", "runId"}` to a Forge **web trigger** with the token in the
`Authorization` header. The trigger checks the token in constant time against its stored hash, checks the project limit,
then runs the same `checkChange` engine as the issue panel, reading Jira and Confluence as the app, with the diff's values
in front of the issue's own.

The web trigger is **static**: it can only answer with one of the fixed responses in `manifest.yml` (`PASS`, `FAIL`, or
an error such as a wrong token). Dynamic web triggers, which return whatever the function builds, are not eligible for
Runs on Atlassian. So the full result (log text, Code Insights report, line annotations, GitHub summary) is saved on the
issue as the `flashback-ci` entity property, tagged with the run's `runId`, and the script reads it back through the Jira
REST API with your Jira token. The app never calls out and declares no egress, so it keeps Runs on Atlassian. The latest
pipeline result also stays on the issue for anyone who looks.

A Forge app installed in Bitbucket couldn't do this without leaving Atlassian: it can't read the Jira site's lessons.

## Try it offline

```bash
TOKEN=fbci_test node scripts/ci-mock-server.mjs &   # the gate and the issue property, on the sandbox's demo world
git checkout -b TIX-61-try && sed -i 's/10/3/' some/config.yml && git commit -am try
FLASHBACK_URL=http://localhost:8787/ FLASHBACK_TOKEN=fbci_test FLASHBACK_BASE=main \
FLASHBACK_SITE=http://localhost:8787 FLASHBACK_JIRA_EMAIL=me FLASHBACK_JIRA_TOKEN=x sh ci/flashback-check.sh
```

The engine behind it is tested in `test/ci.test.js` (diff parsing, line numbers, both modes, every output format) and
`test/ciauth.test.js` (tokens).
