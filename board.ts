// What a grid holds and the rules on it: pure, so they are tested without a server.

import {
	arr,
	type EpochMs,
	forbidden,
	invalid,
	obj,
	type Schema,
	type SessionId,
	type Static,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import {
	Agent,
	Cell,
	CORE,
	Daemon,
	type DaemonRule,
	type Desk,
	Hue,
	Id,
	Link,
	Name,
	Pin,
	Sector,
	Settings,
	type Task,
} from "./contract.ts";

const boardOf = <C>(cell: Schema<C>) =>
	obj({
		agents: arr(Agent),
		pins: arr(Pin),
		cells: arr(cell),
		sectors: arr(Sector),
		links: arr(Link),
		/** Pairs a person took a link off: an operator doesn't put it back. */
		severed: arr(Link),
		daemons: arr(Daemon),
		settings: Settings,
	});

/** A grid as stored. */
export const Board = boardOf(Cell);
/** A grid as its first version stored it. */
export const BoardV1 = boardOf(obj({ id: Id, name: Name, hue: Hue, sector: Id }));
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
	settings: { frozen: false, operatorsMerge: false, hourly: 0 },
});

export const CARD = { w: 420, h: 520 };
export const NOTE = { w: 340, h: 300 };
export const UNIT = 20;
const GAP = 100;
/** How far a cell's frame stands off its cards, its head's height, and its size while nobody is in it. */
export const CELL_PAD = 24;
export const CELL_HEAD = 44;
export const EMPTY_CELL = { w: 360, h: 200 };

type Box = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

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
	if (a === b) return false;
	const [one, other] = [endsOf(board, a), endsOf(board, b)];
	if (one[1] !== undefined && one[1] === other[1]) return true;
	return board.links.some(
		(link) => (one.includes(link.a) && other.includes(link.b)) || (one.includes(link.b) && other.includes(link.a)),
	);
}

/** Whether `pin` is linked to agent `id`, or to its cell. */
export const pinJoined = (board: Board, pin: string, id: string) =>
	endsOf(board, id).some((end) => board.links.some((link) => sameLink(link, pin, end)));

/** The agents `id` may reach: those it is joined with; for an operator, everyone no person took it off from. */
export function reachOf(board: Board, id: string): Agent[] {
	const me = agentOf(board, id);
	if (me === undefined) return [];
	return board.agents.filter(
		(other) =>
			other.id !== id &&
			(joined(board, id, other.id) || (me.operator && !board.severed.some((pair) => sameLink(pair, id, other.id)))),
	);
}

type Crews = {
	readonly agents: readonly Agent[];
	readonly cells: readonly Cell[];
	readonly links: readonly Link[];
};

/** Whom agent `id` leads: those it spawned, and for an operator the agents nobody spawned that an uplink joins to it. */
export function crewOf(board: Crews, id: string): Agent[] {
	const me = board.agents.find((agent) => agent.id === id);
	if (me === undefined) return [];
	const there = new Set<string>(board.agents.map((agent) => agent.id));
	return board.agents.filter((other) => {
		if (other.id === id) return false;
		if (other.spawner !== null && there.has(other.spawner)) return other.spawner === id;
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
		for (const each of direct.get(id) ?? [])
			if (!seen.has(each)) {
				seen.add(each);
				below(each, seen);
			}
		return seen;
	};
	return new Map([...direct.keys()].map((id) => [id, [...below(id, new Set([id]))].filter((each) => each !== id)]));
}

/** Who is folded away while the crews of `folded` are: everyone all of whose leaders are folded, or away themselves. */
export function awayIn(board: Crews, folded: readonly string[]): ReadonlySet<string> {
	if (folded.length === 0) return new Set();
	const leaders = new Map<string, string[]>();
	for (const { id } of board.agents)
		for (const member of crewOf(board, id)) leaders.set(member.id, [...(leaders.get(member.id) ?? []), id]);
	const away = new Set<string>();
	// Once more while it takes someone along: a folded operator's operator has a crew of its own.
	for (let before = -1; before !== away.size; ) {
		before = away.size;
		for (const [id, over] of leaders)
			if (over.every((leader) => folded.includes(leader) || away.has(leader))) away.add(id);
	}
	return away;
}

/** What agent `id` knows of the grid; `null`: it isn't on it. `home`: the project's folder. */
export function deskOf(board: Board, id: string): Desk | null {
	const me = agentOf(board, id);
	if (me === undefined) return null;
	const sector = sectorOf(board, me.sector) ?? board.sectors[0]!;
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
		notes: board.pins
			.filter((pin) => me.operator || pinJoined(board, pin.id, id))
			.map((pin) => ({ thing: pin.thing, name: pin.name, kind: pin.kind, linked: pinJoined(board, pin.id, id) })),
		frozen: board.settings.frozen,
		operatorsMerge: board.settings.operatorsMerge,
	};
}

