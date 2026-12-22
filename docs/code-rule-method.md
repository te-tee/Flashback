# Code rule replay: the method

Written on 22 December 2026, before the replay was run. Nothing here was changed after seeing a result; corrections, if
any, are listed at the bottom.

**Question.** A lesson can now end with a rule about code: `code "requests.get(" needs "timeout"`. On real commits, does
that plain-text rule stop what the lesson is about, and does it leave everything else alone?

**The lesson.** "Every outgoing HTTP request needs a timeout." Python's `requests` waits forever without one, a common
cause of hung workers. One guard for `requests.get(`, one for `requests.post(`.

**The projects**, chosen by name before looking at their history: Airflow, Zulip, Certbot and conda. All are long-lived
Python projects that call other services. No project is dropped, whatever its result.

**The replay.** Every non-merge commit on the main branch, in order. The diff goes through the same functions as the
pull request gate (`codeHunks`, `evalGuard`), Python files only, without test files, example code or vendored copies.

**What is counted**

1. Commits checked, and commits stopped.
2. *Was the stop right?* The file is parsed as it was in that commit. A stop is right when the call on the flagged line
   really has no `timeout` (a call that passes `**kwargs` counts as wrong, since the timeout may be in there).
3. *What slipped through?* Added calls that really have no `timeout`, in commits the rule let pass.
4. *Did the maintainers come back?* A stop counts as "fixed later" when a later commit to the same file adds a `timeout`
   to that same call. Renamed files are not followed, so this number is a minimum.

**What it can't show.** That any of these calls caused an outage, or that Flashback was used by these projects. It was
not. Files that Python can't parse (Python 2) are reported apart.

## Corrections

1. After the first run, the rule was changed to match from the start of a name, so `requests.get(` no longer matches
   `pull_requests.get(`. The runs are in the [result](code-rule-result.md); the first one is the headline.
2. Later the same day, comments at the end of a line stopped counting as code, so a rule can't be met by a comment. The
   replay was run a third time: the same 214 stops and 199 right as after the first correction.
