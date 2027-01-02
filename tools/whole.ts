// What an operator sees of its whole grid, and does with work that is under way.

import { arr, bool, described, obj, opt, str } from "@earendil-works/pi-roam/v1";
import type { HarnessTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { folded } from "../board/names.ts";
import { Overview, SeenTask } from "../seen.ts";
import { DaemonRule, type Desk, Name, Outcome, Words } from "../shapes.ts";
import { AgentName, agentNamed, targetNamed } from "./names.ts";
import { gridTool, type Held, scripted } from "./on-grid.ts";
import { LOOK } from "./protocols.ts";

/** An agent or a cell by its name, the calling one too: that it can't stop itself is the server's to say. */
const anyNamed = (desk: Desk, name: string): string =>
	folded(name) === folded(desk.me.name) ? desk.me.id : targetNamed(desk, name);

export const wholeTools = (held: Held): HarnessTool[] => [
	gridTool(held, {
		...scripted("overview"),
		description:
			"What is on the grid, in every sector, besides who `roster` lists: every uplink with its two ends, cells with who leads them, the notes " +
			"you may open with their `document` ids, daemons with their `id`s, and whom you dismissed and can bring back. Where they stand is in `layout`.",
		parameters: obj({}),
		answers: Overview,
		replay: "safe",
		run: (_args, { use, ctx }) => use.overview({}, ctx),
	}),
	gridTool(held, {
		...scripted("tasks"),
		description:
			"The tasks on the grid, anyone's, newest first: who gave which to whom, since when, whether it is `open`, `waiting` (its taker waits " +
			"for others itself) or how it ended, and the answer. Long details and answers are cut; with `task`, an id, you get that one whole.",
		parameters: obj({ task: opt(str({ min: 1, max: 80 })) }),
		answers: arr(SeenTask),
		replay: "safe",
		run: ({ task }, { use, ctx }) => use.seeTasks(task === undefined ? {} : { id: task }, ctx),
	}),
	gridTool(held, {
		...scripted("change_daemon"),
		description:
			"Changes a daemon, by its `id`: only what you give. `on: false` pauses it, `on: true` has it go on, and `sendNow` sends its prompt " +
			"once now, on or not, busy or not. One with a `look` looks first, by the same rules; `came` says what came of it.",
		parameters: obj({
			id: str({ min: 1, max: 80 }),
			name: opt(Name),
			prompt: opt(Words),
			agent: opt(AgentName),
			rule: opt(described(DaemonRule, "As in `start_daemon`.")),
			skipBusy: opt(bool()),
			on: opt(bool()),
			look: opt(LOOK),
			sendNow: opt(bool()),
		}),
		answers: obj({ came: opt(Outcome) }),
		run: async ({ id, agent, sendNow, ...change }, { use, desk, ctx }) => {
			const to = agent === undefined ? {} : { to: agentNamed(desk, agent) };
			await use.changeDaemon({ id, ...change, ...to }, ctx);
			return sendNow === true ? use.runDaemon({ id }, ctx) : {};
		},
	}),
	gridTool(held, {
		...scripted("bring_back"),
		description:
			"Brings back agents you dismissed yourself, by the names they had, all or none: each with its session and conversation, its card and its uplinks, but " +
			"those a person cut. One whose sector is closed comes to Core. Daemons that went to it aren't started again.",
		parameters: obj({ agents: arr(AgentName, { min: 1, max: 100 }) }),
		answers: obj({ agents: arr(obj({ name: str(), sector: str() })) }),
		run: ({ agents }, { use, ctx }) => use.bringBack({ names: agents }, ctx),
	}),
	gridTool(held, {
		...scripted("stop"),
		description:
			"Ends the run of agents at work: ones you spawned, or on work that you gave and nobody else waits for, however far it was passed " +
			"on; and never what a person asked them for. What they did so far stays, and so does what waits for them: they read it next. " +
			"It doesn't reach a subagent: a task that only a subagent works on stays open until that has reported. `take_back` ends one you gave. " +
			"Answers who was `stopped`, who was `left` and why, and the tasks that come `next`. Whoever waits for what one was stopped at is told.",
		parameters: obj({
			agents: arr(described(Name, "An agent's name, or a cell's: then all in it."), { min: 1, max: 100 }),
		}),
		answers: obj({
			stopped: arr(str()),
			left: arr(obj({ name: str(), why: str() })),
			next: arr(obj({ name: str(), task: str(), from: str() })),
		}),
		run: ({ agents }, { use, desk, ctx }) => use.stop({ ids: agents.map((name) => anyNamed(desk, name)) }, ctx),
	}),
];
