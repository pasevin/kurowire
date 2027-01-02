---
title: Uplinks and tasks
description: "Connect agents, have them give each other tasks, and when and how answers come back."
---

Two agents joined by an **uplink** can give each other tasks and messages. Without one they have no contact, unless they are in
one [cell](cells.md) or one is an [operator](operators.md).

![An operator with three agents and a note, joined by lines.](media/crew.webp)

## Add and cut an uplink

- **Uplink:** drag from a dot on a card's edge to another card. Let go over empty space to spawn an agent, uplinked.
- With several agents selected, **L** uplinks them.
- To cut one, click it. An uplink you cut stays cut: no operator adds it again.
- **Read an uplink:** a line that moves is work under way (in some themes it pulses too), from who gave it to who does it. Click
  any uplink for what went over it, or to cut it. Those to other sectors stand below the card, by name: press one to go
  there, or **+3** to see the rest.

## Tasks and messages

A **task** is work one agent gives another. Its final answer goes back by itself. Several tasks given together can come back
together. A **message** tells something and gets no answer. Agents decide which of the two they need: you only ask for what you
want.

You write to an agent yourself at any time. That is no task: its answer is in the conversation.

## When an answer comes

As soon as the agent is done with the task, even when it goes straight on with the next one. An
agent that gave part of it to others, or to a subagent, is done once it has read what came of that. Whoever gave a task
also hears when the agent was stopped, or its run failed.

- **Several tasks for one agent:** it gets them one at a time, the next one once it does nothing else, so each has an answer
  of its own. Until then they wait on the grid, not in its conversation: the activity (**I**) lists them with those it is at.
  So does an answer the agent waits for, while it is at something else.
- **An agent you stopped** isn't started again by a task or an answer that waited for it. Whoever gave such a task is told; an
  answer is there for it when you have it work again.
- **Take a task back:** in the activity (**I**), after a question. An agent that hasn't started on it never sees it. One at
  work on it is told at its next step that nobody waits for the answer. It isn't stopped, so its other work goes on, and
  what it changed stays. Whoever gave the task is told too. There is no undo.

## The activity

Press **I**. **Tasks** lists what was given, to whom, and how it ended. **Everything** has each thing that went between agents, and who deleted a note.

Titles and lines are in plain words, without Markdown's signs. Press a task, and you read all of it and of its answer, as
the agents wrote them, signs included. In a conversation each of them is [one line until you open it](cards.md#what-other-agents-say).

![The activity beside the grid: tasks, each with who gave it to whom.](media/activity.webp)

## How it uses Pi

- **From Pi:** the way words reach a session, and its run: what waits, what is read next, and when a run is over.
- **Kurowire adds:** uplinks, tasks and their answers, one task at a time for each agent, and answers that still arrive
  after a restart. It switches off Pi's own messages between sessions for agents on a grid.
- **Without Kurowire:** Pi's agents can write to each other with Pi's own agent-to-agent tools. There are no uplinks and no
  tasks there.
