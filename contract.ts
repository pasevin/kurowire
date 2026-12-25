// Kurowire's two kinds. A grid (`pasevin.kurowire.grid`) holds agents, each a live session, in sectors (each a grid of its
// own, on a git worktree or in the project's folder), joined by uplinks (`link` in the code) and cells, with pinned
// things, tasks and daemons. The library (`pasevin.kurowire.library`, one per Pi) keeps the roles and protocols every
// grid offers. Data only: every facet imports it.
import {
	arr,
	bool,
	EpochMs,
	editor,
	int,
	KindName,
	lit,
	method,
	nul,
	num,
	obj,
	oneOf,
	opt,
	PersonId,
	Server,
	SessionId,
	type Static,
	str,
	ThingId,
	union,
	viewer,
} from "@earendil-works/pi-roam/v1";
import { ModelChoice, ThinkingLevel } from "@earendil-works/pi-roam/v1/harness";
import { messages } from "./messages.ts";
import { kurowirePlugin } from "./plugin.ts";

const orNull = <S extends Parameters<typeof union>[0][number]>(schema: S) => union([schema, nul()]);

/** The sector every grid has: the project's own folder. */
export const CORE = "core";

export const Name = str({ min: 1, max: 60 });
export const Brief = str({ max: 8_000 });
export const Words = str({ min: 1, max: 50_000 });
export const Coordinate = num({ min: -1_000_000, max: 1_000_000 });
const Extent = num({ min: 40, max: 10_000 });
/** An id the grid gives: a pin's, a cell's, a sector's, a daemon's. */
export const Id = str({ min: 1, max: 80 });

/** A colour by name: the page draws it in the reader's theme. */
export const Hue = oneOf("blue", "green", "violet", "amber", "red", "teal");
export type Hue = Static<typeof Hue>;

const BOX = { x: Coordinate, y: Coordinate, w: Extent, h: Extent };

/** Whom an agent's session is made for. */
export const Sponsor = union([
	obj({ kind: lit("person"), person: PersonId }),
	obj({ kind: lit("agent"), session: SessionId }),
]);
export type Sponsor = Static<typeof Sponsor>;

/** An agent on the grid: its session, who it is, where its card is. */
export const Agent = obj({
	id: SessionId,
	name: Name,
	/** A short word for what it does ("Reviewer"). */
	role: str({ max: 60 }),
	/** Its standing instructions. */
	brief: Brief,
	/** Whether it may spawn, link, and open and close sectors itself. */
	operator: bool(),
	sector: Id,
	cell: orNull(Id),
	...BOX,
	/** The operator that spawned it; `null`: a person did. */
	spawner: orNull(SessionId),
	/** For an operator: whom its own spawns are made for, a person or a session's agent that may make sessions there. */
	sponsor: orNull(Sponsor),
	/** The thing that closes its session's own messaging to other sessions; `null`: none of ours. */
	fence: orNull(ThingId),
});
export type Agent = Static<typeof Agent>;

/**
 * Which agents see a note: those an uplink joins to it, or to their cell (`linked`); every one on its grid, in any
 * sector (`grid`); every one on every grid of this Pi, in any project (`global`: it lives in Pi's own Global place then).
 * An operator sees every note on its grid.
 */
export const NoteScope = oneOf("linked", "grid", "global");
export type NoteScope = Static<typeof NoteScope>;

/** A thing of the project shown on the grid: a note (a document), a board, a widget. */
export const Pin = obj({
	id: Id,
	thing: ThingId,
	kind: KindName,
	name: str({ max: 200 }),
	sector: Id,
	scope: NoteScope,
	...BOX,
});
export type Pin = Static<typeof Pin>;

/**
 * What of a project can stand on a grid, by its kind, and which of the agents' tools for it leave it as it is: any other
 * changes it, one that Pi adds one day too (`lock.ts`).
 */
