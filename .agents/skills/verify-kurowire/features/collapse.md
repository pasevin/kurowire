# Collapsed cards and folded crews

A card shrinks to what its agent was asked and how it does, and an operator folds its whole crew away behind its card.

## Sub-features

- `collapse-one` one card or all selected.
- `collapse-all` every card, new ones too.
- `collapse-says` ready, running, done, stopped, time, cost, model.
- `fold-crew` an operator's crew behind it, across sectors too.

## How to get to it (user POV)

- The arrows on a card's head, `collapse` (`C`), its menu.
- `collapse-all` (Shift+C), beside the zoom at the bottom right, dock ⋯ "Collapse every agent", Settings, "Look".
- The number with an arrow on an operator's card, "Fold the agents it leads" in its menu.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **One.** Run `verify prove "shrinks by the button on its head to what its agent was asked, and opens again as it was"`. The size it had is back.
- **Selected.** Run `verify prove "does so to all that is selected by C, a note too, and back"`. All of them, notes too.
- **All.** Run `verify prove "is how every agent starts once one says so, new ones too, and stays so over a reload"`. Run `verify prove "is set in the grid's settings too"`. Run `verify prove "wears and takes off the neon theme and the collapse from its settings"`. The same by each way.
- **What it says.** Run `verify prove "says how its agent does as it goes: ready, running with what it uses and for how long, done"`. Run `verify prove "says so when its agent was stopped"`. Run `verify prove "says what a person asked for, how long it took, what it cost, and nothing it said"`. Run `verify prove "says how what it said last of that begins while it works, and nothing it said before that"`. Run `verify prove "takes a task by its title, and keeps the job while answers and other agents' words come in"`. Run `verify prove "has not ended while it runs, and says what runs now"`. Run `verify prove "knows no job where it was asked further back than what was read"`. Run `verify prove "tells tools apart by what they are for"`. Run `verify prove "says how long something took"`. Run `verify prove "are plain, whatever Markdown they were"`. Run `verify prove "keep their lines, and where a link leads, in what is read"`. Run `verify prove "are found at once in a long text"`. Run `verify prove "name a call by what it does"`. Run `verify prove "name models and money shortly"`. Run `verify prove "says what a cell was asked without what is told its agent alone"`. The words match the run.
- **From afar.** Run `verify prove "has its name whole from every distance"`. Run `verify prove "shows its face with its name below that only where both have room, on a card collapsed too"`. At every zoom all of a name's letters are on its card, a note's too.
- **Whom it waits on.** Run `verify prove "is called by its name, and one in another cell by the cell's"`. Run `verify prove "is counted where they are many, and is itself what comes next where it has work"`. The words on the card.
- **By its menu.** Run `verify prove "collapses from the menu, opens again from it, and tidies by the button"`. The same as by the button.
- **Moving one.** Run `verify prove "moves without forgetting the size it opens at, and is put back by undo"`. Run `verify prove "opens large by a double click, and to be written to by Enter"`. Run `verify prove "offers to tidy up when opened cards lie over each other"`. It opens as it was.
- **Fold a crew.** Run `verify prove "lights up whom it would fold away, and their uplinks, while its button is pointed at"`. Run `verify prove "is counted on its card, and folds away behind it with its uplinks"`. Run `verify prove "says while it is folded that one of it runs, and stays folded over a reload"`. Run `verify prove "comes back when one of it is asked for, and by its menu"`. Only the operator is left, with their number.
- **Whose crew.** Run `verify prove "is who an operator spawned, and those without a spawner it is uplinked to"`. Run `verify prove "folds away with those below it, but one another operator leads too stays while that one shows"`. Run `verify prove "comes to an end where two lead each other"`. Run `verify prove "lights up the ways to them while its fold is pointed at, and leaves a round mark of each"`. Nobody who is led elsewhere vanishes.

## Gotchas

- Costs are 0 on scripted models, so a cost is proven by the rules alone; see it with a real model before a release that changes it.
- Agents in a cell are rows: `C` closes the conversation that is open beside them, and collapses none of them.
- A collapse is the person's own, kept in the browser: another person sees the cards open.
