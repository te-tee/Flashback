#!/bin/sh
# Flashback CI gate for Bitbucket Pipelines and GitHub Actions. POSIX sh + curl only.
#
# Needs two secured variables, from Jira settings > Apps > Flashback > CI gate:
#   FLASHBACK_URL    the web trigger URL
#   FLASHBACK_TOKEN  the token (shown once when created)
# For the full report (which lesson, on which line, Code Insights on Bitbucket), also:
#   FLASHBACK_SITE        your Jira site, e.g. https://acme.atlassian.net
#   FLASHBACK_JIRA_EMAIL  and FLASHBACK_JIRA_TOKEN: a Jira API token of an account that can see the issues
# Without them the build still passes or fails; the reasons are on the issue in Jira.
# Optional:
#   FLASHBACK_ISSUE  issue key; default: the first KEY-123 in the branch name
#   FLASHBACK_MODE   "lessons" (default: fail only when the diff breaks a written lesson) or "strict" (any blocker fails)
#   FLASHBACK_BASE   branch to diff against; default origin/main (Bitbucket: the PR's destination branch)
#   FLASHBACK_FAIL_OPEN=1  pass the build if Flashback can't be reached (default: fail closed)
set -eu

die() { echo "Flashback: $*" >&2; exit 2; }
[ -n "${FLASHBACK_URL:-}" ] || die "FLASHBACK_URL is not set"
[ -n "${FLASHBACK_TOKEN:-}" ] || die "FLASHBACK_TOKEN is not set"

branch="${BITBUCKET_BRANCH:-${GITHUB_HEAD_REF:-$(git rev-parse --abbrev-ref HEAD)}}"
issue="${FLASHBACK_ISSUE:-$(printf '%s' "$branch" | grep -oE '[A-Z][A-Z0-9_]+-[0-9]+' | head -1 || true)}"
[ -n "$issue" ] || { echo "Flashback: no issue key in branch '$branch', skipping"; exit 0; }

base="${FLASHBACK_BASE:-origin/${BITBUCKET_PR_DESTINATION_BRANCH:-${GITHUB_BASE_REF:-main}}}"
git fetch --quiet origin "${base#origin/}" 2>/dev/null || true
diff_file=$(mktemp)
git diff "$base"...HEAD > "$diff_file" || git diff HEAD~1 > "$diff_file"
[ -s "$diff_file" ] || { echo "Flashback: empty diff, nothing to check"; exit 0; }

# JSON-escape the diff without jq: backslashes, quotes, tabs, CR, then join lines with \n
body_file=$(mktemp)
{
  printf '{"issueKey":"%s","mode":"%s","diff":"' "$issue" "${FLASHBACK_MODE:-lessons}"
  sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' -e 's/\t/\\t/g' -e 's/\r$//' "$diff_file" | awk 'BEGIN{ORS="\\n"} {print}'
  printf '"}'
} > "$body_file"

run_id="$(date +%s)-$$"
body_with_run=$(mktemp)
sed "s/^{/{\"runId\":\"$run_id\",/" "$body_file" > "$body_with_run"

# The gate answers with a fixed word (it is a static web trigger, so the app stays Runs on Atlassian):
# PASS or FAIL, or an error message. The details are saved on the issue.
resp=$(mktemp)
code=$(curl -sS -o "$resp" -w '%{http_code}' -X POST "$FLASHBACK_URL" \
  -H "Authorization: Bearer $FLASHBACK_TOKEN" -H "Content-Type: application/json" --data-binary "@$body_with_run" || echo 000)
verdict=$(cat "$resp")
if [ "$code" != "200" ] || { [ "$verdict" != "PASS" ] && [ "$verdict" != "FAIL" ]; }; then
  echo "Flashback could not check $issue (HTTP $code): $verdict"
  [ "${FLASHBACK_FAIL_OPEN:-0}" = "1" ] && exit 0 || exit 2
fi

# jq, python3 or node, whichever the image has: print one field of the saved result (strings raw, objects as JSON)
jget() { # $1 = file, $2 = field
  if command -v jq >/dev/null 2>&1; then jq -r --arg k "$2" '.value[$k] | if type == "string" then . else tojson end' "$1"
  elif command -v python3 >/dev/null 2>&1; then python3 -c 'import json,sys; v=json.load(open(sys.argv[1]))["value"].get(sys.argv[2]); print(v if isinstance(v,str) else json.dumps(v))' "$1" "$2"
  elif command -v node >/dev/null 2>&1; then node -e 'const v=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).value[process.argv[2]];console.log(typeof v==="string"?v:JSON.stringify(v))' "$1" "$2"
  else return 1; fi
}

saved=""
if [ -n "${FLASHBACK_SITE:-}" ] && [ -n "${FLASHBACK_JIRA_EMAIL:-}" ] && [ -n "${FLASHBACK_JIRA_TOKEN:-}" ]; then
  prop=$(mktemp)
  for try in 1 2 3; do
    if curl -sSf -u "$FLASHBACK_JIRA_EMAIL:$FLASHBACK_JIRA_TOKEN" -H "Accept: application/json" \
        "${FLASHBACK_SITE%/}/rest/api/3/issue/$issue/properties/flashback-ci" -o "$prop" 2>/dev/null \
        && [ "$(jget "$prop" runId 2>/dev/null)" = "$run_id" ]; then saved=1; break; fi
    sleep 2
  done
  [ -n "$saved" ] || echo "Flashback: could not read the details from $issue (check FLASHBACK_SITE and the Jira token)"
fi

if [ -z "$saved" ]; then
  echo "Flashback $issue: $verdict. The reasons are on $issue in Jira${FLASHBACK_SITE:+: ${FLASHBACK_SITE%/}/browse/$issue}"
else
  jget "$prop" text

  # Bitbucket: a Code Insights report and line annotations on the pull request, through the pipeline's own auth proxy
  if [ -n "${BITBUCKET_COMMIT:-}" ] && [ -n "${BITBUCKET_REPO_FULL_NAME:-}" ]; then
    api="http://api.bitbucket.org/2.0/repositories/$BITBUCKET_REPO_FULL_NAME/commit/$BITBUCKET_COMMIT/reports/flashback"
    jget "$prop" bitbucketReport | curl -sS --proxy http://localhost:29418 -X PUT "$api" -H "Content-Type: application/json" --data-binary @- >/dev/null || echo "Flashback: could not post the Code Insights report"
    jget "$prop" bitbucketAnnotations | curl -sS --proxy http://localhost:29418 -X POST "$api/annotations" -H "Content-Type: application/json" --data-binary @- >/dev/null || true
  fi

  # GitHub: inline errors on the diff and a step summary
  if [ -n "${GITHUB_ACTIONS:-}" ]; then
    jget "$prop" githubCommands
    [ -n "${GITHUB_STEP_SUMMARY:-}" ] && jget "$prop" githubSummary >> "$GITHUB_STEP_SUMMARY"
  fi
fi

[ "$verdict" = "PASS" ] && exit 0 || exit 1
