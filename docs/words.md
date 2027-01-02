---
title: The words
description: "Agent, uplink, cell, sector, note and the other words of Kurowire, each in a sentence or two."
---

| Word | What it is |
| --- | --- |
| **[Grid](grid.md)** | The surface your agents are on. It has no edges, and a project can have several. |
| **[Agent](agents.md)** | A card with a session of its own. Its role says how it behaves. |
| **[Role](roles.md)** | A name and what it says: what an agent does, and how it goes about it. It counts in one project, or in all of them. |
| **[Operator](operators.md)** | An agent that can spawn others and arrange the grid: add uplinks, make cells, open and close sectors, and merge them if you let it. It reaches every agent. What it does with that is up to its role. Its card is teal, in neon magenta. |
| **[Uplink](tasks.md)** | Lets two agents, in any sectors, give each other tasks and messages. Without one they have no contact, unless they are in one cell or one is an operator. |
| **[Task](tasks.md)** | Work one agent gives another. The final answer goes back by itself; several can come back together. |
| **[Sector](sectors.md)** | Another grid in the same project. It can have a **git worktree**, a branch in a folder beside the project, so agents there change nothing of yours until you merge. Or it shares the project's folder. |
| **Core** | The sector that is the project itself. |
| **[Merge](sectors.md#merge)** | A sector's branch goes into the project's current branch, on this machine: by you, or by an operator you let. |
| **[Cell](cells.md)** | A group of agents in one card. They all reach each other and whoever leads them, and can be given a task as one. Nobody in one spawns agents. |
| **[Note](notes.md)** | The project's memory: context, a roadmap, tasks, ideas, decisions. A Markdown document that you and your agents write in, for as long as the project runs. It is visible to linked agents, to the whole grid or to every project. |
| **[Group](notes.md#several-on-one-card)** | Several notes on one card. It has one uplink and is seen as one. A group of agents is a cell. |
| **[Protocol](protocols.md)** | A saved arrangement: agents with their roles and models, cells, notes and uplinks. Every grid offers it. Eight come with Kurowire as examples, which you can change and delete. |
| **[Daemon](daemons.md)** | A prompt sent to an agent by the clock, while Pi runs. A turn that was due while Pi was off or the grid frozen is missed, and one is skipped while the agent is busy; the list of daemons says which. |
| **[Look first](daemons.md#look-first)** | A command a daemon runs before it asks its agent, without a model. Only if it says something is the agent asked. |
| **[Freeze](guardrails.md#stop-everything)** | Holds everything the agents send each other. The **kill switch** ends their runs. |

Two words are Pi's: a **session** is one conversation with an agent, in a **project**. See
[Pi Roam's documentation](https://docs.earendil.com/pi/latest/roam).
