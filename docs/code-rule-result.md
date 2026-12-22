# Code rule replay: the result

One lesson, "every outgoing HTTP request needs a timeout", written as a rule about code and replayed over the whole
history of four real projects. Run on 22 December 2026 with the [method](code-rule-method.md) written first.

**199 of 217 stops were right (92%), in 65,719 real commits. 225 of the 243 calls added without a timeout were in a place the rule
stopped (93%).**

| Project | Commits checked | Stops | Right | Wrong | Slipped through | Fixed later |
|---|---|---|---|---|---|---|
| Airflow | 25,666 | 98 | 92 | 6 | 10 of 118 | 13 |
| Zulip | 25,779 | 81 | 78 | 3 | 2 of 83 | 6 |
| Certbot | 5,341 | 36 | 28 | 8 | 6 of 41 | 7 |
| conda | 8,933 | 2 | 1 | 1 | 0 of 1 | 0 |
| **Total** | **65,719** | **217** | **199** | **18** | **18 of 243** | **26** |

- 204 commits were stopped at all: about 1 in 322. A gate that fires that rarely can stay switched on.
- **Wrong stops** (18): mostly calls that pass `**kwargs`, where the timeout may be inside; the rest are the same words
  inside a string or a longer name.
- **Slipped through** (18): the word `timeout` stood nearby in the same hunk, but not in that call.
- **Fixed later** (26 of 199): the same call got a timeout in the same file in a later commit. This is a minimum, because moved
  files and rewritten calls are not followed. Most of these calls were never changed in place.
- **How long they waited:** half of those 26 lines waited 374 days or more for the timeout (from the same day to 2,573 days;
  14 waited over a year). A rule stops the line on the day it is written.
- 14 more stops are not counted: Python 3 can't parse those old files.

## What it does and doesn't show

It shows that a plain-text rule, the kind a team can write at the end of a lesson, stops the right line on real code and
stays quiet on the rest. It doesn't show that any of these calls caused an outage, and it is one rule on four Python
projects, not every rule. The projects don't use Flashback and are not affiliated with it.

## Two corrections, made after the run

1. The first run matched `requests.get(` inside `pull_requests.get(`. The rule now has to match from the start of a name.
2. A comment at the end of a line could satisfy a rule: `release_seat(x)  # TODO is_unpaid` passed. Comments are now left
   out of a line before it is checked.

All 65,719 commits were replayed again after each one, at the same last commits. After the first the rule makes 214 stops
and 199 are right (93%), with the same calls caught. After the second nothing moved: no line in these four projects had
hidden behind a comment. The headline and the app show the first run.

## Run it again

```bash
git clone --single-branch --no-checkout https://github.com/apache/airflow.git clones/airflow   # and zulip, certbot, conda
node scripts/code-rule-replay.mjs clones replay.json
python3 scripts/code-rule-truth.py clones replay.json truth.json
```

Last commit read in each project:

- Airflow: `97f4e70de7de`
- Zulip: `b5ddf352d6fa`
- Certbot: `95e7f398fffd`
- conda: `e3dd0a350165`

Every stop, with its commit and line, is in [`data/code-rule/results.json`](../data/code-rule/results.json).
