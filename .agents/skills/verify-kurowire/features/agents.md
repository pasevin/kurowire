# Agents on the grid

An agent is a Pi session on a card: spawned, named, given a role, brief, model and effort, moved, resized, removed and put back.

## Sub-features

- `agent-spawn` by the dock, a double click, the menus, `A`.
- `agent-edit` name, role, brief, model, effort.
- `agent-write` writing to one or several.
- `agent-remove` off the grid, its session kept or archived; undo.
- `agent-place` move, snap, resize, nudge.
- `agent-large` one agent large.

## How to get to it (user POV)

- Dock "Agent", its roles menu, `add-agent` (`A`), a double click on the bare grid, the grid's right click menu.
- A card's ⋯, or a right click on its head: edit, open large, go to its session, remove.
- Model and effort in the message box of a card.
- Drag a card's head, its corner; arrows: `nudge-left`, `nudge-right`, `nudge-up`, `nudge-down`.
- `focus` (`F`) or a double click on the head opens it large; `write` (Enter) puts the caret in its box; `remove` (Backspace, Delete); `undo`, `redo`.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **Spawn by a double click.** Run `verify prove "spawns an agent by a double click on the bare grid, with a model of its own"`. A card where it was pressed.
- **Spawn in a role.** Run `verify prove "offers each role from the dock, with its brief"`. The form holds the role and its brief.
- **Model in the form.** Run `verify prove "takes a model for a new agent, and none again"`. The form says which.
- **Menus.** Run `verify prove "offers the grid's own menu on the bare grid, and the card's on a card"`. Run `verify prove "offers all of it on the bare grid"`. Each entry opens its own dialog.
- **Model and effort on a card.** Run `verify prove "changes its agent's model, and nothing else opens"`. Run `verify prove "changes its agent's effort"`. Run `verify prove "does the same zoomed out, where it is drawn smaller"`. Run `verify prove "shows its figures when asked"`. The session runs on what was picked.
- **Edit.** Run `verify prove "edits its role and brief"`. The stored agent has them.
- **An operator or none.** Run `verify prove "makes an agent an operator in its dialog, and none again"`. The stored agent says so.
- **Large.** Run `verify prove "opens large by a double click on its head, and closes by Escape"`. Run `verify prove "offers its model in large too, and a press beside it closes"`. Run `verify prove "opens an agent large, edits it, and starts a daemon for it"`. Run `verify prove "opens an agent large, and adds a note both can write in"`. One dialog, one composer.
- **Its session.** Run `verify prove "goes to an agent's session, and back to the grid"`. The address is the session's.
- **Reading and writing.** Run `verify prove "selects the words of a conversation without moving the card"`. Run `verify prove "takes the caret wherever in its box one presses, and keeps its tint"`. Run `verify prove "says what it runs on and costs only while it is pointed at or written in"`. Run `verify prove "keeps the caret where the person writes while many other agents arrive"`. The caret stays, the card stands still.
- **Keys stay where they are typed.** Run `verify prove "keeps every key inside its menu"`. Run `verify prove "keeps the grid's keys out of an open menu and of its search"`. Run `verify prove "leaves Select all and Undo to the field one writes in"`. Nothing on the grid changes.
- **Several at once.** Run `verify prove "writes to several at once, by the button and by the keys"`. Each conversation shows the words.
- **Move and size.** Run `verify prove "is resized from its corner, and moved by the arrows"`. Run `verify prove "moves a card, snapping, and takes it back"`. Run `verify prove "aligns with a near edge and shows the guide"`. Run `verify prove "takes the grid with nothing near"`. The stored box is the new one, undo the old.
- **Remove.** Run `verify prove "takes an agent off, and puts it back as it was"`. Run `verify prove "takes an agent off, and puts its session back on from what is here"`. Run `verify prove "removes an agent and puts it back by the word on it"`. Run `verify prove "puts a session that is there already on the grid, and takes it off as it was"`. The session is archived or kept, and back by undo.
- **A free spot.** Run `verify prove "finds a free spot, however crowded the sector"`. Run `verify prove "finds a free spot for a card that has a place of its own already, and never looks for good"`. No card lies on another.
- **Names.** Run `verify prove "keeps names apart, whatever their case"`. Run `verify prove "is found by its id, its name or its words, from the provider in use"`. Run `verify prove "is refused with what there is when none or several fit"`. A second Ann is refused; a wrong model names the right ones.
- **Nudge and double presses.** Run `verify prove "nudges to each side by the arrows, and ungroups by the keys"`. Run `verify prove "does no more by a quick double press on a button of a card's head"`. One step each way; no large agent.
- **The keys stay the grid's.** Run `verify prove "leaves the keys to the grid as the conversation of a card one pressed arrives"`. The focus is on the grid, not in a field.
- **Many.** Run `verify prove "keeps only the last ones loaded once nobody looks at them, and has one gone back to again"`. At most ten out of sight stay loaded.
- **Archived elsewhere.** Run `verify prove "says so of an agent whose session was archived elsewhere"`. The card says so.
- **What is lost while held.** Run `verify prove "lets go of what is held when the window or the pointer is lost"`. No marquee and no hand is left over.
- **Not there.** Run `verify prove "isn't there yet, or was never asked"`. No false answer is shown.

## Gotchas

- A plain letter is the grid's only while nobody writes. Focus the stage first (`verify do gridkey a`).
- A card's composer appears a moment after the card: wait for it.
- Closing by a press beside the large agent: press the dark, not the dialog's edge.
