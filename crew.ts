// A crew an agent describes by names alone (who, in which cell, who reaches whom), made into a protocol the grid can
// put on: every card with a place, laid out by its uplinks. Pure.

import { arr, bool, invalid, obj, opt, type Static, str } from "@earendil-works/pi-roam/v1";
import { ThinkingLevel } from "@earendil-works/pi-roam/v1/harness";
import { CARD, NOTE } from "./board.ts";
import { Brief, Name, type Protocol } from "./contract.ts";
import { type Placed, type Point, tidied } from "./geometry.ts";
import { roleNamed } from "./library.ts";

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
	notes: opt(arr(obj({ name: Name, text: str({ max: 50_000 }) }), { max: 30 })),
	/** Pairs of names: of agents, cells and notes. Left out: each operator with everyone. */
	uplinks: opt(arr(arr(Name, { min: 2, max: 2 }), { max: 1_000 })),
});
export type Crew = Static<typeof Crew>;

const HUES = ["violet", "green", "amber", "teal", "red", "blue"] as const;
const GAP = 40;
/** What a cell's frame takes around its cards. */
const FRAME = { x: 24, top: 68, bottom: 24 };

export function planOf(crew: Crew): Protocol {
	const fold = (name: string) => name.trim().toLowerCase();
	const cells = [
		...new Map(crew.agents.flatMap(({ cell }) => (cell === undefined ? [] : [[fold(cell), cell]]))).values(),
	];
	const notes = crew.notes ?? [];
	const names = [...crew.agents.map(({ name }) => name), ...cells, ...notes.map(({ name }) => name)];
	const twice = names.find((name, index) => names.findIndex((each) => fold(each) === fold(name)) !== index);
	if (twice !== undefined)
		throw invalid(
			"args",
			`kurowire: two of the crew are named ${twice}; agents, cells and notes each need a name of their own`,
		);
	const key = (name: string) => {
		const found = names.find((each) => fold(each) === fold(name));
		if (found === undefined) throw invalid("args", `kurowire: the crew has nobody and nothing named ${name}`);
		return fold(found);
	};
	const members = (cell: string) =>
		crew.agents.filter((agent) => agent.cell !== undefined && fold(agent.cell) === fold(cell));
	const operates = (agent: Crew["agents"][number]) => agent.operator ?? roleNamed(agent.role)?.operator ?? false;
	const free = crew.agents.filter(({ cell }) => cell === undefined);

	const links =
		crew.uplinks?.map(([a, b]) => ({ a: key(a!), b: key(b!) })) ??
		free.filter(operates).flatMap((operator) =>
			[...free.filter((agent) => agent !== operator).map(({ name }) => name), ...cells].map((other) => ({
				a: fold(operator.name),
				b: fold(other),
			})),
		);

	// A cell is laid out as one block, two cards wide once it has more than two.
	const wide = (cell: string) => (members(cell).length > 2 ? 2 : 1);
	const blocks: Placed[] = [
		...free.map(({ name }) => ({ id: fold(name), x: 0, y: 0, ...CARD })),
		...cells.map((cell) => {
			const [columns, rows] = [wide(cell), Math.ceil(members(cell).length / wide(cell))];
			return {
				id: fold(cell),
				x: 0,
				y: 0,
				w: columns * CARD.w + (columns - 1) * GAP + FRAME.x * 2,
				h: rows * CARD.h + (rows - 1) * GAP + FRAME.top + FRAME.bottom,
			};
		}),
		...notes.map(({ name }) => ({ id: fold(name), x: 0, y: 0, ...NOTE })),
	];
	const blockOf = (end: string) => {
		const cell = crew.agents.find(({ name }) => fold(name) === end)?.cell;
		return cell === undefined ? end : fold(cell);
	};
	const joins = links.map(({ a, b }) => ({ a: blockOf(a), b: blockOf(b) })).filter(({ a, b }) => a !== b);
	const roots = free.filter(operates).map(({ name }) => fold(name));
	const at = around(blocks, joins, roots) ?? tidied(blocks, joins, new Set(roots), { x: 220, y: 80 });
	const placeOf = (agent: Crew["agents"][number]) => {
		if (agent.cell === undefined) return at.get(fold(agent.name))!;
		const block = at.get(fold(agent.cell))!;
		const index = members(agent.cell).indexOf(agent);
		const columns = wide(agent.cell);
		return {
			x: block.x + FRAME.x + (index % columns) * (CARD.w + GAP),
			y: block.y + FRAME.top + Math.floor(index / columns) * (CARD.h + GAP),
		};
	};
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
				cell: agent.cell === undefined ? null : fold(agent.cell),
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
		cells: cells.map((cell, index) => ({ key: fold(cell), name: cell, hue: HUES[index % HUES.length]! })),
		notes: notes.map(({ name, text }) => ({ key: fold(name), name, text, ...at.get(fold(name))!, ...NOTE })),
		links,
	};
}

/** How tall what stands beside an operator may get before it goes on its other side too. */
const TALL = 1_700;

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
	if (roots.length !== 1 || middle === undefined || near.size < 3) return undefined;
	if (joins.some(({ a, b }) => !near.has(a) && a !== root && !near.has(b) && b !== root)) return undefined;
	const [gapX, gapY] = [220, 80];
	const beside = blocks.filter(({ id }) => near.has(id));
	const height = (side: readonly Placed[]) => side.reduce((sum, { h }) => sum + h + gapY, -gapY);
	const [left, right]: [Placed[], Placed[]] = [[], []];
	const both = height(beside) > TALL;
	for (const block of beside) (both && height(left) < height(right) ? left : right).push(block);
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
		if (at.has(block.id)) continue;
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
