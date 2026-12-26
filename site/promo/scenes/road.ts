// The road from the end of `main` to the shop: what they made goes out along it, through two gates.

import { BEATS } from "../beats.ts";
import { GOLD, GREEN } from "../colours.ts";
import { along, type Pair, part } from "../easing.ts";
import { SHARP, trace } from "../pen.ts";
import { type Seen, seen } from "../stage/camera.ts";
import { over as pen } from "../stage/canvas.ts";
import { flashes, lights } from "../stage/lights.ts";
import { line } from "../stage/line.ts";
import { ring, stroke } from "../stage/marks.ts";
import { LAST, SHOP } from "../way.ts";

const { live } = BEATS;
/** From when on one is on the road, and when what goes out leaves. */
export const DOWN = BEATS.gates[0] - 1;
const LEAVES = BEATS.gates[0] - 0.55;
export const ROAD = line([
	[LAST, 0],
	[SHOP, 0],
]);
const GATES = [
	{ x: 25_050, at: BEATS.gates[0] },
	{ x: 28_250, at: BEATS.gates[1] },
];
/** Where on the road it is at each second. */
const GOES: readonly Pair[] = [[LEAVES, LAST], ...GATES.map(({ x, at }) => [at, x] as const), [live, SHOP]];
/** The same as a part of the road, 0 to 1. */
const outAt = (t: number) => (along(GOES, t) - LAST) / (SHOP - LAST);

export function putRoad(): void {
	for (const { x, at } of GATES) {
		flashes.push({ x, y: 0, at, colour: GREEN, size: 620 });
	}
	lights.push({
		of: ROAD,
		a: LEAVES,
		b: live,
		colour: "#7dffc8",
		size: 3.4,
		ease: (k) => outAt(LEAVES + k * (live - LEAVES)),
	});
	flashes.push({ x: SHOP, y: 0, at: live, colour: GOLD, size: 8000 });
}
export function drawRoad(t: number): void {
	if (t < DOWN) {
		return;
	}
	stroke(ROAD, "#24506a", 5, part(t, DOWN, DOWN + 0.3));
	const to = outAt(t);
	stroke(ROAD, "#dcecf7", 24, 0.12, 0, to);
	stroke(ROAD, "#e8f2f9", 8, 1, 0, to);
	for (const { x, at } of GATES) {
		ring(x, 0, t, at, GREEN, 900);
	}
	ring(SHOP - 100, 0, t, live, GOLD, 6000);
}

/** Frames of light over the road: each is lit as what goes out runs through it. */
interface Frame {
	readonly x: number;
	readonly at: number;
	/** How far to each side it reaches, how high it is, and how thick. */
	readonly half: number;
	readonly high: number;
	readonly wide: number;
}
const FRAMES: readonly Frame[] = Array.from({ length: 15 }, (_, n) => {
	const x = 23_770 + n * 640;
	const at = along(
		GOES.map(([when, where]) => [where, when] as const),
		x,
	);
	const gate = GATES.some((one) => one.x === x);
	return gate ? { x, at, half: 980, high: 1180, wide: 26 } : { x, at, half: 880, high: 1040, wide: 17 };
});
/** `there`: how much of all of them is. */
function drawFrame({ x, at, half, high, wide }: Frame, t: number, there: number): void {
	const top = seen(x, -half, high);
	const corners: readonly Seen[] = [seen(x, -half, 0), top, seen(x, half, high), seen(x, half, 0)];
	if (corners.some((corner) => corner.k <= 0)) {
		return;
	}
	trace(pen, corners);
	pen.lineJoin = "round";
	const draw = (colour: string, width: number, alpha: number, spread: number) => {
		pen.strokeStyle = colour;
		pen.shadowColor = colour;
		pen.lineWidth = Math.max(1, width * top.k);
		pen.globalAlpha = Math.min(1, alpha * there);
		pen.shadowBlur = Math.min(170, spread * top.k) * SHARP;
		pen.stroke();
	};
	if (t < at) {
		draw("#7482ff", 20, 0.32, 300);
		draw("#7482ff", wide, 0.6, 70);
		return;
	}
	const flash = 1 - part(t, at, at + 0.35);
	draw(GREEN, 20, 0.6 + 0.4 * flash, 300 + 260 * flash);
	draw(GREEN, wide, 0.95, 70);
	draw("#ffffff", 9, 0.4 + 0.6 * flash, 0);
}
export function drawFrames(t: number): void {
	if (t < DOWN || t > live + 0.6) {
		return;
	}
	const there = part(t, DOWN, DOWN + 0.5) * (1 - part(t, live, live + 0.3));
	for (const frame of FRAMES) {
		drawFrame(frame, t, there);
	}
	pen.shadowBlur = 0;
}
