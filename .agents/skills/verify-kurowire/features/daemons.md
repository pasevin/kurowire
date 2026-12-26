# Daemons

A daemon sends an agent a prompt by the clock: every so many minutes, on days at a time, or once.

## Sub-features

- `daemon-new` the three kinds.
- `daemon-run` now, by hand.
- `daemon-hold` on and off.
- `daemon-delete` for good.

## How to get to it (user POV)

- `daemons` in ⌘K, dock ⋯ "Daemons".
- "Start a daemon" in an agent's menu.
- Agents: `start_daemon`, `end_daemon`.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **All of it.** Run `verify prove "starts a daemon, runs it, holds it and deletes it"`. The agent is told the prompt.
- **Days and times.** Run `verify prove "sends on the days one picks, to whom one picks, at a time of one's own"`. Run `verify prove "adds another, for once, which goes and is over"`. Run `verify prove "is so many minutes on, once, or the next of its days"`. The row says when in words.
- **In words.** Run `verify prove "says a daemon's rule in few words"`. As the list of them says it.
- **By the clock.** Run `verify prove "sends by a daemon, asked for now or by the clock"`. It goes without anybody there.
- **Nobody to send to.** Run `verify prove "says that a daemon needs an agent first"`. No form.

## Gotchas

- The times are the server's. A test that waits for a real minute is flaky near it: the clock's own rule is proven apart.
