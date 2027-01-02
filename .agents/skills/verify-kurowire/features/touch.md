# By touch

One finger moves the grid, a finger held lifts what it is on or asks for a menu, and two fingers zoom. A card is never dragged by accident, and its text scrolls.

## Sub-features

- `touch-pan` a swipe, thrown on, stopped by the next touch.
- `touch-text` a card's text scrolls, the grid stays.
- `touch-hold` lifts, frames, and asks for the menu.
- `touch-note` a note held anywhere goes onto another, into a group and out of it, and the grid along at the edge.
- `touch-tap` selects.
- `touch-write` the field stays under the fingers until one has sent it.
- `touch-size` what is pressed is as large as a finger.
- `touch-two` two fingers: [Moving about the grid](view.md).

## How to get to it (user POV)

- A phone or a tablet, or a laptop with a touch screen: nothing to turn on.
- A swipe, a tap, a finger held, on the bare grid, a card's head, a cell, a group, a row in one, a card from afar.
- A card's dots and corner, once it is selected.

## Driving it with verify

Preconditions:

- `verify doctor` is good. The page is a phone's, 390 pixels wide, and its fingers are the browser's own input.

- **Move the grid.** Run `verify prove "moves the grid by a swipe where nothing is, throws it on, and stops it by the next touch"`. Run `verify prove "throws nothing for who asked for less motion"`. Run `verify prove "moves the grid by the head of a card, a cell and a group too, and none of them"`. Run `verify prove "moves the grid from a card where all there is to read is seen"`. No card moves, none is selected.
- **Read a card.** Run `verify prove "scrolls a card's text, and moves the grid where that doesn't scroll"`. Run `verify prove "scrolls the text it is on however near the card is, selected or not, at its end too, and moves the grid from afar"`. Run `verify prove "has no tools to pick, and no hand that would keep a text from scrolling"`. The text moves and the grid doesn't, down to right above 50%.
- **Write to one who sleeps.** Run `verify prove "keeps the field one writes in to one who sleeps until it is sent, and then has its own conversation"`. The keys stay up while one writes; its own conversation comes as they go down.
- **Press.** Run `verify prove "selects by a tap, and lets go of it by one beside"`. Run `verify prove "leaves nothing of what is for a mouse beside a card one tapped and let go of"`. Run `verify prove "finds what floats over the grid, and a card's dots and menu, as large as it is"`. 44 pixels on the screen, whatever the zoom.
- **Hold.** Run `verify prove "lifts a card that is held, and moves that then"`. Run `verify prove "asks for its menu, held and let go where it was"`. Run `verify prove "asks for an uplink's menu, held on it"`. Run `verify prove "selects several by a frame, held where nothing is; let go there, it is the grid's menu"`. Run `verify prove "takes a note out of its group by its row, once that is held"`. It is lifted before it moves; let go in its place, the menu comes.
- **Carry a note.** Run `verify prove "groups a note held at its head or on its text, at 100%"`. Run `verify prove "groups a note held at its head or on its text, at 64%"`. Run `verify prove "groups a note held at its head or on its text, at 41%"`. Run `verify prove "groups a note held at its head or on its text, at 13%"`. Run `verify prove "lifts a note by a link in it, which isn't followed nor carried off"`. Run `verify prove "lifts it though the finger shakes"`. Run `verify prove "says what comes of it above the finger, on the screen, with the ring around it"`. Run `verify prove "puts it into a group, and takes one out of it by its row"`. Run `verify prove "selects it by a tap and scrolls it by a swipe still, and lifts none that is written in"`. Run `verify prove "moves the map along near the edge of the screen, to a note that was out of sight"`. Run `verify prove "moves it no further than a third of a screen past the last card"`. "Group with …" is above the finger, and the groups on the server are what was let go.
- **A second finger.** Run `verify prove "draws an uplink from a card's dot at once, which a second finger drops, in another sector too"`. Run `verify prove "puts down what it had lifted as a second one comes"`. Run `verify prove "doesn't scroll the text two fingers are on, which move the grid"`. Nothing comes of what the first had begun.
- **What the browser would carry.** Run `verify prove "leaves a link under a finger that is held to the grid, and to a mouse the browser's own way with it"`.

## Gotchas

- A hold is 350 ms: a step that waits less is a tap.
- WebKit gets no real touches from a driver: there a finger is pointer events of our own, which tell nothing of its long press.
- Told slowly, a swipe looks like a finger at rest, which throws nothing: `swipe` says when each move was done.
- A laptop with a mouse and a touch screen can't be made here: that a finger there scrolls a text with the hand picked is read from the code.
- How a throw feels, whether 350 ms are right, and what a real phone's browser does by itself on a long press, only a phone tells.
