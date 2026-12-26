// A line on the grid: right angles with round corners, as many points as it takes to look round.

import { sure } from "../../../sure.ts";
import { clamp, mix, type Pair } from "../easing.ts";
import type { Point } from "../pen.ts";

export interface Line {
	/** Its points, all as far from each other. */
	readonly xs: Float32Array;
	readonly ys: Float32Array;
	readonly long: number;
}
/** How finely a line is drawn, and how round its corners are. */
const [STEP, ROUND] = [9, 38];

/** From `one` towards `other`, as far as the corner between them is round. */
function towards([x, y]: Pair, [tx, ty]: Pair): string {
	const far = Math.hypot(tx - x, ty - y);
	const k = Math.min(ROUND, far / 2) / far;
	return `${mix(x, tx, k)} ${mix(y, ty, k)}`;
}
const pathThrough = (points: readonly Pair[]) =>
	points
		.map((point, n) => {
			const [before, after] = [points[n - 1], points[n + 1]];
			if (before === undefined || after === undefined) {
				return `${before === undefined ? "M" : "L"}${point.join(" ")}`;
			}
			return `L${towards(point, before)}Q${point.join(" ")} ${towards(point, after)}`;
		})
		.join("");
export function line(points: readonly Pair[]): Line {
	const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
	path.setAttribute("d", pathThrough(points));
	const long = path.getTotalLength();
	const count = Math.ceil(long / STEP) + 1;
	const [xs, ys] = [new Float32Array(count), new Float32Array(count)];
	for (let n = 0; n < count; n++) {
		const { x, y } = path.getPointAtLength((long * n) / (count - 1));
		xs[n] = x;
		ys[n] = y;
	}
	return { xs, ys, long };
}
/** Where on it one is after `k` of its length, 0 to 1. */
export function pointOn({ xs, ys }: Line, k: number): Point {
	const at = clamp(k) * (xs.length - 1);
	const n = Math.min(xs.length - 2, Math.floor(at));
	const rest = at - n;
	return { x: mix(sure(xs[n]), sure(xs[n + 1]), rest), y: mix(sure(ys[n]), sure(ys[n + 1]), rest) };
}
