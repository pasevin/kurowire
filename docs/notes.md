---
title: Notes
description: "Shared memory in Markdown that you and your agents edit, and who sees each note."
---

![Four notes, Roadmap, Tasks, Ideas and Context, beside two agents who read and write them.](media/memory.webp)

A note is a Markdown document of the project. You write in it on the grid, and agents read and edit it with Pi's own document
tools, all at the same time. The tag beside its name says which agents are told that it exists:

| Visible to | Which agents | For example |
| --- | --- | --- |
| **Global** | Every agent on every grid, in any project. They read it, you edit it | A house style, your accounts and servers, how you like to work |
| **Grid** | Every agent on this grid, in all its sectors | A roadmap, tasks, decisions |
| **Linked** | Agents with an uplink to it, or whose cell has one, and operators | A draft, the notes of one investigation |

## Change who sees it

Press the tag, or right-click the note. Agents are told from their next step. A new note is for the whole
grid, one you make from a cell's menu for that cell.

## Several on one card

![Four notes as a group on one card, the list at the left and the open one beside it, and a single note in pink beside it. Three of the four have a tint.](media/group.webp)

Drag a note onto another, head on head or anywhere over it: "Group with Roadmap" says at once what comes of letting go. They are
one card then, a **group**, with the list of its notes on the left and the one you press on the right. Boards and widgets can be
in one too. Laid beside another, or with only a corner over it, a note stays by itself. With a finger, hold the note until it
lifts, on its text too, and then drag it; what comes of it is said above your finger.

- **In and out:** drop a note on a group, or drag its row out of the list; it stands where you let go. In the list, dragging
  puts them in order. Escape lets go of what you drag, and with Alt a note never joins anything.
- **Without dragging:** right-click a note, **Add to a group…**, or **Take out of the group**. With several selected, press
  ⌘G. ⇧⌘G, or **Ungroup**, puts each on its own card again. In the list ↑ and ↓ go through the notes, Enter opens one,
  Alt with ↑ or ↓ moves it.
- **It counts as one:** one uplink and one "Visible to" for all in it. What you drop a note *onto* decides who sees it, and the
  uplinks of both count for the group. If other agents see a note by that, or some no longer do, the message says who, and has
  Undo. Taken out again, a note has its own back. What it brought along stays with the group, so look at its uplinks. A global
  note stays global.
- **Narrow**, a group shows its list, and the note over it with a way back.
- **From afar** it is a stack of sheets, and says what lies in it: each note with its name, and where there is room with a line of
  what it begins with. Double-click one to open it large. On a phone, tap it.
- **Its name** comes from its first note. Double-click it, or right-click, **Rename…**. With a single note left there is no
  group any more.

If somebody else, or an agent, regroups a note while you write in it, you write on at the same place, wherever it stands then.
Taken off the grid, it stays open for you until you are through.

Drag a group, or a note, on a sector's row to move it there. **Take all of it off the grid…** keeps the documents in the project;
only **Delete…** deletes them, and names each before.

## Tint it

Right-click a note, several that are selected, or a group: a row of eight tints. The whole card takes it on, gently. Zoom out, and
it gets stronger until there are no more words on the card than its name: so you see from far away which notes belong together. The
small map has the same tints. What is kept
is the tint's name, and each [theme](themes.md) has its own idea of it, so a red note is red in all of them and fits each. In a
group a note keeps its tint, at its icon in the list.

## Get it out

Notes live in Pi. For a copy as Markdown files, right-click a note, several or a group, **Export…**, and choose a folder. A group
becomes a folder of its own. What is there already is named first, and replaced only if you say so. Boards and widgets are left
out, as Pi has no file to give for them. You can also ask an agent: it writes a note to a file without reading it aloud to its
model.

## How large it is

One an agent adds is as large as its text needs, wider for a table or for code. What is longer than a
card scrolls. As agents write more in it, it grows as far as there is room around it. Drag its corner, and it stays the
size you gave it; undo that, and it grows again. An agent can choose a size too.

## A global note

A global note lives in Pi's own Global place, so it also stands at the top of Pi's sidebar. Another grid can show it:
**N** lists the global notes that aren't there yet. Agents see them whether or not a grid shows them.

## Back to one grid

Its document moves back into this project. If grids of other projects show it, Kurowire asks first,
because they lose it.

## One the project has already

An operator can put a document, a board or a widget on the grid too, if you can open it, give
a note another name and take it off again.

## Who may choose

Making a note global is for a person who may put things in Pi's Global place. An operator can choose
between Grid and Linked.

## Who may edit

Every agent that sees a note can edit it, but not a global one. What stands there holds in every project,
so it is yours to change. **Settings → This grid → Agents may edit global notes** lets the agents of that one grid do it
too. Everybody else's edits are refused, those of sessions on no grid as well.

## Delete it

Right-click the note, **Delete note…**. Its document goes too, for everyone and from every grid, and Pi can't bring
it back. It asks first and says where else the note is shown. **Take off the grid…** only removes the card. You can delete what
Pi lets you delete where it lives. An operator can do it if you ask, on its own grid; a global note only where you allow
agents to edit those. The activity, under **Everything**, says who deleted what.

An uplink to a note that everyone sees changes nothing about who sees it. It tells that agent that the note is meant for it.

An agent is told a note's name and its group, not its text: it opens what it needs. To keep a global note out of one project, use **Hide**
in that project's Settings in Pi.

## How it uses Pi

- **From Pi:** the document, its editor, and the tools agents read and edit it with. Boards and widgets that stand on a grid
  are Pi's as well. For an export, Pi's own choice of a folder, on any of your machines, and its way to write a file there: you
  can put files where Pi lets you, and nowhere else.
- **Kurowire adds:** a place on the grid, groups and tints, who is told of a note, and the lock on global notes. The lock holds
  for every agent in your Pi, on a grid or not. For a look from afar the beginning of a note is read from its document, only for
  those who may read it, and taken apart by the parser Pi has for Markdown.
- **Without Kurowire:** the documents stay in the project, or in Pi's Global place, and can be read and edited there, each by
  itself and without a tint.
