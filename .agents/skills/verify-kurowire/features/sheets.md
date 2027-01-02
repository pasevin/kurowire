# The sheets of a phone

Below Pi's phone width every window of the grid's comes up from below, as wide as the screen. What it is there for stands at its foot, over the keyboard. What it does and says is the same as on a desk: the same component, in another frame.

## Sub-features

- `sheets-frame` a sheet comes from below and goes by Close, by a pull, by the phone's way back; the page behind stays where it was.
- `sheets-keys` what one writes and the button that sends it are both seen over the keyboard; no sheet brings it by itself.
- `sheets-new` an agent, a note, a cell and what else can be made, in one sheet, each with what was written in it.
- `sheets-where` who is here and who has something for one, with a search over the grid, and the sectors.
- `sheets-card` what one can do with a card, its uplinks as a list, and whether a session stays.
- `sheets-steps` settings and roles, one step after the other in one sheet.
- `sheets-question` an agent's question, with its buttons in the place of the box.

## How to get to it (user POV)

- **+** and **⋯** at the foot of the map; the sector's name in the bar.
- Inside a card: its name, **⋮**, the plan's line. On the map: a card held and let go, bare ground held.

## Driving it with verify

Preconditions:

- `verify doctor` is good. The page is a phone's, 390 pixels wide. A keyboard is a page that gets lower.

- **Come and go.** Run `verify prove "come up from below as wide as the screen, and go by Close, by a pull and by the phone's own way back"`. The sheet is as wide as the page, and the map is there again after each. Run `verify prove "go by the phone's own way back, one after the other, after one that was open over them, too"`. Run `verify prove "take no second tap of the one that opened them"`. Nobody is spawned by it.
- **Write.** Run `verify prove "has what one writes and the button that sends it over the keyboard, both"`. Run `verify prove "keeps what was begun in New, from part to part and until it is sent"`. The agent gets its first message; the field isn't empty as one comes back to it.
- **Find and go.** Run `verify prove "lists who is here and who asks something, finds them by name, and goes inside at a tap"`. The bar has the name of whom one tapped.
- **Find among many.** Run `verify prove "has each in its place however far one scrolls, says what they are at, and finds them"`. The list has a row for each of the 46, all as high, and nothing is put in or taken out as one scrolls. Who asks meanwhile says so in its row.
- **Answer.** Run `verify prove "puts the answers under a thumb, and sends them from where the box was"`. The agent goes on with the answers.
- **Write as a question comes.** Run `verify prove "leaves the box to who writes as a question comes, and has the answers in its place once they are through"`. The caret stays in the box; once one is through, the answers stand there, whichever way the conversation is shown by then. Send tapped twice answers once, and what was begun in the box stays there.
- **Do something with a card.** Run `verify prove "says what one can do with a card, and links it by a tick"`. Run `verify prove "asks before somebody goes, and whether the session stays"`. The uplink is on the grid and gone again; the session is still in Pi.
- **Step into the settings.** Run `verify prove "goes from the list of settings into one and back, and asks before what one wrote is lost"`. Back leads one step up, Close asks.
- **Merge.** Run `verify prove "merges a sector from the list of them"`. What isn't committed is named first; the sector is closed after.
- **Move.** Run `verify prove "move the agent one is with to the sector one picks, there and back, and nobody else"`. Run `verify prove "ask before an agent at work is moved to another folder, as a desk does, and not where the folder stays"`. Run `verify prove "move a note by itself and a group with all its notes, and take each back by Undo"`. Run `verify prove "take the agent one is with out of its cell, and put it back by Undo"`. All that is on the grid is compared before and after: only what was meant is somewhere else.
- **End and delete.** Run `verify prove "stop the agent one is with once one says so, and nobody else"`. Run `verify prove "end what one agent left in the background once one says so, and nothing of another's"`. Run `verify prove "delete the daemon whose row is pressed once one says so, and no other"`. Run `verify prove "asks first, deletes this grid and no other, and leads to its project for good"`. Cancel leaves all as it was; the grid's agents keep their sessions.
- **A sector's row.** Run `verify prove "rename the sector whose row is pressed, and no other"`. Run `verify prove "lead to merging the sector whose row is pressed, and merge that one alone"`. Run `verify prove "lead to closing the sector whose row is pressed, and close that one with who is in it once one says so"`.
- **Uplink several.** Run `verify prove "uplink those one picked, each with the others, and nobody else"`.
- **See what goes on.** Run `verify prove "shows a plan by its line, holds what goes on and ends it"`. The plan's sheet has every step; Freeze holds the grid, and the kill switch leaves nobody at work.
- **Ways that lead elsewhere.** Run `verify prove "open a card from what one can do with it, and a sector from the same of that"`. Run `verify prove "find somebody in another sector by the name, and lead there"`. Run `verify prove "change who the agent is that one is with, and lead to its session"`. Run `verify prove "lead from New to a sector of one's own and to the protocols"`.
- **Uplinks.** Run `verify prove "list all one can be linked with, those who are first, and a cell, a group and a sector away too"`. What is linked stands first, a note is offered no note, and a tick is an uplink on the grid.
- **What goes on, and what went by.** Run `verify prove "show what an agent is at, and what it left running, from its card, its plan and what runs"`. Run `verify prove "show the tasks between the agents and all that went by, each with its words once it is pressed"`.
- **Daemons, roles and protocols.** Run `verify prove "start a daemon beside those there are, with a way back to them"`. Run `verify prove "copy a role into one of its own, and leave the first as it is"`. Run `verify prove "take a role away from a new agent again, and write one for it on the spot"`. Run `verify prove "put the crew of a protocol in the sector by what opens at a press on it, and nothing before that"`. Run `verify prove "rename, set back and delete the protocol that was pressed, each once one says so"`.
- **Who may only look.** Run `verify prove "says so with a card, and offers nothing that would change it"`.
- **A keyboard nobody tells of.** Run `verify prove "has what one writes and what sends it in the upper half of the screen, until it does say so"`. As in a page that stands in another one, in Safari.

## Gotchas

- A sheet that goes is moved out of React's tree and has no `data-kurowire-dialog` any more: wait for one by that name.
- Where one sheet opens another, both are on the page for as long as the first goes down.
- How far a real keyboard reaches, and whether a caret brings it, only a phone tells.
