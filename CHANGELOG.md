# Changelog

## [0.14.1]

- The enlarged card and the words on an uplink fade in again. One commit is "1 commit", no longer "1 commits".
- An answer that is on your screen no longer stays marked as new.
- For plugins that build on Kurowire: what its data looks like is in `kurowire/shapes`. `kurowire/contract` keeps the two kinds.

## [0.14.0]

- **Every agent has a face now: Kuro**, the character 黒 with its eyes open. It shows how the agent does. It looks down at
  work, looks aside while it waits for another agent, opens its eyes wide and hops when it needs you, smiles when it has an
  answer you haven't seen, and sleeps when it is done. It is on cards, in cells, zoomed out, in the finder and, as an icon,
  in Pi's sidebar.
- **Whose model an agent runs on** stands beside its name now: the mark of Anthropic, OpenAI, Google or whoever makes it.
  From afar a model's name is there whole or not at all, which leaves the role more room.
- Kuro waits on an empty grid, too. It looks at your pointer and at what you write, and falls asleep when nobody comes.
- Fixed: in a small window or on a phone, the field for your goal on an empty grid was out of reach. The list of sectors
  starts folded there, so the grid has room.

## [0.13.0]

- **Global notes are yours to edit.** What stands in one holds in every project, so agents read it and can't change it. Any
  tool that would is refused, also in a subagent and in a session that is on no grid.
- The new guardrail **Agents may edit global notes**, in a grid's settings, lets the agents of that grid do it. It is off
  at first, on the grids you have too.
- A note's tag and the Add note dialog say who may edit a global note.

## [0.12.0]

Kurowire's parts are tools, and it no longer tells you or your agents how to use them.

- **Agents are told what they can do, not how to work.** That comes from their role, their brief and you. The standing
  orders Kurowire added are gone, such as "work out whom it needs", "commit as you go" and "say where you stand".
- **Operator is an ability, not a job.** An operator can spawn agents and arrange the grid. The built-in role by that name
  has no brief now. For an agent that hands out work and brings the answers together, there is the new role **Lead**.
  Agents already on your grids keep the brief they have.
- **A note says who sees it:** every agent on every grid, in any project (Global), every agent on its grid (Grid), or the
  agents with an uplink to it, and operators (Linked). A tag beside its name says which, and a press on that changes it.
  A new note is for its whole grid. The ones you have stay with the agents they are linked to until you say otherwise.
- A global note lives in Pi's own Global place. Every grid can show it: **Add note** lists them. Making a note global is
  yours alone. Operators can choose between Grid and Linked, with `add_note` and `change_note`.
- **Eight protocols instead of four, as examples.** New: Two attempts (the same task in two git worktrees), Second opinions
  (three answers to one question, compared), Writers' room (a cell around one draft) and Night watch (one agent that wakes
  itself up). Protocols you saved come first, on the start page too.
- An empty grid asks what you want to do, and shows another idea each time.
- The New sector dialog is shorter: protocols are pictures with a name, and the one you pick says what it is for.
- The dialogs, the settings and the guide say what each part does and give examples, no rules.
- Deleting a grid while Kurowire was reading one of its sectors from git could take Pi's server down. In a large
  repository that takes a second or more. It no longer does.
- A note's card has the name its document has in Pi, also after you rename it there.
- What you add from the project ("Add something already here") goes to a free spot. It landed on what stood in the middle.

## [0.11.0]

- The plugin is `pasevin.kurowire` now. It was `ghost.kurowire`. Your grids come over by themselves at the first start,
  with their agents, tasks, messages, notes and sectors, and so do saved roles and protocols. A grid's address is new.
- In scripts, the grid's tools are under `pasevin__kurowire__grid`.
- An agent that waits for others isn't taken for done. With many at work at once, its "Waiting for the review." could go
  back as the answer to its task.
- When an agent fails on what it was waiting for, whoever asked is told so. They got its earlier words instead.
- Tasks given out together never share an id. When ten went out at once, one was lost in about 1 of 30 cases: nobody got
  its answer.
