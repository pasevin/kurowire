// The lines themselves: how they leave a card, what they cut, and how they are drawn, their corners rounded.

import type { Box, Point, Side } from "../geometry.ts";
import { sure } from "../sure.ts";

/** Where a line ends: at a card's side. */
export interface End {
	readonly side: Side;
	at: Point;
}

/** How far a line keeps from a card it passes, and how far it leaves one before it turns. */
export const MARGIN = 24;
const RADIUS = 10;

const OUT: Record<Side, Point> = {
	left: { x: -1, y: 0 },
	right: { x: 1, y: 0 },
	top: { x: 0, y: -1 },
	bottom: { x: 0, y: 1 },
};
/** Where a line that leaves at `end` may turn first. */
export const out = ({ side, at }: End): Point => ({
	x: at.x + OUT[side].x * MARGIN,
	y: at.y + OUT[side].y * MARGIN,
});

/** Whether a line leaves this side sideways. */
export const isFlat = (side: Side): boolean => side === "left" || side === "right";

/** The direct elbow from `a` to `b`: out of one side, one line across, into the other. */
export function elbow(a: End, b: End): Point[] {
	const [start, end] = [out(a), out(b)];
	return straightened([a.at, start, ...corners(a.side, b.side, start, end), end, b.at]);
}

function corners(from: Side, to: Side, start: Point, end: Point): readonly Point[] {
	if (isFlat(from) !== isFlat(to)) {
		return [isFlat(from) ? { x: end.x, y: start.y } : { x: start.x, y: end.y }];
	}
	const [x, y] = [(start.x + end.x) / 2, (start.y + end.y) / 2];
	return isFlat(from)
		? [
				{ x, y: start.y },
				{ x, y: end.y },
			]
		: [
				{ x: start.x, y },
				{ x: end.x, y },
			];
}

/** Whether a line through `points` goes through one of `boxes` (their edges aside). */
export function crosses(points: readonly Point[], boxes: readonly Box[]): boolean {
	return points.slice(1).some((to, index) => boxes.some((box) => cuts(sure(points[index]), to, box)));
}

export const cuts = (from: Point, to: Point, box: Box): boolean =>
	Math.max(from.x, to.x) > box.x + 1 &&
	Math.min(from.x, to.x) < box.x + box.w - 1 &&
	Math.max(from.y, to.y) > box.y + 1 &&
	Math.min(from.y, to.y) < box.y + box.h - 1;

/** `points` without the ones that change nothing: doubles, and those on the way between their neighbours. */
export function straightened(points: readonly Point[]): Point[] {
	const kept: Point[] = [];
	for (const point of points) {
		const [prior, last] = [kept.at(-2), kept.at(-1)];
		if (last !== undefined && isSame(last, point)) {
			continue;
		}
		if (prior !== undefined && last !== undefined && isBetween(last, prior, point)) {
			kept.pop();
		}
		kept.push(point);
	}
	return kept;
}

const isSame = (a: Point, b: Point): boolean => a.x === b.x && a.y === b.y;
/** Whether `at` is on a straight line with `a` and `b`. */
const isBetween = (at: Point, a: Point, b: Point): boolean =>
	(a.x === at.x && at.x === b.x) || (a.y === at.y && at.y === b.y);

/** An SVG path through `points`, each corner rounded as far as its shorter side allows. */
export function rounded(points: readonly Point[]): string {
	const [first] = points;
	const last = points.at(-1);
	if (first === undefined || last === undefined) {
		return "";
	}
	const turns = points
		.slice(1, -1)
		.map((corner, index) => cornerAt(corner, sure(points[index]), sure(points[index + 2])));
	const end = points.length > 1 ? ` L ${last.x} ${last.y}` : "";
	return `M ${first.x} ${first.y}${turns.join("")}${end}`;
}

/** The part of a path around `corner`, on the way from `before` to `after`. */
function cornerAt(corner: Point, before: Point, after: Point): string {
	const reach = (to: Point) => Math.hypot(to.x - corner.x, to.y - corner.y);
	const radius = Math.min(RADIUS, reach(before) / 2, reach(after) / 2);
	const toward = (to: Point) => {
		const length = reach(to) || 1;
		return `${corner.x + ((to.x - corner.x) / length) * radius} ${corner.y + ((to.y - corner.y) / length) * radius}`;
	};
	return ` L ${toward(before)} Q ${corner.x} ${corner.y} ${toward(after)}`;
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
