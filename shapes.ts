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
/** What a person adds for every agent on a grid: each of them reads all of it. */
export const OWN_WORDS_MAX = 4000;
export const OwnWords = str({ max: OWN_WORDS_MAX });
export const Words = str({ min: 1, max: 50_000 });
/** How far from its origin things may stand on a grid. */
export const EDGE = 1_000_000;
export const Coordinate = num({ min: -EDGE, max: EDGE });
const LARGEST = 10_000;
export const Extent = num({ min: 40, max: LARGEST });
/** The smallest a card is made, by a person and by an operator: less, and nothing on it can be read. */
export const SMALLEST = { w: 300, h: 220 };
export const Width = num({ min: SMALLEST.w, max: LARGEST });
export const Height = num({ min: SMALLEST.h, max: LARGEST });
/** An id the grid gives: a pin's, a cell's, a sector's, a daemon's. */
export const Id = str({ min: 1, max: 80 });

/** A colour by name: the page draws it in the reader's theme. */
export const Hue = oneOf("blue", "green", "violet", "amber", "red", "teal");
export type Hue = Static<typeof Hue>;

/** What a note or a group of them is tinted with, by name: every theme says what that looks like in it. */
export const TINTS = ["red", "orange", "yellow", "green", "teal", "blue", "violet", "pink"] as const;
export const Tint = oneOf(...TINTS);
export type Tint = Static<typeof Tint>;

const BOX = { x: Coordinate, y: Coordinate, w: Extent, h: Extent };

/** Whom an agent's session is made for. */
export const Sponsor = union([
	obj({ kind: lit("person"), person: PersonId }),
	obj({ kind: lit("agent"), session: SessionId }),
]);
export type Sponsor = Static<typeof Sponsor>;

/** The steps of a plan as an agent gives them, each in a few words. */
const STEP = str({ min: 1, max: 120 });
export const PlanSteps = arr(STEP, { max: 12 });

/** What an agent means to do, step by step, as it said it: the first `done` of them are. */
export const Plan = obj({
	steps: arr(STEP, { min: 1, max: 12 }),
	done: int({ min: 0 }),
	/** When it last said how far it is. */
	at: EpochMs,
	/** Whether it has begun something else since: nobody knows then whether it is at that still. */
	over: opt(bool()),
});
export type Plan = Static<typeof Plan>;

const AGENT = {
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
};
/** As grids had it before agents said their plans. */
export const AgentV1 = obj(AGENT);
/** An agent on the grid: its session, who it is, where its card is. */
export const Agent = obj({ ...AGENT, plan: opt(Plan) });
export type Agent = Static<typeof Agent>;

/**
 * Which agents see a note: those an uplink joins to it, or to their cell (`linked`); every one on its grid, in any
 * sector (`grid`); every one on every grid of this Pi, in any project (`global`: it lives in Pi's own Global place then).
 * An operator sees every note on its grid.
 */
export const NoteScope = oneOf("linked", "grid", "global");
export type NoteScope = Static<typeof NoteScope>;

/** A thing of the project shown on the grid: a note (a document), a board, a widget. */
const PIN_V1 = {
	id: Id,
	thing: ThingId,
	kind: KindName,
	name: str({ max: 200 }),
	sector: Id,
	scope: NoteScope,
	...BOX,
};
/** As grids had it before a note grew by itself. */
export const PinV1 = obj(PIN_V1);
const PIN_V2 = {
	...PIN_V1,
	/** Whether it gets larger as agents write more in it: nobody has said how large it is to be. */
	grows: bool(),
};
/** As grids had it before one could be tinted. */
export const PinV2 = obj(PIN_V2);
/** In a group (`Group`) its place, who sees it and its uplinks rest: they are its own again once it is out. */
export const Pin = obj({ ...PIN_V2, tint: opt(Tint) });
export type Pin = Static<typeof Pin>;

/** A link between two ends, each an agent, a cell, a note or a group of them: either way round. */
export const Link = obj({ a: str(), b: str() });
export type Link = Static<typeof Link>;

