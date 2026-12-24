# Uplinks and tasks

An uplink lets two agents give each other work: tasks go over it and answers come back by themselves.

## Sub-features

- `uplink-draw` from port to port, from what is selected, across sectors.
- `uplink-cut` cut, and stay cut.
- `uplink-card` what went over it.
- `task` given, answered, gathered, held, failed, taken back.
- `activity` all that goes round.

## How to get to it (user POV)

- Drag from a dot on a card's edge to another card; `link` (`L`), the dock's chain.
- Press an uplink for its card, right click it for its menu.
- `activity` (`I`) and the panel at the right.
- Agents: `assign_task`, `message_agent`, `report_status`, `take_back`.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **Draw.** Run `verify prove "removes a link and draws it again from a port"`. Run `verify prove "draws an uplink into another sector by holding it over that sector"`. Run `verify prove "selects all by the keys, uplinks them with L, and takes that back and does it again"`. The stored links are those drawn.
- **Its card and menu.** Run `verify prove "uplinks what is selected, shows what went over it, and cuts it"`. Run `verify prove "cuts an uplink from its own menu, puts it back by undo, and opens its card by the keys"`. The words that went over it, then no link.
- **Its label.** Run `verify prove "opens an uplink's card by the label of the task that goes over it, and lists what went over it"`. The task is in the list.
- **Its way.** Run `verify prove "is straight between cards side by side"`. Run `verify prove "goes around a card in between, at right angles"`. Run `verify prove "spreads links that share a side, in the order of their other ends"`. Run `verify prove "never cuts through a card, over many layouts, and stays quick"`. No line under a card.
- **Who reaches whom.** Run `verify prove "goes over a link, both ways, and no further"`. Run `verify prove "goes across sectors"`. Run `verify prove "is everyone for an operator, but for whom a person took off, whom it can't put back"`. Run `verify prove "stops while the grid is frozen"`. No other way.
- **Give a task.** Run `verify prove "goes round by itself: through a chain, each answer back to who asked"`. Run `verify prove "shows a job going round, and who waits on whom"`. Run `verify prove "gathers several answers into one"`. Each answer arrives with who asked.
- **No way.** Run `verify prove "is refused without a link, and a cut link stops it"`. Run `verify prove "comes back as failed when its taker leaves the grid"`. The asker is told why.
- **Which answer.** Run `verify prove "is the first final answer after its input"`. Run `verify prove "isn't the answer to a message from the same agent before it"`. Run `verify prove "is the one given once its helpers reported, when it had some"`. Run `verify prove "lets two agents that wait on each other both finish"`. Never another's.
- **Many at once.** Run `verify prove "is never answered with what its taker said while it waited, however many go round at once"`. Run `verify prove "is of before while it has yet to say something to what a helper brought it"`. Run `verify prove "is one of its own, however many are asked for in a moment"`. Every task has its own answer, none "Waiting for the review.".
- **A taker that fails.** Run `verify prove "comes back as failed when its taker fails on what it was waiting for"`. Who asked is told so.
- **Activity.** Run `verify prove "shows what goes round in the activity, and takes a task back"`. Run `verify prove "goes from the activity to who it names"`. The task is over for both.
- **A long conversation.** Run `verify prove "a task given long ago in a long conversation still finds its answer"`. Sixty steps later, the right answer.
- **Over a restart.** Run `verify prove "goes on with an open task after a restart"`. The answer still comes.

## Gotchas

- An uplink is hit within 8 pixels of its line: take a point of the path (`getPointAtLength`), not the middle of its box.
- An answer is told as an input of the asker, so its script needs one answer more.
