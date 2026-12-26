// The links' lines: right angles only, around the cards rather than under them, links sharing a side spread along it.
// Pure. A route is searched on the lines the cards themselves give (their edges, a margin off), so a grid of a few
// dozen cards takes a few milliseconds; while a card is dragged its links take the direct elbow (`direct`).

import { type Box, centreOf, type Placed, type Point, type Side } from "./geometry.ts";
import { sure } from "./sure.ts";

export interface Wire {
	readonly key: string;
	readonly a: string;
	readonly b: string;
}
export interface Route {
	readonly key: string;
	readonly points: readonly Point[];
	/** The route as an SVG path, its corners rounded. */
	readonly path: string;
	readonly middle: Point;
}

/** How far a line keeps from a card it passes, and how far it leaves one before it turns. */
const MARGIN = 24;
const RADIUS = 10;
/** What a turn costs, in units of length: a longer line with fewer turns reads better. */
const TURN = 60;

const OUT: Record<Side, Point> = {
	left: { x: -1, y: 0 },
	right: { x: 1, y: 0 },
	top: { x: 0, y: -1 },
	bottom: { x: 0, y: 1 },
};

/** The sides two boxes face each other with. */
export function facing(a: Box, b: Box): readonly [Side, Side] {
	const [from, to] = [centreOf(a), centreOf(b)];
	const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
	const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
	// The way there is more room, sideways first: a line down between two stacked cards needs room for it.
	if (gapX >= gapY || gapX > MARGIN) {
		return to.x >= from.x ? ["right", "left"] : ["left", "right"];
	}
	return to.y >= from.y ? ["bottom", "top"] : ["top", "bottom"];
}

interface End {
	readonly side: Side;
	at: Point;
}

/** Where each wire leaves its boxes: spread along a side it shares, in the order of what is at the other end. */
function portsOf(boxes: ReadonlyMap<string, Box>, wires: readonly Wire[]): Map<string, readonly [End, End]> {
	const ports = new Map<string, readonly [End, End]>();
	const sides = new Map<string, { readonly end: End; readonly other: Point }[]>();
	for (const wire of wires) {
		const [a, b] = [boxes.get(wire.a), boxes.get(wire.b)];
		if (a === undefined || b === undefined) {
			continue;
		}
		const [sideA, sideB] = facing(a, b);
		const ends: readonly [End, End] = [
			{ side: sideA, at: centreOf(a) },
			{ side: sideB, at: centreOf(b) },
		];
		ports.set(wire.key, ends);
		const along = (id: string, end: End, other: Point) => {
			const key = `${id} ${end.side}`;
			sides.set(key, [...(sides.get(key) ?? []), { end, other }]);
		};
		along(wire.a, ends[0], centreOf(b));
		along(wire.b, ends[1], centreOf(a));
	}
	for (const [key, ends] of sides) {
		const side = key.slice(key.lastIndexOf(" ") + 1) as Side;
		const box = sure(boxes.get(key.slice(0, key.lastIndexOf(" "))));
		const flat = side === "left" || side === "right";
		ends.sort((p, q) => (flat ? p.other.y - q.other.y : p.other.x - q.other.x));
		const length = flat ? box.h : box.w;
		const step = Math.min(28, (length - 40) / Math.max(1, ends.length));
		ends.forEach(({ end }, index) => {
			const off = (index - (ends.length - 1) / 2) * step;
			end.at = flat
				? { x: side === "left" ? box.x : box.x + box.w, y: Math.round(box.y + box.h / 2 + off) }
				: { x: Math.round(box.x + box.w / 2 + off), y: side === "top" ? box.y : box.y + box.h };
		});
	}
	return ports;
}

/** The direct elbow from `a` to `b`: out of one side, one line across, into the other. */
export function elbow(a: End, b: End): Point[] {
	const [start, end] = [out(a), out(b)];
	const flat = (side: Side) => side === "left" || side === "right";
	const points = [a.at, start];
	if (flat(a.side) && flat(b.side)) {
		const x = (start.x + end.x) / 2;
		points.push({ x, y: start.y }, { x, y: end.y });
	} else if (!flat(a.side) && !flat(b.side)) {
		const y = (start.y + end.y) / 2;
		points.push({ x: start.x, y }, { x: end.x, y });
	} else {
		points.push(flat(a.side) ? { x: end.x, y: start.y } : { x: start.x, y: end.y });
	}
	points.push(end, b.at);
	return straightened(points);
}

const out = ({ side, at }: End): Point => ({ x: at.x + OUT[side].x * MARGIN, y: at.y + OUT[side].y * MARGIN });