export const SHOWN_KINDS: Readonly<Record<string, readonly string[]>> = {
	"pi.markdown-documents.document": ["read"],
	"pi.canvas.board": ["read", "view"],
	"pi.html-widgets.widget": ["read", "state", "errors", "frames"],
};

/** A global note, on this grid or not. */
export const GlobalNote = obj({ thing: ThingId, kind: KindName, name: str() });
export type GlobalNote = Static<typeof GlobalNote>;

/** What a cell is for, as its agents are told it. */
export const Goal = str({ max: 400 });

/**
 * Agents of one sector that can be given a task as one: they all reach each other, and a link to the cell reaches every
 * one. It is one card on the grid, at `x` and `y`, whoever is in it, and stays until it is dissolved. An operator leads a
 * cell and is in none, so nobody in one spawns.
 */
export const Cell = obj({
	id: Id,
	name: Name,
	hue: Hue,
	sector: Id,
	x: Coordinate,
	y: Coordinate,
	goal: Goal,
	/** The operator that made it, or for which a person did; `null`: none. */
	spawner: orNull(SessionId),
});
export type Cell = Static<typeof Cell>;

export const ReportState = oneOf("working", "blocked", "review", "done");
export type ReportState = Static<typeof ReportState>;

/** Where the work in a sector stands, in one line, as an agent or a person last said it. */
export const Report = obj({
	text: str({ max: 160 }),
	state: ReportState,
	/** 0 to 1; `null`: not said. */
	progress: orNull(num({ min: 0, max: 1 })),
	by: str({ max: 60 }),
	at: EpochMs,
});
export type Report = Static<typeof Report>;

/** A line of work with a grid of its own: on a git worktree and branch of its own, or in the project's folder. */
export const Sector = obj({
	id: Id,
	name: Name,
	hue: Hue,
	kind: oneOf("core", "worktree", "shared"),
	/** Its branch; `""` where it has none of its own. */
	branch: str({ max: 200 }),
	/** The worktree's root; `""` where it has none of its own. */
	folder: str(),
	/** Where its agents work: the worktree's folder that is the project's; `""`: the project's folder. */
	workdir: str(),
	state: oneOf("preparing", "ready", "failed", "closing"),
	/** Why it failed, or what couldn't be brought along; `""`: nothing. */
	problem: str({ max: 2_000 }),
	report: orNull(Report),
	at: EpochMs,
});
export type Sector = Static<typeof Sector>;

/** A link between two ends, each an agent, a cell or a pin: either way round. */
export const Link = obj({ a: str(), b: str() });
export type Link = Static<typeof Link>;

export const DaemonRule = union([
	obj({ kind: lit("every"), minutes: int({ min: 1, max: 10_080 }) }),
	/** `days`: 0 Sunday to 6 Saturday; `at`: "09:00" in the server's time. */
	obj({
		kind: lit("weekly"),
		days: arr(int({ min: 0, max: 6 }), { min: 1, max: 7 }),
		at: str({ pattern: "^\\d\\d:\\d\\d$" }),
	}),
	obj({ kind: lit("once"), at: EpochMs }),
]);
export type DaemonRule = Static<typeof DaemonRule>;

/** A prompt sent to an agent by the clock. */
export const Daemon = obj({
	id: Id,
	name: Name,
	prompt: Words,
	to: SessionId,
	rule: DaemonRule,
	on: bool(),
	/** Whether a turn is left out while the agent works. */
	skipBusy: bool(),
	/** When it goes next; `null`: never again. */
	next: orNull(EpochMs),
	last: orNull(EpochMs),
	/** What came of the last turn. */
	outcome: oneOf("none", "sent", "skipped", "failed"),
});
export type Daemon = Static<typeof Daemon>;

