// What Kurowire's data is made of: a grid's agents, notes, cells, sectors, uplinks, daemons and settings, the library's
// roles and protocols, and what an agent is told of it all. Data only: every facet imports it.

import {
	arr,
	bool,
	EpochMs,
	int,
	KindName,
	lit,
	nul,
	num,
	obj,
	oneOf,
	opt,
	PersonId,
	SessionId,
	type Static,
	str,
	ThingId,
	union,
} from "@earendil-works/pi-roam/v1";
import { ThinkingLevel } from "@earendil-works/pi-roam/v1/harness";

/** What `schema` says, or `null`. */
export const orNull = <S extends Parameters<typeof union>[0][number]>(schema: S) => union([schema, nul()]);

/** The sector every grid has: the project's own folder. */
export const CORE = "core";

/** The most letters of a name, of an agent's brief, and of a note a protocol saves. */
export const NAME_MAX = 60;
export const BRIEF_MAX = 8000;
export const NOTE_MAX = 50_000;

export const Name = str({ min: 1, max: NAME_MAX });
export const Brief = str({ max: BRIEF_MAX });
export const Words = str({ min: 1, max: 50_000 });
export const Coordinate = num({ min: -1_000_000, max: 1_000_000 });
export const Extent = num({ min: 40, max: 10_000 });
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
export const GOAL_MAX = 400;
export const Goal = str({ max: GOAL_MAX });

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
	problem: str({ max: 2000 }),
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
			text: str({ max: NOTE_MAX }),
			/** Left out, in one saved before notes had a scope: whom its links name, else everyone. */
			scope: opt(NoteScope),
			/** The document a global one is: put on a grid it is that one again, as long as it is global. */
			thing: opt(ThingId),
			...BOX,
		}),
		{ max: 100 },
	),
	links: arr(Link, { max: 2000 }),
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
