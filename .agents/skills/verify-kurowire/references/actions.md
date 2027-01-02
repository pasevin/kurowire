# What a person's press does

Every way the page changes something, and whether it asks first. What agents do with their tools isn't meant.

`verify doctor` and `npm test` hold this list to the plugin as far as its text says it: in the page's files (`.tsx` and `grid/`) each call of a method that people may call on the grid or the library, as `edit.stop(`, `edit?.stop(` or `edit["stop"](`, whatever stands before the dot, is on it as often as it is there (`×2`: twice). It fails for one more or one less, and where methods are taken out of `edit` by their names. It doesn't see a method taken out of `edit` where a function names what it is given (`({ stop }) => stop(…)`), one handed on without a call, one called by a name put together as it runs, a helper elsewhere that does the call, or another button that calls what is listed already (`acts.remove`). Whether an action asks isn't checked here but by the test named beside it.

## The line

- **Asks first** whatever takes something off the grid, always, though an undo brings it back: a press or a key may have gone where it wasn't meant to. So does what ends work under way, what an undo doesn't bring back in full, and what reaches other projects.
- **Is done at once** what leaves everything on the grid and an undo brings back whole, or what only adds.
- The question says by name what ends, what stays and what doesn't come back. Of many cards at once, or all of a sector, it says that first. The keys start on Cancel, so a key that is held or pressed twice changes nothing, nor does the second press of a double click. That holds but in Merge, whose first field is its message: Enter there does nothing. Escape and Cancel change nothing, and its button names the action.
- What it asks may be settled while it is open, by somebody else or by itself: then it says so, and has only the way out.
- A name with "…" opens something first. The name of another sector gets one while moving there would ask.
- Undo and redo ask as the step itself does: an agent may have begun to work since.
- The Undo beside a message takes back what that message says. It goes once something else was done to the same cards. No message moves while others show.

## Asks first

