// How the picture is written and drawn: in the page's own letters, and in boxes with round corners.
import type { Box } from "../../../geometry.ts";

export type Pen = CanvasRenderingContext2D;
/** What a chat is written in, and on what. */
export const [INK, WHITE] = ["#26282c", "#fbfbfc"] as const;

export function font(pen: Pen, weight: number, size: number): void {
	pen.font = `${weight} ${size}px Saira, sans-serif`;
}

/** Writes as much of `words` as goes into `most`. */
export function letters(pen: Pen, words: string, x: number, y: number, most: number): void {
	let short = words;
	while (short.length > 3 && pen.measureText(short).width > most) {
		short = `${short.slice(0, -2).trimEnd()}…`;
	}
	pen.fillText(short, x, y);
}

/** Fills a box whose corners are round. Its outline stays the pen's path. */
export function block(pen: Pen, { x, y, w, h }: Box, radius: number, colour: string): void {
	pen.fillStyle = colour;
	pen.beginPath();
	pen.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, Math.min(radius, w / 2, h / 2)));
	pen.fill();
}

export function dot(pen: Pen, x: number, y: number, radius: number, colour: string): void {
	pen.fillStyle = colour;
	pen.beginPath();
	pen.arc(x, y, radius, 0, Math.PI * 2);
	pen.fill();
}
