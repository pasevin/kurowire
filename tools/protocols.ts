// What an operator does with protocols and daemons, and with a task it has given.

import { arr, bool, described, obj, opt, str } from "@earendil-works/pi-roam/v1";
import type { HarnessTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { DaemonRule, Name, Words } from "../shapes.ts";
import { AgentName, agentNamed, SectorName, sectorNamed } from "./names.ts";
import { done, gridTool, type Held, NOTHING, scripted } from "./on-grid.ts";

/** All of it in scripts. */
export const protocolTools = (held: Held): HarnessTool[] => [
	gridTool(held, {
		...scripted("protocols"),
		description: "Lists the saved arrangements of agents `run_protocol` puts on the grid.",
		parameters: obj({}),
		answers: arr(obj({ id: str(), name: str(), description: str() })),
		replay: "safe",
		run: (_args, { use, ctx }) => use.protocols({}, ctx),
	}),
	gridTool(held, {
		...scripted("run_protocol"),
		description:
			"Puts a protocol's agents, cells, notes and uplinks in a sector (yours when left out), each agent with an uplink to you.",
		parameters: obj({ protocol: described(str(), "An `id` from protocols."), sector: opt(SectorName) }),
		answers: obj({ agents: arr(str()) }),
		run: async ({ protocol, sector }, { use, desk, ctx }) => {
			const where = sector === undefined ? {} : { sector: sectorNamed(desk, sector) };
			const { agents } = await use.applyProtocol({ protocol, ...where }, ctx);
			return { agents: agents.map(({ name }) => name) };
		},
	}),
	gridTool(held, {
		...scripted("save_protocol"),
		description:
			"Saves a crew as a protocol, which every grid offers from then on: roles, briefs, models, cells, notes with their words, uplinks and " +
			"layout, not conversations. When the person asks, or said yes to your offer. `agents`: only these, you among them if named; left " +
			"out: all of your sector, you with it.",
		parameters: obj({
			name: Name,
			description: described(str({ min: 1, max: 400 }), "What it is for, in a sentence: people choose by it."),
			agents: opt(arr(AgentName, { min: 1, max: 200 })),
		}),
		answers: obj({ id: str() }),
		run: ({ agents, ...protocol }, { use, desk, ctx }) => {
			const ids = agents?.map((each): string => agentNamed(desk, each));
			return use.saveProtocol({ ...protocol, ...(ids === undefined ? {} : { ids }) }, ctx);
		},
	}),
	gridTool(held, {
		...scripted("start_daemon"),
		description:
			"Starts a daemon, which sends an agent, or you, a prompt by the clock: `every` so many `minutes`, `weekly` on `days` (0 Sunday to 6 Saturday) `at` " +
			'"09:00", or `once` `at` a time in milliseconds. Answers its `id`.',
		parameters: obj({
			name: Name,
			prompt: Words,
			agent: AgentName,
			rule: DaemonRule,
			skipBusy: opt(described(bool(), "Left out while the agent works (true when not given).")),
		}),
		answers: obj({ id: str() }),
		run: ({ agent, ...daemon }, { use, desk, ctx }) => use.putDaemon({ ...daemon, to: agentNamed(desk, agent) }, ctx),
	}),
	gridTool(held, {
		...scripted("end_daemon"),
		description: "Ends a daemon, by the `id` it was started with.",
		parameters: obj({ id: str({ min: 1, max: 80 }) }),
		answers: NOTHING,
		run: ({ id }, { use, ctx }) => done(use.removeDaemon({ id }, ctx)),
	}),
	gridTool(held, {
		...scripted("take_back"),
		description: "Takes a task of yours back before it is answered, by the id it was assigned with.",
		parameters: obj({ task: str({ min: 1, max: 80 }) }),
		answers: NOTHING,
		run: ({ task }, { use, ctx }) => done(use.takeBack({ id: task }, ctx)),
	}),
];