/** The routes of `wires` over `boxes`; `quick`: the boxes on the move, whose wires take the direct elbow. */
export function routed(
	placed: readonly Placed[],
	wires: readonly Wire[],
	quick: ReadonlySet<string> = new Set(),
): Route[] {
	const boxes = new Map<string, Box>(placed.map((box) => [box.id, box]));
	const ports = portsOf(boxes, wires);
	return wires.flatMap((wire) => {
		const ends = ports.get(wire.key);
		if (ends === undefined) {
			return [];
		}
		const [a, b] = ends;
		const walls = placed.filter((box) => box.id !== wire.a && box.id !== wire.b);
		const straight = elbow(a, b);
		const fine =
			quick.has(wire.a) ||
			quick.has(wire.b) ||
			!crosses(straight, [...walls, sure(boxes.get(wire.a)), sure(boxes.get(wire.b))]);
		const points = fine ? straight : (around(a, b, [...placed]) ?? straight);
		return [routeOf(wire.key, points)];
	});
}

export function routeOf(key: string, points: readonly Point[]): Route {
	return { key, points, path: rounded(points), middle: middleOf(points) };
}

/** Whether a line through `points` goes through one of `boxes` (their edges aside). */
function crosses(points: readonly Point[], boxes: readonly Box[]): boolean {
	return points.slice(1).some((to, index) => boxes.some((box) => cuts(sure(points[index]), to, box)));
}

const cuts = (from: Point, to: Point, box: Box) =>
	Math.max(from.x, to.x) > box.x + 1 &&
	Math.min(from.x, to.x) < box.x + box.w - 1 &&
	Math.max(from.y, to.y) > box.y + 1 &&
	Math.min(from.y, to.y) < box.y + box.h - 1;

/** The shortest way around `boxes` with the fewest turns (A* over the lines a margin off them); none: walled in. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
function around(a: End, b: End, boxes: readonly Box[]): Point[] | undefined {
	const [start, goal] = [out(a), out(b)];
	// Only what stands near the way: far cards add lines, not better routes.
	const reach = 600;
	const area = {
		x: Math.min(start.x, goal.x) - reach,
		y: Math.min(start.y, goal.y) - reach,
		x2: Math.max(start.x, goal.x) + reach,
		y2: Math.max(start.y, goal.y) + reach,
	};
	const walls = boxes.filter(
		(box) => box.x < area.x2 && box.x + box.w > area.x && box.y < area.y2 && box.y + box.h > area.y,
	);
	const lines = (of: readonly number[]) => [...new Set(of)].sort((p, q) => p - q);
	const xs = lines([
		start.x,
		goal.x,
		(start.x + goal.x) / 2,
		...walls.flatMap((box) => [box.x - MARGIN, box.x + box.w + MARGIN]),
	]);
	const ys = lines([
		start.y,
		goal.y,
		(start.y + goal.y) / 2,
		...walls.flatMap((box) => [box.y - MARGIN, box.y + box.h + MARGIN]),
	]);
	const [columns, rows] = [xs.length, ys.length];
	const pointAt = (node: number): Point => ({ x: sure(xs[node % columns]), y: sure(ys[Math.floor(node / columns)]) });
	const nodeAt = (point: Point) => ys.indexOf(point.y) * columns + xs.indexOf(point.x);
	const from = nodeAt(start);
	const to = nodeAt(goal);
	// A state is a node and the way it was entered: 0 sideways, 1 up or down.
	const cost = new Map<number, number>();
	const before = new Map<number, number>();
	const heap = new Heap();
	const firstWay = a.side === "left" || a.side === "right" ? 0 : 1;
	const lastWay = b.side === "left" || b.side === "right" ? 0 : 1;
	const guess = (point: Point) => Math.abs(point.x - goal.x) + Math.abs(point.y - goal.y);
	cost.set(from * 2 + firstWay, 0);
	heap.push(from * 2 + firstWay, guess(start));
	for (let state = heap.pop(); state !== undefined; state = heap.pop()) {
		const node = state >> 1;
		const way = state & 1;
		if (node === to) {
			const points: Point[] = [b.at];
			for (let at: number | undefined = state; at !== undefined; at = before.get(at)) {
				points.push(pointAt(at >> 1));
			}
			points.push(a.at);
			return straightened(points.reverse());
		}
		const here = pointAt(node);
		const [column, row] = [node % columns, Math.floor(node / columns)];
		for (const [dx, dy] of [
			[1, 0],
			[-1, 0],
			[0, 1],
			[0, -1],
		] as const) {
			const [nextColumn, nextRow] = [column + dx, row + dy];
			if (nextColumn < 0 || nextColumn >= columns || nextRow < 0 || nextRow >= rows) {
				continue;
			}
			const next = nextRow * columns + nextColumn;
			const there = pointAt(next);
			if (walls.some((box) => cuts(here, there, box))) {
				continue;
			}
			const nextWay = dx === 0 ? 1 : 0;
			const turns = (nextWay === way ? 0 : 1) + (next === to && nextWay !== lastWay ? 1 : 0);
			const total = sure(cost.get(state)) + Math.abs(there.x - here.x) + Math.abs(there.y - here.y) + turns * TURN;
			const key = next * 2 + nextWay;
			if (total >= (cost.get(key) ?? Number.POSITIVE_INFINITY)) {
				continue;
			}
			cost.set(key, total);
			before.set(key, state);
			heap.push(key, total + guess(there));
		}
	}
	return undefined;
}

/** The states to look at next, the nearest first. */
class Heap {
	readonly #items: { readonly state: number; readonly rank: number }[] = [];
	push(state: number, rank: number): void {
		const items = this.#items;
		items.push({ state, rank });
		for (let at = items.length - 1; at > 0; ) {
			const up = (at - 1) >> 1;
			if (sure(items[up]).rank <= sure(items[at]).rank) {
				break;
			}
			[items[up], items[at]] = [sure(items[at]), sure(items[up])];
			at = up;
		}
	}
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
	pop(): number | undefined {
		const items = this.#items;
		const first = items[0];
		const last = items.pop();
		if (first === undefined || last === undefined) {
			return undefined;
		}
		if (items.length > 0) {
			items[0] = last;
			for (let at = 0; ; ) {
				const [left, right] = [at * 2 + 1, at * 2 + 2];
				let least = at;
				if (left < items.length && sure(items[left]).rank < sure(items[least]).rank) {
					least = left;
				}
				if (right < items.length && sure(items[right]).rank < sure(items[least]).rank) {
					least = right;
				}
				if (least === at) {
					break;
				}
				[items[least], items[at]] = [sure(items[at]), sure(items[least])];
				at = least;
			}
		}
		return first.state;
	}
}

