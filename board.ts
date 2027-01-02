// What a grid holds, who is on it and who reaches whom. Its other rules are in `board/`: what changes it, where cards go,
// who leads whom, what an agent is told of it. All of it is pure, so it is tested without a server.

import { arr, type EpochMs, forbidden, invalid, obj, type Schema, type Static } from "@earendil-works/pi-roam/v1";
import {
	Agent,
	AgentV1,
	Arranged,
	Cell,
	CORE,
	Daemon,
	DaemonV1,
	Group,
	Link,
	OPEN_SETTINGS,
	Pin,
	PinV2,
	Sector,
	SectorV1,
	SectorV2,
	Settings,
} from "./shapes.ts";

const partsOf = <C, S, P>(cell: Schema<C>, settings: Schema<S>, pin: Schema<P>) => ({
	agents: arr(AgentV1),
	pins: arr(pin),
	cells: arr(cell),
	sectors: arr(SectorV1),
	links: arr(Link),
	/** Pairs a person took a link off: an operator doesn't put it back. */
	severed: arr(Link),
	daemons: arr(DaemonV1),
	settings,
});
/** A grid as stored before operators arranged one. */
export const boardSchema = <C, S, P>(cell: Schema<C>, settings: Schema<S>, pin: Schema<P>) =>
	obj(partsOf(cell, settings, pin));

const PARTS = {
	...partsOf(Cell, Settings, PinV2),
	/** What operators arranged last, the newest at the end. */
	arranged: arr(Arranged),
};
/** A grid as stored before a report could be over. */
export const BoardV7 = obj(PARTS);

/** A grid as stored before the steps of a sector's work were counted. */
export const BoardV8 = obj({ ...PARTS, sectors: arr(SectorV2) });

/** A grid as stored before agents said their plans. */
export const BoardV9 = obj({ ...PARTS, sectors: arr(Sector) });

const PARTS_V10 = { ...PARTS, agents: arr(Agent), sectors: arr(Sector) };
/** A grid as stored before notes were grouped and tinted. */
export const BoardV10 = obj(PARTS_V10);

const PARTS_V11 = { ...PARTS_V10, pins: arr(Pin), groups: arr(Group) };
/** A grid as stored before a daemon could look first. */
export const BoardV11 = obj(PARTS_V11);

/** A grid as stored. Which notes are global isn't said here but in the one list there is of them (`store.ts`). */
export const Board = obj({ ...PARTS_V11, daemons: arr(Daemon) });
export type Board = Static<typeof Board>;

export const emptyBoard = (at: EpochMs): Board => ({
	agents: [],
	pins: [],
	groups: [],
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
	arranged: [],
});

export const sameLink = (link: Link, a: string, b: string) =>
	(link.a === a && link.b === b) || (link.a === b && link.b === a);

/** What stands on a grid, and what joins it: the page has these too, in lists it doesn't change. */
export interface OnGrid {
	readonly agents: readonly Agent[];
	readonly pins: readonly Pin[];
	readonly groups: readonly Group[];
	readonly cells: readonly Cell[];
	readonly links: readonly Link[];
}
type Crowd = Pick<OnGrid, "agents" | "links">;

export const agentOf = (board: Pick<OnGrid, "agents">, id: string) => board.agents.find((agent) => agent.id === id);
export const sectorOf = (board: Board, id: string) => board.sectors.find((sector) => sector.id === id);
export const cellOf = (board: Board, id: string | null) => board.cells.find((cell) => cell.id === id);

/** Every end a link of `id`'s counts for: itself and its cell. */
const endsOf = (board: Crowd, id: string): readonly string[] => {
	const cell = agentOf(board, id)?.cell ?? null;
	return cell === null ? [id] : [id, cell];
};

/** Whether a link, or a cell they share, joins agents `a` and `b`. */
export function joined(board: Crowd, a: string, b: string): boolean {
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

type Groups = Pick<OnGrid, "groups">;
/** The group note `pin` is in. */
export const groupWith = ({ groups }: Groups, pin: string) => groups.find(({ notes }) => notes.includes(pin));
/** What uplinks to note `pin` end at: its group, where it is in one. */
export const linkedAs = (board: Groups, pin: string): string => groupWith(board, pin)?.id ?? pin;

/** Whether `pin` is linked to agent `id`, or to its cell. */
export const pinJoined = (board: Crowd & Groups, pin: string, id: string) => {
	const at = linkedAs(board, pin);
	return endsOf(board, id).some((end) => board.links.some((link) => sameLink(link, at, end)));
};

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

/** What an agent is told that would send something while its grid is frozen. */
export const frozen = () =>
	forbidden(
		"kurowire: a person froze this grid. Stop here: nothing goes out until they unfreeze it, and they will tell you what is next.",
	);

/** Agent `from` reaching `to`; else the refusal, in words it can act on. */
export function reached(board: Board, from: string, to: string): { me: Agent; target: Agent } {
	const me = agentOf(board, from);
	if (me === undefined) {
		throw forbidden("kurowire: you are not on this grid any more");
	}
	if (board.settings.frozen) {
		throw frozen();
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

export const membersOf = (board: Pick<OnGrid, "agents">, cell: string) =>
	board.agents.filter((agent) => agent.cell === cell);
/** What an uplink from any of `ends` leads to. */
export const linkedFrom = ({ links }: Pick<OnGrid, "links">, ends: readonly (string | null)[]): ReadonlySet<string> =>
	new Set(links.flatMap(({ a, b }) => [...(ends.includes(a) ? [b] : []), ...(ends.includes(b) ? [a] : [])]));
/** The notes a cell reads. The uplinks are gone through once: of hundreds of cards it is asked at every change. */
export function notesOf(board: Pick<OnGrid, "pins" | "links" | "groups">, cell: string) {
	const linked = linkedFrom(board, [cell]);
	return linked.size === 0 ? [] : board.pins.filter(({ id }) => linked.has(linkedAs(board, id)));
}