| Action | From | Asks | Call | Proven by |
| --- | --- | --- | --- | --- |
| Stop an agent, several, a cell | Menus | Always | `dialogs/stop.tsx edit.stop` | `verify prove "stops only once one says so, and says who goes on by what it still waits for"`, `verify prove "says so when who was to be stopped is through meanwhile"`, `verify prove "spawns one more by its foot, and stops all of it at once"` |
| Stop what runs in the background | Its line on a card, "in the background" at the top; or with its agent, by the switch in Stop, Remove, Close sector, Merge and the kill switch, which is on where all is to end or its folder goes | Always | `runs/dialog.tsx edit.stopRuns` `runs/ends.tsx edit.stopRuns` | `verify prove "opens whole by a press, isn't counted once one says so, and stops only after a question"`, `verify prove "says as an agent is removed what of it goes on, and ends that too if one wants"` |
| Kill switch, which ends the commands of daemons too | "running" at the top, "Kill switch" there while only something in the background or such a command runs | In its own card, which says the same as Stop; on a phone in a sheet | `runs/ends.tsx edit.stop` `runs/ends.tsx edit.stopLooks` | `verify prove "freezes the grid and unfreezes it, and the kill switch stops who works"`, `verify prove "is ended by the kill switch while no agent works"` |
| Remove agents, cells with their agents, several cards | Menus, Delete, redo | Always | `grid/leaving-steps.ts edit.remove` `grid/leaving-steps.ts edit.dissolveCell` | `verify prove "asks of an agent at rest, by its menu, by the keys and as it is done again"`, `verify prove "says what ends with who is at work, by the menu and by the key"`, `verify prove "says first that many go at once, or all of a sector, and Undo brings back who led whom"`, `verify prove "lets nothing through that is held or pressed twice, nor Enter after it"` |
| Take off the grid, keep the session; take a note off | Menus, Delete, redo | Always. Its undo asks where an agent works by then and its folder would be another | `grid/leaving-steps.ts edit.remove`, back by `grid/leaving-steps.ts edit.putBack` ×2 | `verify prove "says which tasks and daemons end with one that is taken off and kept"`, `verify prove "says where one works that is taken off and kept, and asks as it is put back in the middle of that"`, `verify prove "asks of a note, in few words, by its menu, by the key and as it is done again"` |
| Dissolve a cell | Its menu, `⇧⌘G`, redo, the undo that made it; grouping all of a cell's agents anew | Always | `grid/cell-steps.ts edit.dissolveCell` ×2, back by `grid/cell-steps.ts edit.putBack` ×2 | `verify prove "asks of a cell, whether its agents go or stay, by its menu, by the keys, and as it is made and unmade"`, `verify prove "puts agents grouped anew back in the cell they were in"` |
| Take a protocol off again | Its undo | Always | `grid/leaving-steps.ts edit.applyProtocol` puts it on, at once | `verify prove "puts a protocol on from the start page, and Undo takes all of it off again"` |
| Move to a sector | Menus, a drag on its row, undo, redo | While an agent among them works and its folder would be another | `grid/leaving-steps.ts edit.moveAgents` | `verify prove "moves an agent at work only once one says so, by its menu, by a drag and by an undo"`, `verify prove "moves one that rests at once, and an undo puts it back in its cell"` |
| Take a task back | Activity | Always | `dialogs/take-back.tsx edit.takeBack` | `verify prove "shows what goes round in the activity, and takes a task back"` |
| Merge a sector | Its bar, its menu | Always; its button says whether the sector is closed too | `dialogs/merge.tsx edit.mergeSector` | `verify prove "offers a merge in a sector's bar once there is something to, and says what closes with it"` |
| Close a sector | Its menu | Always | `dialogs/close.tsx edit.closeSector` | `verify prove "offers a merge in a sector's bar once there is something to, and says what closes with it"` |
| Delete a daemon | Daemons | Always | `dialogs/delete.tsx edit.removeDaemon` | `verify prove "starts a daemon, runs it, holds it and deletes it"` |
| Delete a protocol | Protocols, the library's page | Always: every grid loses it | `settings/gallery.tsx edit.removeProtocol` | `verify prove "saves the sector as a protocol, puts it on again, and deletes it"`, `verify prove "lists the protocols on the library's page, and deletes one's own"` |
| Delete all defaults, roles or protocols | The foot of their section | Always, once for all: no project offers them, nor what an update adds | `roles/held.ts edit.removeDefaults` `settings/gallery.tsx edit.removeDefaults`, back by `roles/held.ts edit.bringDefaults` `settings/gallery.tsx edit.bringDefaults`, at once: it only adds | `verify prove "deletes all defaults by one question, and brings them back"`, `verify prove "deletes and brings back the default protocols, and invites to save the first of one's own"` |
| Set a changed default protocol back | Protocols, "Set back…" | Always: what was changed in it is lost. A role is set back by Save, after it is shown | `settings/gallery.tsx edit.putProtocol` ×2, the other a new name | `verify prove "renames a protocol, a default too, and sets that back"` |
| Save a protocol over another | Save as protocol, with a name that is taken | Always: what was in it is gone | `dialogs/save-protocol.tsx edit.saveProtocol` | `verify prove "asks before a protocol takes the place of the one of its name"` |
| Delete a role | Roles | Always: grids lose it, a global one those of every project. It says what is offered instead, and that it can be put back | `roles/held.ts edit.removeRole` | `verify prove "deletes one only once one says so, and puts it back"` |
| Keep a global role in one project only | Roles, "Offered in" | Always: every other project loses it | `roles/held.ts edit.saveRole` | `verify prove "makes, renames, copies and moves one, and asks before other projects lose it"` |
| Leave the settings, or the roles over an agent's dialog, with something written | Escape, a press beside it, Done, Close, Cancel, Save and use; a protocol put on or saved from there | While anything is written and not saved, in whichever role or for the system prompt. From section to section it stays. Their page in Pi can't ask: it keeps it in this tab, and has it there when one comes back | None: it only leaves | `verify prove "asks at every way out while anything is unsaved, in a role one isn't looking at too"`, `verify prove "keep what isn't saved from section to section, and ask once for all of it before it is lost"` |
| Delete a note with its document | Its menu, "Delete note…"; one question for all that are selected. An operator's `delete_note` | Always, and there is no undo. It says where else the note is and that agents lose it. An operator is told that first, and says `everywhere` | `dialogs/delete-notes.tsx edit.deleteNotes`, asked by `dialogs/delete-notes.tsx edit.noteEnds` | `verify prove "asks before a note is deleted with its document, says where else it is, and offers no undo"`, `verify prove "is an operator's on its own grid, once it was told where else it is, a global one only where a person lets it"` |
| Export notes over files that are there | "Export…" of a note, of several, of a group | Where a file of that name is there: its button says how many it replaces. Else it only adds files | `dialogs/export.tsx`, by Pi's own files | `verify prove "writes a group out as a folder of files, and names what is there before that is replaced"` |
| Make a note global | Its tag, its menu | Always, by undo and redo too: agents of every project read it | `grid/steps.ts edit.setScope` | `verify prove "is every grid when it is global: another project's shows it from its own list of them"` |
| Make a global note this grid's | Its tag, its menu | While grids of other projects show it, by undo and redo too | `grid/steps.ts edit.setScope` | `verify prove "asks before other projects' grids lose it"`, `verify prove "asks as it is undone and done again, too"` |
| Delete a grid in a session | The page of one from before 0.15 | Always. It can have no agents; its notes stay in the session | `deleting.ts`, by Pi's own `removeThing` | `verify prove "isn't offered a grid of its own there, and an old one says why nobody can be on it"` |
| Delete a project's roles, all of them | The menu of "Roles" in Pi's sidebar | Always, in Pi's own words: a plugin can't add to them | None: Pi's own | `verify prove "goes with its library, and the next role brings another"` |
| Delete a grid | Settings, "This grid"; its menu in Pi's sidebar | Always. Its settings say what becomes of who is on it, by name. Pi's menu asks in Pi's own words: a plugin can't add to them | `deleting.ts`, by Pi's own `removeThing` | `verify prove "is deleted from its settings once one says so, having said what becomes of who is on it"`, `verify prove "lists every agent as Pi does once their grid is deleted"` |