/** The fewest notes that are a group. */
export const GROUP_LEAST = 2;
/**
 * Notes of one sector on one card, in this order. It is linked and seen as one: its scope and the uplinks to it are those
 * of all in it, but that a global note stays global.
 */
export const Group = obj({
	id: Id,
	name: Name,
	sector: Id,
	scope: oneOf("linked", "grid"),
	tint: opt(Tint),
	notes: arr(Id),
	...BOX,
});
export type Group = Static<typeof Group>;

/** How groups are put to what they were, or are to be again: those that are there then, and those that aren't. */
export const Grouping = obj({
	groups: arr(Group, { max: 500 }),
	gone: arr(Id, { max: 500 }),
	/** Where notes stand that are in none then. */
	spots: arr(obj({ id: Id, x: Coordinate, y: Coordinate }), { max: 1000 }),
	/** What the groups are linked with then that they aren't now, and the other way round. */
	links: arr(Link, { max: 5000 }),
	cut: arr(Link, { max: 5000 }),
});
export type Grouping = Static<typeof Grouping>;
/** Who sees a note that didn't, and who no longer does, once it is in a group or out of it. */
export const SeenAnew = obj({
	note: str(),
	/** Whether every agent on the grid sees it now, and didn't. */
	everyone: bool(),
	more: arr(str()),
	fewer: arr(str()),
});
export type SeenAnew = Static<typeof SeenAnew>;
/** What came of notes being grouped: the group it is about (`""`: none is left), and the way back and forth again. */
export const Regrouped = obj({ id: str(), name: str(), seen: arr(SeenAnew), back: Grouping, forth: Grouping });
export type Regrouped = Static<typeof Regrouped>;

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

/** Next to what something is put, by its id, on which side of it, and how far off. */
export const Beside = obj({
	id: str(),
	side: oneOf("right", "left", "below", "above"),
	gap: opt(num({ min: 0, max: 5000 })),
});
export type Beside = Static<typeof Beside>;

/** What an operator does with what stands on the grid. An agent in a cell has no place of its own: the cell has. */
export const Arrangement = union([
	/** One after the other. What is left out stays as it is; a cell is as large as what is in it. */
	obj({
		kind: lit("place"),
		items: arr(
			obj({
				id: str(),
				x: opt(Coordinate),
				y: opt(Coordinate),
				beside: opt(Beside),
				w: opt(Width),
				h: opt(Height),
			}),
			{ min: 1, max: 500 },
		),
	}),
	/** In this order, from the spot given, or from where the first stands. */
	obj({
		kind: lit("line"),
		ids: arr(str(), { min: 1, max: 500 }),
		as: oneOf("row", "column", "grid"),
		x: opt(Coordinate),
		y: opt(Coordinate),
		gap: opt(num({ min: 0, max: 5000 })),
	}),
	obj({ kind: lit("tidy"), sector: Id }),
]);
export type Arrangement = Static<typeof Arrangement>;

/** `grows`: a note that grew by itself until it was sized. */
const Stood = obj({ id: str(), ...BOX, grows: opt(bool()) });
/** What an operator arranged at one go: where it all stood, and where it put it. A person can take it back. */
export const Arranged = obj({
	id: Id,
	operator: SessionId,
	by: Name,
	sector: Id,
	began: EpochMs,
	at: EpochMs,
	from: arr(Stood),
	to: arr(Stood),
});
export type Arranged = Static<typeof Arranged>;

/** Something on the grid as an operator is told of it. `holds`: who is in a cell. */
export const Standing = obj({
	id: str(),
	name: str(),
	kind: oneOf("agent", "note", "cell", "group"),
	holds: arr(SessionId),
	/** Which notes are in a group. */
	notes: opt(arr(Id)),
	...BOX,
});
export type Standing = Static<typeof Standing>;

const SHOWN = {
	ids: arr(str(), { max: 500 }),
	spot: opt(obj({ x: Coordinate, y: Coordinate })),
	zoom: opt(num({ min: 0.1, max: 2 })),
};
/** What an operator would have a person look at: these, a spot, or all of a sector; left out: where these are, or its own. */
export const ShowWish = obj({ sector: opt(Id), ...SHOWN });
export type ShowWish = Static<typeof ShowWish>;
/** The same as a page is told it: an agent in a cell is seen there. */
export const Show = obj({ sector: Id, ...SHOWN });
export type Show = Static<typeof Show>;

