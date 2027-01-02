---
title: Keys and commands
description: "Every key and every command of the grid, and how to change them."
---

Every key can be changed in Pi's own settings, and every command is in ⌘K under "Kurowire".
While you write in a card or a note, the keys are that field's: Undo and Select all too. Only zooming by
`⌘/Ctrl` with `=`, `-` or `0` still zooms the grid.

## Every command

| Command in ⌘K | Its id | Keys |
| --- | --- | --- |
| Spawn agent… | `add-agent` | `A` |
| Add note to the grid… | `add-note` | `N` |
| New sector (git worktree)… | `open-sector` | `T` |
| Protocols of the grid… | `protocols` | `B` |
| Roles of agents… | `roles` | none |
| Daemons of the grid… | `daemons` | none |
| Show or hide the grid's activity | `activity` | `I` |
| Find an agent… | `find-agent` | `/` |
| Select on the grid | `select` | `V` |
| Move around the grid | `hand` | `H` |
| Uplink selected agents | `link` | `L` |
| Group into a cell, or notes on one card | `cell` | `⌘/Ctrl` `G` |
| Dissolve the cell, or ungroup the notes | `ungroup` | `⌘/Ctrl` `⇧` `G` |
| Undo on the grid | `undo` | `⌘/Ctrl` `Z` |
| Redo on the grid | `redo` | `⌘/Ctrl` `⇧` `Z`, `⌘/Ctrl` `Y` |
| Select everything in the sector | `select-all` | `⌘/Ctrl` `A` |
| Close the large agent while nothing is written there, or clear the grid's selection | `clear` | `Esc` |
| Remove the selection from the grid | `remove` | `Backspace`, `Delete` |
| Open the selected agent large, and write to it | `focus` | `F` |
| Write to the selected agent | `write` | `Enter` |
| Fit the sector in the view | `fit` | `⇧` `1` |
| Zoom to the selection on the grid | `fit-selection` | `⇧` `2` |
| Zoom in on the grid | `zoom-in` | `⌘/Ctrl` `=`, `=` |
| Zoom out of the grid | `zoom-out` | `⌘/Ctrl` `-`, `-` |
| Zoom the grid to 100% | `zoom-reset` | `⌘/Ctrl` `0`, `0` |
| Back to where you looked before an operator moved your view | `view-back` | `⇧` `B` |
| Tidy up the grid | `tidy` | `⇧` `T` |
| Next agent that needs you | `next-waiting` | `.` |
| Next sector | `next-sector` | `]` |
| Previous sector | `previous-sector` | `[` |
| Move the selected cards left | `nudge-left` | `←` |
| Move the selected cards right | `nudge-right` | `→` |
| Move the selected cards up | `nudge-up` | `↑` |
| Move the selected cards down | `nudge-down` | `↓` |
| Collapse or open the selected cards | `collapse` | `C` |
| Collapse or open every agent | `collapse-all` | `⇧` `C` |
| Freeze or unfreeze the grid | `freeze` | none |
| Kurowire theme… | `theme` | none |
| Switch between Pi's own look and your theme | `neon` | `⇧` `N` |

In Pi's settings for keys a command has its whole id: `pasevin.kurowire.` before the one here.

From afar, **Tab** goes from card to card, and each is selected as you come to it. Near, it goes through what is on a card.

## With the mouse

| Do | What happens |
| --- | --- |
| Drag from a dot on a card's edge | An uplink. Over empty space: a new agent, uplinked |
| Drag a card's head | Moves it, into a sector or a cell too |
| Drag over empty space, or Shift-click | Selects |
| Right-click the grid, a card, a note or a cell | What can be done there |
| Double-click a collapsed card | Opens the conversation large |

## How it uses Pi

- **From Pi:** its command menu, and its settings for keys, where you give a command other keys.
- **Kurowire adds:** the commands above. They only do something while a grid is on the page and you are not writing.
- **Without Kurowire:** Pi has keys and commands of its own.
