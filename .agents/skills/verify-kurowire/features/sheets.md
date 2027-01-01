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
- **See what goes on.** Run `verify prove "shows a plan by its line, holds what goes on and ends it"`. The plan's sheet has every step; Freeze holds the grid, and the kill switch leaves nobody at work.

## Gotchas

- A sheet that goes is moved out of React's tree and has no `data-kurowire-dialog` any more: wait for one by that name.
- Where one sheet opens another, both are on the page for as long as the first goes down.
- How far a real keyboard reaches, and whether a caret brings it, only a phone tells.
