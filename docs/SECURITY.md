# Security and data

Flashback reads incidents, postmortems, runbooks and changes, and keeps signed records of who accepted which risk.
This page says where that data lives, who each entry point runs as, and why the app asks for each permission.

## In one line each

- **Nothing leaves Atlassian.** The manifest declares no external egress. The CI gate is a *static* web trigger (Runs on
  Atlassian allows only static ones): pipelines call in, the app never calls out. The only model is Claude through Forge LLMs, which runs on Atlassian's platform; it
  drafts lessons for a person to approve and never decides a verdict.
- **People see only what Jira and Confluence already let them see.** Screens, Rovo and MCP read as the signed-in user.
- **Rules decide, text can't.** Verdicts come from fixed checks over structured data. Instructions written into an
  issue, a diff or a postmortem are just text (`test/injection.test.js`); the Rovo prompt says so too.
- **Decisions are signed.** With the ledger key set, every fix, accepted risk and release is HMAC-signed and chained;
  an edit made outside Flashback breaks the chain and the forged entry stops counting.
- **Blameless by construction.** Decision records are counted per change, never ranked per person.

## Where data lives

| What | Where | Who can read it |
|---|---|---|
| Accepted risks (reason, plan, who, when), signed | Jira issue property `flashback.acks` on the change | Anyone who can browse the issue, through Flashback |
| Ledger of fixes, acceptances, releases, signed and chained | Jira issue property `flashback.ledger` on the change, indexed for the Radar | Same |
| Searchable verdict (`flashbackVerdict`, `flashbackMustFix`) | Jira issue property `flashback.verdict`, indexed through `jira:entityProperty` | Anyone who can search the issue |
| Lessons written in Flashback, built-in marks | Jira issue property on the incident | Anyone who can browse the incident |
| Settings (check levels, windows, area mapping, incident JQL) | Jira app property `flashback-config` | Changed only from the admin page |
| Demo seeder progress, Radar replay cache | Forge storage (KVS) | The app |
| CI gate token | Forge secret storage: only a SHA-256 of the token, plus when it was made and its project limit | The app; the token itself is shown once to the admin who created it |
| Ledger key | Encrypted Forge variable `FLASHBACK_LEDGER_KEY` | The app; never logged or returned |

Flashback copies no incident text anywhere new. It stores its own records and quotes lessons when it shows them.

## Who each entry point runs as

| Entry point | Runs as | Guard |
|---|---|---|
| Issue panel, verdict glance, Release Radar | The user | Jira's own permissions. Writes to Flashback's own properties happen only after a read as the user succeeded. |
| Map's "N more incidents you can't open" | The app, once | Keeps only the count, never a key, title or link |
| Admin page: settings, demo seeder, CI gate | The user | Resolvers refuse calls from any module but the admin page, which Jira shows to admins only. The seeder deletes only issues and pages it created and labelled `flashback-demo`. |
| Workflow validator (release gate) | The app (a validator has no user) | Returns only pass or fail with the open blocker titles. **Fails open**: if Flashback errors, the transition goes through, so a bug never locks a team out of its workflow. Teams that want fail-closed can keep the CI gate in strict mode instead. |
| Confluence byline | The app (dynamic properties get no user token) | Counts only incidents the viewer may browse (`permissions/check` for that account); returns a title and tooltip only |
| Receipt comment when an incident is linked to its cause | The app (a trigger has no user) | What the comment shows is gated by a permission check for the person who made the link |
| Rovo agent and MCP tools | The user | If an MCP client cannot act as the user yet (a known platform gap), one issue is read as the app only after Jira's permission check confirms the caller can browse it. Project-wide tools never fall back. |
| Draft lessons with AI | The user | Reads the incident and its causes as the user, sends those facts to Claude through Forge LLMs (on Atlassian), validates the reply against them (a quote must be in the facts, a guard must be on a setting the cause set) and returns a draft. Nothing is saved until the person approves. |
| CI gate web trigger | The app (a web trigger has no user) | Requires the admin-issued token (constant-time compare against its hash). Optional project limit. Answers only a fixed PASS/FAIL or error (static web trigger). Saves the full result (finding titles, quoted lesson lines, line numbers) as the `flashback-ci` property on that issue, which the pipeline reads with its own Jira API token, so only people who can see the issue can read it. No token configured: the trigger answers 503. |

## Why each permission

| Scope | Used for |
|---|---|
| `read:jira-work` | Changes, incidents, links, components, issue properties |
| `write:jira-work` | One-click fixes (reviewer, checklist subtask, links, runbook task), Flashback's own issue properties, the release transition, the receipt comment |
| `read:jira-user` | Component leads and watchers, for "owner not involved" |
| `manage:jira-project` | Demo seeder: creating the demo projects and their components |
| `manage:jira-configuration` | Demo seeder: the project setup it creates (issue types and link types for incidents). Not needed by the checks themselves |
| `storage:app` | Forge storage: seeder progress, replay cache, CI gate token hash |
| `read:confluence-content.all`, `search:confluence`, `read:page:confluence`, `read:space:confluence`, `read:confluence-space.summary` | Postmortems and runbooks, their lessons and review dates, past versions for the timeline's "as it read then" |
| `write:confluence-content`, `write:page:confluence` | Demo seeder pages; the byline module |
| `write:confluence-space` | Demo seeder: creating or renaming the demo space |
| `delete:page:confluence` | Demo reset: removing only the demo pages Flashback created |
| `read:graph:issue:jira`, `read:graph:pull-request:external`, `read:graph:deployment:external` | Read-only, as the person looking: the pull requests and deployments linked to the change, for the panel's "where the code stands" row. Nothing is stored |

The demo seeder needs the broadest scopes. A production build without the seeder could drop
`manage:jira-project`, `write:confluence-space` and `delete:page:confluence`; that split is on the roadmap.

## Integrity: what is and isn't promised

- With `FLASHBACK_LEDGER_KEY` set (32 characters or more), stored acceptances and ledger entries are verified on every
  read. A forged or edited entry is listed as "failed verification" and ignored by the verdict.
- Without the key, records are kept but not verified, and every surface says so (panel footer, admin page, Rovo).
  The key is an environment variable rather than generated storage so that the Jira and Confluence installations of
  one environment verify the same records.
- The signature proves an entry was written by Flashback with that key. It does not stop a Jira admin from deleting
  properties; a deleted ledger shows as missing, never as clean.

## Reporting a problem

Open an issue on the repository, or for anything sensitive, contact the maintainer through GitHub privately.