const ASKING = { operator: SessionId, by: Name, show: opt(Show) };
/** What an operator asks of the people who look at the grid: what they see, and to be shown something else. */
export const Asking = obj(ASKING);
/** The same as every page with the grid on it hears it. */
export const Asked = obj({ id: Id, ...ASKING });
export type Asked = Static<typeof Asked>;

/** What a page answers: who looks, at what, and whether the view was moved; `why` it wasn't. */
export const Look = obj({
	who: str({ max: 200 }),
	sector: Id,
	view: obj({ x: num(), y: num(), w: num(), h: num() }),
	zoom: num(),
	moved: bool(),
	why: str({ max: 200 }),
});
export type Look = Static<typeof Look>;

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
const REPORT = {
	text: str({ max: 160 }),
	state: ReportState,
	/** 0 to 1; `null`: not said. */
	progress: orNull(num({ min: 0, max: 1 })),
	by: str({ max: 60 }),
	at: EpochMs,
};
export const Report = obj({
	...REPORT,
	/** Whether who said it has begun something else since: it is what was said last, and no more than that. */
	over: opt(bool()),
});
export type Report = Static<typeof Report>;

const SECTOR = {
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
	report: orNull(obj(REPORT)),
	at: EpochMs,
};
/** A sector as grids had it before a report could be over. */
export const SectorV1 = obj(SECTOR);
/** As they had it before its steps were counted. */
export const SectorV2 = obj({ ...SECTOR, report: orNull(Report) });

/** How many steps of a sector's work are done, of how many, as the agent at it counted them. */
export const Count = obj({ done: int({ min: 0 }), of: int({ min: 1 }), by: SessionId, at: EpochMs });
export type Count = Static<typeof Count>;
/** A line of work with a grid of its own: on a git worktree and branch of its own, or in the project's folder. */
export const Sector = obj({ ...SECTOR, report: orNull(Report), count: opt(Count) });
export type Sector = Static<typeof Sector>;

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

const DAEMON = {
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
	/** What came of the last turn. `none`: there was none yet, or it was missed (`cameOf`). */
	outcome: oneOf("none", "sent", "skipped", "failed"),
};
/** As grids had it before one could look first. */
export const DaemonV1 = obj(DAEMON);

/** A command a daemon runs; where one may be left out, `""` is none. */
const COMMAND_MAX = 4000;
export const Command = str({ min: 1, max: COMMAND_MAX });
export const MaybeCommand = str({ max: COMMAND_MAX });
/** What a daemon runs first: its agent is asked only where that says something (`looking/`). */
export const LookFirst = obj({
	command: Command,
	/** Whether a person wrote this very one for this agent and this place, or allowed it. */
	allowed: bool(),
	/** Where its agent works: what is allowed, or waits for that, is allowed there. */
	place: obj({ machine: str(), folder: str() }),
	/** Whether it was allowed, and its agent works somewhere else since. */
	moved: bool(),
	/** Since when it runs, once it took more than a moment; `null`: it doesn't. */
	since: orNull(EpochMs),
	/** What went wrong the last time; `""`: nothing. And how many times in a row something did. */
	error: str({ max: 300 }),
	failures: int({ min: 0 }),
	/** What tells what it said last from anything else, `""`: it said nothing since. */
	heard: str({ max: 64 }),
});
export type LookFirst = Static<typeof LookFirst>;
/**
 * What came of a daemon's last turn. Of one that looks first also: `quiet`: it found nothing; `same`: what it told
 * before; `broke`: the command failed; `stopped`: it was ended before it was through.
 */
