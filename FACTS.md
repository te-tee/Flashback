# Facts

Every number a judge reads about Flashback, where it comes from, and what checks it. `test/facts.test.js` fails the
build if README.md, JUDGES.md, this page or docs/DEVPOST.md state a count that the code no longer has.

## The product

| Fact | Value | Checked by |
|---|---|---|
| Unit tests (`npm test`) | 326 tests | `test/facts.test.js` counts every `test(` in `test/` |
| Sandbox story (`npm run e2e`) | 57 end-to-end checks | `test/facts.test.js` counts every `check(` in `test/e2e/sandbox.e2e.cjs` |
| Accessibility | 18 screens, light and dark: 36 screen checks, axe 4.14 (WCAG 2.2 A and AA plus best practice) | `ui/sandbox/a11yScreens.js`, run by `npm run e2e` and by the sandbox's own Check accessibility page |
| Rovo | 10 actions, 3 Rovo skills, one MCP server | `manifest.yml`, counted by `test/facts.test.js` |
| Surfaces in Jira, JSM and Confluence | Issue panel, side-panel verdict, searchable verdict, workflow validator, Release Radar, dashboard gadget, admin page, Confluence byline, Rovo agent, MCP server, CI gate web trigger | `manifest.yml` |
| External egress | None | `manifest.yml` declares no `external` permissions |
| Models | Claude through Forge LLMs, for drafting lessons only; a person approves every lesson, rules decide every verdict | `src/ai.js`, `src/engine/aiLessons.js` |

## The proof

| Fact | Value | Checked by |
|---|---|---|
| GitLab.com incidents caused by a change that hit a service with a review on file | 191 of 385 (49.6%), 95% interval 44.6 to 54.6% | `test/gitlab-proof.test.js`, `test/gitlab-quakes.test.js`; [docs/gitlab-result.md](docs/gitlab-result.md) |
| Predicting which change breaks from lessons (GitLab.com) | No-go: 1.497× the naive baseline, short of the pre-registered 1.5× | [docs/gitlab-result.md](docs/gitlab-result.md) |
| History checks on Apache Flink | No-go: 0.97× the base rate | [docs/apache-result.md](docs/apache-result.md) |
| A lesson about code, replayed over 65,719 real commits | 199 of 217 stops right (92%), 225 of 243 bad calls caught | `test/code-rule-proof.test.js`; [docs/code-rule-result.md](docs/code-rule-result.md) |
| How long the 26 lines fixed later had waited for the timeout | Middle value 374 days; 14 of 26 over a year. The other 173 right stops have no fix we could follow | `test/code-rule-proof.test.js`; `data/code-rule/results.json` |
| The same rule as it ships today (matches whole names, ignores comments) | 199 of 214 stops right (93%), the same calls caught. The headline stays with the first run | `data/code-rule/results.json`; [docs/code-rule-result.md](docs/code-rule-result.md) |
| GitLab.com, 20 June 2022: one change, two incidents | 16:53 to 18:56 UTC, reverted; the same change back at 19:57, until 21:10. One canary server, not all of GitLab.com | `test/stories.test.js`; [first](https://gitlab.com/gitlab-com/gl-infra/production/-/issues/7284), [second](https://gitlab.com/gitlab-com/gl-infra/production/-/issues/7286) |
| Apache Airflow: a request without a timeout | Merged 20 March 2024, fixed 9 March 2026: 719 days. The fix says "to prevent indefinite hangs"; it doesn't report an outage | `test/stories.test.js`; [line](https://github.com/apache/airflow/commit/7776e9154d6f3577100b534b08f4131321360a0f), [fix](https://github.com/apache/airflow/commit/a15deac82c7dd31714c9416725caf6cc13e4232d) |
| Demo replay | 4 of 5 incidents warned before | `test/proof-parity.test.js` |

## What was seen working, and what was only tested

| Part | Seen working | Only tested |
|---|---|---|
| Sandbox: every screen, the judge's story, accessibility | Yes, in a real browser (36 screen checks, no issues) | |
| Panel verdict on a live site | Production build 3.0.0 (December 2026): the hero change Blocked by the seat-hold lesson, as in the sandbox | |
| Release Radar, sign-off, change request, Rovo agent, Confluence byline on a live site | Yes: the production build of 22 December 2026 | Fixes made after that build: engine, resolver and sandbox tests |
| CI gate on Bitbucket Pipelines | Yes: a real pull request against the production install failed with the lesson on line 4 ([screenshot](docs/media/screens/16-bitbucket-pr-live.jpg)) | |
| CI gate on GitHub Actions | | Script and output-format tests (`test/ci.test.js`), offline run against `scripts/ci-mock-server.mjs` |
| Lessons about code | In the sandbox's pull request and Claude Code screens, and over 65,719 real commits | Live: engine, CI and sandbox tests; not yet run on a real pull request |
| Check this install | On the live site: every required check passed; the two optional ones (AI drafting, CI gate) said how to turn them on | |
| The incident report you sign, sealed and opened | In the sandbox, and on the production site, start to finish: read, signed, sealed, released, opened on a new incident and the plan graded (22 December 2026) | |
| Lessons drafted by Claude (Forge LLMs) | On the production site, build 3.3.0 (22 December 2026): three lessons drafted from an incident's facts, reviewed and saved to Confluence | |
| Accepted risks that lapse when the evidence grows | In the sandbox | Live: engine and sandbox tests |
| Pull requests and deployments from the Teamwork Graph | | Engine, parser and sandbox tests. Needs a Bitbucket or GitHub repository connected to the Jira site, with deployments |
| Dashboard gadget | In the sandbox | Live: not yet checked on the latest build |
| Publish sign-off to Confluence | | Unit tests with mocks |
