// Where one writes in the tool: large and in the middle. Once it is sent it goes to the foot, and what was written to its
// place in the thread.

import { BEATS } from "../beats.ts";
import { held, inOut, mix, part } from "../easing.ts";
import { LINE, type Message, RIGHT } from "./message.ts";
import {
	BESIDE,
	BUBBLE,
	box,
	COLUMN,
	DIM,
	dot,
	FOOT,
	font,
	HEAD,
	INK,
	LIST,
	path,
	pen,
	plus,
	shade,
	WHITE,
	widthOf,
} from "./pen.ts";
import { PROMPT, TWIST } from "./words.ts";

interface Field {
	readonly x: number;
	readonly y: number;
	readonly w: number;
	readonly h: number;
}
/** Where it is before there is anything, and at the foot. */
const LARGE: Field = { x: 390 + BESIDE, y: 312, w: 1140, h: 392 };
const SMALL: Field = { x: COLUMN.x + 36 + BESIDE, y: FOOT + 18, w: COLUMN.w - 72, h: 84 };
/** What is written so far, in lines. */
function writtenAt(t: number): readonly string[] {
	const first = PROMPT.slice(0, Math.round(PROMPT.length * part(t, ...BEATS.typing)));
	const then = TWIST.slice(0, Math.round(TWIST.length * part(t, ...BEATS.twist)));
	return `${first}${then}`.split("\n");
}
const isEmpty = (lines: readonly string[]) => lines.join("") === "";
const isTyping = (t: number) =>
	(t > BEATS.typing[0] && t < BEATS.typing[1]) || (t > BEATS.twist[0] && t < BEATS.twist[1]);

/** `k` of its way to the foot; `there`: how much of it is there. */
function drawBox({ x, y, w, h }: Field, k: number, there: number): void {
	pen.globalAlpha = there;
	if (k > 0.9) {
		// Nothing is seen below it.
		pen.fillStyle = WHITE;
		pen.fillRect(LIST, FOOT, 1920 - LIST, 1080 - FOOT);
	}
	pen.save();
	shade(`rgb(30 40 60 / ${11 * (1 - k)}%)`, 70, 22);
	pen.fillStyle = k < 0.5 ? "#ffffff" : "#eef0f2";
	box(x, y, w, h, mix(36, 42, k));
	pen.restore();
	pen.globalAlpha = there * (1 - k);
	pen.strokeStyle = "#d6dadf";
	pen.lineWidth = 2;
	pen.beginPath();
	pen.roundRect(x, y, w, h, 36);
	pen.stroke();
	pen.globalAlpha = there * k;
	pen.fillStyle = "#eef0f2";
	box(x, y, w, h, 42);
}
/** What sends it: a circle with an arrow up, dark as soon as there is something to send. */
function drawSend(x: number, y: number, radius: number, ready: boolean): void {
	dot(x, y, radius, "#cfd3d9");
	if (ready) {
		dot(x, y, radius, INK);
	}
	const k = radius / 27;
	const top = y - 11 * k;
	const arrow = [
		[
			[x, y + 12 * k],
			[x, top],
		],
		[
			[x - 10 * k, y - k],
			[x, top],
			[x + 10 * k, y - k],
		],
	] as const;
	for (const line of arrow) {
		path(line, WHITE, 4 * k);
	}
}
/** What was written: on its way it is `message`. */
function drawWritten(lines: readonly string[], message: Message, k: number, there: number, t: number): void {
	const from = { x: LARGE.x + 50, y: LARGE.y + 92 };
	const to = { x: RIGHT - message.wide - 26 + BESIDE, y: HEAD + 73 };
	pen.globalAlpha = there * part(k, 0.35, 1);
	pen.fillStyle = BUBBLE;
	box(
		mix(from.x - 30, to.x - 26, k),
		mix(from.y - 66, to.y - 49, k),
		mix(900, message.wide + 52, k),
		mix(250, message.high - 26, k),
		27,
	);
	pen.globalAlpha = there;
	const [x, y] = [mix(from.x, to.x, k), mix(from.y, to.y, k)];
	const [size, line] = [mix(53, 31, k), mix(74, LINE, k)];
	font(500, size);
	if (isEmpty(lines)) {
		pen.fillStyle = "#a9afb8";
		pen.fillText("Ask for anything", x + 14, y);
	}
	pen.fillStyle = INK;
	for (const [n, words] of lines.entries()) {
		pen.fillText(words, x, y + n * line);
	}
	// Where one writes on: it blinks, but not while one does.
	if (t < BEATS.send && (isTyping(held(t)) || t % 0.5 < 0.27)) {
		const last = lines.length - 1;
		pen.fillRect(x + widthOf(lines[last] ?? "") + 5, y + last * line - size * 0.82, 3.6, size * 1.08);
	}
	pen.globalAlpha = 1;
}
/** `prompt`: what is written there, as a message; `there`: how much of the tool there is. */
export function drawField(prompt: Message, t: number, there: number): void {
	const k = inOut(part(t, BEATS.send, BEATS.send + 0.46));
	const at = {
		x: mix(LARGE.x, SMALL.x, k),
		y: mix(LARGE.y, SMALL.y, k),
		w: mix(LARGE.w, SMALL.w, k),
		h: mix(LARGE.h, SMALL.h, k),
	};
	const [right, foot] = [at.x + at.w, at.y + at.h];
	drawBox(at, k, there);
	const lines = writtenAt(held(t));
	pen.globalAlpha = there;
	drawSend(mix(right - 66, right - 44, k), mix(foot - 62, at.y + at.h / 2, k), mix(32, 27, k), !isEmpty(lines));
	pen.globalAlpha = there * (1 - k);
	plus(at.x + 62, foot - 62, 14, DIM, 3.6);
	pen.globalAlpha = there * k;
	font(500, 29);
	pen.fillStyle = "#9aa0a8";
	pen.fillText("Message", at.x + 36, at.y + 52);
	if (k < 1) {
		drawWritten(lines, prompt, k, there, t);
	}
}
