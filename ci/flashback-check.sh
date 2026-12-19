#!/bin/sh
# Flashback CI gate for Bitbucket Pipelines and GitHub Actions. POSIX sh + curl only.
#
# Needs two secured variables, from Jira settings > Apps > Flashback > CI gate:
#   FLASHBACK_URL    the web trigger URL
#   FLASHBACK_TOKEN  the token (shown once when created)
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

ask() { # $1 = format
  curl -sS --fail-with-body -X POST "$FLASHBACK_URL?format=$1" \
    -H "Authorization: Bearer $FLASHBACK_TOKEN" -H "Content-Type: application/json" --data-binary "@$body_file"
}

if ! text=$(ask text); then
  echo "Flashback could not check $issue: $text"
  [ "${FLASHBACK_FAIL_OPEN:-0}" = "1" ] && exit 0 || exit 2
fi
echo "$text"

# Bitbucket: a Code Insights report and line annotations on the pull request, through the pipeline's own auth proxy
if [ -n "${BITBUCKET_COMMIT:-}" ] && [ -n "${BITBUCKET_REPO_FULL_NAME:-}" ]; then
  api="http://api.bitbucket.org/2.0/repositories/$BITBUCKET_REPO_FULL_NAME/commit/$BITBUCKET_COMMIT/reports/flashback"
  ask bitbucket-report | curl -sS --proxy http://localhost:29418 -X PUT "$api" -H "Content-Type: application/json" --data-binary @- >/dev/null || echo "Flashback: could not post the Code Insights report"
  ask bitbucket-annotations | curl -sS --proxy http://localhost:29418 -X POST "$api/annotations" -H "Content-Type: application/json" --data-binary @- >/dev/null || true
fi

# GitHub: inline errors on the diff and a step summary
if [ -n "${GITHUB_ACTIONS:-}" ]; then
  gh_out=$(ask github || true)
  printf '%s\n' "$gh_out" | sed '/^---SUMMARY---$/,$d'
  [ -n "${GITHUB_STEP_SUMMARY:-}" ] && printf '%s\n' "$gh_out" | sed '1,/^---SUMMARY---$/d' >> "$GITHUB_STEP_SUMMARY"
fi

case "$text" in
  *": PASS "*) exit 0 ;;
  *) exit 1 ;;
esac
