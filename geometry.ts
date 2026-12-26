// The grid's camera, snapping and alignment, in grid units: pure.

import { highest } from "./lists.ts";
import { sure } from "./sure.ts";
export interface Point {
	readonly x: number;
	readonly y: number;
}
export type Box = Point & { readonly w: number; readonly h: number };
export type Placed = Box & { readonly id: string };
/** What shows: the grid point at the view's top left, and the zoom. */
export type Camera = Point & { readonly zoom: number };
export type Side = "left" | "right" | "top" | "bottom";

export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 2;

/** The grid's unit: what is put on it stands on its lines. */
export const UNIT = 20;
export const onUnit = (value: number) => Math.round(value / UNIT) * UNIT;
/** The crossing of the grid's lines nearest to `at`. */
export const onCrossing = ({ x, y }: Point): Point => ({ x: onUnit(x), y: onUnit(y) });

export const toGrid = (camera: Camera, at: Point): Point => ({
	x: camera.x + at.x / camera.zoom,
	y: camera.y + at.y / camera.zoom,
});

export const clampZoom = (zoom: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));

/** `camera` at `zoom`, the grid point under `at` staying there. */
export function zoomedTo(camera: Camera, zoom: number, at: Point): Camera {
	const next = clampZoom(zoom);
	const under = toGrid(camera, at);
	return { x: under.x - at.x / next, y: under.y - at.y / next, zoom: next };
}

export function boundsOf(boxes: readonly Box[]): Box | undefined {
	if (boxes.length === 0) {
		return undefined;
	}
	const x = Math.min(...boxes.map((box) => box.x));
	const y = Math.min(...boxes.map((box) => box.y));
	return {
		x,
		y,
		w: Math.max(...boxes.map((box) => box.x + box.w)) - x,
		h: Math.max(...boxes.map((box) => box.y + box.h)) - y,
	};
}

/** What the grid's own controls cover at each edge of the view, in screen pixels: a fit keeps clear of them. */
export interface Insets {
	readonly top: number;
	readonly right: number;
	readonly bottom: number;
	readonly left: number;
}

/** How large the view is, in screen pixels. */
export interface ViewSize {
	readonly width: number;
	readonly height: number;
}

/** What part of the view's height is above the grid's origin while there is nothing to fit. */
const ABOVE = 3;

/** The camera showing `boxes` in a view of `size`, never closer than `closest`. */
export function fitted(boxes: readonly Box[], { width, height }: ViewSize, insets: Insets, closest = 1): Camera {
	const bounds = boundsOf(boxes);
	const [w, h] = [width - insets.left - insets.right, height - insets.top - insets.bottom];
	if (bounds === undefined || w <= 0 || h <= 0) {
		return { x: -width / 2, y: -height / ABOVE, zoom: 1 };
	}
	const zoom = clampZoom(Math.min(closest, w / bounds.w, h / bounds.h));
	return {
		x: bounds.x + bounds.w / 2 - (insets.left + w / 2) / zoom,
		y: bounds.y + bounds.h / 2 - (insets.top + h / 2) / zoom,
		zoom,
	};
}

export const overlapping = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Whether all of `box` is within `view`. */
export const isWithin = (box: Box, view: Box) =>
	box.x >= view.x && box.y >= view.y && box.x + box.w <= view.x + view.w && box.y + box.h <= view.y + view.h;

export const inside = (box: Box, at: Point) =>
	at.x >= box.x && at.x <= box.x + box.w && at.y >= box.y && at.y <= box.y + box.h;

/** How far a view moves, in the grid's own units, to have all of `box` clear of its edges; its start where it is larger. */
export function toShow(box: Box, view: Box, zoom: number, insets: Insets): Point {
	return {
		x: toClear(box.x, box.w, [view.x + insets.left / zoom, view.x + view.w - insets.right / zoom]),
		y: toClear(box.y, box.h, [view.y + insets.top / zoom, view.y + view.h - insets.bottom / zoom]),
	};
}

