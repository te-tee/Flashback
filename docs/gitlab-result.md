# Result: written lessons on GitLab.com's public production tracker (study 2)

**Q1 is a go, Q2 is a no-go.** About half of change-caused incidents (191 of 385, 49.6%, 95% CI 44.6 to 54.6%) hit a
service that already had a written incident review, but so did other incidents (48.0%). A lessons-based check did not
clear the pre-registered bar for predicting which change breaks (1.497x the naive baseline, bar 1.5x), and a simple
"busy service" count, tried afterwards, does as well.

Pre-registered in `docs/prereg-2.md` (commit `122b6e6`, pushed before the full fetch). Snapshot fetched 2026-12-19 by
`scripts/gitlab-fetch.mjs` (commit `5cbafd1`). Evaluated by `scripts/gitlab-eval.mjs` (commit `b0c1a54`). Numbers in
`data/gitlab/results.json`. `test/gitlab-proof.test.js` recomputes them from the snapshot on every `npm test`.

Data: public GitLab.com production tracker (`gitlab-com/gl-infra/production`), snapshot 2026-12-19, names removed
(no authors, assignees, usernames or notes; `@mentions` and emails replaced with `@user`). Kept: issue number, dates,
labels, title, a cleaned description excerpt, referenced production issue numbers. **Not affiliated with GitLab.**

## Q1: Was the warning already written down?
Incidents created 2023 to 2024 with a service. "Earlier review" = an `incident-review` issue in the same service,
created before the incident.

| Group | Hit a service with an earlier written review | 95% interval |
|---|---|---|
| **A: change-caused** (Software-Change, Config-Change, Feature-Flag, DB-Migration) | **191 of 385 (49.6%)** | 44.6 to 54.6% |
| B: other known cause | 204 of 425 (48.0%) | 43.3 to 52.8% |
| Difference A minus B | +1.6 points | -5.3 to +8.5 points |
| All window incidents with a service | 702 of 1,469 (47.8%) | 45.2 to 50.3% |
| Services that ever had a review by end of 2024 | 31 of 109 services (28.4%) | 20.8 to 37.5% |

Secondary: severity 1 and 2 only, A 41 of 76 (54%), B 28 of 50 (56%). With the extra condition that the earlier review
shares at least 2 terms with the incident (Q1b), A 186 of 385 (48.3%), B 198 of 425 (46.6%).

