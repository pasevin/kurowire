// Relay's two kinds. A canvas (`ghost.relay.canvas`) holds agents, each a live session, on tracks (each its own git
// worktree), joined by links and teams, with pinned things, handoffs and schedules. The library
// (`ghost.relay.library`, one per Pi) keeps the roles and blueprints every canvas offers. Data only: every facet
// imports it.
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
	SessionId,
	type Static,
	str,
	ThingId,
	union,
	viewer,
} from "@earendil-works/pi-roam/v1";
import { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { messages } from "./messages.ts";
import { relayPlugin } from "./plugin.ts";

const orNull = <S extends Parameters<typeof union>[0][number]>(schema: S) => union([schema, nul()]);

/** The track every canvas has: the project's own folder. */
export const MAIN = "main";

export const Name = str({ min: 1, max: 60 });
export const Brief = str({ max: 8_000 });
export const Words = str({ min: 1, max: 50_000 });
const Coordinate = num({ min: -1_000_000, max: 1_000_000 });
const Extent = num({ min: 40, max: 10_000 });
/** An id the canvas gives: a pin's, a team's, a track's, a schedule's. */
const Id = str({ min: 1, max: 80 });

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

/** An agent on the canvas: its session, who it is, where its card is. */
export const Agent = obj({
	id: SessionId,
	name: Name,
	/** A short word for what it does ("Reviewer"). */
	role: str({ max: 60 }),
	/** Its standing instructions. */
	brief: Brief,
	/** Whether it may recruit, link, and open and close tracks itself. */
	lead: bool(),
	track: Id,
	team: orNull(Id),
	...BOX,
	/** The lead that recruited it; `null`: a person did. */
	recruiter: orNull(SessionId),
	/** For a lead: whom its own recruits are made for, a person or a session's agent that may make sessions there. */
	sponsor: orNull(Sponsor),
	/** The thing that closes its session's own messaging to other sessions; `null`: none of ours. */
	fence: orNull(ThingId),
});
export type Agent = Static<typeof Agent>;

/** A thing of the project shown on the canvas: a note (a document), a board, a widget. */
export const Pin = obj({ id: Id, thing: ThingId, kind: KindName, name: str({ max: 200 }), track: Id, ...BOX });
export type Pin = Static<typeof Pin>;

/** Agents of one track that all reach each other; a link to a team reaches every member. */
export const Team = obj({ id: Id, name: Name, hue: Hue, track: Id });
export type Team = Static<typeof Team>;

export const ReportState = oneOf("working", "blocked", "review", "done");
export type ReportState = Static<typeof ReportState>;

/** Where the work on a track stands, in one line, as an agent or a person last said it. */
export const Report = obj({
	text: str({ max: 160 }),
	state: ReportState,
	/** 0 to 1; `null`: not said. */
	progress: orNull(num({ min: 0, max: 1 })),
	by: str({ max: 60 }),
	at: EpochMs,
});
export type Report = Static<typeof Report>;

/** A line of work with a canvas of its own: on a git worktree and branch of its own, or in the project's folder. */
export const Track = obj({
	id: Id,
	name: Name,
	hue: Hue,
	kind: oneOf("main", "worktree", "shared"),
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
export type Track = Static<typeof Track>;

/** A link between two ends, each an agent, a team or a pin: either way round. */
export const Link = obj({ a: str(), b: str() });
export type Link = Static<typeof Link>;

export const ScheduleRule = union([
	obj({ kind: lit("every"), minutes: int({ min: 1, max: 10_080 }) }),
	/** `days`: 0 Sunday to 6 Saturday; `at`: "09:00" in the server's time. */
	obj({
		kind: lit("weekly"),
		days: arr(int({ min: 0, max: 6 }), { min: 1, max: 7 }),
		at: str({ pattern: "^\\d\\d:\\d\\d$" }),
	}),
	obj({ kind: lit("once"), at: EpochMs }),
]);
export type ScheduleRule = Static<typeof ScheduleRule>;

/** A prompt sent to an agent by the clock. */
export const Schedule = obj({
	id: Id,
	name: Name,
	prompt: Words,
	to: SessionId,
	rule: ScheduleRule,
	on: bool(),
	/** Whether a turn is left out while the agent works. */
	skipBusy: bool(),
	/** When it goes next; `null`: never again. */
	next: orNull(EpochMs),
	last: orNull(EpochMs),
	/** What came of the last turn. */
	outcome: oneOf("none", "sent", "skipped", "failed"),
});
export type Schedule = Static<typeof Schedule>;

export const Settings = obj({
	/** Agents' messages, handoffs and schedules held. */
	paused: bool(),
	/** Whether a lead may land a track into the project's branch. */
	leadsLand: bool(),
	/** Messages and handoffs the agents may send in an hour together; 0: any number. */
	hourly: int({ min: 0, max: 100_000 }),
});
export type Settings = Static<typeof Settings>;

/** A piece of work one agent gave another; its answer goes back by itself. */
export const Handoff = obj({
	id: Id,
	from: SessionId,
	to: SessionId,
	title: str({ max: 200 }),
	task: str(),
	state: oneOf("open", "done", "failed", "cancelled"),
	/** The answer, or why there is none. */
	result: str(),
	/** Handoffs whose answers go back together. */
	batch: orNull(Id),
	at: EpochMs,
	endedAt: orNull(EpochMs),
});
export type Handoff = Static<typeof Handoff>;

/** Something that went from one agent to another, as the canvas shows it. */
export const Traffic = obj({
	id: str(),
	kind: oneOf("message", "handoff", "result", "failed"),
	from: SessionId,
	to: SessionId,
	text: str({ max: 400 }),
	at: EpochMs,
});
export type Traffic = Static<typeof Traffic>;

/** A role to give an agent. */
export const Role = obj({ id: Id, name: Name, brief: Brief, lead: bool() });
export type Role = Static<typeof Role>;

/** A saved arrangement of agents, teams, notes and links, by keys of its own. */
export const Blueprint = obj({
	id: Id,
	name: Name,
	description: str({ max: 400 }),
	agents: arr(
		obj({ key: Id, name: Name, role: str({ max: 60 }), brief: Brief, lead: bool(), team: orNull(Id), ...BOX }),
		{ max: 200 },
	),
	teams: arr(obj({ key: Id, name: Name, hue: Hue }), { max: 100 }),
	notes: arr(obj({ key: Id, name: Name, text: str({ max: 50_000 }), ...BOX }), { max: 100 }),
	links: arr(Link, { max: 2_000 }),
});
export type Blueprint = Static<typeof Blueprint>;

/** How a track's worktree stands against the project's branch, read when asked. */
export const GitState = obj({
	track: Id,
	/** Whether there is a repository to read. */
	repo: bool(),
	branch: str(),
	/** The project's branch it lands in. */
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
	/** Files that would conflict in a landing. */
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
	lead: bool(),
	track: str(),
	team: str(),
	linked: bool(),
});

/** What the calling agent knows of the canvas: itself, whom it reaches, the tracks and the notes. */
export const Desk = obj({
	me: obj({
		id: SessionId,
		name: str(),
		role: str(),
		brief: str(),
		lead: bool(),
		team: str(),
	}),
	track: obj({ id: str(), name: str(), kind: str(), branch: str(), folder: str() }),
	/** The agents it may reach: the linked ones and its team's; for a lead, every one on the canvas. */
	peers: arr(Peer),
	tracks: arr(obj({ id: str(), name: str(), kind: str(), branch: str(), state: str(), report: str() })),
	notes: arr(obj({ thing: ThingId, name: str(), kind: str(), linked: bool() })),
	paused: bool(),
	leadsLand: bool(),
});
export type Desk = Static<typeof Desk>;

const NewAgent = {
	name: Name,
	role: opt(str({ max: 60 })),
	brief: opt(Brief),
	lead: opt(bool()),
	track: opt(Id),
	team: opt(Id),
	model: opt(ModelChoice),
	/** Where its card goes; left out: a free spot. */
	x: opt(Coordinate),
	y: opt(Coordinate),
	linkTo: opt(arr(str(), { max: 200 })),
};

/** The canvas's one view. */
export const CanvasView = relayPlugin.view("canvas");

export const CanvasKind = relayPlugin.thing("canvas", {
	version: 1,
	make: { atLeast: editor },
	state: {
		agents: arr(Agent),
		pins: arr(Pin),
		teams: arr(Team),
		tracks: arr(Track),
		links: arr(Link),
		schedules: arr(Schedule),
		settings: Settings,
		handoffs: arr(Handoff),
		traffic: arr(Traffic),
		/** The calling agent's own; `null` for one that isn't on the canvas. */
		desk: union([Desk, nul()]),
	},
	methods: {
		// What a person does, and a lead: the server checks which.
		addAgent: method(obj(NewAgent), obj({ id: SessionId })),
		updateAgent: method(
			obj({
				id: SessionId,
				name: opt(Name),
				role: opt(str({ max: 60 })),
				brief: opt(Brief),
				lead: opt(bool()),
				team: opt(orNull(Id)),
			}),
		),
		/** Moves agents to another track: their sessions work in its folder from their next step. */
		moveAgents: method(obj({ ids: arr(SessionId, { min: 1, max: 500 }), track: Id })),
		/** Takes agents and pins off the canvas; `archive` puts the agents' sessions away too. */
		remove: method(obj({ ids: arr(str(), { min: 1, max: 1_000 }), archive: bool() })),
		link: method(obj({ a: str(), b: str() })),
		unlink: method(obj({ a: str(), b: str() })),
		makeTeam: method(
			obj({ name: Name, hue: opt(Hue), members: arr(SessionId, { min: 1, max: 500 }) }),
			obj({ id: Id }),
		),
		updateTeam: method(obj({ id: Id, name: opt(Name), hue: opt(Hue) })),
		dissolveTeam: method(obj({ id: Id })),
		addNote: method(
			obj({ name: Name, text: opt(str({ max: 200_000 })), track: opt(Id), x: opt(Coordinate), y: opt(Coordinate) }),
			obj({ id: Id, thing: ThingId }),
		),
		openTrack: method(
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
			Track,
		),
		updateTrack: method(obj({ id: Id, name: opt(Name), hue: opt(Hue) })),
		closeTrack: method(
			obj({
				id: Id,
				/** Whether work that isn't landed is let go (a recovery ref keeps it). */ discard: opt(bool()),
			}),
			obj({ recovery: str() }),
		),
		landTrack: method(
			obj({ id: Id, message: opt(str({ max: 5_000 })), squash: opt(bool()), close: opt(bool()) }),
			obj({ commit: str(), into: str(), closed: bool() }),
		),
		commitTrack: method(obj({ id: Id, message: str({ min: 1, max: 5_000 }) }), obj({ commit: str() })),
		/** How the tracks stand (`tracks`: only these). */
		inspect: method(obj({ tracks: opt(arr(Id)) }), arr(GitState)),
		applyBlueprint: method(
			obj({ blueprint: Id, track: opt(Id), x: opt(Coordinate), y: opt(Coordinate) }),
			obj({ agents: arr(obj({ id: SessionId, name: str() })) }),
		),
		putSchedule: method(
			obj({
				id: opt(Id),
				name: Name,
				prompt: Words,
				to: SessionId,
				rule: ScheduleRule,
				on: opt(bool()),
				skipBusy: opt(bool()),
			}),
			obj({ id: Id }),
		),
		removeSchedule: method(obj({ id: Id })),
		runSchedule: method(obj({ id: Id })),
		cancelHandoff: method(obj({ id: Id })),

		// A person's alone.
		adopt: method(obj({ session: SessionId, name: Name, track: opt(Id), x: opt(Coordinate), y: opt(Coordinate) })),
		pin: method(obj({ thing: ThingId, kind: KindName, name: str({ max: 200 }), track: Id, ...BOX }), obj({ id: Id })),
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
			obj({ agents: arr(Agent, { max: 500 }), pins: arr(Pin, { max: 500 }), links: arr(Link, { max: 5_000 }) }),
		),
		stop: method(obj({ ids: arr(SessionId, { max: 1_000 }) }), obj({ stopped: int({ min: 0 }) })),
		setSettings: method(
			obj({ paused: opt(bool()), leadsLand: opt(bool()), hourly: opt(int({ min: 0, max: 100_000 })) }),
		),
		saveBlueprint: method(
			obj({ name: Name, description: str({ max: 400 }), ids: arr(str(), { min: 1, max: 1_000 }) }),
			obj({ id: Id }),
		),

		// An agent's alone.
		/** Starts an empty canvas from a blueprint, for an agent that may make sessions in its project itself. */
		begin: method(
			obj({ blueprint: Id, task: opt(Words), call: str({ max: 150 }) }),
			obj({ agents: arr(obj({ id: SessionId, name: str() })), told: str() }),
		),
		message: method(obj({ to: SessionId, text: Words, call: str({ max: 150 }) })),
		handOff: method(
			obj({
				tasks: arr(obj({ to: SessionId, title: str({ min: 1, max: 200 }), task: Words }), { min: 1, max: 200 }),
				/** Whether the answers come back together, once all are there. */
				gather: bool(),
				call: str({ max: 150 }),
			}),
			obj({ handoffs: arr(Id) }),
		),
		report: method(
			obj({ text: str({ min: 1, max: 160 }), state: ReportState, progress: opt(num({ min: 0, max: 1 })) }),
		),
		/** What an agent it reaches does now, and its newest answer. */
		check: method(obj({ id: SessionId }), obj({ state: str(), answer: str(), waitingOn: arr(str()) })),
		blueprints: method(obj({}), arr(obj({ id: Id, name: str(), description: str() }))),
	},
	ticks: {
		read: {
			label: messages.message("tickRead"),
			gives: [
				"agents",
				"pins",
				"teams",
				"tracks",
				"links",
				"schedules",
				"settings",
				"handoffs",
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
				"message",
				"handOff",
				"report",
				"check",
				"blueprints",
				"inspect",
				"addAgent",
				"updateAgent",
				"moveAgents",
				"remove",
				"link",
				"unlink",
				"makeTeam",
				"updateTeam",
				"dissolveTeam",
				"addNote",
				"openTrack",
				"updateTrack",
				"closeTrack",
				"landTrack",
				"commitTrack",
				"applyBlueprint",
				"putSchedule",
				"removeSchedule",
				"runSchedule",
				"cancelHandoff",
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
				"makeTeam",
				"updateTeam",
				"dissolveTeam",
				"addNote",
				"openTrack",
				"updateTrack",
				"closeTrack",
				"landTrack",
				"commitTrack",
				"applyBlueprint",
				"putSchedule",
				"removeSchedule",
				"runSchedule",
				"cancelHandoff",
				"adopt",
				"pin",
				"place",
				"putBack",
				"stop",
				"setSettings",
				"saveBlueprint",
			],
			atLeast: editor,
		},
	},
});

/** The library's one view: what is saved there. */
export const LibraryView = relayPlugin.view("library");

/** The library: one per Pi, so a role or a blueprint saved on one canvas is offered on every other. */
export const LibraryKind = relayPlugin.thing("library", {
	version: 1,
	state: { roles: arr(Role), blueprints: arr(Blueprint) },
	methods: {
		putRole: method(Role),
		removeRole: method(obj({ id: Id })),
		putBlueprint: method(Blueprint),
		removeBlueprint: method(obj({ id: Id })),
	},
	ticks: {
		read: { label: messages.message("tickLibraryRead"), gives: ["roles", "blueprints"], atLeast: viewer },
		edit: {
			label: messages.message("tickLibraryEdit"),
			for: "people",
			gives: ["read", "putRole", "removeRole", "putBlueprint", "removeBlueprint"],
			atLeast: editor,
		},
	},
	seed: { name: "Relay library", input: {} },
});
