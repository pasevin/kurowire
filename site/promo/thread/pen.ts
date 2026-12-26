// What the tool with the threads is drawn with: its pen, its colours, its letters and shapes, and where its parts are.

import type { Pair } from "../easing.ts";
import { find } from "../page.ts";
import { circle, penOn, SHARP, trace } from "../pen.ts";

export const canvas = find<HTMLCanvasElement>("#thread");
export const pen = penOn(canvas);

export const [INK, DIM, FAINT, WHITE] = ["#26282c", "#8a9099", "#dcdfe4", "#fbfbfc"] as const;
/** What the person says stands on this. */
export const BUBBLE = "#e3e5e9";

/** The list on the left, and how far right of the middle the column stands because of it. */
export const LIST = 440;
export const BESIDE = LIST / 2;
/** The column: where it stands, how wide, and the middle of it, where the thread will be. */
export const COLUMN = { x: 490, w: 940 } as const;
export const MIDDLE = COLUMN.x + COLUMN.w / 2;
/** Between these heights the thread scrolls: below the bar with its name, and above the field one writes in. */
export const [HEAD, FOOT] = [92, 918];

export function font(weight: number, size: number): void {
	pen.font = `${weight} ${size}px 'Mona Sans', sans-serif`;
}
export const widthOf = (words: string) => pen.measureText(words).width;
/** A box with round corners. */
export function box(x: number, y: number, w: number, h: number, round: number): void {
	pen.beginPath();
	pen.roundRect(x, y, w, h, Math.min(round, w / 2, h / 2));
	pen.fill();
}
export function dot(x: number, y: number, radius: number, colour: string): void {
	pen.fillStyle = colour;
	circle(pen, x, y, radius);
	pen.fill();
}
/** A line of an icon. */
export function path(points: readonly Pair[], colour: string, width: number): void {
	pen.strokeStyle = colour;
	pen.lineWidth = width;
	pen.lineCap = "round";
	pen.lineJoin = "round";
	trace(
		pen,
		points.map(([x, y]) => ({ x, y })),
	);
	pen.stroke();
}
/** To add something: a plus around `x`, `y`. */
export function plus(x: number, y: number, size: number, colour: string, width: number): void {
	const lines = [
		[
			[x - size, y],
			[x + size, y],
		],
		[
			[x, y - size],
			[x, y + size],
		],
	] as const;
	for (const line of lines) {
		path(line, colour, width);
	}
}
/** What is drawn next throws a shadow. */
export function shade(colour: string, blur: number, down: number): void {
	pen.shadowColor = colour;
	pen.shadowBlur = blur * SHARP;
	pen.shadowOffsetY = down * SHARP;
}