- What you write in a note stays where you write it when an agent arrives. What you typed in that moment could land at the
  note's start, with the caret left there. In Pi's Mac app nearly every agent did it.
- MIT license.

## [0.10.1]

- Writing in a note goes on while agents arrive. Each new agent's card took the caret away, and what you typed was lost
  or taken for the grid's keys.
- Pi's command menu (⌘K) lists Kurowire's commands again. Its search field counted as writing on the grid, which turns
  them off.
- Pressing a card's head leaves the keys to the grid. While its conversation was still loading, the message box took them.
- After finding an agent by name, the next key goes to nobody else. A card beside it that was still loading took the caret:
  what you typed then was in another agent's message box.
- "Take out of its cell" in an agent's menu can be undone, as dragging it out could.
- An agent opened in a cell at the edge of the window is shown whole: the view moves along.
- `.agents/skills/verify-kurowire`: a skill for agents who work on Kurowire, that drives all of it and counts what ran.

## [0.10.0]

- An empty grid asks for a goal. An operator takes it, builds the crew and stays in view with it while it grows. The
  protocols are there below, and a single agent.
- Guardrails, in the grid's settings: whether operators spawn agents and how many there may be, whether they merge,
  whether agents push and open pull requests, and how many messages an hour. Operators are told what holds and what is
  yours. Nothing changes on a grid until you change it.
- An operator can save its crew as a protocol when you ask it to, and offers to when one has done well.
- Agents an operator spawns gather around it, three to a side, on lower cards that all fit in one look. They stood in one column.
- The sector you are in has an even tint in neon, without a line at its left; the activity has dots in place of lines.

## [0.9.2]

- Writing to a cell or to several agents closes its dialog at once. It waited until every session had woken up.
- A cell shows what was asked of it, not the line that tells the agent it answers for the whole cell.

## [0.9.1]

- A press anywhere in a card's message box puts the caret there. Since its last row holds the model and the cost, more than
  half of the box took no press.
- The box keeps its card's tint while it is pointed at and written in.
- A new sector asks who works there with each crew drawn and in plain words, instead of a list of names. Its branch is one
  line, opened to be changed.

## [0.9.0]

- Agents have names of their own from the start (Nova, Kaito, Iris…), not their role's, which stands beside it. So have
  those of the protocols that come with Kurowire, and operators are told to name who they spawn the same way.
- An agent named anew is so everywhere: its card, its session, and in the briefs of others that name it. An agent on no
  grid may do it too when asked, with `rename`.
- The line under a sector's status shows how far its work is, with the percentage beside it, and only while it goes on.

## [0.8.0]

- An operator's card is teal, not red, which read as an error; in neon it is magenta. The field one writes in has the tint
  too, and so have its role and its icon in Pi's sidebar. Notes there are amber, as on the grid.
- Every card says its agent's role in a tag under the name, and always there: open, collapsed, from afar and in a cell.
- Pi's own theme is calm: an uplink with work on it only moves, slowly, and nothing glows or breathes. Neon keeps all of
  that, and shines more.
- Pointing at the button that folds a crew away lights up the ways to its agents in other sectors as well. Folded, each is
  a small round mark in its sector's colour; a press on one still goes there.

## [0.7.1]

- An operator's card is on red paper, so it stands out among those it leads.
- An uplink with work on it pulses with light in every theme, not only in neon, and stays wide enough to be seen from
  afar. All of them move on one beat, at a quarter of what they cost to draw before.
- Zoomed out, a cell shows its name, how it does and its agents; no more of its rows come through.
- Zoomed out, agents keep their colour: they took the notes' tint. In neon a running card has its bright edge there too.

## [0.7.0]

- A cell is a card of its own now, not a frame around cards: agents who work as one, a row for each with whose model it is,
  what it was asked for, how it does and for how long, on a line that sparks when two of them talk. It says how all of it
  does, what it cost and which notes it reads, and is as large as who is in it: no gaps. A press on a row opens that
  agent's conversation beside the rows. Cells there were become such cards, where their frames stood.
