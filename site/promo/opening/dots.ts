// The dots of the opening. They are the same all along: each is a test, then a part of what goes out, then a seat of the
// hall.

import { BEATS } from "../beats.ts";
import { clamp, dice, part, soft } from "../easing.ts";
import { COLUMNS, LINES, SEATS } from "../hall.ts";
import { circle, type Pen } from "../pen.ts";

const { opening } = BEATS;
const CELL = 1920 / COLUMNS;
/** The one test that fails first: where the words leave room for it. */
export const STUBBORN = 7 * COLUMNS + 53;

/** Beneath the words they are faint. */
function shadeAt(x: number, y: number): number {
	const inside = Math.min(part(x, 20, 130), 1 - part(x, 1500, 1760), part(y, 170, 290), 1 - part(y, 800, 900));
	return 1 - 0.86 * soft(clamp(inside));
}
export interface Dot {
	readonly x: number;
	readonly y: number;
	/** When its test has run: a wave goes over all of them, and none is quite on time. */
	readonly runs: number;
	/** How bright it is once that has passed, and how much of it there is beneath the words. */
	readonly settled: number;
	readonly shade: number;
	/** Where it rides in the swarm that goes out: how far behind its head, and how far beside the road. */
	readonly back: number;
	readonly off: number;
}
export const DOTS: readonly Dot[] = Array.from({ length: SEATS }, (_, n) => {
	const [column, line] = [n % COLUMNS, Math.floor(n / COLUMNS)];
	const [x, y] = [(column + 0.5) * CELL, (line + 0.5) * CELL];
	const wave = (column / COLUMNS) * 0.74 + (line / LINES) * 0.26;
	return {
		x,
		y,
		runs: n === STUBBORN ? opening.fails : opening.tests - 0.07 + 1.27 * (wave * 0.86 + 0.14 * dice(n)),
		settled: 0.42 + 0.4 * dice(n + 20_000),
		shade: shadeAt(x, y),
		back: dice(n + 5000) ** 1.7,
		off: (dice(n + 9000) + dice(n + 12_000) + dice(n + 15_000)) / 1.5 - 1,
	};
});

/** How a dot is drawn. */
export interface Look {
	readonly size: number;
	readonly colour: string;
	readonly alpha: number;
}
export function drawDot(pen: Pen, x: number, y: number, { size, colour, alpha }: Look): void {
	if (alpha > 0.01) {
		pen.globalAlpha = alpha;
		pen.fillStyle = colour;
		circle(pen, x, y, size);
		pen.fill();
	}
}
/** A ring around it, as it is looked at or as something gets there. */
export function drawRing(pen: Pen, x: number, y: number, { size, colour, alpha }: Look, wide: number): void {
	pen.globalAlpha = alpha;
	pen.strokeStyle = colour;
	pen.lineWidth = wide;
	circle(pen, x, y, size);
	pen.stroke();
}
