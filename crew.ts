// A crew an agent describes by names alone (who, in which cell, who reaches whom), made into a protocol the grid can
// put on: every card with a place, laid out by its uplinks. Pure.

import { arr, bool, invalid, obj, oneOf, opt, type Static, str } from "@earendil-works/pi-roam/v1";
import { ThinkingLevel } from "@earendil-works/pi-roam/v1/harness";
import { cellHue } from "./board/hues.ts";
import { folded } from "./board/names.ts";
import { CARD, cellSize, NOTE } from "./board/spots.ts";
import { onCrossing, type Placed, type Point, tallOf, tidied } from "./geometry.ts";
import { roleNamed } from "./library.ts";
import { Brief, Goal, Name, type Protocol } from "./shapes.ts";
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

type Member = Crew["agents"][number];
interface Join {
	readonly a: string;
	readonly b: string;
}
/** A cell the crew names: what it is for, and how many are in it. */
interface Named {
	readonly name: string;
	readonly goal: string;
	readonly members: number;
}

const operates = (agent: Member) => agent.operator ?? roleNamed(agent.role)?.operator ?? false;
/** The cell an agent is in. An operator said to be in one leads it: nobody in a cell spawns. */
const cellOf = (agent: Member) => (operates(agent) ? undefined : agent.cell);
const isJoined = (all: readonly Join[], a: string, b: string) =>
	all.some((join) => (join.a === a && join.b === b) || (join.a === b && join.b === a));

export function planOf(crew: Crew): Protocol {
	const cells = cellsOf(crew);
	const { notes = [] } = crew;
	const keys = keysOf([...crew.agents, ...cells, ...notes].map(({ name }) => name));
	const links = linksOf(crew, cells, keys);
	const at = spotsOf(crew, cells, links);
	const spotOf = (name: string) => sure(at.get(folded(name)));
	return {
		id: "crew",
		name: "Crew",
		description: "",
		agents: crew.agents.map((agent) => {
			const known = roleNamed(agent.role);
			const cell = cellOf(agent);
			return {
				key: folded(agent.name),
				name: agent.name,
				role: known?.name ?? agent.role,
				brief: agent.brief ?? known?.brief ?? "",
				operator: operates(agent),
				cell: cell === undefined ? null : folded(cell),
				...wishOf(agent),
				...spotOf(cell ?? agent.name),
				...CARD,
			};
		}),
		cells: cells.map(({ name, goal }, index) => ({
			key: folded(name),
			name,
			hue: cellHue(index),
			...(goal === "" ? {} : { goal }),
			...spotOf(name),
		})),
		notes: notes.map(({ name, text, scope }) => ({
			key: folded(name),
			name,
			text,
			...(scope === undefined ? {} : { scope }),
			...spotOf(name),
			...NOTE,
		})),
		links,
	};
}

/** What an agent is to run on, where the crew says. */
function wishOf({ model, effort }: Member) {
	if (model === undefined && effort === undefined) {
		return {};
	}
	return { wish: { ...(model === undefined ? {} : { model }), ...(effort === undefined ? {} : { effort }) } };
}

/** Every cell the crew names, of an agent or by itself. */
function cellsOf(crew: Crew): readonly Named[] {
	const said = [
		...crew.agents.flatMap(({ cell }) => (cell === undefined ? [] : [cell])),
		...(crew.cells ?? []).map(({ name }) => name),
	];
	const once = new Map(said.map((name) => [folded(name), name]));
	return [...once].map(([key, name]) => ({
		name,
		goal: crew.cells?.find((cell) => folded(cell.name) === key)?.goal?.trim() ?? "",
		members: crew.agents.filter((agent) => folded(cellOf(agent) ?? "") === key).length,
	}));
}

/** The keys of `names`, however an uplink writes them; refused where two are one, and for a name nobody has. */
function keysOf(names: readonly string[]): (name: string) => string {
	const keys = names.map(folded);
	const twice = names.find((_, index) => keys.indexOf(sure(keys[index])) !== index);
	if (twice !== undefined) {
		throw invalid(
			"args",
			`kurowire: two of the crew are named ${twice}; agents, cells and notes each need a name of their own`,
		);
	}
	return (name) => {
		const key = folded(name);
		if (!keys.includes(key)) {
			throw invalid("args", `kurowire: the crew has nobody and nothing named ${name}`);
		}
		return key;
	};
}