/** `points` without the ones that change nothing: doubles, and those on the way between their neighbours. */
export function straightened(points: readonly Point[]): Point[] {
	const kept: Point[] = [];
	for (const point of points) {
		const last = kept.at(-1);
		if (last !== undefined && last.x === point.x && last.y === point.y) {
			continue;
		}
		const prior = kept.at(-2);
		if (
			last !== undefined &&
			prior !== undefined &&
			((prior.x === last.x && last.x === point.x) || (prior.y === last.y && last.y === point.y))
		) {
			kept.pop();
		}
		kept.push(point);
	}
	return kept;
}

/** An SVG path through `points`, each corner rounded as far as its shorter side allows. */
export function rounded(points: readonly Point[]): string {
	const first = points[0];
	if (first === undefined) {
		return "";
	}
	let path = `M ${first.x} ${first.y}`;
	for (let index = 1; index < points.length - 1; index++) {
		const [before, corner, after] = [sure(points[index - 1]), sure(points[index]), sure(points[index + 1])];
		const reach = (to: Point) => Math.hypot(to.x - corner.x, to.y - corner.y);
		const radius = Math.min(RADIUS, reach(before) / 2, reach(after) / 2);
		const toward = (to: Point) => {
			const length = reach(to) || 1;
			return `${corner.x + ((to.x - corner.x) / length) * radius} ${corner.y + ((to.y - corner.y) / length) * radius}`;
		};
		path += ` L ${toward(before)} Q ${corner.x} ${corner.y} ${toward(after)}`;
	}
	const last = sure(points.at(-1));
	return points.length > 1 ? `${path} L ${last.x} ${last.y}` : path;
}

/** The point half way along `points`. */
export function middleOf(points: readonly Point[]): Point {
	const lengths = points
		.slice(1)
		.map((to, index) => Math.hypot(to.x - sure(points[index]).x, to.y - sure(points[index]).y));
	let left = lengths.reduce((sum, length) => sum + length, 0) / 2;
	for (const [index, length] of lengths.entries()) {
		if (left <= length) {
			const [from, to] = [sure(points[index]), sure(points[index + 1])];
			const part = length === 0 ? 0 : left / length;
			return { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part };
		}
		left -= length;
	}
	return points[0] ?? { x: 0, y: 0 };
}
