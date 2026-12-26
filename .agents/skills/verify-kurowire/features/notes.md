# Notes and other things

Documents, and other things of the project, stand on the grid beside the agents who read them.

## Sub-features

- `note-add` a new one, written in place.
- `note-read` given to agents and cells by an uplink.
- `note-scope` visible to linked agents, to the grid or, as a global note, to every project.
- `note-off` off the grid, still in the project.
- `thing-add` what the project has already.

## How to get to it (user POV)

- `add-note` (`N`), the dock's page, a cell's notes menu.
- A note's ⋯: open large, go to it, who sees it, take it off.
- The tag beside a note's name: Global, Grid or Linked.
- Dock ⋯ "Add something already here".
- Agents: `add_note`, `change_note`.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **Add and write.** Run `verify prove "adds a note, and one writes in it"`. The document holds the words.
- **Large.** Run `verify prove "adds a note from the dock, opens it large and closes it"`. The whole document.
- **The document itself.** Run `verify prove "goes to the document itself, and comes back"`. The address is the document's.
- **Off and on.** Run `verify prove "takes a note off the grid, not out of the project, and puts it back from what is here"`. The same document is back.
- **While others arrive.** Run `verify prove "keeps the caret in a note while other agents arrive"`. Every word is in the note, no dialog opened.
- **Twice.** Run `verify prove "a thing put on the grid twice is there once"`. One card.
- **Who sees it.** Run `verify prove "is seen by those an uplink joins to it or to their cell, or by all on the grid, wherever they work"`. Run `verify prove "is seen by an operator in any case, with who else sees it"`. Run `verify prove "is seen by everyone while it is global, on this grid or not"`. Run `verify prove "goes by its document's name, and is none where the document isn't there for somebody"`. Run `verify prove "is told an agent by who else sees it, what is meant for it first"`. Run `verify prove "goes with what is taken off the grid"`. The agent's briefing names it.
- **Its tag.** Run `verify prove "is a tag beside its name: a press on it changes that, and an undo changes it back"`. Run `verify prove "is chosen as a note is made, and is whom it is made for where that is somebody"`. Run `verify prove "sees who sees a note, and has no say in it"`. The grid's state, and the tag.
- **Its tag pressed twice.** Run `verify prove "opens its menu by a press, and by two never the note itself"`. The note isn't enlarged.
- **Global.** Run `verify prove "made global is read by agents of other projects, and written where a person lets them, until it is one grid's again"`. An agent of another project reads it, edits it once its grid allows that, and is refused before and after. Whether agents may change one is among the [guardrails](guardrails.md): run `verify prove "says that a global one is the person's to edit, until the grid's settings let its agents"`. Run `verify prove "is every grid when it is global: another project's shows it from its own list of them"`. Run `verify prove "asks before other projects' grids lose it"`. Run `verify prove "is made global by who may put things in Global, and by nobody else"`. Run `verify prove "is the grid's again when it was global as it was taken off, and isn't when it is put back"`.
- **In a protocol.** Run `verify prove "goes into a protocol with who sees it, a global one as the one it is"`. The same document, not a copy.
- **From before.** Run `verify prove "stays with those it was linked to on a grid from before notes had a scope"`, and `verify upgrade`. An update shows a note to nobody new.

## Gotchas

- A note's editor is in a shadow root: `document.activeElement` is its host, and the host takes no focus itself.
