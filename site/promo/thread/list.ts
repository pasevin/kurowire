// The list on the left of the tool: the project, and its threads. Each new one pushes the others down.

import { BEATS } from "../beats.ts";
import { out, part, soft } from "../easing.ts";
import { box, DIM, dot, FAINT, font, INK, LIST, path, pen, plus, widthOf } from "./pen.ts";
import { newestAt, openAt, PROJECT, THREADS, UNNAMED } from "./words.ts";

/** Where the first of them is, and how far apart they are. */
const [TOP, ROW] = [292, 60];

/** `words`, or as many of them as fit. */
function short(words: string, wide: number): string {
	if (widthOf(words) <= wide) {
		return words;
	}
	let fits = words;
	while (widthOf(`${fits}…`) > wide) {
		fits = fits.slice(0, -1);
	}
	return `${fits.trimEnd()}…`;
}
/** To start a new one: pressed again and again. */
function drawNew(t: number): void {
	const pressed = Math.max(0, ...BEATS.threads.map((when) => (t >= when ? 1 - part(t, when, when + 0.16) : 0)));
	pen.globalAlpha = 0.55 + 0.45 * pressed;
	pen.fillStyle = pressed > 0 ? "#cfd4db" : "#e1e4e8";
	box(20, 100, LIST - 42, 64, 14);
	pen.globalAlpha = 1;
	plus(61, 132, 11, INK, 3.4);
	font(650, 28);
	pen.fillStyle = INK;
	pen.fillText(UNNAMED, 92, 142);
}
/** The project they are all in: its folder, and its name. */
function drawProject(): void {
	path(
		[
			[49, 219],
			[49, 238],
			[73, 238],
			[73, 223],
			[61, 223],
			[57, 218],
			[49, 218],
		],
		DIM,
		2.8,
	);
	font(600, 25);
	pen.fillStyle = DIM;
	pen.fillText(PROJECT, 90, 238);
}
/** Something is going on in a thread, and nobody has to look; or there is something nobody has looked at. */
function drawState(n: number, y: number, t: number): void {
	const open = n === openAt(t);
	const x = LIST - 56;
	if (open ? t > BEATS.send : (n * 5) % 4 === 0) {
		const turn = t * 7 + n;
		pen.strokeStyle = open ? "#7d838d" : "#a9aeb7";
		pen.lineWidth = 3;
		pen.lineCap = "round";
		pen.beginPath();
		pen.arc(x, y - 9, 9, turn, turn + 4.4);
		pen.stroke();
	} else if (!open) {
		dot(x, y - 9, 6.5, "#3f7df6");
	}
}
/** A thread, `there` of it. */
function drawName(n: number, name: string, there: number, t: number): void {
	// Those that came after it push it down.
	const y = TOP + ROW * THREADS.slice(n + 1).reduce((sum, { comes }) => sum + out(part(t, comes, comes + 0.16)), 0);
	if (y > 1110) {
		return;
	}
	const open = n === openAt(t);
	pen.globalAlpha = there;
	if (open) {
		pen.fillStyle = "#d9dde2";
		box(20, y - 36, LIST - 42, 54, 13);
	}
	font(open ? 600 : 500, 27);
	pen.fillStyle = open ? INK : "#5a606a";
	pen.fillText(short(name, 292), 48, y);
	drawState(n, y, t);
	pen.globalAlpha = 1;
}
/** `there` of it: as one steps back it goes off to its side. */
export function drawList(t: number, there: number): void {
	pen.save();
	pen.translate(-LIST * 1.2 * (1 - soft(there)), 0);
	pen.globalAlpha = there;
	pen.fillStyle = "#eceef1";
	pen.fillRect(-60, 0, LIST + 60, 1080);
	pen.fillStyle = FAINT;
	pen.fillRect(LIST - 2, 0, 2, 1080);
	for (const n of [0, 1, 2]) {
		dot(48 + n * 34, 48, 9.5, "#c8ccd3");
	}
	drawNew(t);
	drawProject();
	// The first is there from the start, but has no name until something is asked in it.
	const newest = newestAt(t);
	for (const [n, { name, comes }] of THREADS.slice(0, Math.max(1, newest + 1)).entries()) {
		drawName(n, newest < 0 ? UNNAMED : name, n === 0 ? 1 : out(part(t, comes, comes + 0.16)), t);
	}
	pen.restore();
}
