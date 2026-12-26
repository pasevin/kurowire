# Themes, faces, and who may only look

The grid is calm by default and neon when asked, in light and dark. Every agent has a face, Kuro, that shows how it does. A person who may only look sees all and changes nothing.

## Sub-features

- `kuro-face` how an agent does, by its face: on a card, in a cell, from afar, in the finder.
- `kuro-waits` Kuro on an empty grid: looks at the pointer and at what one writes, and sleeps.
- `maker` whose model an agent runs on, by a mark beside its name.
- `theme-neon` on, off, kept.
- `theme-roles` operators told apart by a tag and a tint.
- `viewer` sees, moves about, collapses for itself.
- `grids` two grids at once.

## How to get to it (user POV)

- `neon` (Shift+N), the dock's ⋯, Grid settings.
- Pi's own appearance for light and dark.
- A project shared with somebody as a viewer.
- Kuro is on every card, in a cell's rows, in `find` (`/`) and on an empty grid.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **Faces.** Run `verify prove "says by its look how each agent does"`. Awake before it was asked anything, at work, waiting, glad, asleep. Run `verify prove "has a look of its own for each thing an agent does"`. Run `verify prove "opens its eyes while the card of one that sleeps is pointed at"`. Run `verify prove "stands by each name one can go to, too"`. No two states look the same.
- **Kuro on an empty grid.** Run `verify prove "waits on an empty grid: it looks at the pointer and at what one writes, and sleeps when left alone"`. Its eyes go where they should.
- **Whose model.** Run `verify prove "has the mark of who makes its model beside the name, near and far, and none where nobody knows"`. Run `verify prove "know who makes a model by its id, whatever it comes through"`. The mark is there from afar and in a cell.
- **Neon.** Run `verify prove "wears the neon theme when asked, and takes it off"`. The page's colours change, and back.
- **What this browser kept.** Run `verify prove "keeps what this browser remembered under the plugin's former name"`. The theme is as it was before 0.11.
- **Roles.** Run `verify prove "says its role in a tag beside its name, open and collapsed"`. Run `verify prove "tints the field one writes in as its card, and its icon in the sidebar too"`. The same tint in each place.
- **Viewer.** Run `verify prove "sees the grid, and is offered nothing that would change it"`. Run `verify prove "collapses a card for itself alone"`. Run `verify prove "moves about, and opens an agent large"`. Run `verify prove "folds the same"`. No control that would be refused.
- **Two grids.** Run `verify prove "acts on the grid that is shown, with another behind it"`. The other stays as it was.

## Gotchas

- Colours can't be asserted for taste: open the pictures in the proof, in light, dark and neon, and look.
- The tests run in Chromium. Pi's Mac app is WebKit: `verify webkit` does the main things there.