## Is done at once, and undone whole

| Action | From | Call |
| --- | --- | --- |
| Move agents at rest | Menus, a drag | `grid/leaving-steps.ts edit.moveAgents`, back in their cells and places by `grid/leaving-steps.ts edit.updateAgent` `grid/leaving-steps.ts edit.place` |
| Uplink, cut an uplink | A drag, `L`, its card, its menu, a cell's notes | `grid/steps.ts edit.link` `grid/steps.ts edit.unlink` |
| Group into a cell, join and leave | Menus, keys, drags | `grid/cell-steps.ts edit.makeCell` `grid/cell-steps.ts edit.updateAgent` ×4 |
| Move, resize, tidy up | Drags, arrows, `⇧T` | `grid/steps.ts edit.place` |
| Take back what an operator arranged, or do it again | Undo beside "Boss arranged cards in Core", ⌘Z, ⇧⌘Z | `grid/arranged.ts edit.place`. Each message takes back its own; a card somebody moved since stays where it is, and one of which nothing stands any more is passed over. Proven by `verify prove "says that it arranged something, which one takes back and does again as one's own"`, `verify prove "says so of what it arranged while nobody looked, once somebody does"` |
| Put notes on one card, order them, take them out, ungroup | A drag, menus, `⌘G`, `⇧⌘G`, Alt with the arrows in the list. The message says whose sight of which note that changes | `grid/group-steps.ts edit.groupNotes` `grid/group-steps.ts edit.takeOutNotes` `grid/group-steps.ts edit.ungroupNotes`, back and forth by `grid/group-steps.ts edit.regroup` ×2; asked for by `grid/acts.ts edit.groupNotes` `grid/acts.ts edit.takeOutNotes` `grid/acts.ts edit.ungroupNotes` |
| Rename a group, tint notes and groups | Its name pressed twice, menus | `grid/group-steps.ts edit.renameGroup` `grid/group-steps.ts edit.tint`; asked for by `grid/acts.ts edit.renameGroup` `grid/acts.ts edit.tint` |
| Move notes and groups to another sector | A drag on its row, menus | `grid/group-steps.ts edit.moveNotes`; asked for by `grid/acts.ts edit.moveNotes` |
| Who sees a note or a group, on this grid | Its tag | `grid/steps.ts edit.setScope` |

## Is done at once, and changed back by hand