/** How far a view moves to have what begins at `from` and is `long` between its edges `low` and `high`. */
function toClear(from: number, long: number, [low, high]: readonly [low: number, high: number]): number {
	if (from + long > high) {
		return Math.min(from + long - high, from - low);
	}
	return from < low ? from - low : 0;
}

export const centreOf = (box: Box): Point => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 });

/** The box between two corners, whichever way they were dragged. */
export const between = (a: Point, b: Point): Box => ({
	x: Math.min(a.x, b.x),
	y: Math.min(a.y, b.y),
	w: Math.abs(a.x - b.x),
	h: Math.abs(a.y - b.y),
});

/** A line that shows two boxes stand aligned: at `at`, from `from` to `to` along the other axis. */
export interface Guide {
	readonly axis: "x" | "y";
	readonly at: number;
	readonly from: number;
	readonly to: number;
}

type Axis = "x" | "y";
/** Of a box, by an axis: where it begins and how long it is along it, then the same across it. */
const SPANS = { x: ["x", "w", "y", "h"], y: ["y", "h", "x", "w"] } as const;

/** Where a box can align along `axis`: its edges and its middle. */
function linesOf(box: Box, axis: Axis): readonly number[] {
	const [start, long] = SPANS[axis];
	return [box[start], box[start] + box[long] / 2, box[start] + box[long]];
}

/** The line of one of `others` nearest to one of `box`'s, no further off than `reach`; the first of several. */
function nearestLine(box: Box, others: readonly Box[], axis: Axis, reach: number) {
	const mine = linesOf(box, axis);
	let best: { readonly by: number; readonly at: number; readonly other: Box } | undefined;
	for (const other of others) {
		for (const at of linesOf(other, axis)) {
			for (const line of mine) {
				const by = at - line;
				if (Math.abs(by) <= reach && Math.abs(by) < Math.abs(best?.by ?? Number.POSITIVE_INFINITY)) {
					best = { by, at, other };
				}
			}
		}
	}
	return best;
}

/**
 * How far a move of `box` goes on to align it: with an edge or the middle of one of `others` nearer than `reach`, else
 * with the grid. And the guides to show for what it aligned with.
 */
export function snapped(
	box: Box,
	others: readonly Box[],
	grid: number,
	reach: number,
): { readonly dx: number; readonly dy: number; readonly guides: readonly Guide[] } {
	const guides: Guide[] = [];
	const along = (axis: Axis): number => {
		const [start, , cross, wide] = SPANS[axis];
		const near = nearestLine(box, others, axis, reach);
		if (near === undefined) {
			return Math.round(box[start] / grid) * grid - box[start];
		}
		const { at, by, other } = near;
		guides.push({
			axis,
			at,
			from: Math.min(box[cross], other[cross]),
			to: Math.max(box[cross] + box[wide], other[cross] + other[wide]),
		});
		return by;
	};
	const [dx, dy] = [along("x"), along("y")];
	return { dx, dy, guides };
}

/** How tall `boxes` are, one above the other with `gap` between them. */
export const tallOf = (boxes: readonly Box[], gap: number) => boxes.reduce((sum, { h }) => sum + h + gap, -gap);

interface Join {
	readonly a: string;
	readonly b: string;
}
type Near = ReadonlyMap<string, readonly Placed[]>;

/** What each of `boxes` is linked to. */
function neighbours(boxes: readonly Placed[], links: readonly Join[]): Near {
	const byId = new Map(boxes.map((box) => [box.id, box]));
	const near = new Map<string, Placed[]>(boxes.map(({ id }) => [id, []]));
	for (const { a, b } of links) {
		const [one, other] = [byId.get(a), byId.get(b)];
		if (one !== undefined && other !== undefined) {
			near.get(a)?.push(other);
			near.get(b)?.push(one);
		}
	}
	return near;
}

/** All that hangs together with `first`, in columns by how many links away each is; it is taken out of `left`. */
function columnsFrom(first: Placed, near: Near, left: Set<string>): readonly (readonly Placed[])[] {
	const columns: Placed[][] = [];
	left.delete(first.id);
	for (let column = [first]; column.length > 0; ) {
		columns.push(column);
		column = column.flatMap(({ id }) => near.get(id) ?? []).filter(({ id }) => left.delete(id));
	}
	return columns;
}

