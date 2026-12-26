// A crew an agent describes by names alone (who, in which cell, who reaches whom), made into a protocol the grid can
// put on: every card with a place, laid out by its uplinks. Pure.

import { arr, bool, invalid, obj, oneOf, opt, type Static, str } from "@earendil-works/pi-roam/v1";
import { ThinkingLevel } from "@earendil-works/pi-roam/v1/harness";
import { CARD, cellSize, NOTE } from "./board.ts";
import { Brief, Goal, Name, type Protocol } from "./contract.ts";
import { type Placed, type Point, tidied } from "./geometry.ts";
import { roleNamed } from "./library.ts";
import { sure } from "./sure.ts";

export const Crew = obj({
	agents: arr(
		obj({
			name: Name,
			role: str({ max: 60 }),
			/** Left out: the role's own, for one that comes with Kurowire. */
			brief: opt(Brief),
			operator: opt(bool()),
			cell: opt(Name),
			model: opt(str({ min: 1, max: 200 })),
			effort: opt(ThinkingLevel),
		}),
		{ min: 1, max: 100 },
	),
	/** What the cells named above are for; one named here alone starts with nobody in it. */
	cells: opt(arr(obj({ name: Name, goal: opt(Goal) }), { max: 30 })),
	/** `scope` left out: whom an uplink joins to it, or everyone where none does. */
	notes: opt(arr(obj({ name: Name, text: str({ max: 50_000 }), scope: opt(oneOf("linked", "grid")) }), { max: 30 })),
	/** Pairs of names: of agents, cells and notes. Left out: each operator with everyone. */
	uplinks: opt(arr(arr(Name, { min: 2, max: 2 }), { max: 1000 })),
});
export type Crew = Static<typeof Crew>;

const HUES = ["violet", "green", "amber", "blue", "red", "teal"] as const;

export function planOf(crew: Crew): Protocol {
	const fold = (name: string) => name.trim().toLowerCase();
	const cells = [
		...new Map(
			[...crew.agents.map(({ cell }) => cell), ...(crew.cells ?? []).map(({ name }) => name)].flatMap((cell) =>
				cell === undefined ? [] : [[fold(cell), cell]],
			),
		).values(),
	];
	const goalOf = (cell: string) => crew.cells?.find(({ name }) => fold(name) === fold(cell))?.goal?.trim() ?? "";
	const notes = crew.notes ?? [];
	const names = [...crew.agents.map(({ name }) => name), ...cells, ...notes.map(({ name }) => name)];
	const twice = names.find((name, index) => names.findIndex((each) => fold(each) === fold(name)) !== index);
	if (twice !== undefined) {
		throw invalid(
			"args",
			`kurowire: two of the crew are named ${twice}; agents, cells and notes each need a name of their own`,
		);
	}
	const key = (name: string) => {
		const found = names.find((each) => fold(each) === fold(name));
		if (found === undefined) {
			throw invalid("args", `kurowire: the crew has nobody and nothing named ${name}`);
		}
		return fold(found);
	};
	const operates = (agent: Crew["agents"][number]) => agent.operator ?? roleNamed(agent.role)?.operator ?? false;
	// An operator said to be in a cell leads it: nobody in one spawns.
	const cellOf = (agent: Crew["agents"][number]) => (operates(agent) ? undefined : agent.cell);
	const members = (cell: string) => crew.agents.filter((agent) => fold(cellOf(agent) ?? "") === fold(cell));
	const free = crew.agents.filter((agent) => cellOf(agent) === undefined);

	const given =
		crew.uplinks?.map(([a, b]) => ({ a: key(sure(a)), b: key(sure(b)) })) ??
		free.filter(operates).flatMap((operator) =>
			[...free.filter((agent) => agent !== operator).map(({ name }) => name), ...cells].map((other) => ({
				a: fold(operator.name),
				b: fold(other),
			})),
		);

	const leads = crew.agents
		.filter((agent) => operates(agent) && agent.cell !== undefined)
		.map((agent) => ({ a: fold(agent.name), b: fold(sure(agent.cell)) }));
	const links = [
		...given,
		...leads.filter(
			({ a, b }) => !given.some((link) => (link.a === a && link.b === b) || (link.a === b && link.b === a)),
		),
	];
	const blocks: Placed[] = [
		...free.map(({ name }) => ({ id: fold(name), x: 0, y: 0, ...CARD })),
		...cells.map((cell) => ({
			id: fold(cell),
			x: 0,
			y: 0,
			...cellSize(members(cell).length, goalOf(cell) !== ""),
		})),
		...notes.map(({ name }) => ({ id: fold(name), x: 0, y: 0, ...NOTE })),
	];
	const blockOf = (end: string) => {
		const agent = crew.agents.find(({ name }) => fold(name) === end);
		const cell = agent === undefined ? undefined : cellOf(agent);
		return cell === undefined ? end : fold(cell);
	};
	const joins = links.map(({ a, b }) => ({ a: blockOf(a), b: blockOf(b) })).filter(({ a, b }) => a !== b);
	const roots = free.filter(operates).map(({ name }) => fold(name));
	const at = around(blocks, joins, roots) ?? tidied(blocks, joins, new Set(roots), { x: 220, y: 80 });
	const placeOf = (agent: Crew["agents"][number]) => sure(at.get(fold(cellOf(agent) ?? agent.name)));
	return {
		id: "crew",
		name: "Crew",
		description: "",
		agents: crew.agents.map((agent) => {
			const known = roleNamed(agent.role);
			return {
				key: fold(agent.name),
				name: agent.name,
				role: known?.name ?? agent.role,
				brief: agent.brief ?? known?.brief ?? "",
				operator: operates(agent),
				cell: cellOf(agent) === undefined ? null : fold(sure(cellOf(agent))),
				...(agent.model === undefined && agent.effort === undefined
					? {}
					: {
							wish: {
								...(agent.model === undefined ? {} : { model: agent.model }),
								...(agent.effort === undefined ? {} : { effort: agent.effort }),
							},
						}),
				...placeOf(agent),
				...CARD,
			};
		}),
		cells: cells.map((cell, index) => ({
			key: fold(cell),
			name: cell,
			hue: sure(HUES[index % HUES.length]),
			...(goalOf(cell) === "" ? {} : { goal: goalOf(cell) }),
			...sure(at.get(fold(cell))),
		})),
		notes: notes.map(({ name, text, scope }) => ({
			key: fold(name),
			name,
			text,
			...(scope === undefined ? {} : { scope }),
			...sure(at.get(fold(name))),
			...NOTE,
		})),
		links,
	};
}

