# What agents can do on the grid

Agents work the grid by tools: every agent reaches its own, operators build and run crews, and an agent outside a grid can start one.

## Sub-features

- `tool-shared` `assign_task`, `message_agent`, `report_status`.
- `tool-crew` `spawn_agent`, `change_agent`, `move_agent`, `dismiss`, `make_cell`, `change_cell`.
- `tool-grid` `roster`, `check`, `add_uplink`, `cut_uplink`, `add_note`, `change_note`, `take_back`.
- `tool-sector` `open_sector`, `inspect`, `commit`, `merge_sector`, `close_sector`.
- `tool-again` `protocols`, `run_protocol`, `save_protocol`, `start_daemon`, `end_daemon`.
- `tool-outside` `make`, `begin`, `rename`.

## How to get to it (user POV)

- Ask an operator on the grid, in its card.
- Ask any agent of the project to start a grid.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.
- Scripted models call the tools as real ones would; what a real model makes of their descriptions isn't proven here.

- **Who is there.** Run `verify prove "say who is there: roster, check"`. Names, what each does, what it said last.
- **Spawn.** Run `verify prove "spawns with a task whose answer comes back, linked to it"`. Run `verify prove "chooses the model and the effort of who it spawns, and changes them"`. The card runs on that model.
- **Who sees a note.** Run `verify prove "say who sees a note: add_note, change_note; what is global is the person's"`. The scope on the grid, and the refusals' words.
- **Uplinks and notes.** Run `verify prove "join and part agents and notes: add_uplink, cut_uplink, add_note; what a person cut stays cut"`. A person's cut wins.
- **Agents.** Run `verify prove "change, move and dismiss agents: change_agent, move_agent, dismiss"`. As asked, and its session with it.
- **Cells.** Run `verify prove "group agents: make_cell of those there are, change_cell, and out again"`. One card for them.
- **Words.** Run `verify prove "tell others: message_agent to one, and to all of a cell"`. Each conversation has them.
- **Protocols.** Run `verify prove "run and list protocols: protocols, run_protocol, all uplinked to it"`. Run `verify prove "keeps a crew as a protocol when asked, once by each name"`. The library has one by that name.
- **Daemons.** Run `verify prove "keep the clock: start_daemon for itself and another, end_daemon"`. Stored, then gone.
- **Take back.** Run `verify prove "take a task back before its answer: take_back"`. The task is over.
- **Sectors.** Run `verify prove "work on sectors: inspect, commit, close_sector with its recovery, merge_sector where allowed"`. Run `verify prove "opens a sector, spawns on it, has it report, and may merge and close it when allowed"`. Run `verify prove "refuse a merge that would conflict, both sides as they were"`. Run `verify prove "open a sector as asked, and leave nothing where one can't be"`. Checked in git itself.
- **More of it.** Run `verify prove "see what another said last and whom it waits on, spawn with a task nobody titled, and keep a few as a protocol"`. Run `verify prove "rename: nobody by that name, and who there is"`. The answer names who there is.
- **Off the grid.** Run `verify prove "are told so when a person takes them off the grid while they work"`. The tool is refused.
- **Not an operator.** Run `verify prove "an agent that is no operator has none of its tools, and one taken off the grid none at all"`. They aren't in its list.
- **From outside.** Run `verify prove "makes a grid of its own and starts a crew it describes: make, begin"`. Run `verify prove "is started by an agent only where it may make sessions itself"`. Run `verify prove "is started by an agent with a crew it describes, each on the model it says"`. The grid is there, its operator told.

## Gotchas

- Use one script for each agent: changing a model's script in the middle of a test can skip an answer.
- A refusal comes back as `{ refused }`, not as an error.
