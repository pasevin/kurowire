// What a grid holds and the rules on it: pure, so they are tested without a server.

import {
	arr,
	type EpochMs,
	forbidden,
	invalid,
	KindName,
	num,
	obj,
	type Schema,
	type SessionId,
	type Static,
	str,
	ThingId,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import {
	Agent,
	Cell,
	CORE,
	Coordinate,
	Daemon,
	type DaemonRule,
	type Desk,
	type GlobalNote,
	Hue,
	Id,
	Link,
	Name,
	type NoteScope,
	OPEN_SETTINGS,
	Pin,
	Sector,
	Settings,
	SettingsV1,
	SettingsV2,
	type Task,
} from "./contract.ts";
import { sure } from "./sure.ts";

const boardOf = <C, S, P>(cell: Schema<C>, settings: Schema<S>, pin: Schema<P>) =>
	obj({
		agents: arr(Agent),
		pins: arr(pin),
		cells: arr(cell),
		sectors: arr(Sector),
		links: arr(Link),
		/** Pairs a person took a link off: an operator doesn't put it back. */
		severed: arr(Link),
		daemons: arr(Daemon),
		settings,
	});

/** A grid as stored. Which notes are global isn't said here but in the one list there is of them (`store.ts`). */
export const Board = boardOf(Cell, Settings, Pin);
const CELL_V1 = { id: Id, name: Name, hue: Hue, sector: Id };
const SIZE_V1 = num({ min: 40, max: 10_000 });
/** A note as grids had it first: only who was linked to it saw it. */
const PinV1 = obj({
	id: Id,
	thing: ThingId,
	kind: KindName,
	name: str({ max: 200 }),
	sector: Id,
	x: Coordinate,
	y: Coordinate,
	w: SIZE_V1,
	h: SIZE_V1,
});
/** A grid as its first version stored it: a cell was the frame around its agents. */
export const BoardV1 = boardOf(obj(CELL_V1), SettingsV1, PinV1);
/** As its second did: a cell nobody was in had a place. */
export const BoardV2 = boardOf(obj({ ...CELL_V1, x: Coordinate, y: Coordinate }), SettingsV1, PinV1);
/** As its third did: operators added agents without being told how many. */
export const BoardV3 = boardOf(Cell, SettingsV1, PinV1);
/** As its fourth did: only who was linked to a note saw it. */
export const BoardV4 = boardOf(Cell, SettingsV2, PinV1);
/** As its fifth did: agents changed every note they saw, a global one too. */
export const BoardV5 = boardOf(Cell, SettingsV2, Pin);
export type Board = Static<typeof Board>;

export const emptyBoard = (at: EpochMs): Board => ({
	agents: [],
	pins: [],
	cells: [],
	sectors: [
		{
			id: CORE,
			name: "Core",
			hue: "blue",
			kind: "core",
			branch: "",
			folder: "",
			workdir: "",
			state: "ready",
			problem: "",
			report: null,
			at,
		},
	],
	links: [],
	severed: [],
	daemons: [],
	settings: OPEN_SETTINGS,
});

export const CARD = { w: 420, h: 520 };
/** One an operator spawns: lower, so its crew stands beside it in one look. */
export const CREW_CARD = { w: 420, h: 340 };
export const NOTE = { w: 340, h: 300 };
export const UNIT = 20;
const GAP = 100;
/** What a cell's card takes: its width, its head, what it is for, a row for each agent, its foot. */
export const CELL = { w: 340, head: 62, goal: 44, row: 50, nobody: 78, foot: 42 } as const;

export const cellSize = (members: number, goal: boolean) => ({
	w: CELL.w as number,
	h: CELL.head + (goal ? CELL.goal : 0) + (members === 0 ? CELL.nobody : members * CELL.row) + CELL.foot,
});

interface Box {
	readonly x: number;
	readonly y: number;
	readonly w: number;
	readonly h: number;
}

export const sameLink = (link: Link, a: string, b: string) =>
	(link.a === a && link.b === b) || (link.a === b && link.b === a);

export const agentOf = (board: Board, id: string) => board.agents.find((agent) => agent.id === id);
export const sectorOf = (board: Board, id: string) => board.sectors.find((sector) => sector.id === id);
export const cellOf = (board: Board, id: string | null) => board.cells.find((cell) => cell.id === id);

/** Every end a link of `id`'s counts for: itself and its cell. */
const endsOf = (board: Board, id: string): readonly string[] => {
	const cell = agentOf(board, id)?.cell;
	return cell == null ? [id] : [id, cell];
};

/** Whether a link, or a cell they share, joins agents `a` and `b`. */
export function joined(board: Board, a: string, b: string): boolean {
	if (a === b) {
		return false;
	}
	const [one, other] = [endsOf(board, a), endsOf(board, b)];
	if (one[1] !== undefined && one[1] === other[1]) {
		return true;
	}
	return board.links.some(
		(link) => (one.includes(link.a) && other.includes(link.b)) || (one.includes(link.b) && other.includes(link.a)),
	);
}

/** Whether `pin` is linked to agent `id`, or to its cell. */
export const pinJoined = (board: Board, pin: string, id: string) =>
	endsOf(board, id).some((end) => board.links.some((link) => sameLink(link, pin, end)));

/** Who is linked to note `pin`, by name, but `but`: agents, and cells as one. */
const readersOf = (board: Board, pin: string, but: string): string[] =>
	board.links.flatMap(({ a, b }) => {
		const other = a === pin ? b : b === pin ? a : undefined;
		if (other === undefined || other === but) {
			return [];
		}
		const name = agentOf(board, other)?.name ?? cellOf(board, other)?.name;
		return name === undefined ? [] : [name];
	});

/** The agents `id` may reach: those it is joined with; for an operator, everyone no person took it off from. */
export function reachOf(board: Board, id: string): Agent[] {
	const me = agentOf(board, id);
	if (me === undefined) {
		return [];
	}
	return board.agents.filter(
		(other) =>
			other.id !== id &&
			(joined(board, id, other.id) || (me.operator && !board.severed.some((pair) => sameLink(pair, id, other.id)))),
	);
}

interface Crews {
	readonly agents: readonly Agent[];
	readonly cells: readonly Cell[];
	readonly links: readonly Link[];
}

/** Whom agent `id` leads: those it spawned, and for an operator the agents nobody spawned that an uplink joins to it. */
export function crewOf(board: Crews, id: string): Agent[] {
	const me = board.agents.find((agent) => agent.id === id);
	if (me === undefined) {
		return [];
	}
	const there = new Set<string>(board.agents.map((agent) => agent.id));
	return board.agents.filter((other) => {
		if (other.id === id) {
			return false;
		}
		if (other.spawner !== null && there.has(other.spawner)) {
			return other.spawner === id;
		}
		return me.operator && !other.operator && joined(board as unknown as Board, id, other.id);
	});
}

/** Each agent that leads others, with all below it, theirs included. */
export function crewsOf(board: Crews): ReadonlyMap<string, readonly string[]> {
	const direct = new Map(
		board.agents.flatMap(({ id }) => {
			const crew = crewOf(board, id).map((agent) => agent.id as string);
			return crew.length === 0 ? [] : [[id as string, crew] as const];
		}),
	);
	const below = (id: string, seen: Set<string>): Set<string> => {
		for (const each of direct.get(id) ?? []) {
			if (!seen.has(each)) {
				seen.add(each);
				below(each, seen);
			}
		}
		return seen;
	};
	return new Map([...direct.keys()].map((id) => [id, [...below(id, new Set([id]))].filter((each) => each !== id)]));
}

/**
 * Who is folded away while the crews of `folded` are: everyone all of whose leaders are folded, or away themselves, and
 * the cells they are all of.
 */

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
export function awayIn(board: Crews, folded: readonly string[]): ReadonlySet<string> {
	if (folded.length === 0) {
		return new Set();
	}
	const leaders = new Map<string, string[]>();
	for (const { id } of board.agents) {
		for (const member of crewOf(board, id)) {
			leaders.set(member.id, [...(leaders.get(member.id) ?? []), id]);
		}
	}
	const away = new Set<string>();
	// Once more while it takes someone along: a folded operator's operator has a crew of its own.
	for (let before = -1; before !== away.size; ) {
		before = away.size;
		for (const [id, over] of leaders) {
			if (over.every((leader) => folded.includes(leader) || away.has(leader))) {
				away.add(id);
			}
		}
	}
	// A cell goes as one, or stays with all who are in it.
	for (const cell of board.cells) {
		const members = membersOf(board, cell.id);
		const led = cell.spawner !== null && (folded.includes(cell.spawner) || away.has(cell.spawner));
		if (members.length === 0 ? led : members.every((agent) => away.has(agent.id))) {
			away.add(cell.id);
		} else {
			for (const agent of members) {
				away.delete(agent.id);
			}
		}
	}
	return away;
}

/** What Pi lets somebody open, by its id: of what kind each is, and what it is called now. */
export type Known = Readonly<Record<string, { readonly kind: KindName; readonly name: string }>>;
const knownAs = (known: Known | undefined, thing: string) =>
	known !== undefined && Object.hasOwn(known, thing) ? known[thing] : undefined;

/** The global notes `things` somebody may open: one that was deleted, or is hidden where they are, is none to them. */
export const globalsOf = (things: readonly ThingId[], known: Known): GlobalNote[] =>
	things.flatMap((thing) => {
		const as = knownAs(known, thing);
		return as === undefined ? [] : [{ thing, kind: as.kind, name: as.name }];
	});

/** The notes of a grid as they are now: which of them are global (`globals`), and what each is called. */
export const pinsOf = (pins: readonly Pin[], globals: readonly ThingId[], known?: Known): Pin[] =>
	pins.map((pin) => {
		// Global when it was taken off, and no longer when it was put back.
		const own: NoteScope = pin.scope === "global" ? "grid" : pin.scope;
		const scope = globals.includes(pin.thing) ? "global" : own;
		const name = (knownAs(known, pin.thing)?.name || pin.name).slice(0, 200);
		return scope === pin.scope && name === pin.name ? pin : { ...pin, scope, name };
	});

/**
 * What agent `id` knows of the grid; `null`: it isn't on it. `globals`: the notes the agents of every grid see;
 * `known`: what the agent may open, all of it when left out.
 */
export function deskOf(board: Board, id: string, globals: readonly ThingId[] = [], known?: Known): Desk | null {
	const me = agentOf(board, id);
	if (me === undefined) {
		return null;
	}
	const sector = sectorOf(board, me.sector) ?? sure(board.sectors[0]);
	const sectorName = (of: string) => sectorOf(board, of)?.name ?? "";
	return {
		me: {
			id: me.id,
			name: me.name,
			role: me.role,
			brief: me.brief,
			operator: me.operator,
			cell: cellOf(board, me.cell)?.name ?? "",
		},
		sector: { id: sector.id, name: sector.name, kind: sector.kind, branch: sector.branch, folder: sector.workdir },
		peers: reachOf(board, id).map((peer) => ({
			id: peer.id,
			name: peer.name,
			role: peer.role,
			brief: peer.brief.slice(0, 240),
			operator: peer.operator,
			sector: sectorName(peer.sector),
			cell: cellOf(board, peer.cell)?.name ?? "",
			linked: joined(board, id, peer.id),
		})),
		sectors: board.sectors.map((each) => ({
			id: each.id,
			name: each.name,
			kind: each.kind,
			branch: each.branch,
			state: each.state,
			report: each.report === null ? "" : `${each.report.state}: ${each.report.text}`,
		})),
		notes: [
			...pinsOf(board.pins, globals, known)
				.filter((pin) => known === undefined || knownAs(known, pin.thing) !== undefined)
				.map((pin) => ({ pin, linked: pinJoined(board, pin.id, id) }))
				.filter(({ pin, linked }) => me.operator || linked || pin.scope !== "linked")
				.map(({ pin, linked }) => ({
					id: pin.id,
					thing: pin.thing,
					name: pin.name,
					kind: pin.kind as string,
					scope: pin.scope,
					linked,
					knownTo: me.operator && pin.scope === "linked" ? readersOf(board, pin.id, id) : [],
				})),
			...globalsOf(globals, known ?? {})
				.filter(({ thing }) => !board.pins.some((pin) => pin.thing === thing))
				.map(({ thing, name, kind }) => ({
					id: "",
					thing,
					name,
					kind: kind as string,
					scope: "global" as const,
					linked: false,
					knownTo: [],
				})),
		],
		cells: board.cells
			.map((cell) => ({ cell, members: membersOf(board, cell.id) }))
			.filter(
				({ cell, members }) =>
					me.operator || me.cell === cell.id || members.some((agent) => joined(board, id, agent.id)),
			)
			.map(({ cell, members }) => ({
				id: cell.id,
				name: cell.name,
				goal: cell.goal,
				agents: members.map((agent) => agent.name),
				mine: me.cell === cell.id,
				lead: agentOf(board, cell.spawner ?? "")?.name ?? "",
			})),
		may: {
			spawn: board.settings.operatorsSpawn,
			merge: board.settings.operatorsMerge,
			push: board.settings.agentsPush,
			globals: board.settings.agentsEditGlobals,
			atMost: board.settings.maxAgents,
			agents: board.agents.length,
		},
		frozen: board.settings.frozen,
	};
}

/** Refuses `more` agents by an operator where a person set that they add none, or no more than so many in all. */
export function checkRoom({ agents, settings }: Board, more: number): void {
	if (!settings.operatorsSpawn) {
		throw forbidden("kurowire: adding agents is the person's here. Tell them whom the work needs, and what for");
	}
	if (settings.maxAgents > 0 && agents.length + more > settings.maxAgents) {
		throw forbidden(
			`kurowire: this grid may have ${settings.maxAgents} agents and has ${agents.length}. Give the work to one that is there, dismiss one whose work is done, or tell the person`,
		);
	}
}

const folded = (name: string) => name.trim().toLowerCase();

/** Refuses `name` for an agent other than `but`: agents address each other by name, so each is there once. */
export function checkName(board: Board, name: string, but?: string): void {
	if (board.agents.some((agent) => agent.id !== but && folded(agent.name) === folded(name))) {
		throw invalid("args", `kurowire: there is an agent named ${name} on this grid already; pick another name`);
	}
}

/** `name`, or `name 2`, `name 3`…: the first no agent has. */
export function freeName(taken: readonly string[], name: string): string {
	const names = new Set(taken.map(folded));
	if (!names.has(folded(name))) {
		return name;
	}
	for (let n = 2; ; n++) {
		if (!names.has(folded(`${name} ${n}`))) {
			return `${name} ${n}`;
		}
	}
}

/** What agents are called when nobody says: a name of their own, as the role stands beside it on their card. */
const CALLED = [
	"Nova",
	"Kaito",
	"Iris",
	"Rook",
	"Juno",
	"Vex",
	"Mika",
	"Orin",
	"Sable",
	"Dex",
	"Wren",
	"Echo",
	"Haru",
	"Lyra",
	"Quill",
	"Onyx",
	"Tamsin",
	"Zuri",
	"Pixel",
	"Ash",
	"Suki",
	"Bram",
	"Cleo",
	"Jax",
	"Noor",
	"Koda",
	"Vera",
	"Milo",
	"Ren",
	"Astra",
];

/** A name nobody of `taken` has, for an agent of `role`: each role starts at its own, so a grid's differ. */
export function calledFor(taken: readonly string[], role: string): string {
	const names = new Set(taken.map(folded));
	const from =
		// Who leads is Nova wherever nobody is yet.
		((folded(role) === "operator" ? 0 : 1) *
			[...folded(role)].reduce((sum, letter) => (sum * 31 + sure(letter.codePointAt(0))) % 9973, 7)) %
		CALLED.length;
	for (let n = 0; n < CALLED.length; n++) {
		const name = sure(CALLED[(from + n) % CALLED.length]);
		if (!names.has(folded(name))) {
			return name;
		}
	}
	return freeName(taken, sure(CALLED[from]));
}

/** `name`, or where it is taken another: one of Kurowire's own names gives way to the next of them, not to "Nova 2". */
export const agentName = (taken: readonly string[], name: string, role: string): string =>
	CALLED.includes(name) && taken.some((each) => folded(each) === folded(name))
		? calledFor(taken, role)
		: freeName(taken, name);

/** `text` with agent `from` called `to`, wherever it is named. */
export function recalled(text: string, from: string, to: string): string {
	const name = from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return text.replace(new RegExp(`(?<![\\p{L}\\p{N}_])${name}(?![\\p{L}\\p{N}_])`, "gu"), () => to);
}

/**
 * Who takes a task given to cell `id` for all of it: the first that has nothing to do, else its first; `free` says who
 * hasn't. None in it: refused.
 */
export function voiceOf(board: Board, id: string, free: (agent: Agent) => boolean): Agent {
	const members = membersOf(board, id);
	const voice = members.find(free) ?? members[0];
	if (voice === undefined) {
		throw invalid("args", `kurowire: nobody is in ${cellOf(board, id)?.name ?? "that cell"} yet`);
	}
	return voice;
}

/** Agent `from` reaching `to`; else the refusal, in words it can act on. */
export function reached(board: Board, from: string, to: string): { me: Agent; target: Agent } {
	const me = agentOf(board, from);
	if (me === undefined) {
		throw forbidden("kurowire: you are not on this grid any more");
	}
	if (board.settings.frozen) {
		throw forbidden(
			"kurowire: a person froze this grid. Stop here: nothing goes out until they unfreeze it, and they will tell you what is next.",
		);
	}
	const target = agentOf(board, to);
	if (target === undefined) {
		throw invalid("args", "kurowire: that agent is not on the grid any more");
	}
	if (!reachOf(board, from).some((peer) => peer.id === to)) {
		const names = reachOf(board, from).map((peer) => peer.name);
		throw forbidden(
			`kurowire: no uplink joins you to ${target.name}. You reach: ${names.length === 0 ? "nobody" : names.join(", ")}. A person or an operator adds uplinks.`,
		);
	}
	return { me, target };
}

/** `board` with ends `a` and `b` linked; the same board when they are, or an end isn't there. */
export function withLink(board: Board, a: string, b: string, by: "person" | "operator"): Board {
	const there = (id: string) =>
		agentOf(board, id) !== undefined || cellOf(board, id) !== undefined || board.pins.some((pin) => pin.id === id);
	if (a === b || !there(a) || !there(b)) {
		return board;
	}
	const isPin = (id: string) => board.pins.some((pin) => pin.id === id);
	if (isPin(a) && isPin(b)) {
		return board;
	}
	if (by === "operator" && board.severed.some((pair) => sameLink(pair, a, b))) {
		throw forbidden("kurowire: a person cut that uplink; only a person restores it");
	}
	const severed = board.severed.filter((pair) => !sameLink(pair, a, b));
	// The first operator uplinked to a cell nobody leads leads it.
	const cells = board.cells.map((cell) => {
		const other = cell.id === a ? b : cell.id === b ? a : undefined;
		const lead = other === undefined || cell.spawner !== null ? undefined : agentOf(board, other);
		return lead?.operator === true ? { ...cell, spawner: lead.id } : cell;
	});
	const links = board.links.some((link) => sameLink(link, a, b)) ? board.links : [...board.links, { a, b }];
	return { ...board, cells, links, severed };
}

export function withoutLink(board: Board, a: string, b: string, by: "person" | "operator"): Board {
	const links = board.links.filter((link) => !sameLink(link, a, b));
	if (links.length === board.links.length) {
		return board;
	}
	const cells = board.cells.map((cell) =>
		cell.spawner !== null && sameLink({ a, b }, cell.id, cell.spawner) ? { ...cell, spawner: null } : cell,
	);
	return { ...board, cells, links, severed: by === "person" ? [...board.severed, { a, b }] : board.severed };
}

/** `board` with cell `id` led by operator `spawner` alone, `null`: by nobody. */
export function ledBy(board: Board, id: string, spawner: string | null, by: "person" | "operator"): Board {
	const was = cellOf(board, id)?.spawner ?? null;
	if (cellOf(board, id) === undefined || was === spawner) {
		return board;
	}
	if (spawner !== null && agentOf(board, spawner)?.operator !== true) {
		throw invalid("args", "kurowire: only an operator leads a cell");
	}
	const left = was === null ? board : withoutLink(board, was, id, by);
	return spawner === null ? left : withLink(left, spawner, id, by);
}

/** `board` without the agents and pins `ids`, their links and daemons; a cell left empty stays. */
export function without(board: Board, ids: readonly string[]): Board {
	const gone = new Set(ids);
	const agents = board.agents.filter((agent) => !gone.has(agent.id));
	const left = new Set([...agents.map(({ id }) => id as string), ...board.cells.map(({ id }) => id)]);
	const pins = board.pins.filter((pin) => !gone.has(pin.id));
	for (const pin of pins) {
		left.add(pin.id);
	}
	const kept = (link: Link) => left.has(link.a) && left.has(link.b);
	return {
		...board,
		agents,
		cells: board.cells.map((cell) =>
			cell.spawner !== null && gone.has(cell.spawner) ? { ...cell, spawner: null } : cell,
		),
		pins,
		links: board.links.filter(kept),
		severed: board.severed.filter(kept),
		daemons: board.daemons.filter((daemon) => left.has(daemon.to)),
	};
}

/** `board` without the cells `ids` and their links; who was in one is in none. */
export function withoutCells(board: Board, ids: readonly string[]): Board {
	if (!board.cells.some((cell) => ids.includes(cell.id))) {
		return board;
	}
	const kept = (link: Link) => !ids.includes(link.a) && !ids.includes(link.b);
	return {
		...board,
		agents: board.agents.map((agent) =>
			agent.cell !== null && ids.includes(agent.cell) ? { ...agent, cell: null } : agent,
		),
		cells: board.cells.filter((cell) => !ids.includes(cell.id)),
		links: board.links.filter(kept),
		severed: board.severed.filter(kept),
	};
}

interface Parts {
	readonly agents: readonly Agent[];
	readonly pins: readonly Pin[];
	readonly cells: readonly Cell[];
	readonly links: readonly Link[];
}
export const membersOf = (board: Pick<Parts, "agents">, cell: string) =>
	board.agents.filter((agent) => agent.cell === cell);
/** The notes a cell reads. */
export const notesOf = (board: Pick<Parts, "pins" | "links">, cell: string) =>
	board.pins.filter((pin) => board.links.some((link) => sameLink(link, pin.id, cell)));

/** Where cell `cell` is, and how large. */
export const cellBox = (board: Parts, { id, x, y, goal }: Cell): Box => ({
	x,
	y,
	...cellSize(membersOf(board, id).length, goal !== ""),
});

/**
 * `after`, a change of `before`, with each agent where it belongs: one new in a cell where that is, as it has no place of
 * its own there; one that left its cell where it was put, else beside it.
 */
export function settled(before: Board, after: Board): Board {
	if (before.agents === after.agents) {
		return after;
	}
	let next = after;
	const put = (id: string, spot: { readonly x: number; readonly y: number }) => {
		next = {
			...next,
			agents: next.agents.map((each) => (each.id === id ? { ...each, x: spot.x, y: spot.y } : each)),
		};
	};
	for (const agent of after.agents) {
		const was = agentOf(before, agent.id);
		const into = cellOf(after, agent.cell);
		if (into !== undefined && was?.cell !== into.id) {
			put(agent.id, into);
		}
		const left = cellOf(before, was?.cell ?? null);
		if (was === undefined || left === undefined || agent.cell !== null || agent.sector !== was.sector) {
			continue;
		}
		if (agent.x !== was.x || agent.y !== was.y) {
			continue;
		}
		const others = { ...next, agents: next.agents.filter((each) => each.id !== agent.id) };
		put(agent.id, freeSpot(others, agent.sector, agent, cellBox(before, left)));
	}
	return next;
}

export type NewCell = Omit<Cell, "x" | "y"> & {
	readonly members: readonly string[];
	readonly notes: readonly string[];
	readonly at: { readonly x: number; readonly y: number } | undefined;
};

/** `board` with a new cell: who is chosen in it, the operators among them linked to it, its notes too. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
export function withCell(board: Board, wanted: NewCell, by: "person" | "operator"): Board {
	const { members, notes, at, ...cell } = wanted;
	const chosen = board.agents.filter((agent) => members.includes(agent.id) && agent.sector === cell.sector);
	const [leads, joins] = [chosen.filter((agent) => agent.operator), chosen.filter((agent) => !agent.operator)];
	const spawner = agentOf(board, cell.spawner ?? "")?.id ?? leads[0]?.id ?? null;
	const agents = board.agents.map((agent) => (joins.includes(agent) ? { ...agent, cell: cell.id } : agent));
	// A cell all of whose agents are in this one now was only regrouped.
	const kept = new Set(agents.map((agent) => agent.cell));
	const regrouped = joins.flatMap((agent) => (agent.cell !== null && !kept.has(agent.cell) ? [agent.cell] : []));
	let next = withoutCells({ ...board, agents, cells: [...board.cells, { ...cell, spawner, x: 0, y: 0 }] }, regrouped);
	for (const end of new Set([...(spawner === null ? [] : [spawner]), ...leads.map(({ id }) => id), ...notes])) {
		next = withLink(next, end, cell.id, by);
	}
	const size = cellBox(next, { ...cell, spawner, x: 0, y: 0 });
	const others = { ...next, cells: next.cells.filter((each) => each.id !== cell.id) };
	const from =
		joins.length === 0
			? undefined
			: { x: Math.min(...joins.map(({ x }) => x)), y: Math.min(...joins.map(({ y }) => y)) };
	const clear =
		from !== undefined && !boxesOn(others, cell.sector).some((box) => overlaps(box, { ...size, ...from }, UNIT));
	const lead = agentOf(board, spawner ?? "");
	const near = from !== undefined ? { ...size, ...from } : lead?.sector === cell.sector ? lead : undefined;
	const spot =
		at ??
		(clear
			? from
			: from === undefined && lead?.sector === cell.sector
				? crewSpot(others, lead, size)
				: freeSpot(others, cell.sector, size, near));
	return { ...next, cells: next.cells.map((each) => (each.id === cell.id ? { ...each, ...spot } : each)) };
}

/** Refuses an operator in a cell: it leads one. */
export function checkInCell(agent: Pick<Agent, "name" | "operator" | "cell">): void {
	if (agent.operator && agent.cell !== null) {
		throw invalid(
			"args",
			`kurowire: ${agent.name} can't be an operator in a cell: nobody in one spawns agents. An operator leads a cell over an uplink to it`,
		);
	}
}

/** `board` with agents `ids` in sector `to`: a cell that moves whole stays one, others leave theirs. */
export function movedTo(board: Board, ids: readonly string[], to: string): Board {
	const whole = board.cells.filter((cell) => {
		const members = membersOf(board, cell.id);
		return cell.sector !== to && members.length > 0 && members.every((agent) => ids.includes(agent.id));
	});
	let next = board;
	for (const cell of whole) {
		const others = { ...next, cells: next.cells.filter((each) => each.id !== cell.id) };
		const spot = freeSpot(others, to, cellBox(next, cell));
		next = {
			...next,
			cells: next.cells.map((each) => (each.id === cell.id ? { ...each, ...spot, sector: to } : each)),
			agents: next.agents.map((agent) => (agent.cell === cell.id ? { ...agent, sector: to } : agent)),
		};
	}
	for (const id of ids) {
		const agent = agentOf(next, id);
		if (agent === undefined || agent.sector === to) {
			continue;
		}
		const others = { ...next, agents: next.agents.filter((each) => each.id !== id) };
		const spot = freeSpot(others, to, agent);
		next = { ...others, agents: [...others.agents, { ...agent, ...spot, sector: to, cell: null }] };
	}
	return next;
}

/** How far a cell's frame stood off its cards, and its head's height, while it was a frame. */
const FRAME = { pad: 24, head: 44 };

/** Its settings as they are now: what they left open stays so. */
export const guarded = (old: Static<typeof BoardV3>): Static<typeof BoardV4> => ({
	...old,
	settings: { ...OPEN_SETTINGS, ...old.settings },
});

/** Its notes as they are now: whoever didn't see one doesn't by an update either. */
export const scoped = (old: Static<typeof BoardV4>): Static<typeof BoardV5> => ({
	...old,
	pins: old.pins.map((pin) => ({ ...pin, scope: "linked" })),
});

/** Its global notes as they are now: a person's to change, until one lets its agents do that. */
export const locked = (old: Static<typeof BoardV5>): Board => ({
	...old,
	settings: { ...OPEN_SETTINGS, ...old.settings },
});

/** A grid stored while cells were frames around cards: each a card now where its frame was, its operators beside it. */
export function grown(old: Static<typeof BoardV1> | Static<typeof BoardV2>): Static<typeof BoardV3> {
	const leads = old.agents.filter((agent) => agent.operator && agent.cell !== null);
	let board: Board = {
		...old,
		pins: old.pins.map((pin) => ({ ...pin, scope: "linked" })),
		settings: OPEN_SETTINGS,
		agents: old.agents.map((agent) => (agent.operator ? { ...agent, cell: null } : agent)),
		cells: [],
	};
	for (const cell of old.cells) {
		const members = old.agents.filter((agent) => agent.cell === cell.id);
		const at =
			members.length > 0
				? {
						x: Math.min(...members.map(({ x }) => x)) - FRAME.pad,
						y: Math.min(...members.map(({ y }) => y)) - FRAME.pad - FRAME.head,
					}
				: "x" in cell
					? { x: cell.x, y: cell.y }
					: { x: 0, y: 0 };
		const joined = board.agents.find(
			(agent) => agent.operator && old.links.some((link) => sameLink(link, agent.id, cell.id)),
		);
		const spawner = joined?.id ?? leads.find((agent) => agent.cell === cell.id)?.id ?? null;
		const next = { ...cell, ...at, goal: "", spawner };
		const clear = !boxesOn({ ...board, cells: board.cells }, cell.sector).some((box) =>
			overlaps(box, { ...cellBox({ ...board, cells: [] }, next), ...at }, 0),
		);
		const spot = clear ? at : freeSpot(board, cell.sector, cellBox(board, next), { ...cellBox(board, next), ...at });
		board = { ...board, cells: [...board.cells, { ...next, ...spot }] };
	}
	for (const agent of leads) {
		if (agent.cell !== null) {
			board = withLink(board, agent.id, agent.cell, "person");
		}
	}
	return { ...board, pins: old.pins, settings: old.settings };
}

const overlaps = (a: Box, b: Box, gap: number) =>
	a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;

/** Everything drawn in sector `sector`: an agent in a cell is a row of its card. */
export const boxesOn = (board: Board, sector: string): Box[] => [
	...board.agents.filter((agent) => agent.sector === sector && agent.cell === null),
	...board.pins.filter((pin) => pin.sector === sector),
	...board.cells.filter((cell) => cell.sector === sector).map((cell) => cellBox(board, cell)),
];

const onUnit = (value: number) => Math.round(value / UNIT) * UNIT;

/** A free spot of `size` in sector `sector`: beside `near` where given, else after what is there. */
export function freeSpot(board: Board, sector: string, size: { w: number; h: number }, near?: Box) {
	const boxes = boxesOn(board, sector);
	if (boxes.length === 0) {
		return { x: 0, y: 0 };
	}
	const from = near ?? boxes.reduce((a, b) => (b.x + b.w > a.x + a.w ? b : a));
	// Right of it, then down that column, then the next column.
	for (let column = 0; ; column++) {
		const x = onUnit(from.x + from.w + GAP + column * (size.w + GAP));
		for (let row = 0; row < 6; row++) {
			// Level with it, then alternately below and above.
			const step = Math.ceil(row / 2) * (row % 2 === 1 ? 1 : -1);
			const y = onUnit(from.y + step * (size.h + GAP / 2));
			// `size` may be a whole card, with a place of its own: the one looked at counts.
			const spot = { ...size, x, y };
			if (!boxes.some((box) => overlaps(box, spot, UNIT))) {
				return { x, y };
			}
		}
	}
}

/**
 * A free spot of `size` in the crew around `lead`: right of it, then left, three to a side before it grows up and down
 * and outward, so each is as near as it can be and its uplink has no card to go round.
 */

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
export function crewSpot(board: Board, lead: Box & { readonly sector: string }, size: { w: number; h: number }) {
	const boxes = boxesOn(board, lead.sector);
	const level = onUnit(lead.y + (lead.h - size.h) / 2);
	const step = Math.ceil((size.h + GAP / 2) / UNIT) * UNIT;
	for (let ring = 0; ring < 40; ring++) {
		const column = Math.max(0, ring - 1);
		const rows = ring === 0 ? [0, 1, -1] : ring === 1 ? [2, -2] : [0, 1, -1, 2, -2];
		for (const right of [true, false]) {
			for (const row of rows) {
				const out = GAP + column * (size.w + GAP);
				const x = onUnit(right ? lead.x + lead.w + out : lead.x - size.w - out);
				const y = level + row * step;
				const spot = { ...size, x, y };
				if (!boxes.some((box) => overlaps(box, spot, UNIT))) {
					return { x, y };
				}
			}
		}
	}
	return freeSpot(board, lead.sector, size, lead);
}

/** Which open tasks keep `session` from being done: those it gave whose taker isn't itself waiting on it. */
export function waitsOn(open: readonly Pick<Task, "id" | "from" | "to">[], session: string): typeof open {
	const reaches = (from: string, to: string): boolean => {
		const seen = new Set<string>();
		const next = [from];
		for (let at = next.pop(); at !== undefined; at = next.pop()) {
			if (at === to) {
				return true;
			}
			if (seen.has(at)) {
				continue;
			}
			seen.add(at);
			for (const task of open) {
				if (task.from === at) {
					next.push(task.to);
				}
			}
		}
		return false;
	};
	// Two agents waiting on each other would wait for good: such a one counts as done with its own part.
	return open.filter((task) => task.from === session && !reaches(task.to, session));
}

/** What a transcript says, as a task's end is read from it: inputs and final answers, oldest first. */
export type Said =
	| { readonly kind: "input"; readonly from: string | null; readonly text: string; readonly at: number }
	| { readonly kind: "answer"; readonly text: string };

/** What marks a task's input in a transcript. */
export const markOf = (id: string) => `[Task ${id}]`;

/** What a taker said to a task; `heard`: when it heard from a helper after that, if it has said nothing since. */
export interface Answer {
	readonly words: string;
	readonly heard: number | null;
}

/**
 * The answer to task `id` in `said`: the first final answer after its input, or, while the taker had others work
 * for it (`helpers`), the answer it gave once it heard from them. `undefined`: no input, `null`: no answer yet.
 */
export function answerTo(said: readonly Said[], id: string, helpers: ReadonlySet<string>): Answer | null | undefined {
	const start = said.findIndex((one) => one.kind === "input" && one.text.includes(markOf(id)));
	if (start < 0) {
		return undefined;
	}
	let words: string | null = null;
	let heard: number | null = null;
	for (const one of said.slice(start + 1)) {
		if (one.kind === "answer") {
			[words, heard] = [one.text, null];
		}
		// Something else to do once it had answered: what follows isn't about this task.
		else if (words !== null && !(one.from !== null && helpers.has(one.from))) {
			break;
		} else {
			heard = one.at;
		}
	}
	return words === null ? null : { words, heard };
}

/** When a daemon goes next after `from`; `null`: never. */
export function nextTime(rule: DaemonRule, from: number): number | null {
	switch (rule.kind) {
		case "every":
			return from + rule.minutes * 60_000;
		case "once":
			return rule.at > from ? rule.at : null;
		case "weekly": {
			const [hours, minutes] = rule.at.split(":").map(Number) as [number, number];
			for (let day = 0; day <= 7; day++) {
				const at = new Date(from);
				at.setDate(at.getDate() + day);
				at.setHours(hours, minutes, 0, 0);
				if (at.getTime() > from && rule.days.includes(at.getDay())) {
					return at.getTime();
				}
			}
			return null;
		}
	}
}

/** A branch name from a sector's name: `Fix login!` is `fix-login`. */
export function branchName(name: string): string {
	const slug = name
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 60);
	return slug === "" ? "sector" : slug;
}

/** The project a grid is in, as its server code passes it around. */
export type Place = WorkspaceId;
export type AgentId = SessionId;