**Go by the bar** (lower end of A's interval at least 25%: it is 44.6%). Read it as the pre-registration says:
- It is not special to change-caused incidents. The difference from other incidents is +1.6 points and its interval
  includes zero. The honest wording is "about half of incidents", change-caused or not.
- It is not "every service has a review". Only 28% of services ever had one, but those services carry about half of
  all incidents. Reviews are written where incidents keep happening.
- Q1b is almost the same as Q1, so the 2-term text condition filtered almost nothing. See the tokenizer note below.

## Q2: Would a lessons-based check have flagged the change?
610 completed change issues from 2023 to 2024 with a service (983 in the window; 183 not complete, 190 without a
service). Checked when the change was filed. Outcome: a change-caused incident in the same service between filing and
7 days after close (close capped at 30 days), or an incident that names the change. 98 of 610 changes (16.1%) had one.

| | Flagged | Recall | Precision | Lift over base rate |
|---|---|---|---|---|
| **Flashback lessons rule F** (review in the service within 365 days, and either within 90 days or 2+ shared terms) | 202 of 610 (33%) | 62 of 98 (63%) | **30.7%** (24.7 to 37.4%) | **1.91x** |
| Baseline B1 ("service had any incident in the last 90 days") | 473 (78%) | 97 of 98 (99%) | 20.5% (17.1 to 24.4%) | 1.28x |
| Random at F's flag rate (B0) | 33% | 33% | 16.1% | 1.00x |
| Secondary: F-text (365 days and 2+ shared terms) | 175 (29%) | 55 (56%) | 31.4% | 1.96x |
| Secondary: F-recent (any review within 90 days, no text) | 136 (22%) | 39 (40%) | 28.7% | 1.78x |

F versus B1: **1.497x** (shown as 1.50x when rounded to two places). **No-go by the bar**, which needed F precision at
least 1.5x B1's, at least 1.5x the base rate (1.91x, met) and recall at least 20% (63%, met). It misses the first
condition by 0.003. We do not round it up.

Explicit links alone (an incident that names the change): only 6 changes. Too sparse to judge, as pre-registered.

### Exploratory, not pre-registered (added after seeing the numbers above, never used for go / no-go)
| | Flagged | Recall | Precision | Lift over base rate |
|---|---|---|---|---|
| Any review in the service within 365 days, no text at all | 232 (38%) | 72 (73%) | 31.0% | 1.93x |
| Busy service: 6+ incidents in the service in the last 90 days (threshold picked to match F's flag rate) | 196 (32%) | 71 (72%) | 36.2% | 2.25x |

This is the most important finding of the study. **F's edge over the naive baseline comes from which services it
flags, not from what the lessons say.** Dropping the text entirely changes nothing, and counting recent incidents in
the service at the same flag rate does better. F mostly flags Patroni, Gitaly, Sidekiq and Web, the busiest services.

## What it means for Flashback
- **The premise holds.** When a change breaks production at GitLab, about half the time the team had already written
  an incident review for that service. The lesson existed. Flashback's job is to put it in front of the next change.
- **The prediction claim does not hold.** On real data, a lessons check is not a better predictor of which change will
  break than "this service is busy". Together with the Apache study (history checks no better than chance), this says
  Flashback should never sell a risk score or "would have caught X%". It should sell recall of what the team already
  wrote, quoted, on the change.
- **The keyword matcher is too loose.** The most common "shared terms" were `jobs`, `like`, `file`, `table`,
  `between`, `because`. The engine's stop list is short, and the 10% document-frequency filter keeps everyday English.
  Better matching (a real stop list, rarity weighting) is a product fix. Any claim that it helps needs a new
  pre-registration on data it was not tuned on.

## What was pre-registered and what changed
- Followed as written: data source, window (2023 to 2024, chosen from label counts before the fetch and stated in the
  pre-registration), inclusion rules, definitions, rules F, B1, B0, secondaries, metrics and both go bars.
- The brief suggested the last 24 months. The pre-registration replaced it before any fetch, because 2025 to 2026
  incidents almost never carry root cause or service labels (after the move to incident.io).
- The snapshot was fetched three times on 2026-12-19, before any outcome was computed. The first two runs left some
  usernames inside backticks and `user@host` shell prompts. The cleaning rules were widened and the data re-fetched. No
  study logic changed.
- Added after the results: the exploratory section and the field `liftOverB1Exact` (three decimals), so the 1.50x
  rounding cannot hide the miss. The go check itself was not changed (it gives the same answer with exact fractions).

## Threats to validity
- **Busy-service confounding.** Busy services have more changes, incidents and reviews. The exploratory table shows this
  explains F's result.
- **Outcome is mostly a time window** (92 of 98 outcome changes have no explicit link). Many `RootCause::Software-Change`
  incidents come from application deploys, not infra change issues, so some outcomes are pinned on unrelated changes.
  This adds noise to every rule alike. Unlinked true causes also exist, so precision is a lower bound.
- **Labels and text are as of the snapshot**, not as of the change. Descriptions could have been edited later.
  Digit-only terms are dropped to limit leaks through issue numbers.
- **Reviews only count if public and labelled `incident-review`** in this project. Corrective actions in other projects,
  private reviews and documents are invisible, so Q1 is a lower bound on "written down". Reviews start in 2023, so
  early 2023 incidents have little history (both groups alike).
- **Services:** 190 changes and 16 of 115 reviews have no service and are left out. Services are coarse.
- **Text excerpt:** 2,000 characters for changes and incidents, 8,000 for reviews, after removing template comments.
- **Many numbers, one decision each.** Only the primary rows decide go / no-go. Secondaries and exploratory rows are
  context.
- One project, one company, one two-year window. It may not generalise.

## How to re-run
```
node scripts/gitlab-eval.mjs                  # offline, from data/gitlab/production.json -> data/gitlab/results.json
node --test test/gitlab-proof.test.js         # recomputes and compares with the published results
node scripts/gitlab-fetch.mjs /tmp/fresh.json # optional: a fresh snapshot (public API, about 4 minutes, throttled)
```
A fresh snapshot will differ a little (issues get edited, relabelled or made confidential). The published numbers are
tied to the committed snapshot.
