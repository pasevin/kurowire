import { sure } from "./sure.ts";
// The grid's camera, snapping and alignment, in grid units: pure.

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

/** The camera showing `boxes` in a view of `width` by `height`, never closer than `closest`. */
export function fitted(boxes: readonly Box[], width: number, height: number, insets: Insets, closest = 1): Camera {
	const bounds = boundsOf(boxes);
	const [w, h] = [width - insets.left - insets.right, height - insets.top - insets.bottom];
	if (bounds === undefined || w <= 0 || h <= 0) {
		return { x: -width / 2, y: -height / 3, zoom: 1 };
	}
	const zoom = clampZoom(Math.min(closest, w / bounds.w, h / bounds.h));
	return {
		x: bounds.x + bounds.w / 2 - (insets.left + w / 2) / zoom,
		y: bounds.y + bounds.h / 2 - (insets.top + h / 2) / zoom,
		zoom,
	};
}

export const overlapping = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export const inside = (box: Box, at: Point) =>
	at.x >= box.x && at.x <= box.x + box.w && at.y >= box.y && at.y <= box.y + box.h;

/** How far a view moves, in the grid's own units, to have all of `box` clear of its edges; its start where it is larger. */
export function toShow(box: Box, view: Box, zoom: number, insets: Insets): Point {
	const along = (from: number, long: number, start: number, room: number, before: number, after: number) => {
		const [low, high] = [start + before / zoom, start + room - after / zoom];
		if (from + long > high) {
			return Math.min(from + long - high, from - low);
		}
		return from < low ? from - low : 0;
	};
	return {
		x: along(box.x, box.w, view.x, view.w, insets.left, insets.right),
		y: along(box.y, box.h, view.y, view.h, insets.top, insets.bottom),
	};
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
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
	const along = (axis: "x" | "y"): number => {
		const [start, size, cross, crossSize] =
			axis === "x" ? (["x", "w", "y", "h"] as const) : (["y", "h", "x", "w"] as const);
		const mine = [box[start], box[start] + box[size] / 2, box[start] + box[size]];
		let best: { readonly by: number; readonly at: number; readonly other: Box } | undefined;
		for (const other of others) {
			for (const at of [other[start], other[start] + other[size] / 2, other[start] + other[size]]) {
				for (const line of mine) {
					const by = at - line;
					if (Math.abs(by) <= reach && (best === undefined || Math.abs(by) < Math.abs(best.by))) {
						best = { by, at, other };
					}
				}
			}
		}
		if (best === undefined) {
			return Math.round(box[start] / grid) * grid - box[start];
		}
		guides.push({
			axis,
			at: best.at,
			from: Math.min(box[cross], best.other[cross]),
			to: Math.max(box[cross] + box[crossSize], best.other[cross] + best.other[crossSize]),
		});
		return best.by;
	};
	const [dx, dy] = [along("x"), along("y")];
	return { dx, dy, guides };
}

/**
 * Where a tidy layout puts `boxes`: columns by how far along the links each stands from the first (the most linked, or
 * those of `roots`), each column centred on the others. What no link joins goes below, in rows.
 */

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
export function tidied(
	boxes: readonly Placed[],
	links: readonly { readonly a: string; readonly b: string }[],
	roots: ReadonlySet<string>,
	gap = { x: 140, y: 60 },
): Map<string, Point> {
	const at = new Map<string, Point>();
	if (boxes.length === 0) {
		return at;
	}
	const byId = new Map(boxes.map((box) => [box.id, box]));
	const near = new Map<string, string[]>(boxes.map((box) => [box.id, []]));
	for (const { a, b } of links) {
		if (!byId.has(a) || !byId.has(b)) {
			continue;
		}
		sure(near.get(a)).push(b);
		sure(near.get(b)).push(a);
	}
	const origin = sure(boundsOf(boxes));
	const left = new Set(boxes.filter((box) => sure(near.get(box.id)).length > 0).map((box) => box.id));
	let top = origin.y;
	while (left.size > 0) {
		const ids = [...left];
		const rank = (id: string) => (roots.has(id) ? 1000 : 0) + sure(near.get(id)).length;
		const first = ids.reduce((a, b) => (rank(b) > rank(a) ? b : a));
		const columns: string[][] = [];
		const queue: [string, number][] = [[first, 0]];
		left.delete(first);
		for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
			const [id, depth] = next;
			columns[depth] ??= [];
			columns[depth].push(id);
			for (const other of sure(near.get(id))) {
				if (left.delete(other)) {
					queue.push([other, depth + 1]);
				}
			}
		}
		const heights = columns.map(
			(column) => column.reduce((sum, id) => sum + sure(byId.get(id)).h, 0) + (column.length - 1) * gap.y,
		);
		const height = Math.max(...heights);
		let x = origin.x;
		columns.forEach((column, index) => {
			// In the order they stood, so a tidy keeps what was above what.
			column.sort((a, b) => sure(byId.get(a)).y - sure(byId.get(b)).y);
			let y = top + (height - sure(heights[index])) / 2;
			for (const id of column) {
				at.set(id, { x, y });
				y += sure(byId.get(id)).h + gap.y;
			}
			x += Math.max(...column.map((id) => sure(byId.get(id)).w)) + gap.x;
		});
		top += height + gap.y * 2;
	}
	let [x, row] = [origin.x, 0];
	const width = Math.max(origin.w, 1600);
	for (const box of boxes) {
		if (at.has(box.id)) {
			continue;
		}
		if (x > origin.x && x + box.w > origin.x + width) {
			x = origin.x;
			top += row + gap.y;
			row = 0;
		}
		at.set(box.id, { x, y: top });
		x += box.w + gap.y;
		row = Math.max(row, box.h);
	}
	return new Map(
		[...at].map(([id, point]) => [id, { x: Math.round(point.x / 20) * 20, y: Math.round(point.y / 20) * 20 }]),
	);
}
