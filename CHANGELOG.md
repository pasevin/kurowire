# Changelog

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
