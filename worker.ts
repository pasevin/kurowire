// Kurowire on a session's worker. An agent on a grid is told its place there (`briefing.ts`) and gets the tools to
// assign tasks, message and report; an operator also those to spawn and open sectors, and in scripts everything else a person does on
// the grid. Agents name each other by name: the tools find the ids on the agent's own desk. Any other agent can only
// make an empty grid.

import {
	agentKind,
	agentTool,
	arr,
	bool,
	type Ctx,
	defineFacet,
	described,
	invalid,
	num,
	obj,
	oneOf,
	opt,
	type PiRoamPrincipal,
	type SessionId,
	str,
	WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { ThinkingLevel } from "@earendil-works/pi-roam/v1/harness";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import {
	againWhen,
	answered,
	defineTool,
	getThingWith,
	type HarnessTool,
	type HeldThing,
	MAKER_NOTE,
	makeAsAgents,
	type SessionObjects,
	thingHarness,
	thingTools,
	WORKSPACE_FROM,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { briefing, TOOLS } from "./briefing.ts";
import {
	Brief,
	DaemonRule,
	type Desk,
	GitState,
	Goal,
	GridKind,
	Hue,
	type ModelWish,
	Name,
	ReportState,
	Words,
} from "./contract.ts";
import { Crew, planOf } from "./crew.ts";
import { PROTOCOLS, ROLES } from "./library.ts";
import { NOTE_LOCK } from "./lock.ts";
import { sure } from "./sure.ts";

type Held = HeldThing<typeof GridKind>;
type Root = Ctx<PiRoamPrincipal>;
type Use = NonNullable<ReturnType<typeof gridAt>>;

const SPACE = agentKind(GridKind.name);
/** The grid as its agents use it. */
const gridAt = (held: Held) => withTicks(held.ref, "use");
const deskAt = (held: Held): Desk | null => gridAt(held)?.desk.value ?? null;

export default defineFacet((_host, self) => {
	thingTools(self, GridKind, {
		description:
			"Kurowire grids: agents side by side, arranged as one likes with uplinks, cells, git sectors, notes and daemons.",
		tools: ({ here }) => [makeTool(here), beginTool(), renameTool()],
		hooks: NOTE_LOCK,
	});
	thingHarness(self, GridKind, (things) => {
		const uses = things.map(gridAt).filter((use) => use !== undefined);
		const again = againWhen(
			uses.map((use) => use.desk),
			// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
			(desk) =>
				desk === null
					? "off"
					: desk.me.operator
						? `operator${desk.may.spawn ? " spawns" : ""}${desk.may.merge ? " merges" : ""}`
						: "on",
		);
		// The nearest grid this session is on.
		const held = things.findLast((each) => deskAt(each) !== null);
		if (held === undefined) {
			return { again };
		}
		const desk = sure(deskAt(held));
		return {
			again,
			tools: [...sharedTools(held), ...(desk.me.operator ? operatorTools(held, desk.may) : [])],
			prompt: [
				{
					key: "kurowire",
					render: () => {
						const now = deskAt(held);
						return now === null ? undefined : briefing(now, SPACE);
					},
				},
			],
		};
	});
});

/** A tool's work on the grid, with the agent's desk as it is now; or the refusal. */
function onGrid<T>(
	held: Held,
	context: Parameters<typeof chord>[1],
	run: (use: Use, desk: Desk, ctx: Root) => Promise<T>,
): Promise<T> {
	return chord(async (ctx) => {
		const use = gridAt(held);
		const desk = use?.desk.value ?? null;
		if (use === undefined || desk === null) {
			throw invalid("args", "kurowire: you are not on the grid any more");
		}
		return run(use, desk, ctx);
	}, context);
}

/** The first words of a task, for one nobody gave a title. */
const inShort = (task: string) => {
	const line = sure(task.trim().split(/\n|(?<=[.!?]) /)[0]);
	return line.length > 60 ? `${line.slice(0, 57).trimEnd()}…` : line;
};
const folded = (name: string) => name.trim().toLowerCase();
const names = (list: readonly { readonly name: string }[]) =>
	list.length === 0 ? "none" : list.map(({ name }) => name).join(", ");

/** The agent named `name` the calling one reaches. */
function peerNamed(desk: Desk, name: string): SessionId {
	const peer = desk.peers.find((each) => folded(each.name) === folded(name));
	if (peer !== undefined) {
		return peer.id;
	}
	if (folded(name) === folded(desk.me.name)) {
		throw invalid("args", "kurowire: that is you");
	}
	throw invalid("args", `kurowire: you reach no agent named ${name}. You reach: ${names(desk.peers)}`);
}

function sectorNamed(desk: Desk, name: string): string {
	const sector = desk.sectors.find(
		(each) => folded(each.name) === folded(name) || each.branch === name || each.id === name,
	);
	if (sector === undefined) {
		throw invalid("args", `kurowire: there is no sector named ${name}. There are: ${names(desk.sectors)}`);
	}
	return sector.id;
}

const cellNamed = (desk: Desk, name: string) => desk.cells.find((cell) => folded(cell.name) === folded(name));

/** Whom a task or a message goes to by its name: an agent, or a whole cell. */
const targetNamed = (desk: Desk, name: string): string => cellNamed(desk, name)?.id ?? peerNamed(desk, name);

/** An agent by its name, the calling one too. */
const agentNamed = (desk: Desk, name: string) =>
	folded(name) === folded(desk.me.name) ? desk.me.id : peerNamed(desk, name);

/** An end of an uplink by its name: an agent, the calling one, a cell or a note. */
function endNamed(desk: Desk, name: string): string {
	if (folded(name) === folded(desk.me.name)) {
		return desk.me.id;
	}
	return cellNamed(desk, name)?.id ?? noteNamed(desk, name)?.id ?? peerNamed(desk, name);
}

/** The note named `name` on this grid; `undefined`: none is, by that name. */
function noteNamed(desk: Desk, name: string) {
	const notes = desk.notes.filter((each) => folded(each.name) === folded(name));
	const here = notes.find(({ id }) => id !== "");
	if (here === undefined && notes.length > 0) {
		throw invalid(
			"args",
			`kurowire: ${name} is a global note that isn't shown on this grid. Everyone here sees it already; a person can put it on the grid`,
		);
	}
	return here;
}

/** As `noteNamed`; refused, with those there are. */
function noteOf(desk: Desk, name: string): string {
	const note = noteNamed(desk, name);
	if (note === undefined) {
		throw invalid(
			"args",
			`kurowire: there is no note named ${name}. There are: ${names(desk.notes.filter(({ id }) => id !== ""))}`,
		);
	}
	return note.id;
}

/** A cell by its name; refused, with those there are. */
function cellOf(desk: Desk, name: string): string {
	const cell = cellNamed(desk, name);
	if (cell === undefined) {
		throw invalid("args", `kurowire: there is no cell named ${name}. There are: ${names(desk.cells) || "none"}`);
	}
	return cell.id;
}

const AgentName = described(Name, "The agent's name, as you were told it.");
const Target = described(Name, "An agent's name, or a cell's: then one of it answers for all.");
const EndName = described(Name, "An agent's, a cell's or a note's name.");
const CellName = described(Name, "The cell's name.");
const ModelName = described(
	str({ min: 1, max: 200 }),
	"The model it runs on, by name or id (scripts list them: pi__providers__model_provider__models); left out: the project's own. " +
		"A small one does for simple work, and costs the person less.",
);
const Effort = described(ThinkingLevel, "How hard it thinks; left out: as the project's own.");
/** A model and an effort as the grid takes them. */
const wished = (model: string | undefined, effort: ModelWish["effort"]) =>
	model === undefined && effort === undefined
		? {}
		: { wish: { ...(model === undefined ? {} : { model }), ...(effort === undefined ? {} : { effort }) } };
const SectorName = described(str({ min: 1, max: 200 }), "The sector's name.");
const Scope = described(
	oneOf("linked", "grid"),
	"Which agents see it: all on the grid (`grid`, as when left out), or those an uplink joins to it, and operators (`linked`). A person can make one global, for every grid in every project.",
);

function makeTool(here: SessionObjects["here"]) {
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

function beginTool() {
	return defineTool({
		name: "begin",
		description:
			"Starts an empty grid (`grid` from make's answer) for a project you may make sessions in, with a `crew` you describe or from a " +
			"`protocol`, one of them. A crew is whoever the work asks for: its `agents` (each with a short name of its own, not its role; `role` and `brief` are yours to write, " +
			`and a built-in role brings its brief: ${ROLES.filter(({ brief }) => brief !== "")
				.map(({ name }) => name)
				.join(
					", ",
				)}; \`operator: true\` lets one spawn others and open sectors; \`cell\` names the cell one is in: agents who all reach ` +
			"each other, led by an operator outside it; `model` and `effort` where the project's own aren't wanted), `cells`, what each is for (`goal`), `notes` they share (one an uplink names is seen by those alone, any other by everyone; `scope` says otherwise), and `uplinks`, pairs of names of agents, " +
			`cells and notes that reach each other (left out: each operator with everyone). It is laid out for you. Protocols to start from: ${PROTOCOLS.map(
				({ id, description }) => `\`${id}\` (${description.replace(/\.$/, "")})`,
			).join("; ")}; or one a person saved. ` +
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

function renameTool() {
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

/** Every agent's tools. */
function sharedTools(held: Held): HarnessTool[] {
	return [
		defineTool({
			name: TOOLS.assign,
			direct: true,
			scope: "main",
			description:
				"Assigns work to one or more agents you reach. Answers at once; each agent's final answer comes back to you by itself " +
				"as a later input, so end your turn after it. They know nothing of your conversation: put in all they need. With " +
				"several tasks, `gather: true` brings the answers back together once all are there, else each comes as it is done.",
			parameters: obj({
				tasks: arr(
					obj({
						to: Target,
						title: described(str({ min: 1, max: 200 }), "The task in a few words, shown to the person."),
						details: described(Words, "What to do, what is known already, and what the answer should hold."),
					}),
					{ min: 1, max: 50 },
				),
				gather: opt(bool()),
			}),
			structuredOutputSchema: obj({ tasks: arr(str()) }),
			execute: async ({ tasks, gather }, api, context) =>
				answered(
					await onGrid(held, context, (use, desk, ctx) =>
						use.assign(
							{
								tasks: tasks.map(({ to, title, details }) => ({ to: targetNamed(desk, to), title, details })),
								gather: gather ?? false,
								call: String(api.taskId),
							},
							ctx,
						),
					),
				),
		}),
		defineTool({
			name: TOOLS.message,
			direct: true,
			scope: "main",
			description:
				"Tells an agent you reach, or everyone in a cell, something to know now. It is read at the next step. Nothing comes back: to get an " +
				`answer, use ${TOOLS.assign}.`,
			parameters: obj({ to: described(Name, "An agent's name, or a cell's: then all in it."), message: Words }),
			structuredOutputSchema: obj({ sentTo: str() }),
			execute: async ({ to, message }, api, context) => {
				await onGrid(held, context, (use, desk, ctx) =>
					use.message({ to: targetNamed(desk, to), text: message, call: String(api.taskId) }, ctx),
				);
				return answered({ sentTo: to });
			},
		}),
		defineTool({
			name: TOOLS.report,
			direct: true,
			scope: "main",
			description:
				"Says where the work in your sector stands, in one short line the person reads at a glance. `blocked` when you need " +
				"the person, `review` when it is ready to look at, `done` when nothing is left.",
			parameters: obj({
				text: str({ min: 1, max: 160 }),
				state: ReportState,
				progress: opt(described(num({ min: 0, max: 1 }), "How far it is, 0 to 1, where that means something.")),
			}),
			structuredOutputSchema: obj({}),
			execute: async (args, _api, context) => {
				await onGrid(held, context, (use, _desk, ctx) => use.report(args, ctx));
				return answered({});
			},
		}),
	];
}

/** An operator's own: two at hand, the rest in scripts. */
function operatorTools(held: Held, may: Desk["may"]): HarnessTool[] {
	const scripted = (verb: string) => ({ name: agentTool(GridKind.name, verb), scope: "main" as const });
	const done = {};
	/** Those that put agents on the grid: not there where a person keeps that to themselves. */
	const spawning = new Set([TOOLS.spawn as string, scripted("protocols").name, scripted("run_protocol").name]);
	const all = [
		defineTool({
			name: TOOLS.spawn,
			direct: true,
			scope: "main",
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
					`What it is, in a word or two of your own. One of Kurowire's brings its brief: ${ROLES.filter(
						({ brief }) => brief !== "",
					)
						.map(({ name }) => name)
						.join(", ")}.`,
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
			structuredOutputSchema: obj({ name: str(), task: str() }),
			execute: async ({ name, role, brief, sector, cell, operator, model, effort, task, title }, api, context) =>
				answered(
					// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
					await onGrid(held, context, async (use, desk, ctx) => {
						const { id } = await use.addAgent(
							{
								name,
								role,
								...(brief === undefined ? {} : { brief }),
								...(operator === undefined ? {} : { operator }),
								...(cell === undefined ? {} : { cell: cellOf(desk, cell) }),
								...(sector === undefined ? {} : { sector: sectorNamed(desk, sector) }),
								...wished(model, effort),
							},
							ctx,
						);
						if (task === undefined) {
							return { name, task: "" };
						}
						const { tasks } = await use.assign(
							{
								tasks: [{ to: id, title: title ?? inShort(task), details: task }],
								gather: false,
								call: String(api.taskId),
							},
							ctx,
						);
						return { name, task: sure(tasks[0]) };
					}),
				),
		}),
		defineTool({
			name: TOOLS.openSector,
			direct: true,
			scope: "main",
			description:
				"Opens a sector, a grid of its own in this project: with a git worktree, its own branch in its own folder, ready to run, so what " +
				"agents change there touches nobody else's files; or sharing the project's folder. Answers once it is ready for agents.",
			parameters: obj({
				name: described(Name, "Its name: what it is for, in a few words."),
				branch: opt(described(str({ min: 1, max: 200 }), "The branch's name; left out: made from the sector's.")),
				from: opt(
					described(
						str({ min: 1, max: 200 }),
						"The branch or commit it starts from; left out: the project's now.",
					),
				),
				sharesFolder: opt(described(bool(), "No worktree: its agents work in the project's own folder.")),
			}),
			structuredOutputSchema: obj({ name: str(), branch: str(), folder: str(), problem: str() }),
			execute: async ({ name, branch, from, sharesFolder }, _api, context) =>
				answered(
					await onGrid(held, context, async (use, _desk, ctx) => {
						const sector = await use.openSector(
							{
								name,
								kind: sharesFolder === true ? "shared" : "worktree",
								...(branch === undefined ? {} : { branch }),
								...(from === undefined ? {} : { base: from }),
							},
							ctx,
						);
						return { name: sector.name, branch: sector.branch, folder: sector.workdir, problem: sector.problem };
					}),
				),
		}),
		defineTool({
			...scripted("roster"),
			description:
				"Lists every agent you reach, with its role, sector, cell and whether an uplink joins you, and every sector.",
			parameters: obj({}),
			structuredOutputSchema: obj({
				agents: arr(
					obj({ name: str(), role: str(), operator: bool(), sector: str(), cell: str(), linked: bool() }),
				),
				sectors: arr(obj({ name: str(), branch: str(), state: str(), report: str() })),
			}),
			replay: "safe",
			execute: async (_args, _api, context) =>
				answered(
					await onGrid(held, context, async (_use, { peers, sectors }) => ({
						agents: peers.map(({ name, role, operator, sector, cell, linked }) => ({
							name,
							role,
							operator,
							sector,
							cell,
							linked,
						})),
						sectors: sectors.map(({ name, branch, state, report }) => ({ name, branch, state, report })),
					})),
				),
		}),
		defineTool({
			...scripted("check"),
			description:
				"What an agent does now (`working`, `idle`, `failed`, `stopped`, `new`), whom it waits on, its newest answer, and its model and effort. To see how things " +
				"stand when the person asks; a task's answer comes by itself.",
			parameters: obj({ agent: AgentName }),
			structuredOutputSchema: obj({
				state: str(),
				answer: str(),
				waitingOn: arr(str()),
				model: str(),
				effort: str(),
			}),
			replay: "safe",
			execute: async ({ agent }, _api, context) =>
				answered(await onGrid(held, context, (use, desk, ctx) => use.check({ id: peerNamed(desk, agent) }, ctx))),
		}),
		defineTool({
			...scripted("add_uplink"),
			description:
				"Adds an uplink between two ends, each an agent, a cell or a note: agents and cells may then assign tasks to and message each " +
				"other, and see the note, whatever its scope. One a person cut stays cut.",
			parameters: obj({ a: EndName, b: EndName }),
			structuredOutputSchema: obj({}),
			execute: async ({ a, b }, _api, context) => {
				await onGrid(held, context, (use, desk, ctx) =>
					use.link({ a: endNamed(desk, a), b: endNamed(desk, b) }, ctx),
				);
				return answered(done);
			},
		}),
		defineTool({
			...scripted("cut_uplink"),
			description: "Cuts the uplink between two ends, each an agent, a cell or a note.",
			parameters: obj({ a: EndName, b: EndName }),
			structuredOutputSchema: obj({}),
			execute: async ({ a, b }, _api, context) => {
				await onGrid(held, context, (use, desk, ctx) =>
					use.unlink({ a: endNamed(desk, a), b: endNamed(desk, b) }, ctx),
				);
				return answered(done);
			},
		}),
		defineTool({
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
			structuredOutputSchema: obj({}),
			execute: async ({ agent, model, effort, cell, ...change }, _api, context) => {
				await onGrid(held, context, (use, desk, ctx) =>
					use.updateAgent(
						{
							id: peerNamed(desk, agent),
							...change,
							...(cell === undefined ? {} : { cell: cell.trim() === "" ? null : cellOf(desk, cell) }),
							...wished(model, effort),
						},
						ctx,
					),
				);
				return answered(done);
			},
		}),
		defineTool({
			...scripted("move_agent"),
			description: "Moves an agent to another sector: it works in that sector's folder from its next step.",
			parameters: obj({ agent: AgentName, sector: SectorName }),
			structuredOutputSchema: obj({}),
			execute: async ({ agent, sector }, _api, context) => {
				await onGrid(held, context, (use, desk, ctx) =>
					use.moveAgents({ ids: [peerNamed(desk, agent)], sector: sectorNamed(desk, sector) }, ctx),
				);
				return answered(done);
			},
		}),
		defineTool({
			...scripted("dismiss"),
			description:
				"Takes agents off the grid and archives their sessions (a person can restore them). Only ones whose work is done.",
			parameters: obj({ agents: arr(AgentName, { min: 1, max: 100 }) }),
			structuredOutputSchema: obj({}),
			execute: async ({ agents }, _api, context) => {
				await onGrid(held, context, (use, desk, ctx) =>
					use.remove({ ids: agents.map((agent) => peerNamed(desk, agent)), archive: true }, ctx),
				);
				return answered(done);
			},
		}),
		defineTool({
			...scripted("make_cell"),
			description:
				"Makes a cell: agents of one sector who all reach each other by themselves, and you them. A task assigned to its name is answered by " +
				"one of them for all. `goal` is told to all of it; `notes`, names of notes on the grid, are given to it to read and edit. Leave " +
				"`members` out to spawn agents into it with `cell`. Operators can't be in one.",
			parameters: obj({
				name: Name,
				members: opt(arr(AgentName, { max: 100 })),
				goal: opt(described(Goal, "What it is for, in a sentence or two.")),
				notes: opt(arr(described(Name, "A note's name."), { max: 100 })),
				sector: opt(SectorName),
				hue: opt(Hue),
			}),
			structuredOutputSchema: obj({}),
			execute: async ({ name, members, goal, notes, sector, hue }, _api, context) => {
				await onGrid(held, context, (use, desk, ctx) =>
					use.makeCell(
						{
							name,
							members: (members ?? []).map((each) => peerNamed(desk, each)),
							...(goal === undefined ? {} : { goal }),
							...(notes === undefined ? {} : { notes: notes.map((each) => endNamed(desk, each)) }),
							...(sector === undefined ? {} : { sector: sectorNamed(desk, sector) }),
							...(hue === undefined ? {} : { hue }),
						},
						ctx,
					),
				);
				return answered(done);
			},
		}),
		defineTool({
			...scripted("change_cell"),
			description: "Changes a cell's name or goal: only what you give. Its agents are told from their next step.",
			parameters: obj({ cell: CellName, name: opt(Name), goal: opt(Goal) }),
			structuredOutputSchema: obj({}),
			execute: async ({ cell, ...change }, _api, context) => {
				await onGrid(held, context, (use, desk, ctx) => use.updateCell({ id: cellOf(desk, cell), ...change }, ctx));
				return answered(done);
			},
		}),
		defineTool({
			...scripted("add_note"),
			description:
				"Makes a note, a Markdown document on the grid with an uplink to you: shared memory for what the project should remember, such as context, a roadmap, tasks or ideas. " +
				"Answers its `document` id, for the document tools.",
			parameters: obj({
				name: Name,
				text: opt(str({ max: 200_000 })),
				scope: opt(Scope),
				sector: opt(SectorName),
			}),
			structuredOutputSchema: obj({ document: str() }),
			execute: async ({ name, text, scope, sector }, _api, context) =>
				answered(
					await onGrid(held, context, async (use, desk, ctx) => {
						const { thing } = await use.addNote(
							{
								name,
								...(text === undefined ? {} : { text }),
								...(scope === undefined ? {} : { scope }),
								...(sector === undefined ? {} : { sector: sectorNamed(desk, sector) }),
							},
							ctx,
						);
						return { document: thing as string };
					}),
				),
		}),
		defineTool({
			...scripted("change_note"),
			description: "Says which agents see a note, from their next step.",
			parameters: obj({ note: described(Name, "The note's name."), scope: Scope }),
			structuredOutputSchema: obj({}),
			execute: async ({ note, scope }, _api, context) => {
				await onGrid(held, context, (use, desk, ctx) => use.setScope({ id: noteOf(desk, note), scope }, ctx));
				return answered(done);
			},
		}),
		defineTool({
			...scripted("inspect"),
			description:
				"How sectors stand in git: commits ahead of and behind the project's branch, uncommitted files, lines changed, and the " +
				"files that would conflict if it were merged now. Every sector, or the one named.",
			parameters: obj({ sector: opt(SectorName) }),
			structuredOutputSchema: arr(GitState),
			replay: "safe",
			execute: async ({ sector }, _api, context) =>
				answered(
					await onGrid(held, context, (use, desk, ctx) =>
						use.inspect(sector === undefined ? {} : { sectors: [sectorNamed(desk, sector)] }, ctx),
					),
				),
		}),
		defineTool({
			...scripted("commit"),
			description: "Commits everything uncommitted in a sector, for when its agents left work behind.",
			parameters: obj({ sector: SectorName, message: str({ min: 1, max: 5000 }) }),
			structuredOutputSchema: obj({ commit: str() }),
			execute: async ({ sector, message }, _api, context) =>
				answered(
					await onGrid(held, context, (use, desk, ctx) =>
						use.commitSector({ id: sectorNamed(desk, sector), message }, ctx),
					),
				),
		}),
		defineTool({
			...scripted("close_sector"),
			description:
				"Closes a sector: its worktree and branch go, its agents are archived. Refused while it has work that isn't merged, unless " +
				"`discard: true`; that work is then kept under the git ref answered as `recovery`.",
			parameters: obj({ sector: SectorName, discard: opt(bool()) }),
			structuredOutputSchema: obj({ recovery: str() }),
			execute: async ({ sector, discard }, _api, context) =>
				answered(
					await onGrid(held, context, (use, desk, ctx) =>
						use.closeSector(
							{ id: sectorNamed(desk, sector), ...(discard === undefined ? {} : { discard }) },
							ctx,
						),
					),
				),
		}),
		...(may.merge
			? [
					defineTool({
						...scripted("merge_sector"),
						description:
							"Merges a sector into the project's branch. Refused, changing nothing, with uncommitted work or a conflict. " +
							"`squash`: as one commit; `close`: closes the sector after. Never pushes.",
						parameters: obj({
							sector: SectorName,
							message: opt(str({ max: 5000 })),
							squash: opt(bool()),
							close: opt(bool()),
						}),
						structuredOutputSchema: obj({ commit: str(), into: str(), closed: bool() }),
						execute: async ({ sector, ...rest }, _api, context) =>
							answered(
								await onGrid(held, context, (use, desk, ctx) =>
									use.mergeSector({ id: sectorNamed(desk, sector), ...rest }, ctx),
								),
							),
					}),
				]
			: []),
		defineTool({
			...scripted("protocols"),
			description: "Lists the saved arrangements of agents `run_protocol` puts on the grid.",
			parameters: obj({}),
			structuredOutputSchema: arr(obj({ id: str(), name: str(), description: str() })),
			replay: "safe",
			execute: async (_args, _api, context) =>
				answered(await onGrid(held, context, (use, _desk, ctx) => use.protocols({}, ctx))),
		}),
		defineTool({
			...scripted("run_protocol"),
			description:
				"Puts a protocol's agents, cells, notes and uplinks in a sector (yours when left out), each agent with an uplink to you.",
			parameters: obj({ protocol: described(str(), "An `id` from protocols."), sector: opt(SectorName) }),
			structuredOutputSchema: obj({ agents: arr(str()) }),
			execute: async ({ protocol, sector }, _api, context) =>
				answered(
					await onGrid(held, context, async (use, desk, ctx) => {
						const { agents } = await use.applyProtocol(
							{ protocol, ...(sector === undefined ? {} : { sector: sectorNamed(desk, sector) }) },
							ctx,
						);
						return { agents: agents.map(({ name }) => name) };
					}),
				),
		}),
		defineTool({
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
			structuredOutputSchema: obj({ id: str() }),
			execute: async ({ agents, ...protocol }, _api, context) =>
				answered(
					await onGrid(held, context, (use, desk, ctx) =>
						use.saveProtocol(
							{
								...protocol,
								...(agents === undefined
									? {}
									: { ids: agents.map((each) => agentNamed(desk, each) as string) }),
							},
							ctx,
						),
					),
				),
		}),
		defineTool({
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
			structuredOutputSchema: obj({ id: str() }),
			execute: async ({ agent, ...daemon }, _api, context) =>
				answered(
					await onGrid(held, context, (use, desk, ctx) =>
						use.putDaemon({ ...daemon, to: agentNamed(desk, agent) }, ctx),
					),
				),
		}),
		defineTool({
			...scripted("end_daemon"),
			description: "Ends a daemon, by the `id` it was started with.",
			parameters: obj({ id: str({ min: 1, max: 80 }) }),
			structuredOutputSchema: obj({}),
			execute: async ({ id }, _api, context) => {
				await onGrid(held, context, (use, _desk, ctx) => use.removeDaemon({ id }, ctx));
				return answered(done);
			},
		}),
		defineTool({
			...scripted("take_back"),
			description: "Takes a task of yours back before it is answered, by the id it was assigned with.",
			parameters: obj({ task: str({ min: 1, max: 80 }) }),
			structuredOutputSchema: obj({}),
			execute: async ({ task }, _api, context) => {
				await onGrid(held, context, (use, _desk, ctx) => use.takeBack({ id: task }, ctx));
				return answered(done);
			},
		}),
	] as HarnessTool[];
	return may.spawn ? all : all.filter(({ name }) => !spawning.has(name));
}
