# Operators arrange the grid

An operator, which can't see the grid, reads where everything stands, puts it elsewhere, and shows the person something. The person can take back what it arranged, and is brought there only while they wait for it.

## Sub-features

- `arrange-read` `layout`, `views`.
- `arrange-place` `place`, `line_up`, `tidy`, and `at` of `spawn_agent`, `make_cell`, `add_note` and `show_note`, all but the cell with `width` and `height`.
- `arrange-show` `show`.
- `arrange-undo` a step of the person's own, also after they were away.
- `arrange-glide` cards go to their new place, with what is joined to them.
- `arrange-back` back to where they looked.

## How to get to it (user POV)

- Ask an operator, in its card: "put Ann right of Bob", "tidy up this sector", "show me the reviewers".
- The words it leaves on the grid: **Undo**, **Back**, **Show**.
- `undo` (⌘Z), `redo`, `view-back` (Shift+B).

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.
- Scripted models call the tools as real ones would; what a real model makes of their descriptions isn't proven here.

- **Read and place.** Run `verify prove "read where all stands and put it elsewhere: layout, place, line_up, tidy; and add what goes beside something"`. The places on the grid, and one step to take back.
- **They glide.** Run `verify prove "go there, and their uplinks stay at them"`, at a desk and on a phone: where each is drawn is noted picture by picture. Run `verify prove "go there as cells, and from where they are as they are put elsewhere on their way"`. Run `verify prove "go into the group they are put in, and out of it"`. Run `verify prove "go into their group where that is by then, as a script puts it"`. Run `verify prove "go back as the person takes it back, and there again"`. Run `verify prove "go there as the person tidies up, too"`. Without a page: run `verify prove "have their new place at once, and are drawn on their way there, softly and to the end"`, `verify prove "go on from where they are as they are put elsewhere again, without a stop"`, `verify prove "are there at once where nobody sees them go"`, `verify prove "go into the group they were put in, and come out of it again"` `verify prove "are gone at once where they were taken off the grid"` `verify prove "are there at once where they have only just come, and were put where they belong"`, `verify prove "go into their group where that is by now, and are gone as one looks at another sector"`, `verify prove "are at once where the person has them put at one go, for whatever asks, and go there"` and `verify prove "stay where the person has put them while another one is moved, until the grid has them"`. On the page: run `verify prove "stand where a second call puts them, those that have only just come"`.
- **A new one comes in its place.** Run `verify prove "comes in its place, a new card far from the grid's middle"`: where it is in its first picture.
- **They are in nobody's way.** Run `verify prove "are pressed where they are on their way, and go on"`. Run `verify prove "are there at once while the person moves one, which stays in their hand"`. Run `verify prove "are there at once where the person nudges them, however fast"`. Run `verify prove "are nudged from where they were tidied to, though the server answers late"`. Run `verify prove "are there at once for who asks for less motion"`. Without a page: run `verify prove "are there at once while the person moves something, and so are those on their way"` and `verify prove "stay where they are caught, and go on once they are let go without a move"`.
- **Told of it.** Run `verify prove "is told that it can arrange it, and nobody else is"`. Only an operator's briefing says so.
- **By names.** Run `verify prove "is told what stands where and what lies over what, an agent in a cell with that"`. Run `verify prove "puts something on one side of another, and next to that where the place is taken"`. Run `verify prove "places many one after the other, each by where those before it went"`. Run `verify prove "lines them up in a row, a column or a grid, clear of what stands there"`. Run `verify prove "tidies a sector up as the person's own button does"`. Run `verify prove "is told why something can't be put there"`. Nothing lies over anything it wasn't told to.
- **Take it back.** Run `verify prove "says that it arranged something, which one takes back and does again as one's own"`. Run `verify prove "says so of what it arranged while nobody looked, once somebody does"`. Run `verify prove "is kept with where it all stood, and is one while the operator goes on"`. Run `verify prove "is another once any of it was moved or taken back, whatever the operator goes on with"`. Run `verify prove "leaves alone what a person has moved since"`. Run `verify prove "arrange what comes back as it was: taken off and put back, moved to a sector and back again"`. Run `verify prove "nothing would come of any more is passed over, both ways, and its message has no Undo"`. Run `verify prove "about one thing takes the place of the one before it, and stays as long as it says"`. Every card is where it was.
- **What people see.** Run `verify prove "knows what one sees, and shows something else in another sector, and one goes back"`. Run `verify prove "see what people look at, and are told when nobody does: views, show"`. Run `verify prove "shows a whole sector, and one of a cell where that is"`. The view on the page, and the same one again after **Back**.
- **Where it goes.** Run `verify prove "is of what it names where that stands, an agent in a cell there"`. Run `verify prove "has it in the middle, as close as asked"`.
- **Only who waits for it is moved.** Run `verify prove "only offers it to somebody who looks at anything else, or has something open"`: the page just opened, another card pressed or pointed at, a menu, a dialog, Pi's command menu, words selected in the operator's own card. Run `verify prove "only offers it to somebody who drags its card"`. Run `verify prove "only offers it to somebody who writes, whose words and caret stay"`. The view stays, and the operator is told why, in words of its own for each.
- **The caret stays.** Run `verify prove "moves the view of who wrote to it, whose next words go to it as well, and take one back there"`. Letters that are keys of the grid, and Select all with Backspace, go to the field one was in: no dialog opens, no agent is removed. Run `verify prove "closes the card one had open large for what one presses Show for, and one writes on in the card itself"`.
- **Back as it was.** Run `verify prove "brings one back as it was: its crew folded, not from a sector one went to oneself, nor to one that is closed"`.
- **Two pages.** Run `verify prove "reaches each page that has the grid open, and moves only the one where it is waited for"`. Two browsers of one person: the operator is told of both, and one undo is enough.

## Gotchas

- While the grid is frozen an operator reads where things stand and moves nothing, not the person's view either.
- What it arranges within a minute, in one sector, is one step to take back; the last ten are kept.
- The view is moved only for who last touched the operator's own card, 1.2 seconds after that. A test that wants it moved presses that card and waits; the pointer over another card counts as a touch there.
- `views` and `show` answer after 0.9 seconds: so long they wait for pages. Where none answers they wait 2.5.
- ⌘A selects nothing in a field of the test browser: `document.execCommand("selectAll")` does.