type Gap = Point;

/** Puts `columns` side by side from `from` on, each centred on the tallest. How tall that is. */
function putColumns(columns: readonly (readonly Placed[])[], from: Point, gap: Gap, at: Map<string, Point>): number {
	const tallest = Math.max(...columns.map((column) => tallOf(column, gap.y)));
	let { x } = from;
	for (const column of columns) {
		let y = from.y + (tallest - tallOf(column, gap.y)) / 2;
		// In the order they stood, so a tidy keeps what was above what.
		for (const { id, h } of column.toSorted((a, b) => a.y - b.y)) {
			at.set(id, { x, y });
			y += h + gap.y;
		}
		x += Math.max(...column.map(({ w }) => w)) + gap.x;
	}
	return tallest;
}

/** Puts `boxes` in rows from the corner of `area` on, each no wider than it is. */
function putRows(
	boxes: readonly Placed[],
	area: Point & { readonly w: number },
	gap: number,
	at: Map<string, Point>,
): void {
	let { y } = area;
	let [along, tallest] = [0, 0];
	for (const { id, w, h } of boxes) {
		if (along > 0 && along + w > area.w) {
			along = 0;
			y += tallest + gap;
			tallest = 0;
		}
		at.set(id, { x: area.x + along, y });
		along += w + gap;
		tallest = Math.max(tallest, h);
	}
}

/** What one of `roots` counts for among the most linked: more than any number of links. */
const ROOT = 1000;
/** How wide a row of what no link joins may at least get. */
const ROW = 1600;

/**
 * Where a tidy layout puts `boxes`: columns by how far along the links each stands from the first (the most linked, or
 * those of `roots`), each column centred on the others. What no link joins goes below, in rows.
 */
export function tidied(
	boxes: readonly Placed[],
	links: readonly Join[],
	roots: ReadonlySet<string>,
	gap: Gap = { x: 140, y: 60 },
): Map<string, Point> {
	const at = new Map<string, Point>();
	const origin = boundsOf(boxes);
	if (origin === undefined) {
		return at;
	}
	const near = neighbours(boxes, links);
	const linksOf = ({ id }: Placed) => near.get(id)?.length ?? 0;
	const rank = (box: Placed) => (roots.has(box.id) ? ROOT : 0) + linksOf(box);
	const left = new Set(boxes.filter((box) => linksOf(box) > 0).map(({ id }) => id));
	let top = origin.y;
	while (left.size > 0) {
		const first = sure(
			highest(
				boxes.filter(({ id }) => left.has(id)),
				rank,
			),
		);
		top += putColumns(columnsFrom(first, near, left), { x: origin.x, y: top }, gap, at) + gap.y * 2;
	}
	const loose = boxes.filter(({ id }) => !at.has(id));
	putRows(loose, { x: origin.x, y: top, w: Math.max(origin.w, ROW) }, gap.y, at);
	return new Map([...at].map(([id, point]) => [id, onCrossing(point)]));
}

export const OPPOSITE: Readonly<Record<Side, Side>> = { left: "right", right: "left", top: "bottom", bottom: "top" };

/** The middle of a box's side, where an uplink leaves it. */
export function portOf(box: Box, side: Side): Point {
	const { x, y } = centreOf(box);
	switch (side) {
		case "left":
			return { x: box.x, y };
		case "right":
			return { x: box.x + box.w, y };
		case "top":
			return { x, y: box.y };
		case "bottom":
			return { x, y: box.y + box.h };
	}
}

/** The side of `box` nearest to `from`. */
export const nearestSide = (box: Box, from: Point): Side =>
	sure(
		highest(["left", "right", "top", "bottom"] as const, (side) => {
			const { x, y } = portOf(box, side);
			return -Math.hypot(x - from.x, y - from.y);
		}),
	);