const folded = (name: string) => name.trim().toLowerCase();

/** Refuses `name` for an agent other than `but`: agents address each other by name, so each is there once. */
export function checkName(board: Board, name: string, but?: string): void {
	if (board.agents.some((agent) => agent.id !== but && folded(agent.name) === folded(name)))
		throw invalid("args", `kurowire: there is an agent named ${name} on this grid already; pick another name`);
}

/** `name`, or `name 2`, `name 3`…: the first no agent has. */
export function freeName(taken: readonly string[], name: string): string {
	const names = new Set(taken.map(folded));
	if (!names.has(folded(name))) return name;
	for (let n = 2; ; n++) if (!names.has(folded(`${name} ${n}`))) return `${name} ${n}`;
}

/** Agent `from` reaching `to`; else the refusal, in words it can act on. */
export function reached(board: Board, from: string, to: string): { me: Agent; target: Agent } {
	const me = agentOf(board, from);
	if (me === undefined) throw forbidden("kurowire: you are not on this grid any more");
	if (board.settings.frozen)
		throw forbidden(
			"kurowire: a person froze this grid. Stop here: nothing goes out until they unfreeze it, and they will tell you what is next.",
		);
	const target = agentOf(board, to);
	if (target === undefined) throw invalid("args", "kurowire: that agent is not on the grid any more");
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
	if (a === b || !there(a) || !there(b)) return board;
	const isPin = (id: string) => board.pins.some((pin) => pin.id === id);
	if (isPin(a) && isPin(b)) return board;
	if (by === "operator" && board.severed.some((pair) => sameLink(pair, a, b)))
		throw forbidden("kurowire: a person cut that uplink; only a person restores it");
	const severed = board.severed.filter((pair) => !sameLink(pair, a, b));
	if (board.links.some((link) => sameLink(link, a, b)))
		return severed.length === board.severed.length ? board : { ...board, severed };
	return { ...board, links: [...board.links, { a, b }], severed };
}

export function withoutLink(board: Board, a: string, b: string, by: "person" | "operator"): Board {
	const links = board.links.filter((link) => !sameLink(link, a, b));
	if (links.length === board.links.length) return board;
	return { ...board, links, severed: by === "person" ? [...board.severed, { a, b }] : board.severed };
}

/** `board` without the agents and pins `ids`, their links and daemons; a cell left empty stays. */
export function without(board: Board, ids: readonly string[]): Board {
	const gone = new Set(ids);
	const agents = board.agents.filter((agent) => !gone.has(agent.id));
	const left = new Set([...agents.map(({ id }) => id as string), ...board.cells.map(({ id }) => id)]);
	const pins = board.pins.filter((pin) => !gone.has(pin.id));
	for (const pin of pins) left.add(pin.id);
	const kept = (link: Link) => left.has(link.a) && left.has(link.b);
	return {
		...board,
		agents,
		pins,
		links: board.links.filter(kept),
		severed: board.severed.filter(kept),
		daemons: board.daemons.filter((daemon) => left.has(daemon.to)),
	};
}

