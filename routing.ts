// The links' lines: right angles only, around the cards rather than under them, links sharing a side spread along it.
// A route is searched on the lines the cards themselves give (their edges, a margin off): some milliseconds for a few
// dozen cards, so what was found is kept (`Router`). While a card is dragged its links take the direct elbow (`elbow`).

import { type Box, centreOf, overlapping, type Placed, type Point, type Side } from "./geometry.ts";
import { around, reachOf } from "./routing/around.ts";
import { crosses, type End, elbow, isFlat, MARGIN, middleOf, rounded } from "./routing/lines.ts";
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

/** How far apart links that share a side are at most, and how much of its ends they leave free. */
const APART = 28;
const CORNERS = 40;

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
		const flat = isFlat(side);
		ends.sort((p, q) => (flat ? p.other.y - q.other.y : p.other.x - q.other.x));
		const length = flat ? box.h : box.w;
		const step = Math.min(APART, (length - CORNERS) / Math.max(1, ends.length));
		ends.forEach(({ end }, index) => {
			const off = (index - (ends.length - 1) / 2) * step;
			end.at = flat
				? { x: side === "left" ? box.x : box.x + box.w, y: Math.round(box.y + box.h / 2 + off) }
				: { x: Math.round(box.x + box.w / 2 + off), y: side === "top" ? box.y : box.y + box.h };
		});
	}
	return ports;
}

/** A route as it was found: between which ends, and within what part of the grid it was looked for. */
interface Found {
	readonly ends: readonly [End, End];
	readonly reach: Box;
	readonly route: Route;
}
const NONE: ReadonlySet<string> = new Set();

const isSameEnd = (a: End, b: End): boolean => a.side === b.side && a.at.x === b.at.x && a.at.y === b.at.y;
const isSameBox = (a: Box, b: Box): boolean => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

/** Whether card `id` stands in the same place in both. */
function hasStayed(id: string, before: ReadonlyMap<string, Box>, now: ReadonlyMap<string, Box>): boolean {
	const [was, is] = [before.get(id), now.get(id)];
	return was !== undefined && is !== undefined && isSameBox(was, is);
}
/** Where cards stood in `before` that stand elsewhere in `now`, and where they do; those that came and went too. */
const changedIn = (before: ReadonlyMap<string, Box>, now: ReadonlyMap<string, Box>): readonly Box[] =>
	[...before, ...now].filter(([id]) => !hasStayed(id, before, now)).map(([, box]) => box);

/** How long ways are searched for at one go, in milliseconds: so much of a picture is left for that. */
const A_GO = 8;

/**
 * Finds the routes of a grid's wires, and keeps them: a search around the cards is dear, and most of what happens on a grid
 * changes the way of a few. One is searched for again once its ends, or a card within its reach, stand elsewhere.
 */
export class Router {
	#found: ReadonlyMap<string, Found> = new Map();
	/** The cards as they stood for those. */
	#stood: ReadonlyMap<string, Box> = new Map();
	/** Whether some take the direct elbow only until they are searched for, by asking once more: hundreds at one go held the page. */
	isLate = false;

	/**
	 * The routes of `wires` over `placed`. As long as cards are on the move (`moving`), their wires take the direct elbow
	 * and all others stay as they are, whatever is moved over them: as it rests, each goes its way around again. `ms`: how long is
	 * searched now.
	 */
	routes(placed: readonly Placed[], wires: readonly Wire[], moving = NONE, ms = A_GO): Route[] {
		this.isLate = false;
		const boxes = new Map<string, Box>(placed.map((box) => [box.id, box]));
		const ports = portsOf(boxes, wires);
		if (moving.size > 0) {
			/** One that is there before the others, or was put elsewhere while the person moves one, has left its way as well. */
			const isMoved = (id: string) => moving.has(id) || !hasStayed(id, this.#stood, boxes);
			return wires.flatMap(({ key, a, b }) => {
				const ends = ports.get(key);
				const before = isMoved(a) || isMoved(b) ? undefined : this.#found.get(key)?.route;
				return ends === undefined ? [] : [before ?? routeOf(key, elbow(...ends))];
			});
		}
		const changed = changedIn(this.#stood, boxes);
		const until = performance.now() + ms;
		const found = new Map<string, Found>();
		const routes = wires.flatMap(({ key }) => {
			const ends = ports.get(key);
			if (ends === undefined) {
				return [];
			}
			const before = this.#found.get(key);
			const isKept = isStill(before, ends, changed);
			if (!isKept && performance.now() >= until) {
				this.isLate = true;
				return [routeOf(key, elbow(...ends))];
			}
			const now = isKept ? before : foundFor(key, ends, placed);
			found.set(key, now);
			return [now.route];
		});
		[this.#found, this.#stood] = [found, boxes];
		return routes;
	}
}

/** Whether what was `found` is the way between `ends` still, with `changed` elsewhere. */
const isStill = (found: Found | undefined, ends: Found["ends"], changed: readonly Box[]): found is Found =>
	found !== undefined &&
	isSameEnd(found.ends[0], ends[0]) &&
	isSameEnd(found.ends[1], ends[1]) &&
	!changed.some((box) => overlapping(box, found.reach));

function foundFor(key: string, ends: Found["ends"], placed: readonly Placed[]): Found {
	const straight = elbow(...ends);
	const points = crosses(straight, placed) ? (around(...ends, placed) ?? straight) : straight;
	return { ends, reach: reachOf(...ends), route: routeOf(key, points) };
}

/** The routes of `wires` over `placed`, for once. */
export const routed = (placed: readonly Placed[], wires: readonly Wire[]): Route[] =>
	new Router().routes(placed, wires, NONE, Number.POSITIVE_INFINITY);

export function routeOf(key: string, points: readonly Point[]): Route {
	return { key, points, path: rounded(points), middle: middleOf(points) };
}
