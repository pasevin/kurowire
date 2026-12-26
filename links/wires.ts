// Which lines there are: one for each two cards that are linked, or have something under way between them.

import { sorted } from "../lists.ts";
import type { Wire } from "../routing.ts";
import type { Agent, Cell, Link, Task, Traffic } from "../shapes.ts";

/** A wire, and the link it stands for: none where only work or words go over it. */
export interface Drawn extends Wire {
	readonly own: Link | undefined;
}

/** Something under way or just said between two agents: the wire it is drawn on, and whether it goes from its end to its start. */
export interface Flow {
	readonly wire: string;
	readonly back: boolean;
}

/** What goes from one agent to another. */
type Way = Pick<Traffic, "from" | "to">;

/** The task a wire is lit for, and how many more go over it. */
export interface Lit extends Flow {
	readonly task: Task;
	readonly more: number;
}

export interface Wiring {
	/** Where an end is drawn: an agent in a cell is a row of its card. */
	readonly drawnAt: (id: string) => string;
	/** The line between two agents, their cells' included. */
	readonly wireOf: (way: Way) => Flow;
}

/** How agents' ends are found among the cards. */
export function wiringOf(agents: readonly Agent[], cells: readonly Cell[]): Wiring {
	const known = new Set(cells.map(({ id }) => id));
	const cellOf = new Map<string, string>(
		agents.flatMap(({ id, cell }) => (cell !== null && known.has(cell) ? [[id, cell]] : [])),
	);
	const drawnAt = (id: string) => cellOf.get(id) ?? id;
	return {
		drawnAt,
		wireOf: ({ from, to }) => {
			const [a, b] = [drawnAt(from), drawnAt(to)];
			return { wire: keyOf(a, b), back: a > b };
		},
	};
}

const keyOf = (a: string, b: string): string => (a < b ? `${a} ${b}` : `${b} ${a}`);

/** The wires between the cards `ids`: the links, and a line of its own for work and words between two that have none. */
export function wiresOf(
	links: readonly Link[],
	ways: readonly Way[],
	ids: ReadonlySet<string>,
	{ drawnAt }: Wiring,
): ReadonlyMap<string, Drawn> {
	const all = new Map<string, Drawn>();
	const add = (from: string, to: string, own: Link | undefined) => {
		const [a, b] = sorted([drawnAt(from), drawnAt(to)]) as [string, string];
		// Within a cell its own line shows what goes between two.
		if (a === b || !ids.has(a) || !ids.has(b)) {
			return;
		}
		const key = keyOf(a, b);
		const there = all.get(key);
		if (there === undefined || stands(own, there)) {
			all.set(key, { key, a, b, own });
		}
	};
	for (const link of links) {
		add(link.a, link.b, link);
	}
	for (const { from, to } of ways) {
		add(from, to, undefined);
	}
	return all;
}

/** Whether `link` stands for wire `there` rather than what does: a cell's own link does so for those of agents in it. */
const stands = (link: Link | undefined, { a, b, own }: Drawn): boolean =>
	link !== undefined && (own === undefined || (link.a === a && link.b === b));

/** What each wire is lit for, by its key: the first of `open`, the tasks under way. */
export function flowsOf(open: readonly Task[], { wireOf }: Wiring): ReadonlyMap<string, Lit> {
	const flows = new Map<string, Lit>();
	for (const task of open) {
		const flow = wireOf(task);
		const there = flows.get(flow.wire);
		flows.set(flow.wire, there === undefined ? { ...flow, task, more: 0 } : { ...there, more: there.more + 1 });
	}
	return flows;
}