- A cell has a goal its agents are told, an operator who leads it, and notes all of it reads and edits, given when it is
  made or later, by you or by the operator. Give it a task and one of it answers for all; they talk to each other when it
  helps. Nobody in a cell spawns agents.
- Pointing at the button that folds an operator's crew away lights up the cards and uplinks that would go.
- Notes have a tint of their own and the page's sans-serif letters. The grey strip over a note is gone; **Edit** floats at
  its corner while you point at it.
- What a card runs on, its context and its cost show in the composer's last row, only while you point at the card or write
  in it.
- Sectors say what they are: git worktrees, with what that gives and when to want one, in **New sector**, the list, the
  settings and the README.
- Keys no longer stick out of the menus. An agent's status stands in the middle of its card's head.
- A redo pressed right after an undo waits for it.

## [0.6.0]

- Collapsed cards show the job, not the messages: whose model it is, the agent's name, how it does in one word (Ready,
  Running, Waiting, Needs you, Failed, Stopped, Done), what it was asked for with the tools it uses for it, what it cost
  and how long it took. Nothing it says is on them, or kept for them. Zoomed out, every card shows the same.
- An operator's card counts the agents it leads; a press folds them away behind it, with a mark while one runs, failed or
  needs you.
- How long a job runs counts from when it was asked for, over a reload too.
- Open cards have the same head. A link leaves the agent that leads with a small ring, and a task's name is on a link
  only where the card it goes to shows its conversation.

## [0.5.0]

- Cards collapse: to a small card that says live what its agent does, what it answered last, its model, how full its
  context is and what it cost. One by the button on its head, those selected with **C**, a cell from its menu, every
  agent, new ones too, with **⇧C**, the button by the zoom or Grid settings. For you, on your device.
- Zoomed out, cards say the same in letters that can be read, sized to the card.
- A large grid is smooth: conversations load where they can be read, one a frame, never while you move about. With 30
  agents, zooming out no longer stops the page for two seconds. Collapsed, an idle agent's session may sleep.
- A cell stays when nobody is in it, until it is dissolved: drop agents in it, spawn them there, move it. **New cell** on
  a right click makes an empty one.
- In Pi's sidebar a press on an agent shows its card on the grid; its session opens from its menu. Every sector and cell
  has a line of its own, with who is in it and a **+** for a new agent there; notes stand under Notes; agents have an
  icon. A press on a sector or a cell shows it on the grid.
- Cards that open or load no longer take the caret from where you are.

## [0.4.0]

- In Pi's sidebar each grid is a folder: its agents and notes open below it, a cell's or a sector's under its name, and
  the project's list keeps to its grids and to who is on none. Folded, a grid shows how many agents are on it and a mark
  when one works, failed or answered. Folds are kept on each device. Projects without a grid look as before.
- An agent's menu in the sidebar has "Show on its grid".

## [0.3.0]

- Pi's own controls in a card work: the model and the effort, figures, menus. Their presses no longer reach the grid.
- A double click counts only when both presses were on the same thing: on a card's head it opens it large, on a cell's
  name it renames it.
- Moving an agent to a sector where another stands no longer stops the Pi.
- The grid's keys leave you alone while you write, in a note's editor too, Undo and Select all included.
- Enter writes to the selected agent from however far away; merging and closing look at git again as they open.
- Operators choose the model and effort of the agents they spawn, and change them later. Protocols keep them.
- An agent outside a grid may start one with a crew it describes: agents, cells, notes, uplinks, models.

## [0.2.0]

- The name is Kurowire, with words of its own: grids, sectors, operators, uplinks, tasks, cells, protocols, daemons.
- An optional neon theme (⇧N): a dark grid with uplinks that glow, for each person on their device.
- An agent refused on a frozen grid is no longer told it will hear when the grid goes on: the person tells it.

## [0.1.0]

- Live agent cards on a grid, uplinks, tasks whose answers come back by themselves, sectors on git worktrees, cells,
  notes, protocols, daemons.
