# What another agent said

A message, a task or an answer from another agent is one line in a conversation on the grid: who, which of them it is, how it begins, when. A press opens all of it below, and closes it.

## Sub-features

- `from-line` one line each, for agents alone.
- `from-open` in place by a press or Enter; the line stays where it is.
- `from-long` more than is kept: its agent's own conversation comes first.
- `from-alike` the same as still text and in Pi's own conversation.
- `from-letters` every letter that was said can be read.
- `from-pis` Pi's own message where no line stands.

## How to get to it (user POV)

- On a card, in a cell's reader, on an agent opened large, inside a card on a phone. Not in a session opened in Pi.
- A press, a tap, or Tab to the line and Enter.

## Driving it with verify

Preconditions:

- `verify doctor` is good. The test has one agent say things to others; nobody else is at work.

- **Which words.** Run `verify prove "is the title of a task or an answer, and which of the two it is"`. Run `verify prove "is how it goes on where it has no title, and all of a title that has several lines"`. Run `verify prove "is how a message begins, without the signs of Markdown, whatever it begins with"`. Run `verify prove "is for what agents say: not for a person, a daemon, a subagent, or what Kurowire says itself"`. Run `verify prove "has all titles of several answers, though only the beginning of them is kept"`. Run `verify prove "takes the room of a line on its card, and not that of all it says"`.
- **On a card.** Run `verify prove "stands in one line each, and a person's words and its own stay as they are"`. No higher than a line, with a name for who listens.
- **Opening.** Run `verify prove "opens below its line by a press, as it is meant to be read, and the line stays where it is"`. Run `verify prove "opens and closes by Enter on its line"`. Run `verify prove "opens alone, though others came at the very same moment"`. The line is at the same pixel before and after.
- **Alike.** Run `verify prove "is the very same in the agent's own conversation, open or not, and nothing jumps as that comes"`. Every part has the same place, size, letters and colour in both.
- **A long one.** Run `verify prove "opens whole where it is longer than what is kept of it, and stays open once its agent sleeps again"`. Its last point is there.
- **Its keys.** Run `verify prove "keeps the keys on its line as its agent's own conversation comes"`. Else the next key would be the grid's.
- **Large.** Run `verify prove "is a line in an agent opened large, too, and opens there"`.
- **While one reads.** Run `verify prove "stands still while one reads, though another one arrives"`.
- **Never invisible.** Run `verify prove "is there as Pi has it until its line stands, and where that fails"`. Pi's message is seen while ours is late, and for good where ours throws.
- **Every letter.** Run `verify prove "shows every letter that the agent read, asleep and awake, also of what is quoted"`. Run `verify prove "is set as Markdown where that hides nothing"`. Run `verify prove "says where a link leads and where a picture is from"`. Run `verify prove "stands as it was written where it has tags or a comment"`. Run `verify prove "stands as it was written where Markdown would leave something out"`. Run `verify prove "keeps the stars of a path or a sum, which are no bold letters"`. Run `verify prove "is written only where it must be: the blocks beside it stay set"`. Run `verify prove "shows signs nobody sees by their code, and the words written in them"`. Run `verify prove "begins its line with a tag, a comment, a piece of code or a sign nobody sees, where it does so itself"`. The letters of each block are counted, as written and as shown: what isn't known to be shown counts as hidden.
- **In Safari's engine.** `verify webkit` opens a short one and a long one. Nothing there keeps a row in place by itself: the line is where it was all the same.

## Gotchas

- A change of Pi's parser for Markdown is caught by the counting, and never by a list of cases: a block with something new stands as it was written. Only a piece of code may hide a word, the common name of its language (`LANGUAGES` in `letters.ts`).
- After an update of Pi run all of these with `--installed`: the line is put into Pi's rows, by `data-transcript-user` and `data-transcript-sender`, which Pi doesn't promise. Where they are gone, Pi's own messages are back and **Alike** fails.
- Both conversations of a card are there for a moment: the one in front is `[data-way]:not([data-behind])`.
- What an agent reads at once has the same time to the millisecond. Two that say the same then open together.
