# Questions of agents

An agent asks the person for a decision that is theirs, as a request of Pi's: Pi keeps the questions, counts them and lists them in its Inbox, and Kurowire puts the form on the card and says who waits. It is one or several questions of one matter, with choices, one it suggests, and something to look at first. It waits, and every place that says how it does says so. The person answers with a press, in words, or both, all of it or some; the agent reads it as one message.

## Sub-features

- `ask-tool` `ask_person`: what it refuses, and that Pi asks too.
- `ask-shown` "Needs you" on the card, at the top, in the sector list and in Pi's sidebar.
- `ask-answer` pick one or several, one's own words, "All as suggested", "Skip", some now and the rest later.
- `ask-scroll` it scrolls with the conversation, opens at its beginning, and pulls nobody back.
- `ask-keys` all of it by the keys.
- `ask-draft` what is filled in stays, through a reload and in another window.
- `ask-where` on the card, in the agent opened large, in a cell, in its session, on a phone, in Pi's Inbox.
- `ask-task` what a question means for the task its agent is at.
- `ask-small` a card that shows no conversation, collapsed or from afar.
- `ask-ends` a question that ends without an answer, and why.
- `ask-rights` who may answer, and what others see.

## How to get to it (user POV)

- At the end of the conversation with the agent that asks, where it scrolls as the last message; "1 question ↓" leads there. "3 for you" at the top, or `nextWaiting` (`.`), goes to the next one with the keys on its first question.
- The same opened large and in its session. In Pi's Inbox it stands by itself.
- On one seen from afar on a desk: its answers are buttons on the card, where all of it has room, with Send below them.
- On a collapsed card, or where they have no room: a press on what it asks opens the form beside it.
- Agents: `ask_person`, and `withdraw_question` in scripts.

## Driving it with verify

Preconditions:

- `verify doctor` is good. The scripted model calls `ask_person` with what the test gives it.

