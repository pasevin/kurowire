# Kurowire

**Run a crew of agents on one grid.** Each card is a live Pi session. Uplinks let agents give each other tasks, sectors
give each line of work its own git branch and folder, and every answer finds its way back to whoever asked.

## Start

In a project: **New → Kurowire grid**, and say what you want done. An operator takes the goal, spawns the agents it needs
and brings the results together. You don't spawn anyone yourself, though you can: shape the crew with the operator ("add
someone for security, on a small model"), step into any agent, or start from one of four protocols. When a crew has done
well, ask the operator to save it, and every grid offers it from then on.

Any Pi session with Editor in the project can start one too: "Start a Kurowire grid from build-review and have it do …".

## The words

| Word | What it is |
| --- | --- |
| **Grid** | The endless surface your agents are on. |
| **Agent** | A card with a session of its own, a role and a brief. |
| **Operator** | An agent that runs the others: it spawns them, adds uplinks, makes cells, opens and closes sectors, and merges them if you let it. It reaches every agent. Its card is teal, in neon magenta. |
| **Uplink** | Lets two agents, in any sectors, give each other tasks and messages. No uplink, no contact. |
| **Task** | Work one agent gives another. The final answer goes back by itself; several can come back together. |
| **Sector** | A **git worktree** with a grid of its own: a branch in a folder beside the project, so its agents change nothing of yours until you merge. |
| **Core** | The sector that is the project itself. |
| **Merge** | A sector's branch goes into the project's current branch, on this machine: by you, or by an operator you let. |
| **Cell** | Agents who work as one on a common goal, in one card. They reach each other and whoever leads them; nobody in one spawns agents. |
| **Note** | A Markdown document of the project that you and the uplinked agents write in. |
| **Protocol** | A crew saved with its roles, briefs, models, cells, notes and uplinks, offered on every grid. You save one, or an operator does when you ask. |
| **Daemon** | A prompt sent to an agent by the clock, while Pi runs. |
| **Freeze** | Holds everything the agents send each other. The **kill switch** ends their runs. |

## Guardrails

Agents can take work from a goal to a merged branch or a pull request. How far they go without you is set for each grid,
in the dock's **…** menu under **Grid settings**:

| Guardrail | From the start |
| --- | --- |
| Operators may spawn agents | On |
| Most agents on the grid | No limit |
| Operators may merge sectors | Off: they tell you when one is ready |
| Agents may push, and open pull requests | Off: they are told to leave it to you |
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

What a card runs on and what it cost show in its composer's last row while you point at the card or write in it. Point at
the number on an operator's card to see whom a press would fold away: their cards and uplinks light up.

## Cells

A cell is one card for agents who work as one: a row for each, with whose model it is, what it was asked for, how it does
and for how long. The line through the rows sparks when two of them talk. At the foot: what all of it cost, how long the
work took, and the notes it reads.

- **Make one:** right-click the grid, **New cell…**: what it is for, who leads it, which roles to spawn in it and which
  notes it reads. Or select agents and press ⌘G; an operator among them leads it.
- **Give it a task:** press Enter with it selected. One of the agents answers for all; they talk it over or split it among
  them as suits the work, and don't where it doesn't. **Tell everyone** sends the same words to each.
- **Read one of them:** press its row. Its conversation opens beside the rows; press again, or C, to close it.
- **In and out:** drop a card on a cell to join it, drag a row out to leave. Drop a note on it and all of it reads and edits
  that note; drop an operator on it and that one leads it.
- **Who leads it** reaches every agent in it, and each of them reaches who leads. An operator can make a cell, give it a
  goal, notes and tasks, and spawn agents into it. Nobody in a cell spawns agents, in it or outside.

## Collapsed cards

A card you don't need to read can show the job instead of the conversation: whose model it is, how the agent does in one
word, what it was asked for with the tools it uses for it, what it cost and how long it takes, as it happens. Nothing it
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

## Sectors are git worktrees

If you know `git worktree add`, you know what a sector is: a second checkout of the same repository, in its own folder, on
its own branch, made and cleaned up for you, with a grid of agents on it.

| Without | With a sector |
| --- | --- |
| Two agents change one file and undo each other's work | Each sector has its own copy of every file |
| A branch switch pulls the ground from under a running agent | Your checkout stays where it is; every branch is checked out at once |
| An experiment leaves your folder half changed | Close the sector, and nothing happened |
| You review a mix of several agents' changes | One branch, one diff, one merge for each line of work |

**Good for** several features at once, a risky refactor or upgrade, a fix while a feature is under way, two attempts at one
problem to compare, tests or a dev server on one version while you change another. **Not needed for** research, writing and
planning, or a small change by one agent: work in Core, or open a sector on **The project's folder**, which has a grid of
its own and no worktree. A cell is something else: it says who works together, a sector on which files.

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

An agent on a grid is told at each request who it is, where it works and whom it reaches. It has `assign_task`,
`message_agent` and `report_status`, the first two to a cell's name too; an operator also `spawn_agent` and `open_sector`,
and in scripts the rest under `ghost__kurowire__grid`, `make_cell` and `change_cell` among them. An operator chooses the model and the effort of who it spawns (`model: "haiku 5.5", effort:
"low"`) and may change both later. Agents that aren't operators spawn nobody. Its session's own agent-to-agent messaging is switched off while it is on the grid.

## How it is built

`contract.ts` the kinds · `board.ts` the rules, pure · `git.ts` sectors on git · `ops.ts` what people and operators do ·
`engine.ts` answers brought back, daemons · `briefing.ts`, `worker.ts` what agents are told and their tools ·
`grid-view.tsx` the grid · `routing.ts`, `geometry.ts` lines, snapping, tidying · `stores.ts` what moves without
rendering · `collapsed.ts`, `glance.tsx`, `glimpses.ts` cards in a glance · `cells.tsx` cells · `folders.ts`, `sidebar.tsx` the folders in Pi's sidebar · `look.ts`, `neon.module.css` the neon theme · `site/` the website (kurowire.fly.dev: `fly deploy` in that folder).

While you write in a card or a note, the keys are that field's: Undo and Select all too.

`.agents/skills/verify-kurowire/verify` drives all of it, each run on a Pi and a repository of its own: `verify prove
cells` a feature, `verify prove all` everything, `verify coverage` which functions never ran, `verify upgrade` what older
versions stored, `verify webkit` the engine of Pi's Mac app. `verify doctor` says what is missing, here or on the map of
features. It is a skill: agents who work on Kurowire read `SKILL.md` beside it. `npm test` runs what needs no browser;
`test/perf.ts` measures a large grid. Node 26.15.1.
