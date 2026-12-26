// The links' lines: right angles only, around the cards rather than under them, links sharing a side spread along it.
// Pure. A route is searched on the lines the cards themselves give (their edges, a margin off), so a grid of a few
// dozen cards takes a few milliseconds; while a card is dragged its links take the direct elbow (`elbow`).

import { type Box, centreOf, type Placed, type Point, type Side } from "./geometry.ts";
import { around } from "./routing/around.ts";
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
		const straight = elbow(a, b);
		const fine = quick.has(wire.a) || quick.has(wire.b) || !crosses(straight, placed);
		const points = fine ? straight : (around(a, b, placed) ?? straight);
		return [routeOf(wire.key, points)];
	});
}

export function routeOf(key: string, points: readonly Point[]): Route {
	return { key, points, path: rounded(points), middle: middleOf(points) };
}