/** How tall what stands beside an operator may get before it goes on its other side too. */
const TALL = 1700;

/**
 * Where `blocks` go around the one operator every link starts from: beside it on the right, and on the left as well once
 * that gets tall, what nothing joins below it. None: another shape, with links of its own among the others.
 */
function around(
	blocks: readonly Placed[],
	joins: readonly { readonly a: string; readonly b: string }[],
	roots: readonly string[],
): Map<string, Point> | undefined {
	const [root] = roots;
	const middle = blocks.find(({ id }) => id === root);
	const near = new Set(joins.flatMap(({ a, b }) => (a === root ? [b] : b === root ? [a] : [])));
	if (roots.length !== 1 || middle === undefined || near.size < 3) {
		return undefined;
	}
	if (joins.some(({ a, b }) => !near.has(a) && a !== root && !near.has(b) && b !== root)) {
		return undefined;
	}
	const [gapX, gapY] = [220, 80];
	const beside = blocks.filter(({ id }) => near.has(id));
	const height = (side: readonly Placed[]) => side.reduce((sum, { h }) => sum + h + gapY, -gapY);
	const [left, right]: [Placed[], Placed[]] = [[], []];
	const both = height(beside) > TALL;
	for (const block of beside) {
		(both && height(left) < height(right) ? left : right).push(block);
	}
	const at = new Map<string, Point>([[middle.id, { x: 0, y: -middle.h / 2 }]]);
	const stack = (side: readonly Placed[], x: (block: Placed) => number) => {
		let y = -height(side) / 2;
		for (const block of side) {
			at.set(block.id, { x: x(block), y });
			y += block.h + gapY;
		}
	};
	stack(right, () => middle.w + gapX);
	stack(left, ({ w }) => -gapX - w);
	let y = middle.h / 2 + gapY;
	for (const block of blocks) {
		if (at.has(block.id)) {
			continue;
		}
		at.set(block.id, { x: 0, y });
		y += block.h + gapY;
	}
	return new Map(
		[...at].map(([id, { x: across, y: down }]) => [
			id,
			{ x: Math.round(across / 20) * 20, y: Math.round(down / 20) * 20 },
		]),
	);
}
