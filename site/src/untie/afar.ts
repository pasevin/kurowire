// The chat from afar: a column of grey, as long as the picture and longer, among others like it. None knows of the one
// beside it.
import type { Box, Point } from "../../../geometry.ts";
import { sure } from "../../../sure.ts";
import { clamp, part, soft } from "../easing.ts";
import { block, font, WHITE } from "./pen.ts";
import { GAP, LINE, type Sheet, type View } from "./sheet.ts";

/** Where what one looks for was said: the one colour among the grey. */
export const FOUND = "#e0480b";

/** A message too small to be read, in its box: a bar where each of its `lines` is. */
export function bars(
	{ pen, size }: Sheet,
	z: number,
	{ x, y, w }: Box,
	lines: number,
	colour: string,
	thick = 1,
): void {
	const h = Math.max(1.6, size * 0.55 * z) * thick;
	for (let n = 0; n < lines; n++) {
		block(pen, { x: x + 15 * z, y: y + (size * 0.8 + n * size * LINE) * z, w: w - 30 * z, h }, 2, colour);
	}
}

/** The other chats left and right of this one; says where in them the answer is. */
export function others(sheet: Sheet, view: View): Point | undefined {
	const { pen, width, slim, wide } = sheet;
	const { away, z } = view;
	const [across, gap] = [wide * z, Math.max(7, 40 * z)];
	const there = part(away, 0.15, 0.75);
	pen.globalAlpha = there;
	let answer: Point | undefined;
	for (let side = 1; side <= Math.ceil((width / 2 + across) / (across + gap)); side++) {
		for (const way of [-1, 1]) {
			// They come in from where they were: beside it, out of sight.
			const x = width / 2 + way * side * (across + gap) + way * (1 - soft(there)) * across * 0.8;
			const n = side * 2 + (way > 0 ? 1 : 0);
			const knows = way === 1 && side === (slim ? 1 : 2);
			answer = another(sheet, z, x, n, knows) ?? answer;
		}
	}
	pen.globalAlpha = 1;
	return answer;
}

/** The `n`th of them, around `x`. The one that `knows` has the answer in it, not at its top; says where that is. */
function another(sheet: Sheet, z: number, x: number, n: number, knows: boolean): Point | undefined {
	const { pen, height, wide, size, column } = sheet;
	pen.fillStyle = WHITE;
	pen.fillRect(x - (wide * z) / 2, 0, wide * z, height);
	const ends = height * (0.5 + ((n * 37) % 50) / 100);
	let answer: Point | undefined;
	let y = -((n * 53) % 40);
	for (let at = n * 7; y < ends; at++) {
		const { row, lines, x: off, w, h } = sure(column[at % column.length]);
		const box = { x: x + off * z, y, w: w * z, h: h * z };
		if (knows && answer === undefined && y > height * 0.3) {
			answer = { x: box.x + box.w / 2, y: y + size * 0.8 * z };
			bars(sheet, z, box, lines.length, FOUND, 1.7);
		} else {
			bars(sheet, z, box, lines.length, row.me ? "#a9aeb6" : "#c9cdd3");
		}
		y += (h + size * GAP) * z;
	}
	return answer;
}

/** This one goes on above and below: that is the trouble with it. */
export function beyond({ pen, height, long, column }: Sheet, { away, z, middle, top }: View): void {
	const step = long * 0.036 * z;
	pen.globalAlpha = away * 0.8;
	for (const above of [true, false]) {
		for (let n = 0; n < 60; n++) {
			const { row, x, w } = sure(column[(n * 5) % column.length]);
			const y = above ? top - (n + 1) * step : top + long * z + n * step;
			if (y < -20 || y > height) {
				break;
			}
			block(pen, { x: middle + x * z, y, w: w * z, h: 11 * z }, 4, row.me ? "#c4c8ce" : "#d6d9de");
		}
	}
	pen.globalAlpha = 1;
}

/** Says what a bar at `x`, `y` was: `words` above it, in its colour. */
export function label(sheet: Sheet, words: string, { x, y }: Point, colour: string, much: number): void {
	if (much <= 0) {
		return;
	}
	const { pen, width, slim } = sheet;
	const [size, h, stem] = slim ? [12, 24, 9] : [15, 30, 13];
	pen.globalAlpha = much;
	font(pen, 700, size);
	const w = pen.measureText(words).width + size * 1.3;
	const left = clamp(x - w / 2, 6, width - w - 6);
	block(pen, { x: left, y: y - stem - h, w, h }, 4, colour);
	pen.fillRect(x - 1, y - stem - 1, 2, stem);
	pen.fillStyle = "#fff";
	pen.fillText(words, left + size * 0.65, y - stem - h / 2 + size * 0.36);
	pen.globalAlpha = 1;
}
