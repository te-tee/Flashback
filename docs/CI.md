# CI gate: lessons in the pull request

Flashback's CI gate fails a Bitbucket Pipelines or GitHub Actions build when the branch's diff breaks a lesson your team
wrote after an incident, and puts that lesson on the exact line of the pull request.

```
Flashback TIX-61: FAIL (fails only on a broken lesson)
Verdict on the issue: Blocked. 2 blockers before this can ship, 3 to review.
  BROKEN LESSON from INC-19: seat_hold_minutes: 3 (needs seat_hold_minutes ≥ 5) at config/booking.yml:3
    The lesson: "Any change to seat-hold timing must re-check the hold is still unpaid before the seat goes back on sale (lock by order id)."
  Blocker on the issue (not from this diff): booking owner isn't on this change
```

## What fails a build, and what doesn't

| Mode | Fails the build when | Use it when |
|---|---|---|
| `lessons` (default) | The diff sets a value that a written lesson's guard forbids, e.g. `seat_hold_minutes: 3` against `guard: seat_hold_minutes >= 5` | Always. It is exact: a lesson either holds on that line or it doesn't |
| `strict` | Any blocker is open on the issue (also history ones, like the owner not watching) | A team that wants the release gate's rules in CI too |

History alone ("this area broke recently") never fails a build in the default mode. Two pre-registered studies on real
data ([GitLab.com](gitlab-result.md), [Apache Flink](apache-result.md)) found that history doesn't predict which change
breaks, so Flashback reports it and leaves the call to a person in Jira.

Values are read from added lines only (`+` lines of the diff), in any of these forms: `key = 3`, `key: 3`, `"key": 3`,
with an optional unit (`5m`, `30s`). Comments are ignored. A key needs an underscore or a dot, so prose isn't read as config.

## Set it up

1. **Turn it on.** Jira settings → Apps → Flashback → **CI gate** → *Turn on and create token*. Optionally limit it to
   some projects. Copy the URL and the token: the token is shown once, and only its SHA-256 is kept.
2. **Store both as secured variables** in the repository: `FLASHBACK_URL` and `FLASHBACK_TOKEN`.
3. **Add the step.**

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

On Bitbucket the script also posts a **Code Insights report** ("Flashback: Failed") and one **annotation per broken
lesson** on its line, through the pipeline's own authentication proxy. No Bitbucket token is needed.

GitHub Actions: copy [`ci/github/flashback.yml`](../ci/github/flashback.yml) to `.github/workflows/`. Broken lessons show
as inline errors on the diff and a table in the job summary.

The issue key comes from the branch name (`TIX-61-shorten-seat-hold`). Branches without one are skipped.

## Options

| Variable | Default | Meaning |
|---|---|---|
| `FLASHBACK_ISSUE` | first `KEY-123` in the branch name | The Jira issue the change belongs to |
| `FLASHBACK_MODE` | `lessons` | `strict` fails on any open blocker on the issue |
| `FLASHBACK_BASE` | `origin/<PR destination branch>` | What to diff against |
| `FLASHBACK_FAIL_OPEN` | `0` | `1` passes the build if Flashback can't be reached |

## How it works, and why it stays on Atlassian

The script sends `{"issueKey", "diff", "mode"}` to a Forge **web trigger** with the token in the `Authorization` header.
The trigger checks the token in constant time against its stored hash, checks the project limit, then runs the same
`checkChange` engine as the issue panel, reading Jira and Confluence as the app, with the diff's values in front of the
issue's own. It returns the verdict, the finding titles and the quoted lesson lines; it writes nothing.

The pipeline calls in; the app never calls out. So the manifest still declares no egress, and the app keeps Runs on
Atlassian. A Forge app installed in Bitbucket couldn't do this without leaving Atlassian: it can't read the Jira site's
lessons.

## Try it offline

```bash
TOKEN=fbci_test node scripts/ci-mock-server.mjs &          # the gate on the sandbox's demo world
git checkout -b TIX-61-try && sed -i 's/10/3/' some/config.yml && git commit -am try
FLASHBACK_URL=http://localhost:8787/ FLASHBACK_TOKEN=fbci_test FLASHBACK_BASE=main sh ci/flashback-check.sh
```

The engine behind it is tested in `test/ci.test.js` (diff parsing, line numbers, both modes, every output format) and
`test/ciauth.test.js` (tokens).
