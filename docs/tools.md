---
title: What agents can do
description: "Every tool an agent has on a grid: what it does, who may use it, and how it is called."
---

An agent on a grid is told at each request who it is, where it works, whom it reaches and what the tools do. How to work is
left to its role and you, also by what you write for all of them in the settings. That comes in pieces, and only one that
changed is sent again. What each sector last
reported isn't told: an operator looks it up with `roster`.

An agent sees only the tools it may use. The server checks each call again.

## How they are called

Four of them for every agent, and two more for operators, are there by themselves: `assign_task`, `message_agent`, `ask_person`,
`report_status`, `spawn_agent` and `open_sector`. All others are called in a script, in Pi's code mode. There each has the
namespace before its name, for example `tools.pasevin__kurowire__grid__overview()`.

Agents, cells, notes and sectors are called by their names. Tasks, protocols and daemons have an id, which a tool answers.

## Every agent

| Tool | What it does |
| --- | --- |
| `assign_task` | Gives work to one or more agents or cells it reaches. The final answers come back by themselves; with `gather: true`, all of them together. Up to 50 at once. Called directly. |
| `message_agent` | Tells an agent, or everyone in a cell, something now. No answer comes of it. Called directly. |
| `ask_person` | Asks you for a decision, as a form with one to six questions. Called directly. See [Questions](questions.md). |
| `withdraw_question` | Takes back a question that is still open, and tells you why. |
| `report_status` | One short line on how the work in its sector stands: `working`, `blocked`, `review` or `done`. With work of several steps, its plan too: `steps` once, then only `done`, how many of them are; the line and the state can be left out then. `steps` anew is another plan, and an empty list none. Steps that aren't a plan are counted with `done` and `of`. The sector shows either as a bar. A guess (`progress`) draws none. Called directly. See [its plan on the card](cards.md#what-it-means-to-do-step-by-step). |
| `background` | Says more of something it left running: a better name, how far it is, how it ended. With `wake: true` it is told when that ends. See [What runs in the background](background.md). |

## Operators

An operator has these too.

### Agents

| Tool | What it does |
| --- | --- |
| `spawn_agent` | Spawns an agent with an uplink to itself: name, role, sector, cell, model, effort, place, and a first task if it has one. Called directly. |
| `change_agent` | Changes an agent's name, role, cell, model, effort, or whether it is an operator. |
| `move_agent` | Moves an agent to another sector. It works in that sector's folder from its next step. |
| `dismiss` | Takes agents off the grid and archives their sessions. Refused while one has work under way that isn't the operator's to end. |
| `bring_back` | Brings back agents it dismissed itself, as they were. |
| `stop` | Ends the run of agents it spawned, or that are on work it gave. Never what you asked for. |

Where you keep adding agents to yourself, `spawn_agent`, `run_protocol`, `protocols` and `bring_back` aren't there.

### See and take back

| Tool | What it does |
| --- | --- |
| `roster` | Every agent it reaches, and every sector with what was last reported there. |
| `check` | What one agent does now, whom it waits for, its newest answer, its model and effort. |
| `overview` | Every uplink, cell, note and daemon on the grid, with how its last turn ended, and whom it can bring back. |
| `tasks` | The tasks on the grid, anyone's, newest first, with their answers. With an id: that one whole. |
| `take_back` | Takes back a task it gave, before it is answered. |

### Uplinks and cells

| Tool | What it does |
| --- | --- |
| `add_uplink` | Joins two of agent, cell and note. One you cut stays cut. |
| `cut_uplink` | Cuts an uplink. |
| `make_cell` | Makes a cell, with a goal, notes and members. |
| `change_cell` | Changes a cell's name, goal, colour or who leads it. |
| `dissolve_cell` | Dissolves a cell. Its agents stay, each on its own card. |

### Notes

| Tool | What it does |
| --- | --- |
| `add_note` | Makes a Markdown note on the grid, in a group if it says one, tinted if it says so. |
| `show_note` | Puts a document, a board or a widget of the project on the grid. |
| `change_note` | Changes a note, or a group: its name, its tint, its sector, or whether linked agents or the whole grid see it. Making one global is yours. |
| `group_notes` | Puts notes on one card, in a new group or one there is, or in another order. Its answer says who sees more or less by it. |
| `ungroup_notes` | Takes notes out of their group, or a whole group apart. |
| `take_off_note` | Takes a note, or a group with all in it, off the grid. The documents stay. |
| `delete_note` | Deletes a note with its document, for good, when you ask for that. Where others would lose it too, it asks you first. |

### Sectors

| Tool | What it does |
| --- | --- |
| `open_sector` | Opens a sector, with a worktree or in the project's folder. Called directly. |
| `change_sector` | Changes a sector's name or colour. Branch and folder keep theirs. |
| `inspect` | How sectors stand in git: commits ahead and behind, uncommitted files, lines, and what would conflict. |
| `commit` | Commits what is uncommitted in a sector. |
| `merge_sector` | Merges a sector into the project's branch. Only there where you allow operators to merge. Never pushes. |
| `close_sector` | Closes a sector. Refused while work isn't merged, unless it is told to discard it; then git keeps it under a ref. |

### Arrange

| Tool | What it does |
| --- | --- |
| `layout` | Where everything in a sector stands, and what lies over what. |
| `place` | Moves and sizes cards, by numbers or beside another one. |
| `line_up` | Puts several in a row, a column or a grid. |
| `tidy` | Lays a whole sector out anew. |
| `views` | What the people see who have the grid open now. |
| `show` | Moves your view to something, if you wait for it in its own card. Otherwise it offers to. |

### Protocols, roles and daemons

| Tool | What it does |
| --- | --- |
| `protocols` | Lists the saved protocols. |
| `run_protocol` | Puts one on the grid, in a sector. |
| `save_protocol` | Saves a crew as a protocol, if you ask for it. |
| `roles` | Lists the roles, or one of them whole. |
| `save_role` | Makes or changes a role, if you ask for it. |
| `delete_role` | Deletes a role, if you ask for it. You can put it back for a while. |
| `start_daemon` | Starts a daemon for an agent or for itself. With `look`, a command that runs first: the agent is asked only if it says something. You have to allow the command. |
| `change_daemon` | Changes or pauses a daemon, or has it go now and answers what came of it. Another command, or another agent for it, waits for your **Allow** again. |
| `end_daemon` | Ends a daemon. |

Every agent can write a note it sees to a file: it reads the document and writes the file in one script, and the text doesn't
go through the model.

## Any agent, on a grid or not

An agent of a project, on no grid, can start one if it may make sessions there.

| Tool | What it does |
| --- | --- |
| `make` | Makes an empty grid in a project. Not in a session. |
| `begin` | Starts an empty grid with a protocol, or with a crew the agent describes. |
| `rename` | Gives agents on a grid other names and roles, if you ask for it. |

## What an agent is told

An operator chooses the model and the effort of who it spawns, for example `model: "haiku 5.5", effort: "low"`, and may change
both later. Agents that aren't operators spawn nobody.

You can read the text itself in **Settings → [System prompt](settings.md#system-prompt)**.

## How it uses Pi

- **From Pi:** how tools and pieces of the system prompt reach a session, code mode, and the document tools for notes.
- **Kurowire adds:** the tools above. An agent's own agent-to-agent messaging is switched off while it is on the grid.
- **Without Kurowire:** Pi's own tools stay: files, shell, subagents, and messages between sessions.
