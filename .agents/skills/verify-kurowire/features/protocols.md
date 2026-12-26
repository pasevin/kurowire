# Protocols, roles and the library

A protocol is a saved crew to start again; a role is a brief to spawn with. Both are in the library, for every grid. What comes with Kurowire are examples: "Operator" has no brief, as it is an ability.

## Sub-features

- `protocol-save` what is on the sector, or selected.
- `protocol-run` put it on a grid or a new sector.
- `protocol-delete` those of one's own.
- `role-save` a role with its brief.
- `library` its own page.

## How to get to it (user POV)

- `protocols` (`B`), the dock's Protocols button, the start page, the New sector dialog.
- "Save “…” to the library" in the Spawn dialog.
- "Kurowire library" in Pi's sidebar.
- Agents: `protocols`, `run_protocol`, `save_protocol`.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **Save, run, delete.** Run `verify prove "saves the sector as a protocol, puts it on again, and deletes it"`. Run `verify prove "puts a protocol on, saves the grid as one, and undoes a removal"`. The same crew twice, uplinks too.
- **Laid out.** Run `verify prove "is laid out with no card on another, each cell as one"`. Run `verify prove "stands a large crew on both sides of its operator, what nothing joins below"`. Run `verify prove "gathers a crew around its operator, never on top of anything, the first ones beside it"`. Nothing overlaps.
- **What comes with it.** Run `verify prove "leaves an operator's work to its brief: the role by that name has none, and the ability is told as one"`. Run `verify prove "has protocols that each put the parts together in another way, with no card on another"`. Run `verify prove "puts every protocol it comes with on one grid, whole, with names nobody has twice"`. No agent is told how to work by Kurowire.
- **As described.** Run `verify prove "lets an operator said to be in a cell lead it, and says what a cell is for and reads"`. Run `verify prove "takes a role's own brief, whatever case a name is in, and keeps what each runs on"`. Run `verify prove "refuses a name used twice, and one nobody has"`. The plan's words are what is made.
- **From the list of them.** Run `verify prove "saves the sector as a protocol from the list of them, and moves an agent, going after it"`. The save dialog opens.
- **Drawn.** Run `verify prove "draws a protocol's uplink to one of a cell as one to the cell"`. The line is there.
- **Its model gone.** Run `verify prove "put a crew on whose model is gone since: on the project's own"`. The crew is there, on another model.
- **Roles and the library.** Run `verify prove "keeps a role of one's own for every grid, and deletes it on the library's page"`. Run `verify prove "opens the library, and lists what comes with it"`. Saving a role again changes it; the built-in ones have no Delete.

## Gotchas

- A protocol keeps no conversations and no uncommitted work, only who and how.