const SETTINGS_V1 = {
	/** Agents' messages, tasks and daemons held. */
	frozen: bool(),
	/** Whether an operator may merge a sector into the project's branch. */
	operatorsMerge: bool(),
	/** Messages and tasks the agents may send in an hour together; 0: any number. */
	hourly: int({ min: 0, max: 100_000 }),
};
/** As grids had them first. */
export const SettingsV1 = obj(SETTINGS_V1);
const SETTINGS_V2 = {
	...SETTINGS_V1,
	/** Whether an operator may add agents, one by one or by a protocol. */
	operatorsSpawn: bool(),
	/** Agents there may be before operators add no more; 0: any number. A person may always add one. */
	maxAgents: int({ min: 0, max: 10_000 }),
	/** Whether agents are told they may push their branches and open pull requests. */
	agentsPush: bool(),
};
/** As they were before a note could be global. */
export const SettingsV2 = obj(SETTINGS_V2);

/** How far the agents may go by themselves: a person sets it, for the whole grid. */
export const Settings = obj({
	...SETTINGS_V2,
	/** Whether its agents may change a global note, which those of every other project read too. */
	agentsEditGlobals: bool(),
});
export type Settings = Static<typeof Settings>;

export const OPEN_SETTINGS: Settings = {
	frozen: false,
	operatorsSpawn: true,
	maxAgents: 0,
	operatorsMerge: false,
	agentsPush: false,
	agentsEditGlobals: false,
	hourly: 0,
};

/** A piece of work one agent gave another; its answer goes back by itself. */
export const Task = obj({
	id: Id,
	from: SessionId,
	to: SessionId,
	title: str({ max: 200 }),
	/** What to do, in full. */
	details: str(),
	state: oneOf("open", "done", "failed", "cancelled"),
	/** The answer, or why there is none. */
	result: str(),
	/** Tasks whose answers go back together. */
	batch: orNull(Id),
	at: EpochMs,
	endedAt: orNull(EpochMs),
});
export type Task = Static<typeof Task>;

/** Something that went from one agent to another, as the grid shows it. */
export const Traffic = obj({
	id: str(),
	kind: oneOf("message", "task", "result", "failed"),
	from: SessionId,
	to: SessionId,
	text: str({ max: 400 }),
	at: EpochMs,
});
export type Traffic = Static<typeof Traffic>;

/** A role to give an agent. */
export const Role = obj({ id: Id, name: Name, brief: Brief, operator: bool() });
export type Role = Static<typeof Role>;

/** A model and an effort in an agent's words; either left out stays as it is. */
export const ModelWish = obj({ model: opt(str({ min: 1, max: 200 })), effort: opt(ThinkingLevel) });
export type ModelWish = Static<typeof ModelWish>;

/** A saved arrangement of agents, cells, notes and links, by keys of its own. */
export const Protocol = obj({
	id: Id,
	name: Name,
	description: str({ max: 400 }),
	agents: arr(
		obj({
			key: Id,
			name: Name,
			role: str({ max: 60 }),
			brief: Brief,
			operator: bool(),
			cell: orNull(Id),
			/** What it runs on; left out: the project's own. */
			wish: opt(ModelWish),
			...BOX,
		}),
		{ max: 200 },
	),
	cells: arr(obj({ key: Id, name: Name, hue: Hue, goal: opt(Goal), x: opt(Coordinate), y: opt(Coordinate) }), {
		max: 100,
	}),
	notes: arr(
		obj({
			key: Id,
			name: Name,
			text: str({ max: 50_000 }),
			/** Left out, in one saved before notes had a scope: whom its links name, else everyone. */
			scope: opt(NoteScope),
			/** The document a global one is: put on a grid it is that one again, as long as it is global. */
			thing: opt(ThingId),
			...BOX,
		}),
		{ max: 100 },
	),
	links: arr(Link, { max: 2_000 }),
});
export type Protocol = Static<typeof Protocol>;

