# Notes and other things

Documents, and other things of the project, stand on the grid beside the agents who read them.

## Sub-features

- `note-add` a new one, written in place.
- `note-read` given to agents and cells by an uplink.
- `note-off` off the grid, still in the project.
- `thing-add` what the project has already.

## How to get to it (user POV)

- `add-note` (`N`), the dock's page, a cell's notes menu.
- A note's ⋯: open large, go to it, take it off.
- Dock ⋯ "Add something already here".
- Agents: `add_note`.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **Add and write.** Run `verify prove "adds a note, and one writes in it"`. The document holds the words.
- **Large.** Run `verify prove "adds a note from the dock, opens it large and closes it"`. The whole document.
- **The document itself.** Run `verify prove "goes to the document itself, and comes back"`. The address is the document's.
- **Off and on.** Run `verify prove "takes a note off the grid, not out of the project, and puts it back from what is here"`. The same document is back.
- **While others arrive.** Run `verify prove "keeps the caret in a note while other agents arrive"`. Every word is in the note, no dialog opened.
- **Twice.** Run `verify prove "a thing put on the grid twice is there once"`. One card.
- **Who reads it.** Run `verify prove "tells an agent of the notes linked to it or its cell, an operator of all"`. Run `verify prove "goes with what is taken off the grid"`. The agent's briefing names it.

## Gotchas

- A note's editor is in a shadow root: `document.activeElement` is its host, and the host takes no focus itself.
