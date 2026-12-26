// The way around the cards: a search on the lines the cards themselves give, a margin off their edges.

import type { Box, Point, Side } from "../geometry.ts";
import { sure } from "../sure.ts";
import { Heap } from "./heap.ts";
import { cuts, type End, isFlat, MARGIN, out, straightened } from "./lines.ts";

/** What a turn costs, in units of length: a longer line with fewer turns reads better. */
const TURN = 60;
/** How far from the way a card may stand and still count: those further off add lines, not better routes. */
const REACH = 600;

const STEPS = [
	{ dx: 1, dy: 0 },
	{ dx: -1, dy: 0 },
	{ dx: 0, dy: 1 },
	{ dx: 0, dy: -1 },
] as const;

/** A state of the search is a crossing and the way it was entered: 0 sideways, 1 up or down. */
const stateOf = (crossing: number, way: number): number => crossing * 2 + way;
const crossingOf = (state: number): number => Math.floor(state / 2);
const wayOf = (state: number): number => state % 2;
const wayFrom = (side: Side): number => (isFlat(side) ? 0 : 1);

const distance = (a: Point, b: Point): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** Lines side by side and one above the other, and where they cross: each crossing by its number. */
class Crossings {
	readonly #xs: readonly number[];
	readonly #ys: readonly number[];
	constructor(start: Point, goal: Point, walls: readonly Box[]) {
		const lines = (of: readonly number[]) => [...new Set(of)].toSorted((a, b) => a - b);
		this.#xs = lines([
			start.x,
			goal.x,
			(start.x + goal.x) / 2,
			...walls.flatMap(({ x, w }) => [x - MARGIN, x + w + MARGIN]),
		]);
		this.#ys = lines([
			start.y,
			goal.y,
			(start.y + goal.y) / 2,
			...walls.flatMap(({ y, h }) => [y - MARGIN, y + h + MARGIN]),
		]);
	}

	numberOf({ x, y }: Point): number {
		return this.#ys.indexOf(y) * this.#xs.length + this.#xs.indexOf(x);
	}

	pointAt(crossing: number): Point {
		const across = this.#xs.length;
		return { x: sure(this.#xs[crossing % across]), y: sure(this.#ys[Math.floor(crossing / across)]) };
	}

	/** Those next to it, and the way one goes there. */
	nextTo(crossing: number): readonly { readonly crossing: number; readonly way: number }[] {
		const across = this.#xs.length;
		const [column, row] = [crossing % across, Math.floor(crossing / across)];
		return STEPS.flatMap(({ dx, dy }) => {
			const [toColumn, toRow] = [column + dx, row + dy];
			return toColumn in this.#xs && toRow in this.#ys
				? [{ crossing: toRow * across + toColumn, way: dx === 0 ? 1 : 0 }]
				: [];
		});
	}
}

/** The boxes near the way from `a` to `b`. */
function nearBy(a: Point, b: Point, boxes: readonly Box[]): readonly Box[] {
	const [left, right] = [Math.min(a.x, b.x) - REACH, Math.max(a.x, b.x) + REACH];
	const [top, bottom] = [Math.min(a.y, b.y) - REACH, Math.max(a.y, b.y) + REACH];
	return boxes.filter(({ x, y, w, h }) => x < right && x + w > left && y < bottom && y + h > top);
}

/** The shortest way around `boxes` with the fewest turns (A*); none: walled in. */
export function around(a: End, b: End, boxes: readonly Box[]): Point[] | undefined {
	const [start, goal] = [out(a), out(b)];
	const walls = nearBy(start, goal, boxes);
	const crossings = new Crossings(start, goal, walls);
	const [first, last] = [stateOf(crossings.numberOf(start), wayFrom(a.side)), crossings.numberOf(goal)];
	const cost = new Map([[first, 0]]);
	const before = new Map<number, number>();
	const open = new Heap();
	open.push(first, distance(start, goal));
	for (let state = open.pop(); state !== undefined; state = open.pop()) {
		if (crossingOf(state) === last) {
			const way = trail(state, before).map((each) => crossings.pointAt(crossingOf(each)));
			return straightened([a.at, ...way, b.at]);
		}
		const here = crossings.pointAt(crossingOf(state));
		for (const { crossing, way } of crossings.nextTo(crossingOf(state))) {
			const there = crossings.pointAt(crossing);
			const turns = Number(way !== wayOf(state)) + Number(crossing === last && way !== wayFrom(b.side));
			const total = sure(cost.get(state)) + distance(here, there) + turns * TURN;
			const next = stateOf(crossing, way);
			const isBetter = total < (cost.get(next) ?? Number.POSITIVE_INFINITY);
			if (isBetter && !walls.some((box) => cuts(here, there, box))) {
				cost.set(next, total);
				before.set(next, state);
				open.push(next, total + distance(there, goal));
			}
		}
	}
	return undefined;
}

/** The states on the way to `last`, the first one first. */
function trail(last: number, before: ReadonlyMap<number, number>): number[] {
	const states: number[] = [];
	for (let at: number | undefined = last; at !== undefined; at = before.get(at)) {
		states.push(at);
	}
	return states.toReversed();
}
