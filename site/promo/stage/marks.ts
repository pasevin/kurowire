// What is drawn on the ground, below the cards: lines, dots, and rings that run out over it.

import { sure } from "../../../sure.ts";
import { CYAN } from "../colours.ts";
import { clamp, mix, out, part, spring } from "../easing.ts";
import { circle, trace } from "../pen.ts";
import { type Seen, seen } from "./camera.ts";
import { air, under as pen } from "./canvas.ts";
import { type Line, pointOn } from "./line.ts";

/** A dashed line: how long each dash of it is, and each gap, and how far they have moved along it. */
interface Dash {
	readonly on: number;
	readonly off: number;
	readonly at: number;
}
const isOnDash = (dash: Dash | undefined, along: number) => {
	if (dash === undefined) {
		return true;
	}
	const whole = dash.on + dash.off;
	return (((along - dash.at) % whole) + whole) % whole < dash.on;
};
/** Behind the camera, or so far beside the picture that nothing of it reaches in. */
const isAway = ({ x, y, k }: Seen) => k <= 0 || Math.abs(x - 960) > 3400 || Math.abs(y - 540) > 2600;
/** A piece of a line. All along it is as thick and as faint as the line is where it begins: so near is that. */
interface Piece {
	readonly k: number;
	readonly points: Seen[];
}
/** What is in the picture of `of` from `a` to `b`, in pieces: a new one, as soon as it is nearer or further by some. */
function piecesOf(of: Line, a: number, b: number, dash?: Dash): readonly Piece[] {
	const pieces: Piece[] = [];
	const last = of.xs.length - 1;
	const [first, final] = [a * last, b * last];
	let piece: Piece | undefined;
	let before: Seen | undefined;
	for (let n = Math.floor(first); n <= Math.ceil(final); n++) {
		const k = clamp(n, first, final) / last;
		const { x, y } = pointOn(of, k);
		const on = seen(x, y);
		if (isAway(on) || !isOnDash(dash, k * of.long)) {
			piece = undefined;
		} else {
			if (piece === undefined || Math.abs(on.k / piece.k - 1) > 0.06) {
				piece = { k: on.k, points: [before ?? on] };
				pieces.push(piece);
			}
			piece.points.push(on);
		}
		before = on.k > 0 ? on : undefined;
	}
	return pieces;
}
/** Draws `of` from `a` to `b` (parts of its length), `width` thick on the grid. */
export function stroke(of: Line, colour: string, width: number, alpha: number, a = 0, b = 1, dash?: Dash): void {
	if (alpha <= 0.004 || b <= a) {
		return;
	}
	pen.strokeStyle = colour;
	pen.lineCap = "butt";
	pen.lineJoin = "round";
	for (const { k, points } of piecesOf(of, a, b, dash)) {
		trace(pen, points);
		pen.lineWidth = Math.max(0.9, width * k);
		pen.globalAlpha = alpha * air(k);
		pen.stroke();
	}
}

export interface Uplink {
	readonly of: Line;
	/** How much of it is there yet, 0 to 1. */
	readonly drawn?: number;
	/** How much work is on it, 0 to 1, in which colour, and whether that comes back along it. */
	readonly live: number;
	readonly colour?: string;
	readonly back?: boolean;
	/** How much of it can be seen, where there is less light. */
	readonly light?: number;
}
/** An uplink: idle, or with work on it, which runs along it as in the app. */
export function uplink(t: number, { of, drawn = 1, live, colour = CYAN, back = false, light = 1 }: Uplink): void {
	stroke(of, "#2a5a76", 2.8, light, 0, drawn);
	if (live <= 0) {
		return;
	}
	stroke(of, colour, 16, 0.24 * live, 0, drawn);
	stroke(of, colour, 3.6, live, 0, drawn, { on: 30, off: 24, at: (back ? -1 : 1) * t * 150 });
}

/** A circle on the ground, to be filled or drawn, and where it is; nothing where it isn't in the picture. */
function circleAt(x: number, y: number, radius: number): Seen | undefined {
	const on = seen(x, y);
	if (on.k <= 0 || on.x < -80 || on.x > 2000 || on.y < -80 || on.y > 1160) {
		return undefined;
	}
	circle(pen, on.x, on.y, Math.max(0.8, radius * on.k));
	return on;
}
/** A dot: near enough, one sees that it is a ring. */
export function dot(x: number, y: number, radius: number, colour: string): void {
	const on = circleAt(x, y, radius);
	if (on === undefined) {
		return;
	}
	pen.globalAlpha = air(on.k);
	pen.fillStyle = colour;
	pen.fill();
	if (radius * on.k > 3) {
		circle(pen, on.x, on.y, radius * on.k * 0.44);
		pen.fillStyle = "#05070b";
		pen.fill();
	}
}
/** What runs out from a dot, `wide` its line. */
export function halo(x: number, y: number, radius: number, colour: string, alpha: number, wide: number): void {
	const on = circleAt(x, y, radius);
	if (on === undefined) {
		return;
	}
	pen.globalAlpha = alpha * air(on.k);
	pen.strokeStyle = colour;
	pen.lineWidth = Math.max(0.7, wide * on.k);
	pen.stroke();
}
/** A commit on its branch, from `at` on. */
export function commit(x: number, y: number, t: number, at: number, colour: string, size = 11): void {
	if (t < at) {
		return;
	}
	const k = part(t, at, at + 0.6);
	if (k < 1) {
		halo(x, y, size + 46 * out(k), colour, 0.8 * (1 - k), 4 * (1 - k) + 0.5);
	}
	dot(x, y, size * mix(0.2, 1, spring(part(t, at, at + 0.4))), colour);
}
/** A ring that runs out over the ground from `x`, `y`, up to `size`. */
export function ring(x: number, y: number, t: number, at: number, colour: string, size: number, much = 0.9): void {
	const k = part(t, at, at + 0.7);
	if (t < at || k >= 1) {
		return;
	}
	const radius = size * out(k);
	const points = Array.from({ length: 65 }, (_, n) => {
		const turn = (n / 64) * Math.PI * 2;
		return seen(x + Math.cos(turn) * radius, y + Math.sin(turn) * radius);
	});
	if (points.some((on) => on.k <= 0)) {
		return;
	}
	trace(pen, points);
	pen.strokeStyle = colour;
	pen.globalAlpha = much * (1 - k) ** 1.6;
	pen.lineWidth = Math.max(1, 13 * (1 - k) * sure(points.at(-1)).k);
	pen.stroke();
}
