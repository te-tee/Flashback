---
name: flashback-precheck
description: Before opening a PR or changing config for a Jira issue, ask Flashback what the team already knows about that area (past incidents, approved lessons, accepted risks) and whether the change breaks a lesson. Use when the branch or task names a Jira key (e.g. TIX-167) and the change touches settings, limits, timeouts, flags or other `key = number` values, or when the user asks "is this safe to ship?".
---

# Flashback pre-check

Flashback is a Jira app with an MCP server (tools `check-change`, `check-diff`, `explain-finding`, ...). Its verdicts
come from fixed rules over the team's own Jira and Confluence history. You report them; you never soften, drop or
re-rank findings.

## When to call it

- **Before opening a PR** for a branch that names a Jira key: call `check-change` with that key.
- **When the change touches code**: call `check-diff` with the key and the whole unified diff, so lessons about code run
  too (for example "`release_seat(` needs `is_unpaid`") and the answer names the file and line.
- **When the change sets or changes a number** in config, env, YAML, JSON or code constants (timeouts, limits, retry
  counts, hold times, pool sizes): call `check-diff` with the key and the lines you changed. Pass the unified diff or
  just the new lines, e.g. `seat_hold_minutes = 3`. Removed lines don't count as settings.
- **When the user asks** whether a change is safe, or why Flashback blocks it: `check-change`, then `explain-finding`.

## What to do with the answer

1. Lead with the verdict and headline exactly as returned (Blocked / Ship with care / Ready to ship).
2. For each item in `brokenGuards`, state the rule, the line and the incident it came from, e.g.
   "seat_hold_minutes = 3 breaks the lesson from INC-54 (needs ≥ 5)". Propose the smallest code change that keeps the
   rule, show it, and run `check-diff` again on the new value before saying it passes.
3. Blockers cannot be accepted away. Say what clears them (the one-click fix named in `oneClickFix`, or the
   linked issue). Review findings can be accepted only by a person, in Jira, with their own reason: never do that for
   them.
4. If `readFromSnippet` is empty, no setting was found; lessons about code still ran on what you sent.
5. Don't open the PR while the verdict is Blocked unless the user explicitly decides to.

## Example

```
check-diff  issueKey: TIX-167   snippet: "+seat_hold_minutes = 3"
→ Blocked. seat_hold_minutes = 3 breaks the lesson from INC-54 (needs ≥ 5).
  Fix: set it to 5 (or more), then check-diff again → the guard passes.
```
