# What no run reaches, and why

`verify coverage` holds the plugin to this list: a function that never ran and isn't here fails it. Each line is the function as `coverage` names it, and the reason. When one of these starts to run, take its line out.

## Nets under calls that don't fail here

What is done when Pi itself refuses or fails in the middle of something. Each only swallows or reports the error, so that the rest goes on.

- `ops.ts ngs.remove({ thing: fence }, root).catch()`: a fence that is gone already when an agent leaves the grid.
- `ops.ts stop(agent.id, root).catch()`: a session that can't be stopped before it is archived.
- `ops.ts tAway(place, agent.id, true, root).catch()`: a session Pi won't archive; it is reported.
- `ops.ts Away(place, agent.id, false, root).catch()`: a session Pi won't bring back.
- `ops.ts modelOf(id, desk.root).catch()`: a session whose model can't be read while a protocol is saved.
- `server.ts ops.stop(id, root).catch()`: a session that can't be stopped by the kill switch, the others still are.
- `stores.ts this.#done.filter()`: a step the server refuses between the press and its answer is no step to undo.
- `glance.tsx setEnded()`: a conversation Pi stops showing while its card is collapsed keeps what it said last.
- `engine.ts .answer({ entries: NEWEST }, root).catch()`: a session archived in the moment it is asked whether it is through; what it said counts.
- `former.ts untime.value.host, bringOver, ctx).catch()`: grids of before 0.11 that can't be brought over yet; it is reported and tried again.
- `former.ts stopped`: the server stops while they are brought over; the next start goes on where it was, by the same keys.
- `server.ts notHere`: Pi takes the tools away from an agent off the grid before this could refuse them (proven: "are told so when a person takes them off the grid while they work").

## Never run by how they are made

- `grid-view.tsx useRef()`: what three handlers are before the first drawing puts the real ones there.
- `store.ts migrate`: a stored grid is brought to the newest version in one step, which does the work of the versions between (proven by `verify upgrade`).
- `store.ts board.cells.map()`: the same, inside the step to version 2.
- `server.ts migrate`: a library under the name of today was never older than version 3; one of before 0.11 is read by `former.ts` (proven by `verify upgrade`).
- `former.ts implement`: a grid of before 0.11 answers nobody. It is only there to be read.
- `sidebar.tsx ReturnStatement`: takes the sidebar's stylesheet away when Pi's sidebar itself goes, which it does with the page.
- `sidebar.tsx document.adoptedStyleSheets.filter()`: the same.

## Not here

- `glance.tsx [...words].map()`: draws what an agent cost; scripted models cost nothing. The words are proven in `glimpses.test.ts`; the drawing is seen on a real model.
- `machine.ts shell`: a project on a Windows machine, which is told that sectors need macOS or Linux.
