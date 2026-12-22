# Relay

A canvas for running many agents at once. Each card is a live Pi session. Links let agents hand work to each other,
tracks give each line of work its own git branch and folder, and an answer always finds its way back to whoever asked.

## Start

In a project: **New → Relay canvas**. An empty canvas offers four blueprints; **Build and review** is a good first one.
Write to the Lead in its card. Or ask any Pi session with Editor in the project: "Start a Relay canvas from the
build-review blueprint and have it do …".

## The words

| Word | What it is |
| --- | --- |
| **Agent** | A card with a session of its own, a role and a brief. |
| **Lead** | An agent that may recruit others, link them, and open and close tracks itself. It reaches every agent. |
| **Link** | Lets two agents, on any tracks, hand off to and message each other. No link, no contact. |
| **Handoff** | Work one agent gives another. The final answer goes back by itself; several can come back together. |
| **Track** | A line of work with its own canvas. By default also its own git worktree and branch. |
| **Landing** | Merging a track's branch into the project's current branch, on this machine. Relay never pushes. |
| **Team** | Agents framed together. They all reach each other, and a link to the team reaches every member. |
| **Note** | A Markdown document of the project that you and the linked agents write in. |
| **Blueprint** | A saved arrangement of agents, teams, notes and links, offered on every canvas. |
| **Schedule** | A prompt sent to an agent by the clock, while Pi runs. |

## The canvas

- **Link:** drag from a dot on a card's edge to another card. Let go over empty space to add an agent, linked.
- **Move:** drag a card's head. It aligns with its neighbours; hold Alt to move freely. Drop it on a track to move the
  agent there, or in a team's frame to join it.
- **Select:** drag over empty space, or Shift-click. **Look around:** scroll, hold Space and drag, or use the hand.
  Ctrl/⌘ and scroll, or pinch, to zoom.
- **Read a link:** a lit, flowing line is work under way, from who gave it to who does it. Click any link for what went
  over it, or to remove it.

| Keys | |
| --- | --- |
| A, N, T, B | Add agent, note, track; blueprints |
| Enter, F, Esc | Write to the selected agent; open it large; close or clear |
| . | Next agent that needs you |
| / | Find an agent |
| [ ] | Previous and next track |
| I | Activity |
| L, ⌘G, ⇧⌘G | Link the selection; make it a team; dissolve |
| ⇧T, ⇧1, ⇧2, 0 | Tidy up; fit the track; fit the selection; 100% |
| ⌘Z, ⇧⌘Z | Undo, redo |

Every key can be changed in Pi's own settings, and every command is in ⌘K under "Relay".

## Tracks and your files

- A track's folder is beside the project, in `.relay/<project>/<branch>`. What git ignores (dependencies, `.env`) is
  copied there so it runs at once; build outputs are not. **Agents there can read what is in `.env`.**
- Landing is refused, changing nothing, while either side has uncommitted work or the merge would conflict.
- Closing a track deletes its folder and branch and archives its agents. Work that wasn't landed is kept in git under
  `refs/relay/closed/…`; `git branch rescued <that ref>` brings it back.
- Leads may open and close tracks. Landing is yours, unless you allow it in **⋯ → Canvas settings**.

## Limits

- There is no limit on agents. Each one that works uses your model quota, so the settings have an optional limit on
  messages an hour. **Pause** holds everything the agents send each other; **Stop all** ends their runs.
- Agents on the same track share its folder. Links limit who talks to whom, not which files an agent can open.
- Tracks need git and macOS or Linux on the project's machine.

## For agents

An agent on a canvas is told at each request who it is, where it works and whom it reaches. It has `hand_off`,
`message_agent` and `report_status`; a lead also `recruit_agent` and `open_track`, and in scripts the rest under
`ghost__relay__canvas`. Its session's own agent-to-agent messaging is switched off while it is on the canvas.

## How it is built

`contract.ts` the kinds · `board.ts` the rules, pure · `git.ts` tracks on git · `ops.ts` what people and leads do ·
`engine.ts` answers brought back, schedules · `briefing.ts`, `worker.ts` what agents are told and their tools ·
`canvas-view.tsx` the canvas · `routing.ts`, `geometry.ts` lines, snapping, tidying · `stores.ts` what moves without
rendering.

`npm test` runs everything but the browser; `PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test` runs that too,
each on a Pi and a repository of its own. Node 26.15.1.