/** How a sector's worktree stands against the project's branch, read when asked. */
export const GitState = obj({
	sector: Id,
	/** Whether there is a repository to read. */
	repo: bool(),
	branch: str(),
	/** The project's branch it merges into. */
	base: str(),
	/** Commits it has that the project's branch hasn't, and the other way round. */
	ahead: int({ min: 0 }),
	behind: int({ min: 0 }),
	/** Files changed and not committed, at most 200 named. */
	dirty: int({ min: 0 }),
	files: arr(obj({ path: str(), status: str() })),
	/** Lines added and removed against the project's branch, uncommitted ones included. */
	added: int({ min: 0 }),
	removed: int({ min: 0 }),
	/** Files that would conflict in a merge. */
	conflicts: arr(str()),
	problem: str(),
});
export type GitState = Static<typeof GitState>;

/** What an agent is told of an agent it may reach. */
const Peer = obj({
	id: SessionId,
	name: str(),
	role: str(),
	brief: str(),
	operator: bool(),
	sector: str(),
	cell: str(),
	linked: bool(),
});

/** What the calling agent knows of the grid: itself, whom it reaches, the sectors and the notes. */
export const Desk = obj({
	me: obj({
		id: SessionId,
		name: str(),
		role: str(),
		brief: str(),
		operator: bool(),
		cell: str(),
	}),
	sector: obj({ id: str(), name: str(), kind: str(), branch: str(), folder: str() }),
	/** The agents it may reach: the linked ones and its cell's; for an operator, every one on the grid. */
	peers: arr(Peer),
	sectors: arr(obj({ id: str(), name: str(), kind: str(), branch: str(), state: str(), report: str() })),
	/** The notes it sees. `id`: its pin's; `""`: a global one that isn't on this grid. */
	notes: arr(
		obj({
			id: str(),
			thing: ThingId,
			name: str(),
			kind: str(),
			scope: NoteScope,
			linked: bool(),
			/** For an operator: who else knows of a linked one. */
			knownTo: arr(str()),
		}),
	),
	/** Its own cell, and those it reaches; for an operator, every one. */
	cells: arr(obj({ id: str(), name: str(), goal: str(), agents: arr(str()), mine: bool(), lead: str() })),
	/** What a person lets the agents here do by themselves. */
	may: obj({
		spawn: bool(),
		merge: bool(),
		push: bool(),
		/** Whether they may change a global note. */
		globals: bool(),
		/** Agents there may be, and are; 0: any number. */
		atMost: int({ min: 0 }),
		agents: int({ min: 0 }),
	}),
	frozen: bool(),
});
export type Desk = Static<typeof Desk>;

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
		remove: method(obj({ ids: arr(str(), { min: 1, max: 1_000 }), archive: bool() })),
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
			obj({ id: Id, message: opt(str({ max: 5_000 })), squash: opt(bool()), close: opt(bool()) }),
			obj({ commit: str(), into: str(), closed: bool() }),
		),
		commitSector: method(obj({ id: Id, message: str({ min: 1, max: 5_000 }) }), obj({ commit: str() })),
		/** How the sectors stand (`sectors`: only these). */
		inspect: method(obj({ sectors: opt(arr(Id)) }), arr(GitState)),
		applyProtocol: method(
			obj({ protocol: Id, sector: opt(Id), x: opt(Coordinate), y: opt(Coordinate) }),
			obj({ agents: arr(obj({ id: SessionId, name: str() })) }),
		),
		/** Saves cards as a protocol for every grid; `ids` left out, for an operator: all of its sector. */
		saveProtocol: method(
			obj({ name: Name, description: str({ max: 400 }), ids: opt(arr(str(), { min: 1, max: 1_000 })) }),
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
					max: 1_000,
				}),
			}),
		),
		/** Puts back what a removal took: sessions restored, cards and links as they were. */
		putBack: method(
			obj({
				agents: arr(Agent, { max: 500 }),
				pins: arr(Pin, { max: 500 }),
				links: arr(Link, { max: 5_000 }),
				/** Cells dissolved, each with who was in it and is on the grid still. */
				cells: opt(arr(obj({ cell: Cell, members: arr(SessionId, { max: 500 }) }), { max: 100 })),
			}),
		),
		stop: method(obj({ ids: arr(SessionId, { max: 1_000 }) }), obj({ stopped: int({ min: 0 }) })),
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
