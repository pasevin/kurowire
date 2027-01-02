---
title: Cards and faces
description: "What a card shows, Kuro's seven faces, opening the files an agent names, its plan, collapsed cards, and crews folded behind an operator."
---

A card is one agent: its name and role, the mark of who makes its model, its state, its conversation, and a field to write in.

![Four agents from afar. An operator waits for two of them, one of these for the fourth, and the lines between them are lit.](media/build.webp)

## Kuro, the face

**Kuro** is the face of every agent, and it shows how that one is doing:

<img src="kuro.svg" width="100%" alt="Kuro's seven faces. Eyes open: ready. Looking down: at work. Looking aside: waiting for another agent. Eyes wide and amber: needs you. Smiling, in green: has an answer you haven't seen. Eyes closed: done, or stopped. Crosses in red: failed.">

One that needs you hops until you come. Point at the card of one that sleeps, and it opens its eyes. Beside an agent's name
is the mark of who makes its model, such as Anthropic, OpenAI or Google.

Every card has the end of what was said, to be read on the grid, with the files and steps in it to open.

- **An agent that does nothing takes nothing:** Pi ends its process a few minutes after it is through, and looking at its card
  starts none, however many are on the grid. It wakes as you go to its field, or press **Show what was said before** above
  its last words, and is there within a second or so.
- **At work**, what it says and does comes to its card once a second, and what it is at just now stands below. What you sent
  it meanwhile is there too, until it has read it. Press what it says to read along word by word.
- **Three at most** are open like that at once, one on a phone. Go to a fourth, and the one you left longest ago has its last
  words again. What you had begun to write in it stays.

What a card runs on and what it cost show in its composer's last row while you point at the card or write in it. Point at
the number on an operator's card to see whom a press would fold away: their cards and uplinks light up.

## What it means to do, step by step

![A builder's card with its plan open: two of five steps are ticked, and the third is under way.](media/plan.webp)

An agent with work of several steps says its plan as it begins, and ticks the steps as it gets on. You see it under the head
of its card: a line with the step it is at, a bar in as many parts as there are steps, and how many are done. Press it for
all of them; press again for the line. Each card stays as you left it, on your device.

- **It says what the agent said, and no more.** The step it is at is marked, and nothing in it moves: that the agent works,
  the card says at its head. If it stops before the end, or begins something else, the plan turns grey, and after a minute
  says how long ago it was.
- **"Answered"** instead of "Done" stands on a card whose agent answered while its plan isn't through.
- **Done, it goes** a few seconds after the agent is through. For small things there is no plan, and nothing in its place.
- **Elsewhere it is shorter:** from afar the steps around the one it is at, five at most, and where there is room the last its
  agent said below them; a bar on a collapsed card, in an agent's row in a [cell](cells.md), and on the card of its
  [sector](sectors.md). Point at the row or at the bar for the steps.

The plan is the agent's. To have it do something else, tell it so.

## Collapsed cards

A card you don't need to read can show the job instead of the conversation: how the agent does in one word, what it was
asked for with the tools it uses for it, what it cost and how long it takes, as it happens. Nothing it
says is on it; what runs right now is where you point at that word. An operator's card also counts the agents it leads: a
press on the number folds them away behind it, and shows them again. The button on a card's head collapses it, **C** every
card selected. **⇧C**, the button by the zoom, or **Settings → Look → Collapse every agent**
make it how all agents start, those here now and every new one; any card still opens by itself. A double click opens the
conversation large without opening the card. It is yours alone, kept on your device. Zoomed out, every card shows the same
in letters that can still be read, as long as there is room for it.

## What other agents say

A message from another agent, a task it was given and an answer that comes back stand in one line each: who it is from, whether
it is a task or an answer, how it begins and when it came. Press the line, or press Enter on it, and all of it opens below, with
its headings, lists and links. Press it again to close it. The line stays where it is, so you don't lose your place.

- **You can read every letter the agent read.** A link says where it leads, and a picture is its address and isn't fetched. Where
  headings and lists would hide something, such as a tag, a comment or a definition, that part stands as it was written. Signs
  nobody can see stand there by their code: ⟨U+200B⟩.
- **Several answers that come back together** are one line, with the title of each task.
- **A long one** of an agent at rest takes a moment: more than 1,500 letters aren't kept on the grid, so the agent's own
  conversation comes first. That asks no model anything.
- **What you write, what the agent answers and what it asks you** stay as they were. So do the prompts of daemons, and messages
  with pictures.

That is so wherever you read an agent on the grid, also in one you opened large. In its session in Pi, each message is there as Pi draws it.

## Open what an agent names

![A Markdown file open over the grid, drawn as Pi draws it, with a cross to close it.](media/file.webp)

Press a path in an agent's answer, and the file opens over the grid, as large as there is room: text, code, Markdown. A
folder opens as a folder, and you can go on from there to a file in it. A picture fills the window. If there is no such
file, it says so where you pressed.

- **The line above an answer**, such as "Edited a file · 2 steps", opens what the agent did, step by step, with each change it
  made. Press a line number there, and the file opens at that line.
- **A terminal** an agent opened opens the same way.
- **What a question says to look at first** opens there too.

Escape, the cross or a press beside it closes it, and the grid is as you left it: the same view, the same cards selected, and
what you had begun to write. In a terminal, Escape goes to the program that runs there: close that one by its cross. It works
wherever you read an agent on the grid, also in a [cell](cells.md). In an agent you opened large, the file opens beside its conversation.

A line named with a path, such as `docs/plan.md:12`, isn't gone to: the file opens at its top, as it does in Pi.

## What is kept of a conversation

To show what an agent said last without starting it, Kurowire keeps a copy of the end of its conversation:

- **What:** the last things that were asked and said, at most 8,000 letters in 40 rows for each agent, and which tools it used
  how often. What it read, what a command printed and what it thought aren't in it.
- **Where:** in your own Pi, with the rest of the grid. It is sent nowhere. Only who may read the session in Pi gets it.
- **How long:** until the agent's next answer, whose end takes its place. It goes with the session as that is deleted, and
  within ten minutes after the agent was taken off the grid.

Your browser also remembers what each agent was last asked for, in one line, and how its last answer begins, at most 1,200 letters,
with its tools, its time and what it cost. A card seen from afar has that at once. It stays in that browser until you clear its
data.

## How it uses Pi

- **From Pi:** the conversation on a card, the field below it and the large view: they are the ones of a session in Pi. So is
  everything that opens from a conversation: files, folders, pictures, steps and terminals. And its parser for Markdown, which
  takes an answer apart for the short view from afar.
- **Kurowire adds:** the window over the grid in which those open, the face, the plan, the state in a word, that short view, and
  folding. And the line for what another agent says, made of the parts of Pi's own line for a thought: Pi draws each message
  itself, so Kurowire puts the line into its place.
- **Without Kurowire:** each session opens in Pi as always, with files beside its conversation.
