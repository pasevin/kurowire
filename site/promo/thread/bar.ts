// What stands around the thread: the bar above it, with its name, and how far it is scrolled.

import { BEATS } from "../beats.ts";
import { part } from "../easing.ts";
import { box, dot, FAINT, FOOT, font, HEAD, INK, LIST, pen, WHITE } from "./pen.ts";
import { newestAt, openAt, THREADS, UNNAMED } from "./words.ts";

/** `there`: how much of it is. */
export function drawBar(t: number, there: number): void {
	pen.globalAlpha = there;
	pen.fillStyle = WHITE;
	pen.fillRect(LIST, 0, 1920 - LIST, HEAD);
	pen.fillStyle = FAINT;
	pen.fillRect(LIST, HEAD - 2, 1920 - LIST, 2);
	font(650, 29);
	pen.fillStyle = INK;
	const open = newestAt(t) < 0 ? undefined : THREADS[openAt(t)];
	pen.fillText(open?.name ?? UNNAMED, LIST + 48, 57);
	for (const n of [0, 1, 2]) {
		dot(1834 + n * 14, 47, 3.6, "#9aa0a8");
	}
	pen.globalAlpha = 1;
}
/** `high`: how high all of the thread is. The higher, the shorter; and all the more so as it runs away. */
export function drawScroll(t: number, high: number, there: number): void {
	const [, , comes, , runs] = BEATS.rows;
	if (t <= comes) {
		return;
	}
	const long = Math.max(20, 780 * (780 / (780 + high * (1 + 9 * part(t, runs, BEATS.notice)))));
	pen.globalAlpha = there * part(t, comes, comes + 0.3);
	pen.fillStyle = "#b9bec6";
	box(1898, FOOT - 6 - long, 9, long, 5);
}
