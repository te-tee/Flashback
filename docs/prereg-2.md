# Pre-registration 2: written lessons on GitLab.com's public production tracker

Sealed **2026-12-19**, before the full dataset was fetched and before any outcome was computed. This file is committed
first. The fetch and evaluation scripts come in later commits. Git history shows the order. Nothing below is changed
after the full fetch. If a bug is found in the evaluation code later, both the original and the corrected result are
reported, with the diff.

## Why a second study
The first study (`docs/prereg.md`, `docs/apache-result.md`) tested only Flashback's history checks on Apache Flink. They
did no better than chance. It could not test lessons, because Apache writes no postmortems. GitLab's infrastructure team
tracks Change issues, Incident issues and Incident Review issues in one public project. That lets us test the part that
is new: written lessons.

Not affiliated with GitLab. The data is public. We keep only what the study needs and remove names.

## What we looked at before sealing (data shape only, no outcomes)
A few small API calls, listed here so nothing is hidden:
- Label counts per year (issues created in that year), from the `X-Total` header:

| Label | 2022 | 2023 | 2024 | 2025 | 2026 |
|---|---|---|---|---|---|
| `incident` | 1,038 | 1,017 | 758 | 914 | 1,275 |
| `change` | 463 | 504 | 479 | 480 | 637 |
| `incident-review` | 3 | 36 | 64 | 49 | 20 |
| `RootCause::Software-Change` | 73 | 88 | 99 | 29 | 26 |
| `RootCause::Config-Change` | 92 | 113 | 55 | 15 | 9 |
| `RootCause::Saturation` | 112 | 122 | 61 | 18 | 15 |

- Samples of 100 incidents per period: in 2021 to 2023 about 50 to 80% carry a `RootCause::` label and 60 to 85% a
  `Service::` label. In spring 2025 (after incidents moved to incident.io) 7 of 100 carry a root cause label and 5 of
  100 a service label.
- 88 change issues from early 2024: 35 have a `Service::` label, 25 more name a service in the description
  (`Services Impacted - ~"Service::Postgres"`), 28 name none.
- 100 incident reviews from 2023 to 2024: 44 have a `Service::` label, 1 more names one in the text, 43 more link
  their incident (`Link to Incident Issue | .../production/-/issues/N`), 12 have none of these.
- The issue links endpoint and the notes endpoint need a login (401), so links come only from issue text.
- In 12 sampled `RootCause::Config-Change` incidents, one names a change issue in its text (an explicit cause link).
  We did not check whether it shares a service or would be flagged.

## Time window (decided from the label counts above, not from outcomes)
The brief suggested the last 24 months. Those months have almost no root cause or service labels, so neither question
could be answered. We use **2023-01-01 to 2024-12-31** instead: 24 months where root cause labels, service labels and
`incident-review` issues all exist. History before the window (from 2022-01-01) is used as input. Outcomes after the
window are used up to 2025-02-28.

## Data (project `gitlab-com/gl-infra/production`, GitLab REST API v4, unauthenticated, throttled, one-off)
- **Incidents:** issues labelled `incident`, created 2022-01-01 to 2025-02-28.
- **Changes:** issues labelled `change`, created 2023-01-01 to 2024-12-31.
- **Incident reviews:** issues labelled `incident-review`, created up to 2025-02-28 (all of them, any age).
- Any incident that a review links to but that is outside the range above is fetched by number.
- **Stored per issue:** iid, created_at, closed_at, labels, title, a description excerpt, and the production issue
  numbers the full description references. The excerpt is the description with HTML comments removed, `@mentions` and
  email addresses replaced with `@user`, then cut to 2,000 characters (8,000 for incident reviews, because their
  lessons sit below a long template; there are only about 100 of them).
- **Not stored:** authors, assignees, usernames, closed_by, notes, reactions, any other field.

## Definitions
- **Service of an issue:** its `Service::X` labels. If it has none, the `~"Service::X"` or `~Service::X` references in
  its kept text. For an incident review with neither, the services of the incident it links to. Names are compared
  lowercased with everything but letters and digits removed (`PatroniCI` = `patronici`).
- **Change-caused incident:** an incident with at least one of `RootCause::Software-Change`, `RootCause::Config-Change`,
  `RootCause::Feature-Flag`, `RootCause::DB-Migration`.
- **Other known-cause incident:** an incident with a `RootCause::` label, none of the four above, and not
  `RootCause::FalseAlarm`, `RootCause::Needed` or `RootCause::Indeterminate`.
