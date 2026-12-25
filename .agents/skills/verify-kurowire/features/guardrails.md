# Guardrails, freeze and the kill switch

What operators may do by themselves is set by the person, and everything can be held or stopped at once.

## Sub-features

- `limit-spawn` whether, and how many agents.
- `limit-merge` merging finished sectors.
- `limit-push` pushing and pull requests.
- `limit-globals` whether agents change global notes: not at first.
- `limit-hourly` messages an hour.
- `freeze` nothing goes out.
- `kill` all who work stop.

## How to get to it (user POV)

- Dock ⋯ "Grid settings", "Guardrails" on the start page.
- `freeze` in ⌘K, Grid settings; "Frozen · Unfreeze" at the top.
- The stop button at the top while somebody works.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **Set.** Run `verify prove "offers protocols, daemons and settings"`. Run `verify prove "keeps the limits one types in"`. They are stored, for every person.
- **Freeze and stop.** Run `verify prove "freezes the grid and unfreezes it, and the kill switch stops who works"`. Run `verify prove "freezes from its settings, and says so on the grid until it is taken back"`. Run `verify prove "is held while the grid is frozen"`. Run `verify prove "has its answer held when the grid is frozen meanwhile, and told once it goes on"`. Run `verify prove "nothing goes out while it is frozen, not a daemon either"`. No session runs; a held task goes on after.
- **How many.** Run `verify prove "adds no more agents than a person set, however many it asks for at once, and none once told not to"`. Run `verify prove "bound how many agents operators add"`. The refusal says the limit.
- **Merging.** Run `verify prove "may not merge by default, and an agent that isn't one may do nothing of it"`. Run `verify prove "a merge is refused to an operator that isn't allowed, and there is no such tool"`. Git's log has no merge.
- **Global notes.** Run `verify prove "is read by an agent, which changes it only once a person lets those of its grid do that"`. Run `verify prove "is as closed to a subagent, and to a session on no grid whatever a grid allows"`. Run `verify prove "is looked at and not touched where it is a board or a widget"`. Run `verify prove "is asked about by its id whatever an agent does to it, and nothing else is"`. Run `verify prove "is the person's to change while it is global, unless they let the grid's agents do it"`. The document's own text, and what the agent was told.
- **An hour.** Run `verify prove "no more messages than were set go out in an hour"`. The rest is refused.
- **Told.** Run `verify prove "tell an operator what it may do by itself, and what is the person's"`. The briefing says what holds.
- **Older grids.** Run `verify prove "stand open where a grid from before had none, what a person had set kept"`. Nobody finds their grid locked.

## Gotchas

- Not pushing is told to agents, not enforced: they have a shell. Say so; don't report it as a lock.
- The lock on global notes stands before every tool of every agent in this Pi (`lock.ts`), also of one on no grid. It goes by the tool's name and the thing's id.
