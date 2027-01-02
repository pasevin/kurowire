---
title: Limits
description: "What Kurowire needs, what it can't do, and the largest sizes it takes."
---

- There is no limit on agents. Each one that works uses your model quota, so the settings have an optional limit on
  messages an hour.
- Agents in the same sector share its folder. Uplinks limit who talks to whom, not which files an agent can open.
- Sectors need git and macOS or Linux on the project's machine.
- A session is on one grid at a time.
- A sector is not a sandbox, and neither is a guardrail about pushing. See [What is enforced](guardrails.md#what-is-enforced).
- Undo is there as long as the page is open. A merge, a closed sector and a deleted note have no undo.
- Worktrees need macOS or Linux on the project's machine.

## Sizes

| What | At most |
| --- | --- |
| A name of an agent, a cell or a note | 60 characters |
| A role's text | 8,000 characters |
| Your text for every agent on a grid | 4,000 characters |
| A cell's goal | 400 characters |
| A task or a message | 50,000 characters |
| Tasks an agent gives in one call | 50 |
| Questions in one form | 6, with 6 choices each |
| A daemon's interval | A week. At least a minute |
| The command it looks with | 4,000 characters, and 60 seconds |
| What its agent is told of what that said | 8,000 characters |
