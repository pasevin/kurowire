# Agents on the grid

An agent is a Pi session on a card: spawned, named, given a role, a model and an effort, moved, resized, removed and put back.

## Sub-features

- `agent-spawn` by the dock, a double click, the menus, `A`.
- `agent-edit` name, role and what it says, an operator or none; model and effort on its card.
- `agent-write` writing to one or several.
- `agent-remove` off the grid once one says so, its session kept or archived; undo.
- `agent-place` move, snap, resize, nudge.
- `agent-large` one agent large.
- `agent-asleep` one that does nothing: its last words, and no process.

## How to get to it (user POV)

- Dock "Agent", its roles menu, `add-agent` (`A`), a double click on the bare grid, the grid's right click menu.
- A card's ⋯, or a right click on its head: open large, edit, start a daemon, go to its session, collapse, fold the agents it leads, stop, move to a sector, remove, take off the grid. What isn't possible now isn't there.
- Model and effort in the message box of a card.
- Drag a card's head, its corner; arrows: `nudge-left`, `nudge-right`, `nudge-up`, `nudge-down`.
- `focus` (`F`) or a double click on the head opens it large; `write` (Enter) puts the caret in its box; `remove` (Backspace, Delete); `undo`, `redo`.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **Spawn by a double click.** Run `verify prove "spawns an agent by a double click on the bare grid, with a model of its own"`. A card where it was pressed.
- **Spawn in a role.** Run `verify prove "offers each role from the dock and to a new cell, where nobody is an operator"`. The form holds the role and what it says; the rest of it is in [Roles](./roles.md).
- **Model in the form.** Run `verify prove "takes a model for a new agent, and none again"`. The form says which.
- **Menus.** Run `verify prove "offers the grid's own menu on the bare grid, and the card's on a card"`. Run `verify prove "offers all of it on the bare grid"`. Each entry opens its own dialog.
- **Model and effort on a card.** Run `verify prove "changes its agent's model, and nothing else opens"`. Run `verify prove "changes its agent's effort"`. Run `verify prove "does the same zoomed out, where it is drawn smaller"`. Run `verify prove "shows its figures when asked"`. The session runs on what was picked.
- **Edit.** Run `verify prove "edits its role and brief"`. The stored agent has them.
- **An operator or none.** Run `verify prove "makes an agent an operator in its dialog, and none again"`. The stored agent says so.
- **Large.** Run `verify prove "opens large by a double click on its head, and closes by Escape"`. Run `verify prove "offers its model in large too, and a press beside it closes"`. Run `verify prove "opens an agent large, edits it, and starts a daemon for it"`. Run `verify prove "opens an agent large, and adds a note both can write in"`. One dialog, one composer.
- **Its session.** Run `verify prove "goes to an agent's session, and back to the grid"`. The address is the session's.
- **A press on a message box.** Run `verify prove "go into it though the view still moves and it isn't drawn yet, on a card and in a cell"`. Run `verify prove "go into it though the page is slow, and gives it the caret late"`. Run `verify prove "are kept while the caret is on its way, and stand in the box as it comes"`. Run `verify prove "are the grid's where it wasn't the box that was pressed"`. The box has the letters, and nobody is off the grid. Run `verify prove "are the grid's on a card Tab came to, also once its conversation is drawn"`.
- **Reading and writing.** Run `verify prove "selects the words of a conversation without moving the card"`. Run `verify prove "takes the caret wherever in its box one presses, and keeps its tint"`. Run `verify prove "says what it runs on and costs only while it is pointed at or written in"`. Run `verify prove "keeps the caret where the person writes while many other agents arrive"`. The caret stays, the card stands still.
- **Keys stay where they are typed.** Run `verify prove "keeps every key inside its menu"`. Run `verify prove "keeps the grid's keys out of an open menu and of its search"`. Run `verify prove "leaves Select all and Undo to the field one writes in"`. Nothing on the grid changes.
- **Several at once.** Run `verify prove "writes to several at once, by the button and by the keys"`. Each conversation shows the words.
- **Move and size.** Run `verify prove "is resized from its corner, and moved by the arrows"`. Run `verify prove "moves a card, snapping, and takes it back"`. Run `verify prove "aligns with a near edge and shows the guide"`. Run `verify prove "takes the grid with nothing near"`. The stored box is the new one, undo the old.
- **It sticks to the pointer.** Run `verify prove "goes to where the pointer went last, once for a picture, however often the browser tells of it"`. Run `verify prove "is a picture of its own while it is carried, with all that goes along, and no longer than that"`. Run `verify prove "ends where it was let go, though no picture was made since the last move"`. Run `verify prove "goes along by whatever in its head one takes it by, and that is pressed only by a press"`. One place for each picture, the pointer's last. How far behind it is, in pixels: `verify speed 20 drag`.
- **How it does is asked once for all.** Run `verify prove "asks one question for how all of them do, and one more for who isn't in the project any longer"`. The page holds the project's list of its sessions, as Pi's sidebar does, and no session itself.
- **How it does is the card's to wear.** Run `verify prove "keeps to the card what that wears by how its agent does: its conversation isn't styled anew with it"`. Selected, its corners change and nothing in it is styled again.
- **Remove.** Run `verify prove "takes an agent off, and puts it back as it was"`. Run `verify prove "takes an agent off, and puts its session back on from what is here"`. Run `verify prove "removes an agent and puts it back by the word on it"`. Run `verify prove "puts a session that is there already on the grid, and takes it off as it was"`. The session is archived or kept, and back by undo.
- **A free spot.** Run `verify prove "finds a free spot, however crowded the sector"`. Run `verify prove "finds a free spot for a card that has a place of its own already, and never looks for good"`. No card lies on another.
- **Names.** Run `verify prove "keeps names apart, whatever their case"`. Run `verify prove "is found by its id, its name or its words, from the provider in use"`. Run `verify prove "is refused with what there is when none or several fit"`. A second Ann is refused; a wrong model names the right ones.
- **Nudge and double presses.** Run `verify prove "nudges to each side by the arrows, and ungroups by the keys"`. Run `verify prove "does no more by a quick double press on a button of a card's head"`. One step each way; no large agent.
- **The keys stay the grid's.** Run `verify prove "leaves the keys to the grid as the conversation of a card one pressed arrives"`. The focus is on the grid, not in a field.
- **Many.** Run `verify prove "has none loaded that nobody looks at, but one that is awake, and has one gone back to again"`. At most ten that are awake stay loaded out of sight.
- **On a busy page.** Run `verify prove "keeps a card's conversation where it went out of sight and came back at once"`. Run `verify prove "doesn't say that a question is further down where one is back at it"`. What is in sight is there, however late the browser tells of it.
- **At work, to be read.** Run `verify prove "says what one at work does and said, as still text, and all of it comes by a press"`. Run `verify prove "has three awake at most: the one left longest ago goes back"`. Run `verify prove "tells what it writes as that grows, once a second at most, and all of it as it is done"`. Run `verify prove "tells what it is at, and what waits meanwhile"`. Run `verify prove "counts a step only once it is done: what goes on is said by itself"`. Run `verify prove "tells nobody who may not read its session"`. Run `verify prove "ends with what the agent writes just now, which isn't its answer yet"`. Run `verify prove "says what waits until the agent reads it, and who said that"`. Its step and its words change on the card, and no conversation of Pi's is there before a press.
- **What it asks of Pi.** Run `verify prove "has what it asked by Pi's own way where it did, between its steps"`. Run `verify prove "can be read there, with what to answer it by, and nobody is started for a look"`. Run `verify prove "keeps what one has begun to answer as one zooms out, and as one writes to the agent"`. Run `verify prove "can be read there, too, where the agent was done before Pi wrote it down"`: Pi writes a question into the conversation in a job of its own. Run `verify prove "is the newest of each session in a line, with the reason where there is one, and none of ours"`. Run `verify prove "stands after what an agent said last where that is without it, each once and the oldest first"`. Run `verify prove "is answered there in one's own words, and they get to the agent"`. Run `verify prove "is that it needs one while what it asked by Pi's own way is open, whatever comes first of it"`. Run `verify prove "is declined there, and the agent hears of that"`. Run `verify prove "is given there where it is a right, and the agent goes on"`. Run `verify prove "is refused there where it is a right, and the agent hears of that"`. Pi's own card for it, asleep too, at a desk and on a phone.
- **A look starts nobody.** Run `verify prove "starts nobody, however near, and shows what each said last, and what it asks"`. Run `verify prove "changes nothing from under a press: that would be lost"`. Run `verify prove "takes an answer for seen once its end is in sight, still text or not"`. Run `verify prove "lets each go once nobody is with it, and shows its last words again"`. `workers` lists none of them while one only looks on.
- **It wakes when one needs it.** Run `verify prove "starts the one whose field one goes to, and nothing jumps as its own conversation comes"`. Run `verify prove "opens a file named in what one said, though it sleeps"`. Run `verify prove "has Pi's colours for code ready before anybody is woken: that stops the page"`. The words stand where they stood, the caret and what was begun too.
- **Its last words.** Run `verify prove "is said by its own process as its run ends, and read later without starting it"`. Run `verify prove "is read from the session once where nothing is kept, and never again"`. Run `verify prove "reads what one said from its session once, where nobody kept it"`. Run `verify prove "is for nobody who may not read the session, and nobody but the session says it"`. Run `verify prove "goes once the agent is off the grid"`. Run `verify prove "has nothing left of an answer that is long past"`. Run `verify prove "goes with its session as that is deleted for good"`. Run `verify prove "has its rows as Pi shows them: what was asked, the steps between two texts, what was said"`. Run `verify prove "has only what somebody said to the agent, not what Pi adds to it, and what its scripts used"`. Run `verify prove "says how it ended without an answer, once"`. Run `verify prove "begins anew after the context was made short, and says that there was something before"`. Run `verify prove "keeps no more than a few cards hold, and the end of it all"`. Run `verify prove "cuts a text where a block of it begins, and opens code anew that is cut in the middle"`. Run `verify prove "has no more drawn than what fills a card, from the same place while that grows"`. Run `verify prove "is taken over from how it was kept first, and read anew where something was asked by Pi's own way"`. Run `verify prove "has of a long answer what fills its card, and all of it once one scrolls, there and back"`. What stands on the card is what the session has. Run `verify prove "is read from the next session though the one before never answers"`.
- **Archived elsewhere.** Run `verify prove "says so of an agent whose session was archived elsewhere"`. The card says so.
- **What is lost while held.** Run `verify prove "lets go of what is held when the window or the pointer is lost"`. No marquee and no hand is left over.
- **Not there.** Run `verify prove "isn't there yet, or was never asked"`. No false answer is shown.

## Gotchas

- On a card there may be two conversations for a moment, one behind the other. The one in front is `[data-way]:not([data-behind])`. An agent at rest has no `[data-transcript-scroller]`: its last words are in `[data-kurowire-still]`.
- A plain letter is the grid's only while nobody writes. Focus the stage first (`verify do gridkey a`).
- Whatever takes a card off the grid asks first, redo too, and an undo that does: `gridkey Backspace` alone removes nobody, nor does Enter after it. Press the button: `click "button:Remove Ann"`.
- A card's composer appears a moment after the card: wait for it.
- Closing by a press beside the large agent: press the dark, not the dialog's edge.