| Action | From | Call | Why it doesn't ask |
| --- | --- | --- | --- |
| Freeze, unfreeze | The card at the top, ⌘K | `grid/acts.ts edit.setSettings` | Nothing is lost; the top says it is frozen, with the way back |
| Guardrails | Settings, "This grid" | `settings/grid.tsx edit.setSettings` | Each says what it lets agents do, and is a switch |
| What one says to every agent | Settings, "System prompt" | `settings/prompt.tsx edit.setOwnWords` | Only once one presses Save, with Undo beside it. It asks where somebody else wrote there meanwhile: `verify prove "ask before one's text takes the place of what somebody else wrote meanwhile"` |
| Leave a run out of the count, or count it again | The list of what runs in the background | `runs/dialog.tsx edit.hideRun` | A press |
| Switch a daemon on or off, start one | Daemons | `dialogs/daemons.tsx edit.putDaemon` ×2 | A switch; a new one is filled in first |
| Run a daemon now | Daemons | `dialogs/looking.tsx edit.runDaemon` | It is what it says: one prompt, as if one wrote it, or a look, which says what came of it |
| Allow the command of a daemon that an agent wrote | Daemons, and "for you" at the top | `dialogs/looking.tsx edit.allowLook` | It is the answer to a question: the whole command stands above it. Switched off or deleted, it runs no more |
| Try a command | The form of a new daemon | `dialogs/looking.tsx edit.tryLook` | Runs what one wrote oneself, once, and asks no agent |
| Put a deleted role back | Roles, "Deleted lately" | `roles/held.ts edit.putBackRole` | It only adds; it is deleted again |
| Rename a cell or a sector | A double click, the menu; a sector on a phone in a sheet | `cells/head.tsx edit.updateCell` `rail/sector-row.tsx edit.updateSector` `dialogs/rename-group.tsx edit.updateSector` | Named back |

## Answers to agents

Not of the grid, but of the agent's session (`questions/asking-contract.ts`), so not held to this list by its text.

| Action | From | What it does |
| --- | --- | --- |
| Send, Skip | The form of a question | At once, as a message one writes. No undo: a correction is another message. `verify prove "are answered by a press, some of them now, and keep the rest"` |
| OK | A question that was closed | Puts the note away, for everyone who may answer. `verify prove "say why, with what one had begun, until one has seen it"` |
| Pick, write, "All as suggested" | The same | Fills it in, and keeps that for this person. Nothing is sent |

## Changes only what one sees

Nothing on the grid, for nobody else: no call, and so none that is held to this list.

| Action | From | What it does |
| --- | --- | --- |
| Show | Beside "Boss wants to show you Ann" | Goes there, and closes the card one had open large. What one was writing stays, and what one types next goes there: `verify prove "only offers it to somebody who writes, whose words and caret stay"` |
| Back | Beside "Boss moved your view to Ann", `⇧B` | Goes back to where one looked, folds the crews again that were unfolded for it, and says so where that sector is closed: `verify prove "brings one back as it was: its crew folded, not from a sector one went to oneself, nor to one that is closed"` |
| A sector's row | The list | Shows the sector; the one that is shown comes back to its cards: `verify prove "leaves no one looking at an empty place"` |

## A form filled in first

Its button does what it says, and nothing before that.

- An agent: `dialogs/agent.tsx edit.addAgent` `dialogs/agent.tsx edit.updateAgent`, and by a goal on the start page `welcome.tsx edit.addAgent`.
- A cell: `dialogs/cell.tsx edit.makeCell` `dialogs/cell.tsx edit.addAgent` `dialogs/cell.tsx edit.updateCell` `dialogs/cell.tsx edit.link` `dialogs/cell.tsx edit.unlink`.
- A note: `dialogs/note.tsx edit.addNote` `dialogs/note.tsx edit.pin` `dialogs/note.tsx edit.link`.
- A sector: `dialogs/sector.tsx edit.openSector` `dialogs/sector.tsx edit.applyProtocol`.
- What isn't committed in a sector, its files listed: `dialogs/merge.tsx edit.commitSector`.
- A role, new or another text for one there is: `roles/held.ts edit.saveRole`, by Save role, or Save and use from an agent's dialog. It says whom it is offered to, what it is used instead of, who on this grid keeps the text they have, and who saved it while one wrote. One that an operator changed says what it was before.
- A protocol saved: `dialogs/save-protocol.tsx edit.saveProtocol`.
- What a question says of folders and of tasks: `dialogs/ends.tsx edit.foldersAfter` `dialogs/ends.tsx edit.endedByStop`. Neither changes anything.
- A session that is there already, or several: `grid/bring.ts edit.adopt`, once `grid/bring.ts edit.checkAdopt` refused nothing. Several are asked about before, by `dialogs/put-several.tsx edit.checkAdopt`; one Undo takes all of them off, asking first, `grid/coming.ts edit.putBack` has them on again, and moves back those that moved. The dialog says what changes: its folder, its project, who has access to it.
- Another thing the project has already: `dialogs/existing.tsx edit.pin`.