- **It waits for you.** Run `verify prove "show at once that one waits: its card, the count at the top, its sector and Pi's sidebar"`. Run `verify prove "waits for the person, on the grid and in Pi's Inbox, and its answer sets the agent to work"`. Amber and wide eyes, until it is answered.
- **Answer it.** Run `verify prove "are answered by a press, some of them now, and keep the rest"`. Run `verify prove "take one's own words, and nothing where there is nothing said"`. Run `verify prove "stays open where only some of it is answered, until the rest is"`. The agent's conversation has each question with its answer, and what is open still.
- **Scroll.** Run `verify prove "open at their beginning, with Send in reach and the message box below"`. Run `verify prove "stay where one has read them to as one goes to the message box"`. Run `verify prove "scroll with the conversation, the pointer over them, and stay where one scrolled"`. Run `verify prove "come into sight as the keys go to them, and what follows the answer is followed"`. `verify webkit` does the same in the engine of Pi's Mac app, on a zoomed card too.
- **By the keys.** Run `verify prove "are answered by the keys alone: to it with a full stop, numbers, Enter, letters, and sent"`. Run `verify prove "begin one's own words with a letter, and give the keys back with Escape"`. Nothing on the grid happens at those keys.
- **What the agent reads.** Run `verify prove "is told with each question, so it means the same on its own, and says what is open still"`. Run `verify prove "answers all of it where it is said to all of it alone, else what was picked or written"`.
- **Skip.** Run `verify prove "is skipped, here or in Pi's Inbox, and the agent is told that this is neither a yes nor a no"`.
- **Half done.** Run `verify prove "keep what one filled in through a reload, and show what one does in another window"`. Run `verify prove "keeps what one filled in for that person alone, until it is sent"`.
- **Elsewhere.** Run `verify prove "are answered in the agent opened large, as in its session"`. Run `verify prove "are answered beside the rows of a cell"`. Run `verify prove "fit, and are answered there"`. The last one answers in Pi's Inbox what was picked in the session, on a phone.
- **What it asks.** Run `verify prove "have what to look at first, and one that goes on meanwhile stands there in a line"`. Run `verify prove "is refused where it can't be answered as it stands, and says why"`.
- **Its task.** Run `verify prove "is open until the agent has read the answer, and is answered by what it says then"`. Run `verify prove "is open while a part of it is, and answered by what is said to the last"`. Run `verify prove "is answered without the person where the agent goes on meanwhile"`. Run `verify prove "keeps its own words where another is given meanwhile: the answer is read once that is done"`. Run `verify prove "gets a person's answer though the grid is frozen, and its own once it isn't"`. Run `verify prove "has an answer that was written down as the server went, once"`. The giver gets the words said to the answer, never "I asked".
- **Without its conversation.** Run `verify prove "open beside a collapsed one at one press, with the keys on the first question"`. Run `verify prove "are where a full stop goes on a collapsed one too"`. Run `verify prove "open from afar at one press"`. The card stays as small as it was.
- **From afar, right there.** Run `verify prove "are answered right there: what is picked is seen, nothing is sent before Send, and the card stays as it is"`. Run `verify prove "are a press for nothing where the pointer carries the card on, or the view is still moving"`. Run `verify prove "are in the form beside it, too, with one's own words, and that has what was picked"`. Run `verify prove "are its words alone where it asks several, and say where there is more to look at first"`. Where they have room is pure: Run `verify prove "are a question with its answers where each of them has room, and what else one should know where that has some"`.
- **It ends without an answer.** Run `verify prove "is taken back by its agent, which is told what is open, and the person sees why"`. Run `verify prove "say why, with what one had begun, until one has seen it"`. Run `verify prove "takes its question along when it is taken back"`. Run `verify prove "takes it along when the agent is stopped as it goes on"`. Run `verify prove "goes with its agent: dismissed and brought back, it is gone from the card and from Pi's Inbox"`. Never on the card alone, or in Pi's Inbox alone.
- **Its task, then.** Run `verify prove "ends with what is said as the question is taken back, not with what was said as it was asked"`. Run `verify prove "gets words of its own where the question is taken back in the middle of another one"`. Run `verify prove "do so where some need a word of the person first, and others take their question back"`, or many rounds by `verify storm`.
- **What it names.** Run `verify prove "have their paths and links to press, in what is asked and in why, and nothing is answered by that"`. Run `verify prove "is a path and a link, in signs or as they stand, and the sentence around them stays"`. Run `verify prove "is nothing else: what has none of it reads as before"`. The file opens over the grid, and nothing is picked. From afar and in the title of Pi's Inbox the words stand plain.
- **Who may.** Run `verify prove "is answered once, and by those who may write to the agent; others see that it is open"`. Run `verify prove "say that one waits and for whom, and have nothing to press"`.
- **By the way.** Run `verify prove "take one's own words by a press, and a word on all of it"`. Run `verify prove "open the file to look at first beside the conversation, in its session"`. Run `verify prove "leave one who reads further up where they are as they come, and say so at the edge"`. Run `verify prove "are gone from Pi's Inbox while one looks at them there, the next one as well"`. The agent reads all of it, and nobody is moved who reads something else.
- **From afar by the keys.** Run `verify prove "are picked by the arrows and sent by Enter, and none of these keys is the grid's meanwhile"`. The agent has the answer, and the card stays where and as it was.

## Gotchas

- `h.click` presses what is in view: a question further down is scrolled to first (`presses` in the test).
- For its first second the form sees to its place itself, unless one scrolls by the wheel, a finger or a key.
- Pi's list stands on its head in WebKit without scroll anchoring, and WebKit places what sticks wrongly on a zoomed card: look there after a change of `questions/place.ts`.
- A question an agent goes on without (`meanwhile`) is a line, not a form, and nobody "needs you".
- Pi closes a request once its session is archived, and never opens it again: brought back, the agent has to ask anew.
- What Pi closed shows on the card at the engine's next look, some seconds later.
