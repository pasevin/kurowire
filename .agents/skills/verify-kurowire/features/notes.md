# Notes and other things

Documents, and other things of the project, stand on the grid beside the agents who read them.

## Sub-features

- `note-add` a new one, written in place.
- `note-read` given to agents and cells by an uplink.
- `note-scope` visible to linked agents, to the grid or, as a global note, to every project.
- `note-size` as large as its text needs, until somebody sizes it; an undo of that lets it grow again.
- `note-off` off the grid once one says so, still in the project.
- `thing-add` what the project has already.
- `note-group` several on one card, linked and seen as one.
- `note-tint` one of eight, as the theme has it.
- `note-export` as Markdown files.
- `note-delete` with what it shows, for everyone and for good.

## How to get to it (user POV)

- `add-note` (`N`), the dock's page, a cell's notes menu.
- A note's ⋯: open large, go to it, who sees it, take it off.
- The tag beside a note's name: Global, Grid or Linked.
- Dock ⋯ "Add something already here".
- "Visible to" as one is made, and the global notes offered there.
- A note dragged on another or on a group, its row dragged out; `cell` (⌘G) and `ungroup` (⇧⌘G) with notes selected; a note's and a group's menu; in the list the arrows, Enter, and Alt with the arrows.
- "Tint" in both menus, for all that are selected. "Export…" there too.
- Agents: `add_note`, `change_note`, `group_notes`, `ungroup_notes`, `show_note`, `take_off_note`, `delete_note`. None makes one global.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **Add and write.** Run `verify prove "adds a note, and one writes in it"`. The note shows the words.
- **Its size.** Run `verify prove "is as large as what is written in it, whatever that is, and scrolls once that is long"`. All of the text shows, with little room left. Run `verify prove "add a note as large as its text, which grows as agents write more, until somebody sizes it"`. Its size on the grid. The rules: `verify prove "is what its text needs, by its lines, headings, lists, tables and code"`, `verify prove "gets wider for a table or for code, and for text only once it is long"`, `verify prove "gives a line that ends where it says so a line of its own, and capitals and diagrams the room they take"`, `verify prove "takes no time, whatever is in a line"`, `verify prove "ends where a note would get larger than a card one looks at, and scrolls"`, `verify prove "gets larger as far as nothing stands beside it or below"`, `verify prove "stays what it was on a grid from before"`.
- **Large.** Run `verify prove "adds a note from the dock, opens it large and closes it"`. The whole document.
- **The document itself.** Run `verify prove "goes to the document itself, and comes back"`. The address is the document's.
- **Off and on.** Run `verify prove "takes a note off the grid, not out of the project, and puts it back from what is here"`. The same document is back.
- **While others arrive.** Run `verify prove "keeps the caret in a note while other agents arrive"`. Every word is in the note, no dialog opened.
- **Twice.** Run `verify prove "a thing put on the grid twice is there once"`. One card.
- **Who sees it.** Run `verify prove "is seen by those an uplink joins to it or to their cell, or by all on the grid, wherever they work"`. Run `verify prove "is seen by an operator in any case, with who else sees it"`. Run `verify prove "is seen by everyone while it is global, on this grid or not"`. Run `verify prove "goes by its document's name, and is none where the document isn't there for somebody"`. Run `verify prove "is told an agent by who else sees it, what is meant for it first"`. Run `verify prove "goes with what is taken off the grid"`. The agent's briefing names it.
- **Its tag.** Run `verify prove "is a tag beside its name: a press on it changes that, and an undo changes it back"`. Run `verify prove "is chosen as a note is made, and is whom it is made for where that is somebody"`. Run `verify prove "sees who sees a note, and has no say in it"`. The grid's state, and the tag.
- **Its tag pressed twice.** Run `verify prove "opens its menu by a press, and by two never the note itself"`. The note isn't enlarged.
- **Global.** Run `verify prove "made global is read by agents of other projects, and written where a person lets them, until it is one grid's again"`. An agent of another project reads it, edits it once its grid allows that, and is refused before and after. Whether agents may change one is among the [guardrails](guardrails.md): run `verify prove "says that a global one is the person's to edit, until the grid's settings let its agents"`. Run `verify prove "is every grid when it is global: another project's shows it from its own list of them"`. Run `verify prove "asks before other projects' grids lose it"`. Run `verify prove "asks as it is undone and done again, too"`. Run `verify prove "is made global by who may put things in Global, and by nobody else"`. Run `verify prove "is the grid's again when it was global as it was taken off, and isn't when it is put back"`.
- **In a protocol.** Run `verify prove "goes into a protocol with who sees it, a global one as the one it is"`. The same document, not a copy.
- **From before.** Run `verify prove "stays with those it was linked to on a grid from before notes had a scope"`, and `verify upgrade`. An update shows a note to nobody new.
- **On one card, by a drag.** Run `verify prove "groups a note with the one it is held over, which it says before one lets go, and one undo brings all back"`. Run `verify prove "groups by how the cards lie, as one does it the first time: taken by the head, moved over in half a second, let go"`: at three zooms, small onto tall and back. Run `verify prove "joins the note it covers most of, where it lies over two"`. Run `verify prove "groups by the one that is held where several are, and by what it covers where the pointer is beside"`. Run `verify prove "groups nothing that is only moved past a note, laid beside it, or let go after Escape"`. Run `verify prove "takes a note into a group at once, orders it there, and lets it out where it is dropped"`. The group on the grid has those notes in that order, and after an undo each stands where it did.
- **By keys and menus.** Run `verify prove "does all of it by the keys alone: with a note, up and down, open, out and apart"`. Run `verify prove "is renamed and seen as one, by its menu, and goes off the grid only once one says so, and back whole"`. No press of the mouse is needed for any of it. Run `verify prove "groups all that are selected from the menu of one, and puts more in by the arrows and a press"`. Run `verify prove "names a group by two presses on its name, and opens a note of it large by its button and by two on its row"`. Run `verify prove "takes a group apart and off by its menu, and has it back with its uplinks"`. Each entry of both menus does what it says.
- **How a group looks.** Run `verify prove "shows its list alone where it is narrow, and a note over it with a way back"`. Run `verify prove "has its notes in rows from afar, and its name alone from further away; pressed twice, a note opens large"`. Run `verify prove "are opened one by one, and neither moved nor changed"`. Run `verify prove "keeps what one writes in it while a note is put beside it"`. The caret stays.
- **Who sees it in a group.** Run `verify prove "are seen by whom that is seen by which they are put onto, and bring their uplinks along"`. Run `verify prove "come into a group that is there under its rule, and before the one they are dropped at"`. Run `verify prove "have their own back once they are out, and one that is left alone is no group"`. Run `verify prove "go back to what they were and forth again, whatever else was done meanwhile"`. Run `verify prove "don't bring back for an operator an uplink that a person cut"`. Run `verify prove "are told an agent by the group's name with theirs, and only to who sees it"`. Run `verify prove "keeps a global note everybody's in a group that only those with an uplink see"`. Run `verify prove "has a group of a single note no more once the other was deleted"`.
- **While one writes in it.** Somebody else, or an agent, groups the note, takes it out, moves it or takes it off. Run `verify prove "goes on at the same place as it is put into a group, into another, out of it and ungrouped"`. Run `verify prove "loses no letter of one who types on without a pause while it happens"`. Run `verify prove "goes along to another sector, and says so"`. Run `verify prove "stays until one is through when it is taken off the grid, with a word on where its text is"`. Run `verify prove "hands no letter to the grid when it is deleted under one's hands, and says that"`. Run `verify prove "goes on while another person drags the note on their own page"`. Every letter is in the document as the server has it, and none was a key of the grid.
- **Another sector.** Run `verify prove "go to another sector all together, one of them alone out of its group"`. Run `verify prove "goes to another sector by a drag on its row, with all in it, and an undo brings it back where it stood"`. Run `verify prove "moves a group and a note to another sector from their menus, and an undo brings its uplinks back too"`. All its notes are there; once that sector is closed, an undo passes the move over.
- **An operator's groups.** Run `verify prove "groups notes, changes the group, orders it and takes it apart, and is told who sees more by it"`. Run `verify prove "is refused what a note's own rules forbid, and nobody else has any of it"`. Run `verify prove "moves a group to another sector with all in it, and takes one off with its notes"`. Run `verify prove "saves a group in a protocol, and has it again where that is put on"`.
- **Tinted from afar.** Run `verify prove "is gentle near, strong from afar, and changes evenly in between"`, through all zooms in small steps, at a desk and on a phone. Run `verify prove "changes as evenly on a group of them"`. Run `verify prove "gets stronger on the way on those that only come into view by that, too"`: notes picture by picture while the view goes away, and without a page `verify prove "tells hundreds a few at a time while the view is under way, each in its turn, and all of them as it rests"`. Run `verify prove "is none for a note without one, from anywhere"`. Without a page: run `verify prove "lets one read a note's name on its tint as strong as it gets, and take it for nothing else, in every look"`.
- **Tinted.** Run `verify prove "tints one, several and a group by a row of dots, with a name for each, and takes it back"`. Run `verify prove "leave a tinted note as readable in Pi's own look, light and dark"`. Run `verify prove "keeps the tint that all have in common"`. Run `verify prove "tints, and an undo of that by its message is there until it was tinted anew"`. Run `verify prove "offers no undo beside a message any more, once its group was named or tinted since"`. The themes are held to it in [Looks](looks.md).
- **As files.** Run `verify prove "writes a group out as a folder of files, and names what is there before that is replaced"`. Run `verify prove "are called what a disk takes, no two alike, a group being a folder"`. Run `verify prove "writes a note out as a file in one script, past the model"`. Run `verify prove "exports one from its menu, and says of a board that it can't be"`. The files have the notes' words, and one that was there keeps its own until one says so.
- **From before there were groups.** Run `verify prove "are none on a grid from before there were groups: each note keeps its card, untinted"`, and `verify upgrade`.
- **Deleted.** Run `verify prove "asks before a note is deleted with its document, says where else it is, and offers no undo"`. Run `verify prove "is gone for good from every grid that showed it, which each says in its activity, and no undo puts it back"`. Run `verify prove "isn't for who may not delete it where it lives, who is told why"`. Run `verify prove "is an operator's on its own grid, once it was told where else it is, a global one only where a person lets it"`. The document is gone in Pi, the card on every grid, and the activity says who did it.
- **Not one's own to delete.** Run `verify prove "says why, and is named as the one that stays where another goes"`. The reason stands there, and no button that fails.
- **Open large while its card goes.** Run `verify prove "goes on with a note that is open large while its card goes into a group"`.

## Gotchas

- A note's size is worked out from its Markdown, not measured. When an update of Pi draws documents with other sizes, the page test says so: the numbers are at the top of `board/note-size.ts`.
- With Shift a card is added to what is selected by its head: on its text Shift selects words.
- A note's editor is in a shadow root: `document.activeElement` is its host, and the host takes no focus itself.
