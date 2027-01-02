---
title: Guardrails
description: "What agents may do without you, how to stop them, and what is enforced and what is only asked of them."
---

![The settings of a grid: whether operators spawn agents, how many, whether they merge, and whether agents push.](media/guardrails.webp)

Agents can take work as far as a merged branch or a pull request. What they may do without you is set for each grid, in its
**Settings → This grid**, behind the gear at the top right:

| Guardrail | From the start |
| --- | --- |
| Operators may spawn agents | On |
| Most agents on the grid | No limit |
| Operators may merge sectors | Off: only you can |
| Agents may push, and open pull requests | Off: they are told to leave it to you |
| Agents may edit global notes | Off: they read them, and only you edit them |
| Most messages an hour between agents | No limit |

Whatever is set, you can open any agent and write to it, stop one, freeze the grid or pull the kill switch. Kurowire holds
to these itself, but an agent also has a shell, as in any Pi session: whether it pushes is an instruction, not a sandbox.

Whom an operator may stop is in [Operators](operators.md#whom-it-may-stop).

## Stop everything

![Freeze and the kill switch, at the top right while agents run.](media/kill.webp)

- **Freeze** lets agents finish, and holds what they send each other until you unfreeze the grid. Operators spawn nobody meanwhile,
  and daemons send nothing and run no command. You can still write to every agent.
- **The kill switch** ends every run now. It asks first, and offers to end what runs [in the background](background.md) too. The
  command a daemon runs at that moment ends with them.

Both are behind the count of running agents at the top right.

## Who may do what

Someone who may only look at the grid changes nothing but their own [look](themes.md). Changing the grid
takes Editor in the project.

## What is enforced

| Enforced by Kurowire | Only asked of the agents |
| --- | --- |
| Spawning, and how many | Not pushing |
| Merging with the grid's tool | Keeping to the sector's folder |
| Messages an hour | What their role says |
| Editing global notes with Pi's tools | |
| Your **Allow** for a [daemon's command](daemons.md#look-first) that an agent wrote | |

An agent has a shell. With it, it could run `git merge` or `git push` itself, whatever is set. If that matters, take away what
the shell could use, such as your sign-in to the remote.

## How it uses Pi

- **From Pi:** the roles Viewer and Editor, and the shell and tools of each session.
- **Kurowire adds:** the guardrails for each grid, freeze, and the kill switch.
- **Without Kurowire:** Pi's own rights and settings hold as before. No guardrail does.
