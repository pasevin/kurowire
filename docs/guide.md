# The Kurowire guide

Everything on the grid and what it does. New here? Start with the [README](../README.md).

The grid has no edges and no order of its own. Where something stands is up to you, and it stays there. Zoom out and every
card says in large letters how it does. Zoom in and it is a conversation again.

## Start

In a project: **New → Kurowire grid**. There are three ways in, and you can mix them:

- **Write to an operator**, an agent that can spawn others. Ask it to do something by itself, or put a crew together with
  it ("add someone for security, on a small model").
- **Start from a protocol.** Eight come with Kurowire as examples. Change anything once it is on the grid.
- **Spawn agents yourself** and connect them by hand.

Save an arrangement you want to use again as a protocol, or ask the operator to. Every grid offers it from then on.

## Use what helps

Everything below is a tool. None of it is required, and none of it is the way to work. One agent with a daemon is a fine
grid, and so are thirty agents in six worktrees.

How an agent behaves comes from its **role and brief**, and from what you ask of it. Kurowire tells each agent who it is,
whom it reaches and what the tools do. It doesn't tell it what to do with them. Eight roles come with it, such as Builder
or Reviewer: take one, change its brief, or write your own.

**Operator** is an ability, not a role: such an agent can spawn others and arrange the grid. Give it a role to say what it
should do with that. **Lead** is one for an agent that hands out work and brings the answers together. **Judge** in "Two
attempts" compares two results, and **Watch** in "Night watch" spawns nobody unless something broke and you say so.

Any Pi session with Editor in the project can start one too: "Start a Kurowire grid from build-review and have it do …".

## The words

| Word | What it is |
| --- | --- |
| **Grid** | The surface your agents are on. It has no edges, and a project can have several. |
| **Agent** | A card with a session of its own. Its role and brief say how it behaves. |
| **Operator** | An agent that can spawn others and arrange the grid: add uplinks, make cells, open and close sectors, and merge them if you let it. It reaches every agent. What it does with that is up to its role. Its card is teal, in neon magenta. |
| **Uplink** | Lets two agents, in any sectors, give each other tasks and messages. Without one they have no contact, unless they are in one cell or one is an operator. |
| **Task** | Work one agent gives another. The final answer goes back by itself; several can come back together. |
| **Sector** | Another grid in the same project. It can have a **git worktree**, a branch in a folder beside the project, so agents there change nothing of yours until you merge. Or it shares the project's folder. |
| **Core** | The sector that is the project itself. |
| **Merge** | A sector's branch goes into the project's current branch, on this machine: by you, or by an operator you let. |
| **Cell** | A group of agents in one card. They all reach each other and whoever leads them, and can be given a task as one. Nobody in one spawns agents. |
| **Note** | The project's memory: context, a roadmap, tasks, ideas, decisions. A Markdown document that you and your agents write in, for as long as the project runs. It is visible to linked agents, to the whole grid or to every project. |
| **Protocol** | A saved arrangement: agents with their roles, briefs and models, cells, notes and uplinks. Every grid offers it. Eight come with Kurowire as examples. |
| **Daemon** | A prompt sent to an agent by the clock, while Pi runs. |
| **Freeze** | Holds everything the agents send each other. The **kill switch** ends their runs. |

## Guardrails

Agents can take work as far as a merged branch or a pull request. What they may do without you is set for each grid, in the
dock's **…** menu under **Grid settings**:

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

## The grid

- **Uplink:** drag from a dot on a card's edge to another card. Let go over empty space to spawn an agent, uplinked.
- **Move:** drag a card's head. It aligns with its neighbours; hold Alt to move freely. Drop it on a sector to move the
  agent there, or on a cell to join it.
- **Select:** drag over empty space, or Shift-click. **Look around:** scroll, hold Space and drag, or use the hand.
  Ctrl/⌘ and scroll, or pinch, to zoom.
- **Read an uplink:** a line that moves is work under way (in neon it pulses too), from who gave it to who does it. Click
  any uplink for what went over it, or to cut it.

| Keys | |
| --- | --- |
| A, N, T, B | Spawn agent; add note; new sector; protocols |
| Enter, F, Esc | Write to the selected agent; open it large; close or clear |
| . | Next agent that needs you |
| / | Find an agent |
| [ ] | Previous and next sector |
| I | Activity |
| L, ⌘G, ⇧⌘G | Uplink the selection; make it a cell; dissolve |
| ⇧T, ⇧1, ⇧2, 0 | Tidy up; fit the sector; fit the selection; 100% |
| C, ⇧C | Collapse or open what is selected, or every agent |
| ⇧N | Neon theme on or off |
| ⌘Z, ⇧⌘Z | Undo, redo |

