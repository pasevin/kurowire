---
title: Operators
description: "Agents that can spawn others and arrange the grid: what they may do, whom they may stop, and how you take it back."
---

**Operator** is an ability, not a role. An operator can spawn agents and arrange the grid: uplinks, cells, sectors, notes and
daemons. It reaches every agent without an uplink. What it does with that comes from its [role](roles.md) and from you.

## Make one

Switch on **Operator** as you spawn or edit an agent. The first agent on an empty grid is one. An agent in a cell can't be an
operator.

## Ask it for something

- "Add someone for security, on a small model."
- "Open two sectors and try both ways."
- "Save this crew as a protocol."
- "Make the reviewer stricter about tests, for every project."

Everything it can do is in [What agents can do](tools.md#operators). Whether it may spawn and merge is in
[Guardrails](guardrails.md).

## Whom it may stop

An operator stops an agent only if it spawned it, or if nobody else waits for what it is on: work the operator gave, however
far that was passed on. It never stops one at something you asked it for. That is yours until it is answered: while the agent
works on it, while a subagent does or another agent it passed it on to, and once their answer is back. A stop ends that one
run: what waits for the agent stays and is read next, and whoever waits for what it was stopped at is told. An operator can't
dismiss an agent with work under way that isn't its own to end either, or close its sector. Tasks a dismissed agent had given
are taken back, and an operator takes back only tasks it gave itself. You can stop any agent and take back any task.

## It arranges the grid

An operator can read where everything in a sector stands and arrange it: "put Ann right of Bob", "line the reviewers up in a
row", "tidy up Core". It can say where a new agent, cell or note goes and how large it is. It can also show you something:
"show me who works on the login".

- **You see what went where.** Cards glide to their new place, their uplinks with them, and into the group or cell they were put in.
  It takes about half a second. Press one on its way, and you have it. While you move a card yourself nothing glides, nor where your
  system asks for less motion.
- **You can take it back.** The grid says who arranged what, with an **Undo** for all that the operator did at one go. **⌘Z**
  undoes it like a step of your own. What it arranged while you were away is there to undo when you come back. A card you have moved
  since stays where you put it.
- **It moves your view only while you wait for it:** when the last thing you touched was its own card, as after you wrote to
  it, and nothing else is open. Otherwise it offers: press **Show** when you like.
- **You keep the caret.** Whatever you type next goes where you were writing, and takes you back there. **Back** and **⇧B**
  do that too, until you go to another sector yourself.
- **What it knows of your view** is what you see on the grid at the moment it asks: the sector, the part of it and how close.
  Nothing of that is kept. If several people have the grid open, it reaches each of them.

## How it uses Pi

- **From Pi:** the agent, and code mode: most of an operator's tools are called in scripts there.
- **Kurowire adds:** the tools, and who may use them. The server checks each call, so an agent that is no operator is
  refused.
- **Without Kurowire:** the agent is a session like any other. Pi's subagents still work.
