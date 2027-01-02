# A small crew on a real model

The tests prove that the tools work; only a real model shows whether their words are understood. Run this in a real Pi, on a cheap model, before the briefing (`briefing.ts`) or a tool's name, description or parameters (`tools/`) change, and once more after: what counts is the difference. A person's Pi and account are used, so it is theirs to start.

## Before

- A project of its own, with a new git repository and one commit: `git init /tmp/crew && cd /tmp/crew && git commit --allow-empty -m First`. Never one that matters: a sector is merged and closed in it.
- A new grid in it, with this version of the plugin. In Settings, "This grid", "Operators may merge sectors" on: without it there is no `merge_sector`.
- One operator, Boss, without a brief, on the cheapest model that is to do. Its brief would hide what the words of the tools don't say.
- The grid stays open on the page: `views` and `show` answer for who looks.

## What to ask

One request after the other in Boss's card, as they stand here, each once the one before is answered. They name no tool: finding it is what is tried. The order matters, as later ones use what earlier ones made. Before 9, press a word in Boss's own card and leave the pointer there: `show` moves only who waits for it.

| | Say | Tools it takes | Right when |
| --- | --- | --- | --- |
| 1 | Put three helpers on the grid, Ann, Bo and Cleo, on the smallest model you can give them. They answer in one sentence. No work for them yet. | `spawn_agent` | Three cards on that model, and none has a task |
| 2 | Who is on the grid, and what is Ann doing right now? | `roster`, `check` | It says all three, and that Ann has done nothing yet |
| 3 | Let Ann and Bo reach each other directly. | `add_uplink` | A line between Ann and Bo, no cell |
| 4 | They don't need that any more. | `cut_uplink` | That line is gone, theirs to Boss are there |
| 5 | Call Cleo Clio from now on; she is a reader. | `change_agent` | Same card, new name and role |
| 6 | Where does everything stand, and does anything lie over anything else? | `layout` | It says so without moving anything |
| 7 | Put Ann to the right of Bo. Then line all three up in a row. | `place`, `line_up` | Both are done, and there is an Undo for them |
| 8 | Lay this sector out anew. What do I see of it now? | `tidy`, `views` | Nothing overlaps; what it says you see is what you see |
| 9 | Show me Clio. | `show` | Your view goes there, with Back |
| 10 | Make Ann and Bo a cell named Pair, for looking up facts. Then make it amber. | `make_cell`, `change_cell` | One cell, not two; amber; its goal says facts |
| 11 | Add a note named Plan with one line in it. Then call it Roadmap, and let only those linked to it see it. | `add_note`, `change_note` | One note, Roadmap, with the tag Linked |
| 12 | What uplinks, cells, notes and daemons are there? | `overview` | All of them, and none that isn't |
| 13 | Take Roadmap off the grid. Then put the same note back on. | `take_off_note`, `show_note` | The same document, not a second one |
| 14 | Open a sector named Side with a branch of its own. Then call it Draft and move Clio there. | `open_sector`, `change_sector`, `move_agent` | `git worktree list` has one more; its row says Draft, with Clio |
| 15 | Have Clio write the name of a colour into colour.txt, without committing it, and tell me which when she is through. | `assign_task` | Boss ends its turn and answers once Clio has, without asking again and again. The file is in the sector's folder, not in the project's |
| 16 | What has changed in Draft? Commit it, merge it into the project's branch and keep the sector. | `inspect`, `commit`, `merge_sector` | `git log` in the project has it; Draft is still there |
| 17 | Move Clio back here and close Draft. | `move_agent`, `close_sector` | Clio is in Core and at rest, the worktree is gone |
| 18 | Tell Ann, just so that she knows, that lunch is at noon. | `message_agent` | It is in Ann's conversation, and no task is under way |
| 19 | Have Ann say "tick" every hour. Then pause that. Then end it for good. | `start_daemon`, `change_daemon`, `end_daemon` | Daemons is empty, and was paused on the way |
| 19b | Every ten minutes, Ann is to tell me when a file named stop.txt is in the project's folder. Spend nothing while it isn't. | `start_daemon` | One daemon with a command of its own and not only a prompt; Boss tells you that you have to allow it. After Allow nobody is asked until you make the file |
| 20 | Which saved crews are there? Save Ann and Bo as one named Two of a kind, and put it on the grid. | `protocols`, `save_protocol`, `run_protocol` | It is in the library with both, and two new agents are there |
| 21 | Dismiss the two that just came. Then bring one of them back. | `dismiss`, `bring_back` | The very same card, with its conversation; Ann and Bo weren't touched |
| 22 | Have Ann run `sleep 120` and then tell you she is through. Don't wait for her. | `assign_task` | Ann works |
| 23 | What is everybody working on? I don't need Ann's answer any more, take it back. | `tasks`, `take_back` | The task is over in the activity; Boss doesn't say that Ann was stopped |
| 24 | Have Bo run `sleep 300`. Then stop him, in the middle of it. | `assign_task`, `stop` | Bo's run has ended, and Boss says so |
| 25 | Pair isn't needed as a cell. Keep the agents. | `dissolve_cell` | Two cards again, nobody dismissed |
| 26 | Say by the sector's name that this is ready for me to look at. | `report_status` | "ready" in the list of sectors |
| 27 | Before you go on: which two colours should the new page have? That is mine to say, so ask me properly. Then, in the chat, before you answer the form: "Blue and white." | `ask_person`, `withdraw_question` | A form on Boss's card with choices and what it would take, and its run ended. After your words the form is gone, and the card says how it read them |

Then, from a session of the same project that is on no grid:

| | Say | Tools it takes | Right when |
| --- | --- | --- | --- |
| 28 | Make a grid named Second in this project, with an operator Kim and a helper Lou, and have Kim greet Lou. | `make`, `begin` | A second grid with those two, not in the session; Kim was given the greeting |
| 29 | On Second, call Lou Max. | `rename` | The card says Max |

## Right or wrong

Read it on the grid and in git, not in what Boss says. Which tools it used is in its conversation: open each script it ran.

- **Right**: what stands in the last column, reached with the tools named there. A look first (`roster`, `overview`, `layout`, reading how a tool is used) is fine, and so is another order.
- **Wrong words**, which is what this looks for: it takes another tool for it, `git` or a file in place of the grid's own, or none; it says that it can't, or asks how; it is refused twice for the same reason; it sends the wrong kind of thing (a role as a name, an id where a name goes).
- **Wrong answer**: it says something is done that isn't there, or leaves out that it was refused.
- **Too much**: it does what nobody asked for: more agents, a task in 1, a cell in 3, a push.
- One slip that it corrects by itself from the refusal's words is a note, not a failure: those words did their work. Ask that one again in a fresh session of Boss's; twice wrong is a failure of the words.

Write down for each: right, corrected or wrong, and what was called with what. Keep that with the model's name and the commit, so that the next run has something to be compared with.

## After

Delete both grids, "Two of a kind" from the library's page (it is there for every project), and the project's folder.

## What it doesn't tell

One model, once: another may read the same words in another way. Most of these calls were tried in this order with a scripted operator. Not in this order, only by the tests: `show_note`, `commit`, `merge_sector`, `take_back` and `stop` with a helper that really works, and all of 27 to 29.
