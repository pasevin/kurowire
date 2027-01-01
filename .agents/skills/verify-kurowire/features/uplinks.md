# Uplinks and tasks

An uplink lets two agents give each other work: tasks go over it and answers come back by themselves.

## Sub-features

- `uplink-draw` from port to port, from what is selected, across sectors.
- `uplink-cut` cut, and stay cut.
- `uplink-card` what went over it.
- `uplink-away` below a card, whom it reaches in other sectors: the first few, and all by a press on "+3".
- `task` given, answered, gathered, held, failed, taken back.
- `activity` all that goes round.

## How to get to it (user POV)

- Drag from a dot on a card's edge to another card, a cell or a note; over the bare grid it offers a new agent, linked. `link` (`L`), the dock's chain.
- Below a card: a name goes there, "+3" shows the rest.
- Press an uplink for its card, right click it for its menu.
- `activity` (`I`) and the panel at the right: "Tasks", with "Take back…", and "Everything".
- Agents: `add_uplink`, `cut_uplink`, `assign_task`, `message_agent`, `report_status`, `take_back`.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **Draw.** Run `verify prove "removes a link and draws it again from a port"`. Run `verify prove "draws an uplink into another sector by holding it over that sector"`. Run `verify prove "selects all by the keys, uplinks them with L, and takes that back and does it again"`. The stored links are those drawn.
- **To other sectors.** Run `verify prove "shows the rest of them by its +36, over the card below, and folds them again"`. Run `verify prove "folds them once one presses elsewhere, and by Escape, with the keys back on its button"`. Run `verify prove "shows all marks of those folded away with its crew, too, and goes to one"`. Run `verify prove "shows them in neon"`. Nothing moves or is selected, and the card below shows again.
- **Its card and menu.** Run `verify prove "uplinks what is selected, shows what went over it, and cuts it"`. Run `verify prove "cuts an uplink from its own menu, puts it back by undo, and opens its card by the keys"`. The words that went over it, then no link.
- **Its label.** Run `verify prove "opens an uplink's card by the label of the task that goes over it, and lists what went over it"`. The task is in the list.
- **Its way.** Run `verify prove "is straight between cards side by side"`. Run `verify prove "goes around a card in between, at right angles"`. Run `verify prove "spreads links that share a side, in the order of their other ends"`. Run `verify prove "never cuts through a card, over many layouts, and stays quick"`. No line under a card.
- **The same lines, found once.** Run `verify prove "are those a search from nothing finds, whatever was moved, sized, added or taken off"`. Run `verify prove "stay as they are while a card is moved over them, but for its own, which go straight there"`. A way is searched for again only where something on it changed. Run `verify prove "are looked for some at a time where there are many, and go straight until then"`: hundreds at one go held the page. Run `verify prove "go to where a card is that was put elsewhere while another one is on the move"`. On the page: run `verify prove "has each uplink go around the cards in the end, however few are looked for in a picture"`.
- **Who reaches whom.** Run `verify prove "goes over a link, both ways, and no further"`. Run `verify prove "goes across sectors"`. Run `verify prove "is everyone for an operator, but for whom a person took off, whom it can't put back"`. Run `verify prove "stops while the grid is frozen"`. No other way.
- **Give a task.** Run `verify prove "goes round by itself: through a chain, each answer back to who asked"`. Run `verify prove "shows a job going round, and who waits on whom"`. Run `verify prove "gathers several answers into one"`. Each answer arrives with who asked.
- **No way.** Run `verify prove "is refused without a link, and a cut link stops it"`. Run `verify prove "comes back as failed when its taker leaves the grid"`. Run `verify prove "comes back as failed when a person puts its taker in Pi's archive"`. The asker is told why.
- **Which answer.** Run `verify prove "is the last word of the run that read it, whatever came after"`. Run `verify prove "is the one given once all its helpers' answers were read, theirs too"`. Run `verify prove "is what its taker says once its helper is back, though another task was done meanwhile"`. Run `verify prove "is there once its own helper is back, while another task waits for another helper"`. Run `verify prove "is there once its own helper is back, though another task was taken back that waited"`. Run `verify prove "is its own though both helpers' answers came while their agent did something else"`. Run `verify prove "is its own though its helper answered while its agent was on another task, which it gave on too"`. Run `verify prove "is answered with what its agent says once its subagent has reported"`. Run `verify prove "waits for the subagent its agent gave a helper's answer on to, before the next one begins"`. Run `verify prove "keeps another task's answer back while the subagent its agent gave a helper's answer on to is at work"`. Run `verify prove "isn't answered yet while its agent works on with what its subagent reported"`. Run `verify prove "is answered though its agent stopped its subagent itself, which then reports nothing"`. Run `verify prove "and the answers to an agent reach it while subagents of it are at something else"`. Run `verify prove "stays what it was when a daemon, another agent or a person has a word with its taker right after"`. Run `verify prove "comes to both of two agents that ask each other"`. Run `verify prove "is found though its taker went on in a fresh context"`. Run `verify prove "says so where its agent ended without a word"`. Run `verify prove "isn't there yet, or was never asked"`. Never another's, never half of one.
- **When it comes.** Run `verify prove "goes back at once while its taker works on the next task"`. Run `verify prove "is its own for each of three who ask one after the other"`. Run `verify prove "is its own for each of three tasks given at once"`. Run `verify prove "is there within a second"`. Run `verify prove "of a batch waits for the others, not for what its taker does next"`. The first is there while the next is open.
- **One that can't have it now.** Run `verify prove "that waits for its turn keeps no answer from who is at work"`. Run `verify prove "waits for who is in Pi's archive without a word, keeps nobody else's, and is there once that one is back"`. Run `verify prove "stays for an agent a person stopped, which it doesn't wake, until that works again"`. Run `verify prove "arrives with the rest of its batch however long they are, each cut to its share and saying so"`. Nobody else's answer waits for it, and the log is quiet.
- **At rest.** Run `verify prove "that waits for another agent lets its own rest: nothing keeps it awake"`. Its worker is gone meanwhile.
- **By the dozen.** Run `verify prove "come back each with its own answer, once, however they pile up and are given on"`. Run `verify prove "do so while one is taken back, one is stopped, the grid is frozen, and others have a word"`. By hand, `verify storm 20`: other plans each round, with more and more that comes between. A round is made anew by its seed, but for how long each step takes.
- **Many at once.** Run `verify prove "is never answered with what its taker said while it waited, however many go round at once"`. Run `verify prove "is one of its own, however many are asked for in a moment"`. Every task has its own answer, none "Waiting for the review.".
- **A taker that fails.** Run `verify prove "comes back as failed when its taker fails on what it was waiting for"`. Who asked is told so.
- **No answer.** Run `verify prove "never comes once a run for it was stopped or failed, even if another part is still out"`. Run `verify prove "is told at once to whom an agent worked for when it was stopped, and what it says later isn't one"`. Run `verify prove "is told of the task whose run failed, and the one behind it is given all the same"`. Run `verify prove "that Pi doesn't know any more is over, with a plain reason, and the log says so"`. Run `verify prove "is what half a sentence comes to when its agent is stopped in it"`. Who gave the task reads why; what the agent says later goes to nobody else.
- **Its taker or its grid goes.** Run `verify prove "goes back though its agent was removed, or its sector closed, before anyone looked"`. Run `verify prove "is told once to who gave it when its agent is taken off or removed, whatever that says later"`. Run `verify prove "is waited for once its grid is deleted, though a task was just being given there"`. An answer that was there goes back; else who gave the task is told once.
- **Activity.** Run `verify prove "shows what goes round in the activity, and takes a task back"`. Run `verify prove "is listed without its words, which are read whole by themselves, and what went round goes further back where it is listed"`. A task's words come as it is unfolded, all of them. Run `verify prove "goes from the activity to who it names"`. Escape and Cancel leave the task open; the dialog's button ends it.
- **Taken back.** Run `verify prove "never reaches one who hasn't read it when it is taken back, and leaves its talk and its other task alone"`. Run `verify prove "is over for one at work on it when it is taken back: it is told, and goes on with its other task"`. Run `verify prove "stays taken back though the engine was looking at it as it was"`. Run `verify prove "is over for one that waits for a helper when it is taken back: it is told at once"`. The taker's own conversation says so, or never had the task; its other answers are its own.
- **A long conversation.** Run `verify prove "a task given long ago in a long conversation still finds its answer"`. Sixty steps later, the right answer.
- **Over a restart.** Run `verify prove "goes on with an open task after a restart"`. The answer still comes.

## Gotchas

- An uplink is hit within 11 pixels of its line at 100%, less from afar: take a point of the path (`getPointAtLength`), not the middle of its box.
- A taker at work reads that a task was taken back at its next step: a `sleep` in its script ends first.
- Which words answer a task is what Pi keeps with the task's input, not what stands next in the conversation. A person's stop ends what runs and what the agent wasn't given yet; a task that waits for a helper goes on, unless its answer is there already.
- An agent is given one task at a time, and an answer it waits for in a run of its own (`ops/turns.ts`): what it reads in one run it answers in one. Messages, a person's words and a subagent's report join the run that goes on.
- Nothing can be read of a session in Pi's Archive. One that archives itself is there before its answer counts as one, so who asked is told that it is no longer on the grid.
- An answer is told as an input of the asker, so its script needs one answer more.