- **Written review:** an issue labelled `incident-review`. Its date is its created_at.
- **Distinctive terms** of a text (mirrors `keywords()` in `src/engine/checks.js`, sha256 prefix 9616c57734602d23 at
  commit ba31586): take title plus excerpt; remove URLs (`https?://` up to whitespace) and label references (`~"..."`,
  `~word`); run `keywords()` (lowercase, split on anything not a-z or 0-9, keep words longer than 3 characters that are
  not in its stop list, keep the first 5 characters). Then drop stems that are only digits, and drop any stem found in
  more than 10% of documents in the corpus {changes in scope} plus {all written reviews}. That last rule removes
  template words. It is computed from text only, never from outcomes.
- **Shared terms** between a change (or incident) and a review: distinctive terms in both, minus the stems of the
  service names they matched on (sharing the service is already required, so its name is not counted twice).

## Q1: Was the warning already written down?
- **Population A:** change-caused incidents created in the window with at least one service.
- **Population B:** other known-cause incidents created in the window with at least one service.
- **Outcome:** at least one of the incident's services has a written review created before the incident.
- **Metric:** share of A with the outcome, with a 95% Wilson interval. The same for B. The difference A minus B with a
  95% Newcombe (hybrid score) interval.
- **Context, reported next to it:** (1) share of distinct services seen on window incidents that had at least one
  written review by 2024-12-31; (2) the same outcome share for all window incidents with a service.
- **Secondary Q1b:** the outcome also needs the earlier review to share at least 2 terms with the incident's own title
  and excerpt ("the written lesson is about this kind of failure"). For A and B, with Wilson intervals.
- **Secondary:** Q1 for severity::1 and severity::2 incidents only.

## Q2: Would a lessons-based check have flagged the change?
- **Changes in scope:** changes created in the window that carry `change::complete` and have at least one service.
  Counts excluded for no service or not complete are reported.
- **Check time t0:** the change's created_at. Flashback checks a change when it is filed, before it runs.
- **Outcome (answer key, never an input):** a change-caused incident created after t0 and at most 7 days after t1, in a
  service the change names. t1 is the change's closed_at, capped at t0 + 30 days (also used when closed_at is empty).
  **Or** an explicit link: a change-caused incident created after t0 and within 180 days whose description references
  the change's issue number.
- **Flashback lessons rule F (primary), same logic as the `lessons-learned` check:** flag if a written review in one of
  the change's services was created before t0 and at most 365 days before it (`lessonsWindowDays`), and either it is at
  most 90 days old (`windowDays`) or it shares at least 2 terms with the change's title and excerpt.
- **Baseline B1 (naive service history):** flag if any incident (any cause, any severity) in one of the change's
  services was created in the 90 days before t0.
- **Baseline B0:** random flagging at F's flag rate, so precision = base rate.
- **Secondary rules:** F-text (review at most 365 days old **and** at least 2 shared terms; no recency-only path) and
  F-recent (any review in the service at most 90 days old, no text). They show which part of F does the work.
- **Secondary outcome:** explicit links only. If fewer than 20 changes in scope have an explicit link, we say it is too
  sparse to judge and rely on the primary outcome.
- **Metrics, exactly as `src/engine/proof.js`:** base rate = changes with the outcome / changes. For each rule: flagged,
  flag rate, caught, recall = caught / changes with the outcome, precision = caught / flagged, lift = precision / base
  rate, and F's lift over B1 = F precision / B1 precision. Wilson 95% intervals for recall and precision.

## Go / no-go
- **Q1 go** (the number can be a headline line in the pitch): the lower end of the 95% Wilson interval for A is at least
  25%. Interpretation rule, fixed now: if A is not clearly above B (the Newcombe interval includes 0), the claim is
  worded as "most incidents" and not as something special about change-caused incidents. If the share of services with
  any review is about as high as A, we say so next to the number.
- **Q2 go** (same bar as the Apache study): F precision at least 1.5x B1 precision **and** at least 1.5x the base rate,
  with recall at least 20%.
- **No-go:** published anyway, in full, with this file. Never hidden for being weak.
- Unlinked causes exist, so precision is a lower bound for every rule alike. Nobody saw these warnings at the time, so
  there is no treatment effect.

## Known threats, written down now
- Labels and descriptions are as of the snapshot, not as of t0. A change description edited after an incident could
  leak. Digit-only stems are dropped partly for this reason.
- Many `RootCause::Software-Change` incidents are caused by application deploys, which are not change issues. The time
  window outcome will count some of them against unrelated infra changes. This adds noise to every rule alike.
- Services are coarse (Patroni, Gitaly, Sidekiq). Busy services have more changes, incidents and reviews.
