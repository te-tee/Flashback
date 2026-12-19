# Flashback beside Atlassian's own change risk tools

Atlassian already scores change risk. Flashback is built to sit next to that score, not to replace it.

## What Atlassian ships today

Checked on 19 Dec 2026 against Atlassian's own pages:

- **Jira Service Management risk assessment and Rovo Ops change risk assessment.** JSM rates a change request from
  its fields and, with Rovo Ops, an AI assessment drawing on deployment tracking, linked pull requests, knowledge bases
  and connected documents ([Atlassian support](https://support.atlassian.com/jira-service-management-cloud/docs/assess-potential-risks-to-your-changes-with-rovo-ops/)).
- **Prevention Center** (open beta, rolled out by the end of October 2026, Premium and Enterprise): a human-in-the-loop
  workspace that groups risks into Technical, Operational, Business and Security and Compliance categories
  ([Atlassian Community announcement](https://community.atlassian.com/forums/discussion/3310277/prevention-center-is-now-in-open-beta-new-risk-categories-for-ai-change-risk-assessment)).

Both answer one question well: **how risky does this change look?**

## The question Flashback answers

**Who already decided this exact risk was fine, what did they promise, and what happened next?**

| | Atlassian risk assessment | Flashback |
|---|---|---|
| Unit of work | A JSM change request | Every Jira work item, the change request that ships them, and the pull request |
| Output | A risk level and reasons | A verdict decided by rules, with the lesson quoted and a one-click fix |
| Past incidents | Context for the score | Lessons the team wrote, some as checks that block a change outright |
| Accepted risk | Approval on the change request | A signed decision record: who, why, and the plan if it happens again |
| After the release | Not described in the docs above | The record says Bit back, Incident nearby or Held up, and the plan is graded when an incident tests it |
| Proof | No accuracy study published that we found | Pre-registered studies on GitLab.com and Apache Flink, with the part that failed |
| Code review | Linked PRs as input | A Bitbucket Code Insights report and annotation on the exact line that breaks a lesson |

## How they work together

1. **On a JSM change request** (screen: `docs/media/screens/04-change-request.png`), Flashback reads the linked work
   items and shows which are blocked by a team lesson and which risks were already accepted on them. JSM's own risk
   score stays where it is; the panel says so in one line.
2. **At release sign-off** (Release Radar → Sign-off), the release manager gets go, go with risks, or hold, with every
   accepted risk and how risks in those areas turned out before. One button publishes it to Confluence for the change
   advisory board.
3. **After an incident**, the decision record that let the change ship is posted on the incident, and the people
   handling it grade the plan: worked, partly, or did not work. The next pre-mortem in that area learns from the answer.

Prevention Center tells a team where risk is. Flashback keeps the team's own record of the risks it chose to take, and
closes the loop when one of them bites.
