# Start a grid

An empty grid asks what one wants to do; an operator is asked for it, or a person starts from a protocol or a single agent.

## Sub-features

- `start-goal` a goal starts an operator, and its crew comes into view.
- `start-protocol` a protocol lays out a crew.
- `start-single` one agent by itself.
- `start-promise` the page says what operators may do under the guardrails set.

## How to get to it (user POV)

- Open an empty grid and write in the big field; press Enter or Start.
- Pick one of four protocols under the field, one's own first, or "All … protocols".
- Choose "Spawn a single agent".
- Choose "Guardrails" to change what the page promises.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **Goal by Enter.** Write a goal, press Enter. Run `verify prove "starts from a goal: an operator takes it, and its crew comes into view as it is spawned"`. The operator and each agent it spawns are inside the window.
- **Goal by the button.** Shift+Enter is a new line, the button starts. Run `verify prove "starts by the button, as well as by Enter"`. One operator is on the grid.
- **Protocol.** Pick one on the empty grid. Run `verify prove "starts from a protocol on an empty grid"`. Its cards and uplinks are there.
- **All of them.** Run `verify prove "leads to all the protocols there are, where it shows but some"`. The gallery has more than the empty grid.
- **Single agent.** Fill the form with a first message, press ⌘Enter. Run `verify prove "spawns a single agent, sent off with its first message by the keys"`. Its card shows the message.
- **A sector's own.** Run `verify prove "starts a sector's work from its own goal, its operator named apart from the others"`. The new operator has a name nobody has.
- **Promise.** Change the guardrails. Run `verify prove "says what holds, as it is set, and leads to the guardrails"`. The sentence under the field says the new ones.
- **A small window.** Run `verify prove "keeps what an empty grid says in reach where the window is small"`. The field is there, and the wheel brings the last line.

## Gotchas

- The start page is one per sector: an empty sector shows it too, with other words.
- The view follows a growing crew only until the person moves it.
