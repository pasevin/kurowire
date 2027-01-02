# What no run reaches, and why

`verify coverage` holds the plugin to this list: a function that never ran and isn't here fails it. Each line is the function as `coverage` names it, and the reason. When one of these starts to run, take its line out.

## Nets under calls that don't fail here

What is done when Pi itself refuses or fails in the middle of something. Each only swallows or reports the error, so that the rest goes on.

- `ops/settling.ts things.remove({ thing }, root).catch()`: a fence that is gone already when an agent leaves the grid.
- `ops/agents.ts stop(agent.id, root).catch()`: a session that can't be stopped before it is archived.
- `ops/agents.ts tAway(place, agent.id, true, root).catch()`: a session Pi won't archive; it is reported.
- `ops/agents.ts etAway(place, session, true, root).catch()`: the same for a new session whose card couldn't be put on the grid.
- `dismissed.ts ntime.value.host, forgetBack, ctx).catch()`: the look after who was dismissed fails; it is reported, and done again in five seconds.
- `ops/agents.ts tAway(place, session, false, root).catch()`: a session Pi won't bring back.
- `ops/agents.ts setAway(place, id, true, root).catch()`: one that was brought back, couldn't be settled, and that Pi won't put away again.
- `ops/agents.ts  => without(now, [session]), root).catch()`: a new session whose card couldn't be put on, on a grid that is gone by then.
- `ops/agents.ts endTasksOf(id, root).catch()`: the tasks of one that left a grid can't be ended; it is reported, and the engine ends them at its next look.
- `ops/settling.ts OptionalCallExpression`: a session is settled twice at a time, and the first try fails; that says so itself, and the second goes on.
- `ops/settling.ts settle(session, root).catch()`: a session that can't be settled as it leaves a grid; it is reported, the next ones are, and it is tried again as the server starts.
- `ops/settling.ts board.agents, board.sectors, root).catch()`: a grid that can't be read as the server starts; it is reported, and the others are looked at.
- `server/grid.ts w, agents, row.board.sectors, ctx).catch()`: where a deleted grid's agents worked can't be written down; the grid is deleted all the same.
- `dialogs/on-grid.ts  .catch()`: the server doesn't say where sessions are; it is asked again as one is put on.
- `grid/leaving-steps.ts  .catch()`: a session off the grid that can't be asked whether it works counts as one that doesn't.
- `ops/protocols.ts modelOf(id, root).catch()`: a session whose model can't be read while a protocol is saved.
- `ops/notes.ts .get(Workspace, { workspace: to }).catch()`: Pi's Global place refuses to be opened at all. To who may not put a note there it only says so, and that is proven.
- `ops/ending.ts stop(id, root).catch()`: a session that can't be stopped by the kill switch, the others still are.
- `ops/ending.ts callOff(off, root).catch()`: an agent in Pi's archive can't be told that who gave its task was dismissed; it does nothing.
- `queue.ts stopping.catch()`: a stop that failed in the session; whoever asked for it hears so.
- `server/tasks.ts callOff(task, root).catch()`: a session that can't be told that its task was taken back; whoever took it back reads so.
- `runs/watching.ts OptionalCallExpression`: Pi's terminals can't be listed, on a machine whose helper is too old to keep any; what runs outside of them is seen all the same.
- `server/callers.ts notHere`: Pi takes the tools away from an agent off the grid before this could refuse them (proven: "are told so when a person takes them off the grid while they work").
- `glance/feed.tsx ended.set()`: a conversation Pi stops showing while its card is collapsed keeps what it said last.
- `grid/guided.ts OptionalCallExpression`: a page answers an operator that no longer waits, or a grid that is gone.
- `lock.ts )).wrote({ thing }, ctx), context).catch()`: a note can't be made larger for what an agent wrote; it is reported.
- `former.ts untime.value.host, bringOver, ctx).catch()`: grids of before 0.11 that can't be brought over yet; it is reported and tried again.
- `former.ts stopped`: the server stops while they are brought over; the next start goes on where it was, by the same keys.
- `server/roles.ts me.value.host, bringOldRoles, ctx).catch()`: roles of before 0.16 that can't be brought over; it is reported, and the next start tries again.
- `questions/held.ts ep({ id, reply: now.reply }, ctx)).catch()`: what one filled in can't be kept; it is on the page still, and is kept with the next letter.
- `ends/held.ts  .catch()`: the end of a conversation can't be read from its session, as Pi is out of reach. The conversation itself comes then, which is proven ("has the conversation itself come where its end can't be had").
- `ends/store.ts asServer(forgetGone).catch()`: what those who are gone said last can't be forgotten just now; it is reported, and tried again ten minutes later.
- `past.ts adTask({ id }, BACKGROUND_CONTEXT).catch()`: the words of a task can't be read, as Pi is out of reach; the activity says so in their place.
- `phone/known.ts known().all }, BACKGROUND_CONTEXT).catch()`: Pi can't keep which hints somebody has had. This device knows it, and the next page says it again.
- `questions/by-pi.ts read.then()`: who asks by Pi's own way can't be read just now; what is known stays, and the next change reads it anew.

## Never run by how they are made

- `runs/line.tsx onDoubleClick`: the first press opens the window over the line, so the second isn't on it. On a page that is slow to open it, this keeps the card from opening large.
- `store.ts migrate`: a stored grid is brought to the newest version in one step, which does the work of the versions between (proven by `verify upgrade`).
- `store.ts board.cells.map()`: the same, inside the step to version 2.
- `former.ts implement`: a grid of before 0.11 answers nobody. It is only there to be read.
- `grid/view.ts requestAnimationFrame()`: a card that is asked for before the page has drawn it is waited for. On a machine that keeps up it is there already.
- `grid/guided.ts requestAnimationFrame()`: the same, for a card an operator shows.
- `questions/store.ts migrate`: questions as they were first stored. No release had that, only a Pi in which they were tried; `verify upgrade` goes from release to release.
- `cards/still-footer.tsx Plain`: Pi calls for it only where another plugin draws the row below the message box itself and leaves the rest to this.
- `cards/rows.tsx PlainFoot`: the same, for the row below an answer.

## Not here

- `press.ts byFinger`: tells a finger's press from a mouse's while the hand is picked, on a machine that has both. None can be made here: with a mouse alone a sheet lies over the grid then, and with a finger alone there is no hand.
- `grid/stage.ts onPinch`: a trackpad's pinch as WebKit alone tells it. `verify webkit` proves it there; this counts in Chromium.
- `grid/stage.ts pinchOf`: the same.
- `questions/place.ts place`: WebKit alone needs the buttons of a form held at the edge of a zoomed card. `verify webkit` proves that they are in reach there; this counts in Chromium.
- `questions/place.ts ReturnStatement`: the same, let go of.
- `icons.tsx ClockIcon`: stands by "Needs you". Pi Roam 1.11 says that of no session yet; what the word looks like is proven in `glimpses.test.ts`.
- `glance/foot.tsx charsOf`: draws what an agent cost; scripted models cost nothing. The words are proven in `glimpses.test.ts`; the drawing is seen on a real model.
- `glance/foot.tsx Array.from()`: the same.
- `glance/foot.tsx charsOf(words).map()`: the same.
- `machine.ts shell`: a project on a Windows machine, which is told that sectors need macOS or Linux.
