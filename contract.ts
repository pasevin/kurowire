// Kurowire's two kinds. A grid (`pasevin.kurowire.grid`) holds agents, each a live session, in sectors (each a grid of its
// own, on a git worktree or in the project's folder), joined by uplinks (`link` in the code) and cells, with pinned
// things, tasks and daemons. The library (`pasevin.kurowire.library`, one per Pi) keeps the roles and protocols every
// grid offers. What they are made of is in `shapes.ts`. Data only: every facet imports it.

import {
	arr,
	bool,
	editor,
	int,
	KindName,
	method,
	nul,
	num,
	obj,
	oneOf,
	opt,
	Server,
	SessionId,
	str,
	ThingId,
	union,
	viewer,
} from "@earendil-works/pi-roam/v1";
import { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { messages } from "./messages.ts";
import { kurowirePlugin } from "./plugin.ts";
import {
	Agent,
	Brief,
	Cell,
	Coordinate,
	Daemon,
	DaemonRule,
	Desk,
	Extent,
	GitState,
	GlobalNote,
	Goal,
	Hue,
	Id,
	Link,
	ModelWish,
	Name,
	NoteScope,
	orNull,
	Pin,
	Protocol,
	ReportState,
	Role,
	Sector,
	Settings,
	Task,
	Traffic,
	Words,
} from "./shapes.ts";

const NewAgent = {
	name: Name,
	role: opt(str({ max: 60 })),
	brief: opt(Brief),
	operator: opt(bool()),
	sector: opt(Id),
	cell: opt(Id),
	model: opt(ModelChoice),
	/** The model as an operator asks for it, in words. */
	wish: opt(ModelWish),
	/** Where its card goes; left out: a free spot. */
	x: opt(Coordinate),
	y: opt(Coordinate),
	linkTo: opt(arr(str(), { max: 200 })),
};

/** The grid's one view. */
export const GridView = kurowirePlugin.view("grid");

export const GridKind = kurowirePlugin.thing("grid", {
	version: 1,
	make: { atLeast: editor },
	state: {
		agents: arr(Agent),
		pins: arr(Pin),
		/** The global notes, on this grid or not: every agent here sees them. */
		globals: arr(GlobalNote),
		cells: arr(Cell),
		sectors: arr(Sector),
		links: arr(Link),
		daemons: arr(Daemon),
		settings: Settings,
		tasks: arr(Task),
		traffic: arr(Traffic),
		/** The calling agent's own; `null` for one that isn't on the grid. */
		desk: union([Desk, nul()]),
	},
	methods: {
		// What a person does, and an operator: the server checks which.
		addAgent: method(obj(NewAgent), obj({ id: SessionId })),
		updateAgent: method(
			obj({
				id: SessionId,
				name: opt(Name),
				role: opt(str({ max: 60 })),
				brief: opt(Brief),
				operator: opt(bool()),
				cell: opt(orNull(Id)),
				/** Where its card goes as it leaves a cell; left out: beside it. */
				x: opt(Coordinate),
				y: opt(Coordinate),
				/** What it runs on from its next step. */
				wish: opt(ModelWish),
			}),
		),
		/** Moves agents to another sector: their sessions work in its folder from their next step. */
		moveAgents: method(obj({ ids: arr(SessionId, { min: 1, max: 500 }), sector: Id })),
		/** Takes agents and pins off the grid; `archive` puts the agents' sessions away too. */
		remove: method(obj({ ids: arr(str(), { min: 1, max: 1000 }), archive: bool() })),
		link: method(obj({ a: str(), b: str() })),
		unlink: method(obj({ a: str(), b: str() })),
		/**
		 * Groups agents of one sector; with no members an empty cell, in `sector` at the spot given. An operator among
		 * them leads it instead of being in it. `notes`: pins it reads from the start.
		 */
		makeCell: method(
			obj({
				name: Name,
				hue: opt(Hue),
				members: arr(SessionId, { max: 500 }),
				goal: opt(Goal),
				spawner: opt(SessionId),
				notes: opt(arr(Id, { max: 100 })),
				sector: opt(Id),
				x: opt(Coordinate),
				y: opt(Coordinate),
			}),
			obj({ id: Id }),
		),
		/** `spawner`: the operator that leads it from now on, uplinked to it. */
		updateCell: method(
			obj({ id: Id, name: opt(Name), hue: opt(Hue), goal: opt(Goal), spawner: opt(orNull(SessionId)) }),
		),
		dissolveCell: method(obj({ id: Id })),
		addNote: method(
			obj({
				name: Name,
				text: opt(str({ max: 200_000 })),
				sector: opt(Id),
				/** Left out: the whole grid. */
				scope: opt(NoteScope),
				x: opt(Coordinate),
				y: opt(Coordinate),
			}),
			obj({ id: Id, thing: ThingId }),
		),
		/**
		 * Says who sees a note. Making one global, or no longer, is a person's: its document moves to Pi's Global
		 * place, or back to this project, and with that leaves the grids of others. While there are such and `leave` isn't
		 * given nothing is done, and `others` says how many.
		 */
		setScope: method(obj({ id: Id, scope: NoteScope, leave: opt(bool()) }), obj({ others: int({ min: 0 }) })),
		openSector: method(
			obj({
				name: Name,
				kind: opt(oneOf("worktree", "shared")),
				branch: opt(str({ min: 1, max: 200 })),
				/** What the branch starts from; left out: the project's commit now. */
				base: opt(str({ min: 1, max: 200 })),
				/** Whether the project's uncommitted changes are copied too. */
				carry: opt(bool()),
				/** Whether a repository without a commit gets an empty first one. */
				seed: opt(bool()),
			}),
			Sector,
		),
		updateSector: method(obj({ id: Id, name: opt(Name), hue: opt(Hue) })),
		closeSector: method(
			obj({
				id: Id,
				/** Whether work that isn't merged is let go (a recovery ref keeps it). */ discard: opt(bool()),
			}),
			obj({ recovery: str() }),
		),
		mergeSector: method(
			obj({ id: Id, message: opt(str({ max: 5000 })), squash: opt(bool()), close: opt(bool()) }),
			obj({ commit: str(), into: str(), closed: bool() }),
		),
		commitSector: method(obj({ id: Id, message: str({ min: 1, max: 5000 }) }), obj({ commit: str() })),
		/** How the sectors stand (`sectors`: only these). */
		inspect: method(obj({ sectors: opt(arr(Id)) }), arr(GitState)),
		applyProtocol: method(
			obj({ protocol: Id, sector: opt(Id), x: opt(Coordinate), y: opt(Coordinate) }),
			obj({ agents: arr(obj({ id: SessionId, name: str() })) }),
		),
		/** Saves cards as a protocol for every grid; `ids` left out, for an operator: all of its sector. */
		saveProtocol: method(
			obj({ name: Name, description: str({ max: 400 }), ids: opt(arr(str(), { min: 1, max: 1000 })) }),
			obj({ id: Id }),
		),
		putDaemon: method(
			obj({
				id: opt(Id),
				name: Name,
				prompt: Words,
				to: SessionId,
				rule: DaemonRule,
				on: opt(bool()),
				skipBusy: opt(bool()),
			}),
			obj({ id: Id }),
		),
		removeDaemon: method(obj({ id: Id })),
		runDaemon: method(obj({ id: Id })),
		takeBack: method(obj({ id: Id })),

		// A person's alone.
		adopt: method(obj({ session: SessionId, name: Name, sector: opt(Id), x: opt(Coordinate), y: opt(Coordinate) })),
		/** Shows a thing of the project, or a global note; without a spot, in a free one. Once in a sector. */
		pin: method(
			obj({
				thing: ThingId,
				kind: KindName,
				name: str({ max: 200 }),
				sector: Id,
				scope: opt(NoteScope),
				x: opt(Coordinate),
				y: opt(Coordinate),
				w: Extent,
				h: Extent,
			}),
			obj({ id: Id }),
		),
		place: method(
			obj({
				boxes: arr(obj({ id: str(), x: Coordinate, y: Coordinate, w: opt(Extent), h: opt(Extent) }), {
					min: 1,
					max: 1000,
				}),
			}),
		),
		/** Puts back what a removal took: sessions restored, cards and links as they were. */
		putBack: method(
			obj({
				agents: arr(Agent, { max: 500 }),
				pins: arr(Pin, { max: 500 }),
				links: arr(Link, { max: 5000 }),
				/** Cells dissolved, each with who was in it and is on the grid still. */
				cells: opt(arr(obj({ cell: Cell, members: arr(SessionId, { max: 500 }) }), { max: 100 })),
			}),
		),
		stop: method(obj({ ids: arr(SessionId, { max: 1000 }) }), obj({ stopped: int({ min: 0 }) })),
		setSettings: method(
			obj({
				frozen: opt(bool()),
				operatorsSpawn: opt(bool()),
				maxAgents: opt(int({ min: 0, max: 10_000 })),
				operatorsMerge: opt(bool()),
				agentsPush: opt(bool()),
				agentsEditGlobals: opt(bool()),
				hourly: opt(int({ min: 0, max: 100_000 })),
			}),
		),
		// An agent's alone.
		/** Starts an empty grid from a protocol or a plan of the agent's own, for an agent that may make sessions in its project itself. */
		begin: method(
			obj({ protocol: opt(Id), plan: opt(Protocol), task: opt(Words), call: str({ max: 150 }) }),
			obj({ agents: arr(obj({ id: SessionId, name: str() })), told: str() }),
		),
		/** Names agents anew, each by the name it has, for an agent that may make sessions in the grid's project. */
		rename: method(
			obj({
				names: arr(obj({ agent: Name, name: Name, role: opt(str({ max: 60 })) }), { min: 1, max: 200 }),
			}),
		),
		/** `to`: an agent, or a cell: all who are in it. */
		message: method(obj({ to: Id, text: Words, call: str({ max: 150 }) })),
		assign: method(
			obj({
				/** `to`: an agent, or a cell: one of it takes the task for all. */
				tasks: arr(obj({ to: Id, title: str({ min: 1, max: 200 }), details: Words }), { min: 1, max: 200 }),
				/** Whether the answers come back together, once all are there. */
				gather: bool(),
				call: str({ max: 150 }),
			}),
			obj({ tasks: arr(Id) }),
		),
		report: method(
			obj({ text: str({ min: 1, max: 160 }), state: ReportState, progress: opt(num({ min: 0, max: 1 })) }),
		),
		/** What an agent it reaches does now, and its newest answer. */
		check: method(
			obj({ id: SessionId }),
			obj({ state: str(), answer: str(), waitingOn: arr(str()), model: str(), effort: str() }),
		),
		protocols: method(obj({}), arr(obj({ id: Id, name: str(), description: str() }))),
	},
	ticks: {
		read: {
			label: messages.message("tickRead"),
			gives: [
				"agents",
				"pins",
				"globals",
				"cells",
				"sectors",
				"links",
				"daemons",
				"settings",
				"tasks",
				"traffic",
				"inspect",
			],
			atLeast: viewer,
		},
		use: {
			label: messages.message("tickUse"),
			for: "agents",
			gives: [
				"desk",
				"begin",
				"rename",
				"message",
				"assign",
				"report",
				"check",
				"protocols",
				"inspect",
				"addAgent",
				"updateAgent",
				"moveAgents",
				"remove",
				"link",
				"unlink",
				"makeCell",
				"updateCell",
				"dissolveCell",
				"addNote",
				"setScope",
				"openSector",
				"updateSector",
				"closeSector",
				"mergeSector",
				"commitSector",
				"applyProtocol",
				"saveProtocol",
				"putDaemon",
				"removeDaemon",
				"runDaemon",
				"takeBack",
			],
			atLeast: viewer,
		},
		edit: {
			label: messages.message("tickEdit"),
			for: "people",
			gives: [
				"read",
				"addAgent",
				"updateAgent",
				"moveAgents",
				"remove",
				"link",
				"unlink",
				"makeCell",
				"updateCell",
				"dissolveCell",
				"addNote",
				"setScope",
				"openSector",
				"updateSector",
				"closeSector",
				"mergeSector",
				"commitSector",
				"applyProtocol",
				"putDaemon",
				"removeDaemon",
				"runDaemon",
				"takeBack",
				"adopt",
				"pin",
				"place",
				"putBack",
				"stop",
				"setSettings",
				"saveProtocol",
			],
			atLeast: editor,
		},
	},
});

/** The library's one view: what is saved there. */
export const LibraryView = kurowirePlugin.view("library");

/** The library: one per Pi, so a role or a protocol saved on one grid is offered on every other. */
export const LibraryKind = kurowirePlugin.thing("library", {
	version: 1,
	state: { roles: arr(Role), protocols: arr(Protocol) },
	methods: {
		putRole: method(Role),
		removeRole: method(obj({ id: Id })),
		putProtocol: method(Protocol),
		removeProtocol: method(obj({ id: Id })),
	},
	ticks: {
		read: { label: messages.message("tickLibraryRead"), gives: ["roles", "protocols"], atLeast: viewer },
		edit: {
			label: messages.message("tickLibraryEdit"),
			for: "people",
			gives: ["read", "putRole", "removeRole", "putProtocol", "removeProtocol"],
			atLeast: editor,
		},
	},
	seed: { name: "Kurowire library", input: {} },
});

/** What stands before the global notes: whether the agents of the calling session may change one. */
export const NoteLock = kurowirePlugin.remote("note-lock", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({ session: SessionId }),
	methods: {
		/** Why they may not change `thing`; `""`: they may, as far as Kurowire goes. */
		why: method(obj({ thing: str({ max: 200 }) }), str()),
	},
});
