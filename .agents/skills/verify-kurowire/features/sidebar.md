# Grids in Pi's sidebar

Each grid is a folder in Pi's sidebar, with its sectors, cells, agents and notes under it, and every agent is listed once.

## Sub-features

- `side-folder` a grid opens and closes.
- `side-go` a press shows it on the grid.
- `side-menu` session, rename, pin, archive.
- `side-add` agents and notes from their lines.
- `side-else` projects without a grid are left alone.

## How to get to it (user POV)

- The project in Pi's sidebar, the chevron at a grid.
- A row, its ⋯, the + at a sector, a cell or Notes.
- On a phone, the same behind the menu button.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **What is listed.** Run `verify prove "lists the grids and who is on none, not every agent"`. Run `verify prove "lists a sector with one agent, and a cell with none"`. Run `verify prove "leaves out what is archived"`. Run `verify prove "keeps each grid's agents apart"`. Run `verify prove "never lists its agents loose while the page loads"`. No agent twice.
- **In order.** Run `verify prove "starts with the operators, the others as they came on the grid"`. Run `verify prove "lists every sector and every cell in it, one with a single agent and one with none too"`. Run `verify prove "loses nobody whose cell is in another sector"`. Run `verify prove "gives agents an icon, and operators one that stands out"`. Operators first.
- **Notes.** Run `verify prove "folds the notes by a press on their name"`. Their rows go and come back.
- **Open and close.** Run `verify prove "opens a grid's folder by its fold, and closes it"`. Run `verify prove "opens it by the keys"`. Run `verify prove "folds a cell, and keeps that and the folder open over a reload"`. As it was left.
- **Go to it.** Run `verify prove "shows an agent on its grid by a press on its row, and marks the row"`. Run `verify prove "shows a cell and a sector on the grid by a press on their names"`. Run `verify prove "shows a note on its grid from its menu"`. Run `verify prove "opens a grid nobody is on to its sector, where one can add an agent"`. It is selected and in view.
- **A folded crew.** Run `verify prove "goes to a cell of a folded crew from the sidebar, the crew open again"`. The cell is there and in view.
- **Menus.** Run `verify prove "opens an agent's session from its menu"`. Run `verify prove "renames an agent in its row"`. Run `verify prove "moves a pinned agent to Pinned, and back"`. Run `verify prove "offers that on no session that is on no grid"`. The grid has the new name too.
- **Add.** Run `verify prove "puts a new agent in a cell nobody is in, and in a sector, from their lines"`. Run `verify prove "adds one from away, opening the grid first, and a note from Notes"`. There, not elsewhere.
- **On and off.** Run `verify prove "lists an agent among the others again once it is off the grid"`. Run `verify prove "lists one put on the grid there, at once"`. Run `verify prove "lists every agent as Pi does once their grid is deleted"`. Run `verify prove "keeps no agent hidden whose grid was deleted meanwhile"`. Nobody is lost.
- **Marks.** Run `verify prove "marks a folded grid while one of its agents answered unseen"`. Run `verify prove "shows the mark that most needs a look"`. The mark goes once it was seen.
- **A global note.** Run `verify prove "lists a global note where it lives, and in the folder of a grid that shows it"`. Both lines are there.
- **Elsewhere.** Run `verify prove "leaves a project without a grid as it is"`. Run `verify prove "shows a grid's agents again when its project is closed and opened"`. Run `verify prove "folds an agent over its own things while the sidebar shows them"`. Run `verify prove "lists every agent as Pi does while the sidebar shows no things"`. Pi's own list.
- **Phone, dark.** Run `verify prove "opens a folder by its chevron, and an agent from it"`. Run `verify prove "reads the same in the dark"`. The same.

## Gotchas

- Pi draws the sidebar; its markup changes between versions. Run this one with `--installed` before an update of Ghost's Pi.
