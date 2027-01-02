# Daemons

A daemon sends an agent a prompt by the clock: every so many minutes, on days at a time, or once. One that looks first runs a command then, and asks its agent only where that says something.

## Sub-features

- `daemon-new` the three kinds.
- `daemon-run` now, by hand.
- `daemon-hold` on and off.
- `daemon-delete` for good.
- `look-form` a command in the form, and a try that asks nobody.
- `look-rules` nothing said, something, the same again, gone wrong, three times in a row.
- `look-run` where its agent works, for a minute, nothing left behind, never twice at once.
- `look-kept` what it said reaches the agent once, over a restart of Pi too.
- `look-allow` a person's yes to a command an agent wrote.
- `look-end` by Freeze, the kill switch, the switch of the daemon and Delete.

## How to get to it (user POV)

- `daemons` in ⌘K, dock ⋯ "Daemons".
- "Start a daemon" in an agent's menu.
- "N for you" at the top, on a phone at the foot, while a command waits for a yes.
- Agents: `start_daemon`, `change_daemon`, `end_daemon`; `look` in the first two.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **All of it.** Run `verify prove "starts a daemon, runs it, holds it and deletes it"`. The grid says that it was sent, that it is off, and has none after.
- **Days and times.** Run `verify prove "sends on the days one picks, to whom one picks, at a time of one's own"`. Run `verify prove "adds another, for once, which goes and is over"`. Run `verify prove "is so many minutes on, once, or the next of its days"`. The row says when in words.
- **In words.** Run `verify prove "says a daemon's rule in few words"`. As the list of them says it.
- **By the clock.** Run `verify prove "sends by a daemon, asked for now or by the clock"`. The agent is told the prompt, without anybody there.
- **Left out.** Run `verify prove "says why a daemon's turn was left out: it was missed, or its agent was busy"`. The list says which of the two; nothing is sent.
- **Nobody to send to.** Run `verify prove "says that a daemon needs an agent first"`. No form.

- **Look first, in the form.** Run `verify prove "tries a command from the form, asks nobody by that, and starts with it"`. Run `verify prove "tries one without asking anybody, where its agent works, and says where that is nowhere"`. Run `verify prove "says in the form that its agent works nowhere"`. Run `verify prove "is written and tried in the sheet of a new one"`. What it said stands below the field, and no agent's conversation has anything new.
- **What comes of it.** Run `verify prove "is nothing for its agent while it says nothing, or the very same as the last time it said something"`. Run `verify prove "asks nobody by the clock while its command says nothing, and then asks with what it said"`. Run `verify prove "says in the list what came of it, asked for now"`. The agent's conversation has the prompt and the output once for each news; the list says each of the others.
- **Gone wrong.** Run `verify prove "is told once as it goes wrong the third time in a row, and not again before it has gone well"`. Run `verify prove "says what went wrong, asks its agent the third time, and is quiet until it goes well"`. The last line of its errors stands in the list, in red.
- **What it says.** Run `verify prove "can't end the frame it stands in, whatever it says, nor colour it"`. Run `verify prove "is told cut where it is long, which it says, and no letter is halved"`. Run `verify prove "tells of a megabyte what an agent can read, and that there is more"`. Run `verify prove "tells no page what a command said"`. Each line of it in the agent's conversation begins with a stroke.
- **Nothing gets lost.** Run `verify prove "isn't run while its agent is busy, and with what it says waits for one that may be asked then"`. Run `verify prove "reaches its agent where Pi ends before it was told"`. Run `verify prove "reaches it once where Pi ends right after that"`. Run `verify prove "is tried again until its agent can be reached, and nothing looks meanwhile"`. The agent has it once.
- **How it runs.** Run `verify prove "is ended where it takes too long, with all it began, and leaves nothing behind where it ends well"`. Run `verify prove "never looks twice at once: whoever asks meanwhile gets what comes of the one there is"`. Run `verify prove "holds up no other daemon while it takes long"`. `pgrep` finds nothing of it after.
- **Ended.** Run `verify prove "is ended as its grid is deleted"`. Run `verify prove "is ended as the grid is frozen, and looks again once that goes on"`. Run `verify prove "ends by the kill switch, as one pauses it, changes it or deletes it, and its turn with it"`. Run `verify prove "is ended by the kill switch while no agent works"`. Its processes are gone, and nobody is asked.
- **A person's yes.** Run `verify prove "waits for a person's yes to what an agent wrote, and is among what is for them"`. Run `verify prove "waits for a yes in its own sheet, its command whole"`. Run `verify prove "is a person: one an operator wrote or gave another agent waits until they allow that very one"`. Run `verify prove "isn't who may not have agents work on that machine, nor an agent past its tools"`. Run `verify prove "is refused where letters in the command hide how it reads"`. Nothing it does is done before.
- **Where it may run.** Run `verify prove "is run there and nowhere else, also where its agent is moved in the very moment"`. Run `verify prove "is allowed where its agent works, and asked for anew once that works elsewhere"`. Run `verify prove "is asked for where a page that knows nothing of it gives it to another agent"`. The row says why it asks, and in which folder it would run.
- **Who gets the news.** Run `verify prove "goes to whoever has the daemon then, once the command is allowed there"`. Run `verify prove "waits while its daemon is paused, and is told though it looks at nothing any more"`. One agent has it, once.
- **As something ends.** Run `verify prove "ends with a grid that is deleted, tried or not, and what left its group too"`. Run `verify prove "ends with Pi, what left its group too, and it looks again after that"`. Run `verify prove "ends where Kurowire is loaded anew, and it looks again by itself"`. Run `verify prove "is found after Pi broke down in the middle of it, by the daemon it is of"`. Nothing of it runs on.
- **Nothing hidden.** Run `verify prove "hides nothing from a person that a model reads, and no line of it swallows the next"`. What the agent is told has no such letters.
- **The examples of the page.** Run `verify prove "tell of each build that ended, also of two that say the same, and a try takes nothing away"`. Run `verify prove "see the disk one's files are on"`. They are read from `docs/daemons.md` itself.

## Gotchas

- Nothing is sent while the grid is frozen, and nothing that is more than ten minutes late, as after Pi was off: the next time counts.
- A command's minute is a real one: the tests give it less, by changing the copy they run (`FAST` in `test/looks.ts`).
- "Looks now" stands in the list only once a look takes more than a second.
- The times are the server's. A test that waits for a real minute is flaky near it: the clock's own rule is proven apart.
