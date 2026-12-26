// A chat, as long as one likes: what is said in it, and how it looks from anywhere between up close, where one reads it,
// and so far away that it is a string.

import { sure } from "../../../sure.ts";
import { BEATS } from "../beats.ts";
import { dice, inOut, mix, out, type Pair, part } from "../easing.ts";
import { drawFar, drawMessage, lay, type Message } from "./message.ts";
import { COLUMN, MIDDLE, pen, WHITE } from "./pen.ts";
import { ASKS, ROWS } from "./words.ts";

/** As many messages as it takes until it is one line from the top of the picture to its foot. */
const MANY = 9000;
/** How many there are when it comes to a halt: what is asked comes after them, and then it goes on and on. */
export const HALT = 420;
export interface Chat {
	readonly say: (n: number) => Message;
	/** How far down each message begins. */
	readonly tops: Float64Array;
}
function chatOf(say: (n: number) => Message): Chat {
	const tops = new Float64Array(MANY + 1);
	for (let n = 0; n < MANY; n++) {
		tops[n + 1] = sure(tops[n]) + say(n).high;
	}
	return { say, tops };
}
/** How far down message `n` begins; or a part of the way from one to the next. */
export function topOf({ tops }: Chat, n: number): number {
	const whole = Math.min(MANY - 1, Math.floor(n));
	return mix(sure(tops[whole]), sure(tops[whole + 1]), Math.min(1, n - whole));
}

/** The other chats, left and right of it. */
const OTHERS = [-4, -3, -2, -1, 1, 2, 3, 4] as const;
/** The thread, and those beside it. `k`: in which place from it, below 0 on its left. */
export interface Chats {
	readonly own: Chat;
	readonly others: readonly (Chat & { readonly k: number })[];
}
/** The letters have to be there: all that is said is measured. */
export function layChats(): Chats {
	const said = ROWS.map(lay);
	const asked = ASKS.map(lay);
	// What is said is said again and again: nobody can read it any more, and that is the point.
	const again = said.slice(4);
	const repeat = (n: number) => sure(again[n % again.length]);
	const own = chatOf((n) => said[n] ?? asked[n - HALT] ?? repeat(n * 7));
	const others = OTHERS.map((k) => ({
		k,
		// The same kind of thing, in another order: none comes twice before all have.
		...chatOf((n) => repeat(n * (k % 2 === 0 ? 7 : 8) + k * 4 + 60 + Math.floor(n / again.length) * 4)),
	}));
	return { own, others };
}

/** When the prompt is a message, and what follows it. */
const SLOW = [BEATS.send + 0.3, ...BEATS.rows];
/** How many messages there are at `t`, with a part of one while it comes. */
export function countAt(t: number): number {
	const comes = (when: number) => out(part(t, when, when + 0.13));
	const last = sure(BEATS.rows.at(-1));
	if (t < last) {
		const n = SLOW.findLastIndex((when) => t >= when);
		return n < 0 ? 0 : n + 1 + comes(sure(SLOW[n]));
	}
	// The last ones come so fast that they are a blur; then it stands still.
	if (t < BEATS.notice) {
		return mix(SLOW.length, HALT, inOut(part(t, last, BEATS.notice)));
	}
	const asked = BEATS.asks.findLastIndex((when) => t >= when);
	return asked < 0 ? HALT : HALT + asked + comes(sure(BEATS.asks[asked]));
}

/** How small a chat gets: four dots wide. Smaller than that it is a string. */
export const LEAST = 0.0052;
export const widthAt = (z: number) => Math.max(5, COLUMN.w * z);
/** How much of a string it is, 0 to 1. */
export const stringAt = (z: number) => part(z, 0.05, LEAST);
/** The white it is written on; there is less and less of it as it becomes a string. */
export function drawPaper(z: number): void {
	const white = 1 - stringAt(z);
	if (white > 0) {
		pen.globalAlpha = white;
		pen.fillStyle = WHITE;
		pen.fillRect(MIDDLE - widthAt(z) / 2, -10, widthAt(z), 1100);
		pen.globalAlpha = 1;
	}
}

/** How one looks at a chat: from how far away (1: up close), and how far it is scrolled. */
export interface Sight {
	readonly z: number;
	readonly down: number;
	/** What ends above this height isn't seen; and there are only so many of its messages yet. */
	readonly top?: number;
	readonly count?: number;
}
/** Which of its messages are in the picture, and at which height each begins there. */
export function inSight({ tops }: Chat, { z, down, top = 0, count = MANY }: Sight): readonly Pair[] {
	const heightOf = (n: number) => 540 + (sure(tops[n]) - down - 540) * z;
	const all: Pair[] = [];
	for (let n = 0; n < count && heightOf(n) < 1080; n++) {
		if (heightOf(n + 1) >= top) {
			all.push([n, heightOf(n)]);
		}
	}
	return all;
}
/** Almost a string: one only sees that something is said, by the one or by the other. */
function drawGrain(z: number, down: number): void {
	const much = 1 - part(z, 0.02, LEAST);
	if (much <= 0) {
		return;
	}
	const half = widthAt(z) / 2;
	pen.fillStyle = "#6c7178";
	for (let y = 0; y < 1080; y += 2) {
		const n = Math.floor((y - 540 + down) / z / 90);
		pen.globalAlpha = (0.35 + 0.3 * dice(n)) * much;
		pen.fillRect(dice(n + 900) < 0.42 ? MIDDLE : MIDDLE - half, y, half, 1.4);
	}
	pen.globalAlpha = 1;
}
/** Whether one still sees that there are messages in it. */
export const canBeSeen = (z: number) => z > 0.045;
export function drawChat(chat: Chat, sight: Sight): void {
	const { z, down } = sight;
	if (z > 0.28) {
		// Near enough to be read.
		pen.save();
		pen.translate(MIDDLE, 540);
		pen.scale(z, z);
		pen.translate(-MIDDLE, -540);
		for (const [n] of inSight(chat, sight)) {
			drawMessage(chat.say(n), topOf(chat, n) - down, 1);
		}
		pen.restore();
	} else if (canBeSeen(z)) {
		for (const [n, y] of inSight(chat, sight)) {
			drawFar(chat.say(n), y, z);
		}
	} else {
		drawGrain(z, down);
	}
}
