# Moving about the grid

Pan, zoom, fit, find, tidy, select, and go to whoever needs the person, all by mouse or keys.

## Sub-features

- `view-zoom` buttons, keys, wheel, 100%.
- `view-pan` hand, Space, map, wheel.
- `view-find` by name.
- `view-next` who waits for the person.
- `view-tidy` lay out again.
- `view-commands` everything in Pi's command menu.

## How to get to it (user POV)

- Bottom right: the map, −, the number, +, Fit. `zoom-in`, `zoom-out`, `zoom-reset`, `fit`, `fit-selection`.
- `select` (`V`), `hand` (`H`), Space held, the wheel.
- `find-agent` (`/`), `next-waiting` (`.`), "N for you" at the top right.
- `tidy` (Shift+T), `select-all`, `clear` (Escape).
- ⌘K, then "Kurowire".

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **Zoom.** Run `verify prove "zooms by its buttons and by the keys, to the same steps"`. Run `verify prove "zooms by the wheel with a key held, at the cursor"`. Run `verify prove "zooms about the pointer, and fits clear of the controls"`. The number changes and comes back.
- **Move.** Run `verify prove "moves about by the map, the wheel and the hand"`. Run `verify prove "takes the hand and the arrow by their keys"`. Run `verify prove "fits what is selected, and moves about while Space is held"`. The view moves, nothing gets selected.
- **Find.** Run `verify prove "finds an agent by its name"`. Run `verify prove "finds with the arrows, and by a press, and says when there is nobody"`. Its card is selected and in view.
- **Who needs me.** Run `verify prove "goes round those that need the person with the full stop"`. Each in turn, then none. Run `verify prove "is seen, though its session's row says only later that there is one"`. Run `verify prove "leaves a newer one to be seen"`. What is on the screen is no longer waited for.
- **From afar.** Run `verify prove "says who is who from far away, and tidies up"`. Names stay readable.
- **Tidy.** Run `verify prove "tidies into columns from the operator, nothing overlapping"`. No card on another.
- **Command menu.** Run `verify prove "offers every command in Pi's command menu, and freezes from there"`. Every command is listed while the grid is shown.

## Gotchas

- The command menu's own field must not count as writing on the grid, or it lists none of the commands.
- Space is let go by a key up: a run that forgets it leaves the hand on.