/** The crew's uplinks: those it says, or each operator's with everyone; and always an operator's with the cell it leads. */
function linksOf(crew: Crew, cells: readonly Named[], keyOf: (name: string) => string): Join[] {
	const free = crew.agents.filter((agent) => cellOf(agent) === undefined);
	const said = crew.uplinks?.map(([a, b]) => ({ a: keyOf(sure(a)), b: keyOf(sure(b)) }));
	const links =
		said ??
		free.filter(operates).flatMap((operator) =>
			[...free.filter((agent) => agent !== operator), ...cells].map(({ name }) => ({
				a: folded(operator.name),
				b: folded(name),
			})),
		);
	const leads = crew.agents.flatMap((agent) =>
		operates(agent) && agent.cell !== undefined ? [{ a: folded(agent.name), b: folded(agent.cell) }] : [],
	);
	return [...links, ...leads.filter(({ a, b }) => !isJoined(links, a, b))];
}

/** Room between the cards of a crew. */
const APART = { x: 220, y: 80 };

/** Where everything of the crew goes, by its key: an agent in a cell has no place of its own. */
function spotsOf(crew: Crew, cells: readonly Named[], links: readonly Join[]): ReadonlyMap<string, Point> {
	const free = crew.agents.filter((agent) => cellOf(agent) === undefined);
	const block = (name: string, size: { readonly w: number; readonly h: number }): Placed => ({
		id: folded(name),
		x: 0,
		y: 0,
		w: size.w,
		h: size.h,
	});
	const blocks = [
		...free.map(({ name }) => block(name, CARD)),
		...cells.map(({ name, members, goal }) => block(name, cellSize(members, goal !== ""))),
		...(crew.notes ?? []).map(({ name }) => block(name, NOTE)),
	];
	const inCell = new Map(crew.agents.map((agent) => [folded(agent.name), cellOf(agent)]));
	const blockOf = (end: string) => folded(inCell.get(end) ?? end);
	const joins = links.map(({ a, b }) => ({ a: blockOf(a), b: blockOf(b) })).filter(({ a, b }) => a !== b);
	const roots = free.filter(operates).map(({ name }) => folded(name));
	return around(blocks, joins, roots) ?? tidied(blocks, joins, new Set(roots), APART);
}

/** From how many on a crew stands around its operator, on both sides of it if need be. */
const ROUND = 3;
/** How tall what stands beside an operator may get before it goes on its other side too. */
const TALL = 1700;

/**
 * Where `blocks` go around the one operator every link starts from: beside it on the right, and on the left as well once
 * that gets tall, what nothing joins below it. None: another shape, with links of its own among the others.
 */
function around(
	blocks: readonly Placed[],
	joins: readonly Join[],
	roots: readonly string[],
): Map<string, Point> | undefined {
	const [root] = roots;
	const middle = blocks.find(({ id }) => id === root);
	const near = new Set(joins.filter(({ a, b }) => a === root || b === root).map(({ a, b }) => (a === root ? b : a)));
	if (roots.length !== 1 || middle === undefined || near.size < ROUND) {
		return undefined;
	}
	const reaches = (id: string) => id === root || near.has(id);
	if (joins.some(({ a, b }) => !(reaches(a) || reaches(b)))) {
		return undefined;
	}
	const beside = blocks.filter(({ id }) => near.has(id));
	const [left, right] = tallOf(beside, APART.y) > TALL ? halved(beside) : [[], beside];
	const below = blocks.filter((block) => block !== middle && !near.has(block.id));
	const spots: readonly (readonly [string, Point])[] = [
		[middle.id, { x: 0, y: -middle.h / 2 }],
		...column(right, -tallOf(right, APART.y) / 2, () => middle.w + APART.x),
		...column(left, -tallOf(left, APART.y) / 2, ({ w }) => -APART.x - w),
		...column(below, middle.h / 2 + APART.y, () => 0),
	];
	return new Map(spots.map(([id, at]) => [id, onCrossing(at)]));
}

/** `blocks` on two sides, each going where there is less so far. */
function halved(blocks: readonly Placed[]): readonly [left: readonly Placed[], right: readonly Placed[]] {
	const [left, right]: [Placed[], Placed[]] = [[], []];
	for (const block of blocks) {
		(tallOf(left, APART.y) < tallOf(right, APART.y) ? left : right).push(block);
	}
	return [left, right];
}

/** `blocks` one below the other from `top` on, each at the `x` of its own. */
function column(blocks: readonly Placed[], top: number, x: (block: Placed) => number): [string, Point][] {
	let y = top;
	return blocks.map((block) => {
		const at = { x: x(block), y };
		y += block.h + APART.y;
		return [block.id, at];
	});
}
