# Kurowire verification map

This directory is the maintained source for verifying what people and agents do with Kurowire. Read the index before driving, then use the matching feature file as the recipe. `verify` stands for `.agents/skills/verify-kurowire/verify`, run from the repository.

## Baseline preconditions

- `verify doctor` is good: a browser, Pi Roam installed, and nothing missing on this map.
- Every run makes its own Pi, project, git repository, browser and copy of the plugin in the temporary folder. Ghost's Pi, his grids and his repositories are never touched.
- Models are scripted: no key, no cost, the same answers each time.

## Driving conventions

- `verify prove <feature>` runs a whole feature file; `verify prove "<test>"` the group of one bullet: tests of a group may go on from the ones before them.
- Mouse and keys go in as the browser gets them. A control under something else can't be pressed, and fails.
- For something no bullet covers: `verify launch`, `verify do …`, `verify stop` (see `SKILL.md`). Then add the test and its bullet.
- Prefer `data-kurowire-*` attributes, names and words over positions.

## Proof and skip reporting

- Each page test leaves its steps and the page's words (`.txt`) and a picture (`.png`), named after it, under the folder `verify` prints last.
- What a press did is read from the grid's own state or from git, not from the page alone.
- A test that didn't run is a failure, never a pass.
- Report what was skipped with the command and why. What can't be proven here is in `SKILL.md`.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior. It then uses exactly four H2 sections in this order.

1. `Sub-features` lists short IDs with one line for each behavior.
2. `How to get to it (user POV)` lists every user entry point, commands by their ID.
3. `Driving it with verify` starts with `Preconditions:` and uses labeled bullets that pair each user action with an exact command and observable result.
4. `Gotchas` lists traps that can waste or invalidate a verification run.

`verify doctor` holds the map to this: every test, command and agents' tool must be on it, and every test it names must exist.

## Features

- [Start a grid](./start.md) covers the goal, a protocol, a single agent, and what the start page promises.
- [Agents on the grid](./agents.md) covers spawning, editing, models, writing, moving, removing and undo.
- [Collapsed cards and folded crews](./collapse.md) covers collapsed cards, what they say, and crews folded behind an operator.
- [Uplinks and tasks](./uplinks.md) covers drawing, cutting, routing, tasks, answers and the activity.
- [Cells](./cells.md) covers making, editing, members, reading, one task for all, and undo.
- [Sectors (git worktrees)](./sectors.md) covers worktrees, moving, merging, conflicts and recovery.
- [Moving about the grid](./view.md) covers zoom, pan, find, tidy, who waits, and Pi's command menu.
- [Notes and other things](./notes.md) covers documents and other things on the grid.
- [Protocols, roles and the library](./protocols.md) covers saved crews, roles and the library.
- [Daemons](./daemons.md) covers prompts by the clock.
- [Guardrails, freeze and the kill switch](./guardrails.md) covers limits, freeze and the kill switch.
- [What agents can do on the grid](./tools.md) covers every tool agents have.
- [Grids in Pi's sidebar](./sidebar.md) covers grids as folders in Pi's sidebar, on a phone too.
- [Themes, faces, and who may only look](./looks.md) covers neon, Kuro, roles, viewers and two grids.
