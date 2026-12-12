# Pre-registration: Flashback on real Apache history (R12 spike)

Sealed **2026-12-12**, before any Apache data was fetched. This file is committed first. The fetch script comes in a
later commit. Git history shows the order. Nothing below is changed after the first fetch. If a bug is found
in the evaluation code after the fetch, both the original and the corrected result are reported, with the diff.

## What is tested
The *history half* of Flashback: the same engine (`checkChange` on a context rebuilt as of each change's ship date)
running on public Apache Jira data. Lessons, guards, runbooks and the owner check can't run there: Apache writes no
postmortems in Jira and components have no leads. Every claim made from this result says so.

Rules version (sha256, first 16 hex) at commit `75aad82` (main):
- `src/engine/checks.js` 90e9c85491c432e0
- `src/engine/checkChange.js` b11177f9c687c3d5
- `src/engine/context.js` 8f76ae95bd9ac410
- `src/engine/eval.js` dab98de5a5b2bdef

## Data (project FLINK, issues.apache.org, anonymous REST, throttled, one-off)
- **Changes:** issues with resolution *Fixed*, resolved 2023-01-01 to 2024-12-31, with at least one component.
- **Ship date:** the earliest fix version release date on or after the resolution date (at most 365 days later).
  Otherwise the resolution date.
- **Incidents (engine input):** issues of type *Bug* with priority *Blocker* or *Critical* (all `serious`), created
  2022-10-01 to 2024-12-31. `occurredAt` = created, `resolvedAt` = resolution date (unresolved → open).
- **Area:** component. A change belongs to each of its components. It is checked once per component and flagged if
  any of them flags. Components as of the ship date come from the changelog. If the changelog is missing, current
  components are used and the count is reported.
- **Dependencies:** "is blocked by" / "depends on" links that existed at the ship date (link add date from the
  changelog; link with no add date → counted as existing, and the count is reported). A dependency is unfinished if it
  wasn't resolved at the ship date.
- **Label (answer key, never an input):** change C *caused a regression* if a Bug R has an "is caused by" link to C,
  R was created after C's ship date and within 180 days of it. Primary label: any Bug priority. Secondary: Blocker/
  Critical only.
- **Stored:** keys, dates, issue type, priority, resolution, component names, version names and dates, link type
  and direction and add date. **Not stored:** summaries, descriptions, comments, names, accountIds, emails.

## Engine settings (defaults, unchanged)
`windowDays` 90. `no-rollback-plan` set **off**: no description text is stored, so it would fire on everything.
`owner-not-involved`, `stale-runbook`, `lessons-learned`, `lesson-broken` are inert (no leads, pages or lessons).
Checks that can fire: `area-broke-before`, `active-fire`, `unfinished-dependency`. Flagged = verdict *care* or
*blocked*.

## Metrics
- Base rate = changes with ≥ 1 regression / all changes.
- Recall = regressions whose causing change was flagged / regressions with a cause in scope.
- Precision = flagged changes with ≥ 1 regression / flagged changes. Flag rate = flagged / all.
- Lift = precision / base rate.
- **Baseline B1 (naive component history):** flag a change if its component had *any* Bug (any priority) created in
  the 90 days before the ship date. Same metrics.
- **Baseline B0:** random flagging at Flashback's flag rate, so precision = base rate.

## What Flashback does that B1 doesn't (stated before seeing data)
1. Only Blocker/Critical bugs count as "the area broke", not every bug.
2. A serious bug still open at ship time flags (active fire), however old it is.
3. Unfinished blocking dependencies flag.
4. An incident already linked to the change doesn't count against it.

Expectation, written down now: the difference from B1 may be small, because both mostly measure "this component has
had bugs lately". The spike exists to find out.

## Go / no-go
- **Go** (the result becomes a headline line on the page and timeline): Flashback precision ≥ 1.5× B1 precision
  **and** ≥ 1.5× the base rate, with recall ≥ 20%.
- **No-go:** the result is still published, in the Accuracy drawer, as a method demo. It includes the numbers,
  the baseline and this file. It is never hidden for being weak.
- Unlinked regressions mean precision is a lower bound. This is stated next to the numbers.
- Nobody saw these warnings at the time, so there is no treatment effect, unlike the demo data.