export const Outcome = oneOf("none", "sent", "skipped", "failed", "quiet", "same", "broke", "stopped");
export type Outcome = Static<typeof Outcome>;
/** A prompt sent to an agent by the clock. */
export const Daemon = obj({
	...DAEMON,
	outcome: Outcome,
	look: opt(LookFirst),
	/** What a look found and nobody was told yet, as of when it was: for whoever has the daemon then. */
	unsaid: opt(obj({ at: EpochMs, text: str() })),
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

const TASK = {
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
};
/** A piece of work one agent gave another; its answer goes back by itself. */
export const Task = obj(TASK);
export type Task = Static<typeof Task>;

const { details, result, ...line } = TASK;
/** A task without its words, as the page has them all. Those are most of it, and read one by one. */
export const TaskLine = obj(line);
export type TaskLine = Static<typeof TaskLine>;
export const TaskWords = obj({ details, result });
export type TaskWords = Static<typeof TaskWords>;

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

/** A role to give an agent. `brief`: what it says, its text. */
export const Role = obj({ id: Id, name: Name, brief: Brief, operator: bool() });
export type Role = Static<typeof Role>;

/** Where a role counts: in its project, in one around that, or in every one; or it is a default, which comes with Kurowire and counts in every one. The nearest first. */
export const RolePlace = oneOf("project", "outer", "global", "kurowire");
export type RolePlace = Static<typeof RolePlace>;

/** A model and an effort in an agent's words; either left out stays as it is. */
export const ModelWish = obj({ model: opt(str({ min: 1, max: 200 })), effort: opt(ThinkingLevel) });
export type ModelWish = Static<typeof ModelWish>;

const SAVED_NOTE = {
	key: Id,
	name: Name,
	text: str({ max: NOTE_MAX }),
	/** Left out, in one saved before notes had a scope: whom its links name, else everyone. */
	scope: opt(NoteScope),
	/** The document a global one is: put on a grid it is that one again, as long as it is global. */
	thing: opt(ThingId),
	/** Whether it gets larger with its text. */
	grows: opt(bool()),
	...BOX,
};
const PROTOCOL_V1 = {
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
	notes: arr(obj(SAVED_NOTE), { max: 100 }),
	links: arr(Link, { max: 2000 }),
};
/** As one was saved before notes were grouped and tinted. */
export const ProtocolV1 = obj(PROTOCOL_V1);
/** A saved arrangement of agents, cells, notes and links, by keys of its own. */
export const Protocol = obj({
	...PROTOCOL_V1,
	notes: arr(obj({ ...SAVED_NOTE, tint: opt(Tint) }), { max: 100 }),
	/** Which of the notes stand on one card. */
	groups: opt(
		arr(
			obj({
				key: Id,
				name: Name,
				scope: oneOf("linked", "grid"),
				tint: opt(Tint),
				notes: arr(Id, { max: 100 }),
				...BOX,
			}),
			{ max: 50 },
		),
	),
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
	/**
	 * Its work is in the project's branch, and nothing was added since: the commit it is in with, and when it came there;
	 * `at`: `null` where git doesn't say. `null`: it isn't, or nothing was committed yet. Merged, nothing of it is `ahead`.
	 */
	merged: orNull(obj({ commit: str(), at: orNull(EpochMs) })),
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
		/** When it said how a sector stands, unless that is over. */
		reported: orNull(EpochMs),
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
			/** The group it is in, by its name; `""`: none. */
			group: str(),
			tint: opt(Tint),
		}),
	),
	/** The groups of those it sees, by the names they go by. */
	groups: arr(obj({ id: str(), name: str(), scope: oneOf("linked", "grid"), tint: opt(Tint), sector: str() })),
	/** Its own cell, and those it reaches; for an operator, every one. */
	cells: arr(obj({ id: str(), name: str(), goal: str(), agents: arr(str()), mine: bool(), lead: str() })),
	/** For an operator: the roles there are, by name, and where each is kept. */
	roles: arr(obj({ name: str(), at: RolePlace })),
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
	/** What it asks a person that is open: how many questions there are, and how many of them are. */
	asks: arr(obj({ about: str(), all: int(), left: int() })),
	/** What a person says to every agent on the grid; `""`: nothing. */
	ownWords: str(),
	frozen: bool(),
});
export type Desk = Static<typeof Desk>;