/** `board` without the cells `ids` and their links; who was in one is in none. */
export function withoutCells(board: Board, ids: readonly string[]): Board {
	if (!board.cells.some((cell) => ids.includes(cell.id))) return board;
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

const membersOf = (board: Board, cell: string) => board.agents.filter((agent) => agent.cell === cell);

/** `after`, a change of `before`, with each cell it emptied standing where its last members did, or clear of them. */
export function emptied(before: Board, after: Board): Board {
	if (before === after || after.cells.length === 0 || before.agents === after.agents) return after;
	let changed = false;
	const cells = after.cells.map((cell) => {
		if (membersOf(after, cell.id).length > 0) return cell;
		const were = membersOf(before, cell.id);
		if (were.length === 0) return cell;
		changed = true;
		const spot = {
			...EMPTY_CELL,
			x: Math.min(...were.map((agent) => agent.x)) - CELL_PAD,
			y: Math.min(...were.map((agent) => agent.y)) - CELL_PAD - CELL_HEAD,
		};
		// Only taken out of it, they are there still: its frame would lie under them.
		const { x, y } = boxesOn(after, cell.sector).some((box) => overlaps(box, spot, 0))
			? freeSpot(after, cell.sector, EMPTY_CELL, {
					...were.reduce((a, b) => (b.x + b.w > a.x + a.w ? b : a)),
					y: spot.y,
				})
			: spot;
		return { ...cell, x, y };
	});
	return changed ? { ...after, cells } : after;
}

const overlaps = (a: Box, b: Box, gap: number) =>
	a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;

/** Everything drawn in sector `sector`. */
export const boxesOn = (board: Board, sector: string): Box[] => [
	...board.agents.filter((agent) => agent.sector === sector),
	...board.pins.filter((pin) => pin.sector === sector),
];

const onUnit = (value: number) => Math.round(value / UNIT) * UNIT;

/** A free spot of `size` in sector `sector`: beside `near` where given, else after what is there. */
export function freeSpot(board: Board, sector: string, size: { w: number; h: number }, near?: Box) {
	const boxes = boxesOn(board, sector);
	if (boxes.length === 0) return { x: 0, y: 0 };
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
			if (!boxes.some((box) => overlaps(box, spot, UNIT))) return { x, y };
		}
	}
}

/** Where a new card of `size` goes in cell `id`: beside its members; in an empty one, in its frame. */
export function spotIn(board: Board, id: string, size: { w: number; h: number }) {
	const cell = cellOf(board, id)!;
	const near = membersOf(board, id).at(-1);
	if (near !== undefined) return freeSpot(board, cell.sector, size, near);
	const inside = { ...size, x: cell.x + CELL_PAD, y: cell.y + CELL_PAD + CELL_HEAD };
	return boxesOn(board, cell.sector).some((box) => overlaps(box, inside, 0))
		? freeSpot(board, cell.sector, size, inside)
		: { x: inside.x, y: inside.y };
}

/** Which open tasks keep `session` from being done: those it gave whose taker isn't itself waiting on it. */
export function waitsOn(open: readonly Pick<Task, "id" | "from" | "to">[], session: string): typeof open {
	const reaches = (from: string, to: string): boolean => {
		const seen = new Set<string>();
		const next = [from];
		for (let at = next.pop(); at !== undefined; at = next.pop()) {
			if (at === to) return true;
			if (seen.has(at)) continue;
			seen.add(at);
			for (const task of open) if (task.from === at) next.push(task.to);
		}
		return false;
	};
	// Two agents waiting on each other would wait for good: such a one counts as done with its own part.
	return open.filter((task) => task.from === session && !reaches(task.to, session));
}

/** What a transcript says, as a task's end is read from it: inputs and final answers, oldest first. */
export type Said =
	| { readonly kind: "input"; readonly from: string | null; readonly text: string }
	| { readonly kind: "answer"; readonly text: string };

/** What marks a task's input in a transcript. */
export const markOf = (id: string) => `[Task ${id}]`;

/**
 * The answer to task `id` in `said`: the first final answer after its input, or, while the taker had others work
 * for it (`helpers`), the answer it gave once it heard from them. `undefined`: no input, `null`: no answer yet.
 */
export function answerTo(said: readonly Said[], id: string, helpers: ReadonlySet<string>): string | null | undefined {
	const start = said.findIndex((one) => one.kind === "input" && one.text.includes(markOf(id)));
	if (start < 0) return undefined;
	let answer: string | null = null;
	for (const one of said.slice(start + 1)) {
		if (one.kind === "answer") answer = one.text;
		// Something else to do once it had answered: what follows isn't about this task.
		else if (answer !== null && !(one.from !== null && helpers.has(one.from))) break;
	}
	return answer;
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
				if (at.getTime() > from && rule.days.includes(at.getDay())) return at.getTime();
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