Every key can be changed in Pi's own settings, and every command is in ⌘K under "Kurowire".
While you write in a card or a note, the keys are that field's: Undo and Select all too.

**Kuro** is the face of every agent, and it shows how that one is doing:

<img src="kuro.svg" width="100%" alt="Kuro's seven faces. Eyes open: ready. Looking down: at work. Looking aside: waiting for another agent. Eyes wide and amber: needs you. Smiling, in green: has an answer you haven't seen. Eyes closed: done, or stopped. Crosses in red: failed.">

One that needs you hops until you come. Point at the card of one that sleeps, and it opens its eyes. Beside an agent's name
is the mark of who makes its model, such as Anthropic, OpenAI or Google.

What a card runs on and what it cost show in its composer's last row while you point at the card or write in it. Point at
the number on an operator's card to see whom a press would fold away: their cards and uplinks light up.

## Cells

A cell is one card for a group of agents: a row for each, with its face, whose model it is, what it was asked for, how it
does and for how long. The line through the rows sparks when two of them talk. At the foot: what all of it cost, how long the
work took, and the notes it reads.

- **Make one:** right-click the grid, **New cell…**. Say what it is for, who leads it, which roles to spawn in it and which
  notes it reads, or leave any of that out. Or select agents and press ⌘G; an operator among them leads it.
- **Give it a task:** press Enter with it selected. One of the agents answers for all. They can talk it over or split it
  among them, and don't have to. **Tell everyone** sends the same words to each.
- **Read one of them:** press its row. Its conversation opens beside the rows; press again, or C, to close it.
- **In and out:** drop a card on a cell to join it, drag a row out to leave. Drop a note on it and all of it reads and edits
  that note; drop an operator on it and that one leads it.
- **Who leads it** reaches every agent in it, and each of them reaches who leads. An operator can make a cell, give it a
  goal, notes and tasks, and spawn agents into it. Nobody in a cell spawns agents, in it or outside.

## Notes

A note is a Markdown document of the project. You write in it on the grid, and agents read and edit it with Pi's own document
tools, all at the same time. The tag beside its name says which agents are told that it exists:

| Visible to | Which agents | For example |
| --- | --- | --- |
| **Global** | Every agent on every grid, in any project. They read it, you edit it | A house style, your accounts and servers, how you like to work |
| **Grid** | Every agent on this grid, in all its sectors | A roadmap, tasks, decisions |
| **Linked** | Agents with an uplink to it, or whose cell has one, and operators | A draft, the notes of one investigation |

- **Change it:** press the tag, or right-click the note. Agents are told from their next step. A new note is for the whole
  grid, one you make from a cell's menu for that cell.
- **A global note** lives in Pi's own Global place, so it also stands at the top of Pi's sidebar. Another grid can show it:
  **N** lists the global notes that aren't there yet. Agents see them whether or not a grid shows them.
- **Back to one grid:** its document moves back into this project. If grids of other projects show it, Kurowire asks first,
  because they lose it.
- **Who may choose:** making a note global is for a person who may put things in Pi's Global place. An operator can choose
  between Grid and Linked.
- **Who may edit:** every agent that sees a note can edit it, but not a global one. What stands there holds in every project,
  so it is yours to change. **⋯ → Grid settings → Agents may edit global notes** lets the agents of that one grid do it
  too. Everybody else's edits are refused, those of sessions on no grid as well.
- An uplink to a note that everyone sees changes nothing about who sees it. It tells that agent that the note is meant for it.

An agent is told a note's name, not its text: it opens what it needs. To keep a global note out of one project, use **Hide**
in that project's Settings in Pi.

## Collapsed cards

A card you don't need to read can show the job instead of the conversation: how the agent does in one word, what it was
asked for with the tools it uses for it, what it cost and how long it takes, as it happens. Nothing it
says is on it; what runs right now is where you point at that word. An operator's card also counts the agents it leads: a
press on the number folds them away behind it, and shows them again. The button on a card's head collapses it, **C** every
card selected. **⇧C**, the button by the zoom, or **Grid settings → Collapse every agent**
make it how all agents start, those here now and every new one; any card still opens by itself. A double click opens the
conversation large without opening the card. It is yours alone, kept on your device. Zoomed out, every card shows the same
in letters that can still be read.

## In Pi's sidebar

