# Result: Flashback's history half on real Apache Flink data (R12 spike)

Pre-registered in `docs/prereg.md` (commit 9da8d07, before any fetch). Data fetched 2026-12-12 by
`scripts/apache-history.mjs`; evaluated by `scripts/apache-eval.mjs`; numbers in `data/apache/flink-results.json`.
Public Apache Jira (FLINK), minimised (keys, dates, types, priorities, components, versions, link edges; no text,
no people). Not affiliated with the ASF.

## Verdict: **NO-GO** as a headline (go needed ≥ 1.5× the naive baseline). Published anyway, as promised.

| | Flagged | Recall | Precision | Lift over base rate |
|---|---|---|---|---|
| Flashback, history checks only | 2,562 of 3,099 (83%) | 8 of 10 | 0.31% | 0.97× |
| Baseline B1 ("component had any bug in the last 90 days") | 2,979 (96%) | 9 of 10 | 0.30% | 0.94× |
| Random at the same flag rate (B0) | — | — | 0.32% | 1.00× |

Flashback vs B1: 1.03×. Serious-only regressions: 4 of 4 caught, lift 1.21× (n = 4). Shipped by end of 2024 only: same
picture (lift 0.97×).

## What it means
- **"This area broke recently" is not a useful warning on real data.** In a large project like Flink, almost every
  component has a serious bug open or recent at any moment (active fire fired on 2,121 changes, area broke before
  on 1,868). Flagging 83% of changes is noise, however you tune the window.
- **This supports Flashback's design rather than undermining it.** The checks that can run on Apache are exactly the
  "area risk score" that most rival entries lead with. What Flashback adds on top, a *specific* lesson or guard
  quoted from the team's own postmortem, can't be tested here (no postmortems in Apache Jira). On the demo data,
  lessons learned is the most precise check (3 of 6) and area broke before the least (1 of 4); Apache shows the
  same thing at scale.
- **Small n:** only 10 regressions in 2023–2024 have an "is caused by" link to a Fixed change in scope (Flink adopted
  the link type mostly later). The recall numbers mean little; the flag rate and lift ≈ 1 are the robust findings.
- Unlinked regressions exist, so precision is a lower bound for both rules alike.

## Consequences for the plan
- R15 shows this in the "How we count" drawer as an honest method demo: "On real Apache Flink history, area-history
  warnings flag 83% of changes and do no better than chance. That's why Flashback quotes what your team wrote down
  instead of scoring areas." Never as "Flashback would have warned…".
- Product implication worth considering: default `area-broke-before` / `active-fire` to quieter levels when an
  area has lessons, and lead the verdict with lessons and guards (already the case for the hero).

## The same numbers as one table

**Real data, Apache Flink (offline snapshot 2026-12-12, names removed, not affiliated with the ASF):** The history half of Flashback on real Flink data: it flags 83% of 3,099 changes and does no better than chance (0.97× the base rate, 1.03× the naive baseline).

| Rule | Flags | Caught | Precision | × base rate |
|---|---|---|---|---|
| Flashback (history checks only) | 83% (2,562) | 8 of 10 | 0.31% | 0.97× |
| Naive baseline | 96% (2,979) | 9 of 10 | 0.30% | 0.94× |
| Chance | any | in proportion | 0.32% | 1.00× |

Scope: lessons and guards can't run on Apache (no postmortems), so only the history checks ran. Pre-registered in
[`docs/prereg.md`](prereg.md) at commit `9da8d07`, before any data was fetched; a **no-go** by its own bar and
published anyway ([`docs/apache-result.md`](apache-result.md)). Reading: "this area broke recently" is noise at
scale, which is why Flashback quotes what the team wrote down instead of scoring areas.
