// What an operator does with protocols and daemons, and with a task it has given.

import { arr, bool, described, obj, opt, str } from "@earendil-works/pi-roam/v1";
import type { HarnessTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { folded } from "../board/names.ts";
import { DaemonRule, MaybeCommand, Name, Words } from "../shapes.ts";
import { AgentName, agentNamed, SectorName, sectorNamed } from "./names.ts";
import { done, gridTool, type Held, NOTHING, scripted } from "./on-grid.ts";

const isNamed = ({ name }: { readonly name: string }, as: string) => folded(name) === folded(as);

/** What a daemon runs first. */
export const LOOK = described(
	MaybeCommand,
	'A shell command that is run first, in the agent\'s folder, for a minute at most; "": none. Let it say how things stand, the same each time ' +
		"while nothing has changed, and nothing while there is nothing to do; it must change nothing and end with 0. The agent gets the prompt with " +
		"what it said below, and isn't asked while it says nothing or the same as before. The person has to allow it on the grid, under Daemons, " +
		"before the daemon goes at all, and anew once the agent works in another folder: tell them.",
);

/** All of it in scripts. */
export const protocolTools = (held: Held): HarnessTool[] => [
	gridTool(held, {
		...scripted("protocols"),
		description: "Lists the saved arrangements of agents `run_protocol` puts on the grid; none: the person has none.",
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
			"out: all of your sector, you with it. A name that is taken is refused, unless the person wants the one of that name replaced (`replace`).",
		parameters: obj({
			name: Name,
			description: described(str({ min: 1, max: 400 }), "What it is for, in a sentence: people choose by it."),
			agents: opt(arr(AgentName, { min: 1, max: 200 })),
			replace: opt(described(bool(), "Whether it takes the place of the one of that name.")),
		}),
		answers: obj({ id: str() }),
		run: async ({ agents, replace, ...protocol }, { use, desk, ctx }) => {
			const ids = agents?.map((each): string => agentNamed(desk, each));
			const twin = replace === true && (await use.protocols({}, ctx)).find((each) => isNamed(each, protocol.name));
			return use.saveProtocol(
				{ ...protocol, ...(ids === undefined ? {} : { ids }), ...(twin ? { replaces: twin.id } : {}) },
				ctx,
			);
		},
	}),
	gridTool(held, {
		...scripted("start_daemon"),
		description:
			"Starts a daemon, which sends an agent, or you, a prompt by the clock: `every` so many `minutes`, `weekly` on `days` (0 Sunday to 6 Saturday) `at` " +
			'"09:00", or `once` `at` a time in milliseconds. Instead of asking an agent by the clock whether something is new, give a command ' +
			"that finds out (`look`): it costs nothing, and the agent is asked only when there is something. Answers its `id`.",
		parameters: obj({
			name: Name,
			prompt: Words,
			agent: AgentName,
			rule: DaemonRule,
			skipBusy: opt(described(bool(), "Left out while the agent works (true when not given).")),
			look: opt(LOOK),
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
		description:
			"Takes a task of yours back before it is answered, by the id it was assigned with. An agent that hasn't read it never does; one at work on it is told, not stopped.",
		parameters: obj({ task: str({ min: 1, max: 80 }) }),
		answers: NOTHING,
		run: ({ task }, { use, ctx }) => done(use.takeBack({ id: task }, ctx)),
	}),
];
