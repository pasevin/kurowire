// What any agent can do about grids, on one or not: make an empty one, start it with a crew, and name agents anew.

import { arr, obj, opt, str, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	defineTool,
	getThingWith,
	MAKER_NOTE,
	makeAsAgents,
	type SessionObjects,
	WORKSPACE_FROM,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { GridKind } from "../contract.ts";
import { Crew, planOf } from "../crew.ts";
import { BRIEFED, PROTOCOLS } from "../library.ts";
import { Name, Words } from "../shapes.ts";
import { AgentName } from "./names.ts";

export function makeTool(here: SessionObjects["here"]) {
	return defineTool({
		name: "make",
		description:
			`Makes an empty grid in a place that holds sessions, such as a project (${WORKSPACE_FROM}; never a session). ` +
			`Then start it with begin, or leave it to the person. Answers \`{ grid }\`. ${MAKER_NOTE}`,
		parameters: obj({ workspace: WorkspaceId, name: str({ min: 1, max: 200 }) }),
		structuredOutputSchema: obj({ grid: str() }),
		execute: async ({ workspace, name }, _api, context) =>
			answered({
				grid: await chord((ctx) => makeAsAgents(here, workspace, GridKind, { name, input: {} }, ctx), context),
			}),
	});
}

const LAST_STOP = /\.$/u;
/** The protocols that come with Kurowire, each with what it is for. */
const STARTS = PROTOCOLS.map(({ id, description }) => `\`${id}\` (${description.replace(LAST_STOP, "")})`).join("; ");

export function beginTool() {
	return defineTool({
		name: "begin",
		description:
			"Starts an empty grid (`grid` from make's answer) for a project you may make sessions in, with a `crew` you describe or from a " +
			"`protocol`, one of them. A crew is whoever the work asks for: its `agents` (each with a short name of its own, not its role; `role` and `brief` are yours to write, " +
			`and a built-in role brings its brief: ${BRIEFED}; \`operator: true\` lets one spawn others and open sectors; \`cell\` names the cell one is in: agents who all reach ` +
			"each other, led by an operator outside it; `model` and `effort` where the project's own aren't wanted), `cells`, what each is for (`goal`), `notes` they share (one an uplink names is seen by those alone, any other by everyone; `scope` says otherwise), and `uplinks`, pairs of names of agents, " +
			`cells and notes that reach each other (left out: each operator with everyone). It is laid out for you. Protocols to start from: ${STARTS}; or one a person saved. ` +
			"`task` is told to its first operator, or where there is none to its first agent.",
		parameters: obj({
			grid: str({ min: 1, max: 100 }),
			protocol: opt(str({ min: 1, max: 80 })),
			crew: opt(Crew),
			task: opt(Words),
		}),
		structuredOutputSchema: obj({ agents: arr(obj({ session: str(), name: str() })), told: str() }),
		execute: async ({ grid, protocol, crew, task }, api, context) =>
			answered(
				await chord(async (ctx) => {
					const use = await getThingWith(GridKind, grid as never, "use", ctx);
					const begun = await use.begin(
						{
							...(protocol === undefined ? {} : { protocol }),
							...(crew === undefined ? {} : { plan: planOf(crew) }),
							call: String(api.taskId),
							...(task === undefined ? {} : { task }),
						},
						ctx,
					);
					return {
						agents: begun.agents.map(({ id, name }) => ({ session: id as string, name })),
						told: begun.told,
					};
				}, context),
			),
	});
}

export function renameTool() {
	return defineTool({
		name: "rename",
		description:
			"Names agents on a grid (`grid`, its thing id) anew, each found by the name it has now, and changes their `role` where given: " +
			"when a person asks. Briefs that name them follow. For a project you may make sessions in.",
		parameters: obj({
			grid: str({ min: 1, max: 100 }),
			agents: arr(obj({ agent: AgentName, name: Name, role: opt(str({ max: 60 })) }), { min: 1, max: 200 }),
		}),
		structuredOutputSchema: obj({}),
		execute: async ({ grid, agents }, _api, context) => {
			await chord(async (ctx) => {
				await (await getThingWith(GridKind, grid as never, "use", ctx)).rename({ names: agents }, ctx);
			}, context);
			return answered({});
		},
	});
}
