// What an operator does with agents and their uplinks.

import { arr, bool, described, obj, opt, str } from "@earendil-works/pi-roam/v1";
import type { HarnessTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { TOOLS } from "../briefing.ts";
import { BRIEFED } from "../library.ts";
import { Brief, Name, Words } from "../shapes.ts";
import { sure } from "../sure.ts";
import {
	AgentName,
	cellIn,
	Effort,
	EndName,
	endNamed,
	inShort,
	ModelName,
	peerNamed,
	SectorName,
	sectorNamed,
	wished,
} from "./names.ts";
import { done, gridTool, type Held, NOTHING, scripted } from "./on-grid.ts";

/** Spawns one: the first thing an operator has at hand. */
export const spawnTool = (held: Held): HarnessTool =>
	gridTool(held, {
		name: TOOLS.spawn,
		direct: true,
		description:
			"Spawns an agent on the grid, with an uplink to you: a session of its own in `sector` (yours when left out). With `task` it " +
			"starts at once, and its answer comes back to you as a task's does.",
		parameters: obj({
			name: described(
				Name,
				"A short name of its own no agent on the grid has, such as Kaito; not its role, which stands beside it.",
			),
			role: described(
				str({ max: 60 }),
				`What it is, in a word or two of your own. One of Kurowire's brings its brief: ${BRIEFED}.`,
			),
			brief: opt(described(Brief, "How it goes about things, kept for all its work; left out: the role's own.")),
			sector: opt(SectorName),
			cell: opt(described(Name, "A cell it is one of; it can't be an operator then.")),
			operator: opt(described(bool(), "Whether it may spawn and open sectors itself.")),
			model: opt(ModelName),
			effort: opt(Effort),
			task: opt(described(Words, "Its first task, with everything it needs to know.")),
			title: opt(described(str({ min: 1, max: 200 }), "The task in a few words.")),
		}),
		answers: obj({ name: str(), task: str() }),
		run: async ({ brief, operator, cell, sector, model, effort, task, title, ...who }, { use, desk, ctx, call }) => {
			const { name } = who;
			const { id } = await use.addAgent(
				{
					...who,
					...(brief === undefined ? {} : { brief }),
					...(operator === undefined ? {} : { operator }),
					...(cell === undefined ? {} : { cell: cellIn(desk, cell) }),
					...(sector === undefined ? {} : { sector: sectorNamed(desk, sector) }),
					...wished(model, effort),
				},
				ctx,
			);
			if (task === undefined) {
				return { name, task: "" };
			}
			const first = { to: id, title: title ?? inShort(task), details: task };
			const { tasks } = await use.assign({ tasks: [first], gather: false, call }, ctx);
			return { name, task: sure(tasks[0]) };
		},
	});

/** The rest, in scripts. */
export const crewTools = (held: Held): HarnessTool[] => [
	gridTool(held, {
		...scripted("roster"),
		description:
			"Lists every agent you reach, with its role, sector, cell and whether an uplink joins you, and every sector.",
		parameters: obj({}),
		answers: obj({
			agents: arr(obj({ name: str(), role: str(), operator: bool(), sector: str(), cell: str(), linked: bool() })),
			sectors: arr(obj({ name: str(), branch: str(), state: str(), report: str() })),
		}),
		replay: "safe",
		run: async (_args, { desk }) => ({
			agents: desk.peers.map(({ name, role, operator, sector, cell, linked }) => ({
				name,
				role,
				operator,
				sector,
				cell,
				linked,
			})),
			sectors: desk.sectors.map(({ name, branch, state, report }) => ({ name, branch, state, report })),
		}),
	}),
	gridTool(held, {
		...scripted("check"),
		description:
			"What an agent does now (`working`, `idle`, `failed`, `stopped`, `new`), whom it waits on, its newest answer, and its model and effort. To see how things " +
			"stand when the person asks; a task's answer comes by itself.",
		parameters: obj({ agent: AgentName }),
		answers: obj({
			state: str(),
			answer: str(),
			waitingOn: arr(str()),
			model: str(),
			effort: str(),
		}),
		replay: "safe",
		run: ({ agent }, { use, desk, ctx }) => use.check({ id: peerNamed(desk, agent) }, ctx),
	}),
	gridTool(held, {
		...scripted("add_uplink"),
		description:
			"Adds an uplink between two ends, each an agent, a cell or a note: agents and cells may then assign tasks to and message each " +
			"other, and see the note, whatever its scope. One a person cut stays cut.",
		parameters: obj({ a: EndName, b: EndName }),
		answers: NOTHING,
		run: ({ a, b }, { use, desk, ctx }) => done(use.link({ a: endNamed(desk, a), b: endNamed(desk, b) }, ctx)),
	}),
	gridTool(held, {
		...scripted("cut_uplink"),
		description: "Cuts the uplink between two ends, each an agent, a cell or a note.",
		parameters: obj({ a: EndName, b: EndName }),
		answers: NOTHING,
		run: ({ a, b }, { use, desk, ctx }) => done(use.unlink({ a: endNamed(desk, a), b: endNamed(desk, b) }, ctx)),
	}),
	gridTool(held, {
		...scripted("change_agent"),
		description:
			"Changes an agent's name, role, brief, cell, model, effort or whether it is an operator: only what you give. It goes on that way " +
			"from its next step.",
		parameters: obj({
			agent: AgentName,
			name: opt(Name),
			role: opt(str({ max: 60 })),
			brief: opt(Brief),
			operator: opt(bool()),
			cell: opt(described(str({ max: 60 }), "The cell it is one of from now on; empty: none.")),
			model: opt(ModelName),
			effort: opt(Effort),
		}),
		answers: NOTHING,
		run: ({ agent, model, effort, cell, ...change }, { use, desk, ctx }) =>
			done(
				use.updateAgent(
					{
						id: peerNamed(desk, agent),
						...change,
						...(cell === undefined ? {} : { cell: cell.trim() === "" ? null : cellIn(desk, cell) }),
						...wished(model, effort),
					},
					ctx,
				),
			),
	}),
	gridTool(held, {
		...scripted("move_agent"),
		description: "Moves an agent to another sector: it works in that sector's folder from its next step.",
		parameters: obj({ agent: AgentName, sector: SectorName }),
		answers: NOTHING,
		run: ({ agent, sector }, { use, desk, ctx }) =>
			done(use.moveAgents({ ids: [peerNamed(desk, agent)], sector: sectorNamed(desk, sector) }, ctx)),
	}),
	gridTool(held, {
		...scripted("dismiss"),
		description:
			"Takes agents off the grid and archives their sessions (a person can restore them). Only ones whose work is done.",
		parameters: obj({ agents: arr(AgentName, { min: 1, max: 100 }) }),
		answers: NOTHING,
		run: ({ agents }, { use, desk, ctx }) =>
			done(use.remove({ ids: agents.map((agent) => peerNamed(desk, agent)), archive: true }, ctx)),
	}),
];