A grid is a folder there. Its chevron opens its sectors, each with its cells and agents (operators first, in colour), and
its notes. A press on an agent, a cell or a sector shows it on the grid; an agent's menu has **Open its session**. The
**+** on a sector's or a cell's line puts a new agent in it, one nobody is in too. The project's own list keeps to its
grids and to sessions on no grid. A folded grid shows how many agents are on it, and a mark when one works, failed or
answered something you haven't seen. The rows are Pi's own, menu and all; a pinned agent moves to Pinned, as anywhere in
Pi, and opens its session there.

## The neon theme

Off by default: the grid follows Pi's own light or dark theme. **⇧N**, or **⋯ → Neon theme on**, gives it a dark grid
with uplinks that glow. It is yours alone, on this device, and covers the grid and its dialogs, not the rest of Pi.

## Sectors and git worktrees

If you know `git worktree add`, you know most of it: a second checkout of the same repository, in its own folder, on its own
branch, made and cleaned up for you, with a grid of agents on it. You choose it when you open a sector. The other choice is
**The project's folder**: a grid of its own, and no worktree.

| Without a worktree | With one |
| --- | --- |
| Two agents change one file and undo each other's work | Each sector has its own copy of every file |
| A branch switch pulls the ground from under a running agent | Your checkout stays where it is; every branch is checked out at once |
| An experiment leaves your folder half changed | Close the sector, and nothing happened |
| You review a mix of several agents' changes | One branch and one diff for each sector |

**Some uses:** several features at once, a risky refactor or upgrade, a fix while a feature is under way, two attempts at one
problem to compare, a pull request to look at, tests or a dev server on one version while you change another. Much works
without one: research, writing and planning, or one agent's small change. A cell is something else: it says who can talk to
whom, a sector on which files they work.

- A sector's folder is beside the project, in `.kurowire/<project>/<branch>`. What git ignores (dependencies, `.env`) is
  copied there so it runs at once; build outputs are not. **Agents there can read what is in `.env`.**
- A merge is refused, changing nothing, while either side has uncommitted work or it would conflict.
- Closing a sector deletes its folder and branch and archives its agents. Work that wasn't merged is kept in git under
  `refs/kurowire/closed/…`; `git branch rescued <that ref>` brings it back.
- Operators may open and close sectors. Merging is yours, unless you allow it in **⋯ → Grid settings**.

## Limits

- There is no limit on agents. Each one that works uses your model quota, so the settings have an optional limit on
  messages an hour.
- Agents in the same sector share its folder. Uplinks limit who talks to whom, not which files an agent can open.
- Sectors need git and macOS or Linux on the project's machine.

## For agents

An agent on a grid is told at each request who it is, where it works, whom it reaches and what the tools do. How to work is
left to its role, its brief and you. It has `assign_task`,
`message_agent` and `report_status`, the first two to a cell's name too; an operator also `spawn_agent` and `open_sector`,
and in scripts the rest under `pasevin__kurowire__grid`, `make_cell`, `add_note` and `change_note` among them. An operator chooses the model and the effort of who it spawns (`model: "haiku 5.5", effort:
"low"`) and may change both later. Agents that aren't operators spawn nobody. Its session's own agent-to-agent messaging is switched off while it is on the grid.

## How it is built

A file is about one thing, and says in its first lines which.

- **What a grid is**: `contract.ts` and `shapes.ts`, with its rules in `board.ts` and `board/`, all of it pure.
- **On the server**: `server.ts` and `server/` answer each call. `ops/` does it, `git.ts` for sectors on git. `engine.ts` and
  `deliver.ts` bring answers back and send daemons. `store.ts` keeps it.
- **For the agents**: `briefing.ts` is what they are told, `worker.ts` and `tools/` are their tools. `lock.ts` guards global
  notes.
- **The grid on the page**: `grid-view.tsx` and `grid/`. On it stand `cards/` and `cells/`, each in short in `glance/`, with
  Kuro's face from `kuro.ts`. `links/` are the uplinks. `routing/` and `geometry.ts` find their way around the cards.
- **Around it**: `rail/` for the sectors, `controls/`, `dialogs/`, and `sidebar/` for the folders in Pi's sidebar. `stores/`
  has what moves without rendering.
- **Its look**: a stylesheet beside each part, with that part's neon theme at its end. The theme's colours are in
  `neon.module.css`.
- **Beside the plugin**: `test/`, `.agents/skills/verify-kurowire/` to drive the real page, and `site/` for the website
  (`fly deploy` in that folder).

How to run and check changes is in the [README](../README.md#work-on-it).
