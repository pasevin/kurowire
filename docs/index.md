---
title: Kurowire documentation
description: "What Kurowire is, how to start, and where to find each word, key and setting."
---

Kurowire is a plugin for [Pi Roam](https://pi.dev/roam): an infinite grid where many Pi agents run side by side. You place
agents where they make sense, draw lines between those who should work together, and zoom from one message to the whole
project. Every agent is a regular Pi session. It is the same grid [on your phone](phone.md), where one thumb is enough.

![A project on the grid: agents and notes placed by hand, with lines between those that belong together.](media/map.webp)

The grid has no edges and no order of its own. Where something stands is up to you, and it stays there. Zoom out and every
card says in large letters how it does. Zoom in and it is a conversation again,
under the plan of its agent if that has one.

## Start here

Not sure yet? [Why a grid](why.md), [questions people ask](faq.md), and [everything it can do](features.md).

1. [Install Kurowire](install.md).
2. [Make your first grid](first-grid.md).
3. [Learn the words](words.md): agent, uplink, sector, cell and a few more.

## Find what you need

| You want to | Read |
| --- | --- |
| Move about, select, undo | [The grid](grid.md) and [Keys and commands](keys.md) |
| Look after your agents on the way | [On a phone](phone.md) |
| See how an agent is doing, its plan, and the files it names | [Cards and faces](cards.md) |
| Add agents, or bring in a session you have | [Agents](agents.md) and [Roles](roles.md) |
| Have agents work together | [Uplinks and tasks](tasks.md) and [Cells](cells.md) |
| Have an agent put a crew together | [Operators](operators.md) and [Protocols](protocols.md) |
| Answer an agent that needs a decision | [Questions](questions.md) |
| Keep what the project knows, group notes on one card, tint or export them | [Notes](notes.md) |
| Work on several branches at once, and see which are merged | [Sectors, worktrees and merging](sectors.md) |
| Send a prompt every night | [Daemons](daemons.md) |
| Ask an agent only when something is new | [Look first](daemons.md#look-first) |
| Decide what agents may do without you | [Guardrails](guardrails.md) |
| Change how it looks | [Themes](themes.md) |
| Know what an agent can do on the grid | [What agents can do](tools.md) |

## Use what helps

Everything below is a tool. None of it is required, and none of it is the way to work. One agent with a daemon is a fine
grid, and so are thirty agents in six worktrees.

How an agent behaves comes from its **role**, and from what you ask of it. Kurowire tells each agent who it is,
whom it reaches and what the tools do. It doesn't tell it what to do with them. Eight roles come with it, such as Builder
or Reviewer: take one, change what it says, or [write your own](roles.md).

**Operator** is an ability, not a role: such an agent can spawn others and arrange the grid. Give it a role to say what it
should do with that. **Lead** is one for an agent that hands out work and brings the answers together. **Judge** in "Two
attempts" compares two results, and **Watch** in "Night watch" spawns nobody unless something broke and you say so.

Any Pi session with Editor in the project can start one too: "Start a Kurowire grid from build-review and have it do …".

## For AI agents

An agent in your Pi reads these pages with Pi's own documentation tools once Kurowire is installed: ask it something about
Kurowire.

Each page here is there as Markdown too: add `.md` to its address. The list of all pages is
[llms.txt](https://www.kurowire.com/docs/llms.txt), and all of them in one file are
[llms-full.txt](https://www.kurowire.com/docs/llms-full.txt).

Kurowire is an independent plugin. It is not made or endorsed by Earendil, who make Pi Roam.
