// What is left of the strings that held the cloth, and the threads that are loose at its edge. `t`: the seconds since the
// middle string went.

import { BEATS } from "../beats.ts";
import { clamp, dice, mix, part } from "../easing.ts";
import { STRINGS, swing } from "../thread/strings.ts";
import { CYAN, ICE, type Light, type Strips } from "./strips.ts";
import { cutAt, endAt, foldAt, goneAt, HALVES, type Half, hangsAt, longAt, looseAt } from "./tear.ts";

/** Of how many pieces each is. */
const PIECES = 64;
/** Where, how long each trails, how it turns, and how thick it is. */
const LOOSE = Array.from({ length: 150 }, (_, n) => ({
	x: 12 + 1896 * ((n + 0.8 * dice(n + 11)) / 150),
	half: n % 2 === 0 ? HALVES[0] : HALVES[1],
	trails: 0.025 + 0.12 * dice(n + 31) ** 2.6,
	turn: dice(n + 51) * 6,
	wide: 0.55 + 0.5 * dice(n + 71),
}));
/** How many corners there are at most: of the strings twice, as each has its light. */
export const THREAD_CORNERS = (STRINGS.length * HALVES.length * 2 + LOOSE.length) * (PIECES + 1) * 2;

/** Along it lies where the edge was, moments ago. */
function addLoose(strips: Strips, { x, half, trails, turn, wide }: (typeof LOOSE)[number], t: number): void {
	const since = t - looseAt(x);
	if (since <= 0) {
		return;
	}
	const long = longAt(x, half);
	const there = 1 - part(since, 0.55, 0.95);
	strips.begin();
	for (let piece = 0; piece <= PIECES; piece += 2) {
		const k = piece / PIECES;
		const was = Math.max(0, since - trails * k * 1.25);
		const waves = 26 * k ** 1.4 * Math.sin(k * 4.2 + turn - since * 8) * part(since, 0, 0.2);
		strips.thread(
			x + foldAt(x, 1, long, mix(since, was, 0.7)) + waves,
			endAt(x, half, was + looseAt(x)),
			wide * (1 - 0.75 * k),
			ICE,
			(1 - k ** 3) * there,
		);
	}
}

type OneString = (typeof STRINGS)[number];
/** A place on a string; `over`: how far it is out over the dark, 0 to 1, where the cloth behind it is gone. */
interface Place {
	readonly x: number;
	readonly y: number;
	readonly wide: number;
	readonly there: number;
	readonly over: number;
}
/** Where half a string is, `k` of the way from the edge to its end. */
function placeOf({ x, k: n }: OneString, half: Half, k: number, t: number): Place {
	const since = t - looseAt(x);
	const y = mix(hangsAt(half), cutAt(x), k);
	if (since <= 0) {
		return { x: x + swing(t + BEATS.snap, y, n), y, wide: 2.5, there: 1, over: 0 };
	}
	// It goes with the cloth; its last piece whips on its own.
	const long = longAt(x, half);
	const own = dice(n + (half === "upper" ? 60 : 73));
	const whips = 58 * part(since, 0, 0.09) * Math.sin(k * 11 - since * 34 + own * 6) * k ** 9 * Math.exp(-since * 1.6);
	const hangs = 90 * own * k ** 6 * part(since, 0, 0.1);
	const at = {
		x: x + foldAt(x, k, long, since) + whips,
		y: y + goneAt(x, half, k, long, t) + (half === "upper" ? hangs : -hangs),
	};
	const beyond = (at.y - endAt(at.x, half, t)) * (half === "upper" ? 1 : -1);
	return {
		...at,
		wide: mix(2.5, 1.7, part(since, 0, 0.2)) * mix(1, 0.4, k ** 9),
		there: 1 - part(since, 0.6, 0.95),
		over: clamp(beyond / 10 + 0.5),
	};
}
const INK: Light = [0.047, 0.051, 0.063];
const between = (one: Light, other: Light, k: number): Light => [
	mix(one[0], other[0], k),
	mix(one[1], other[1], k),
	mix(one[2], other[2], k),
];
/** Half a string: ink over the paper, and light over the dark. */
function addString(strips: Strips, string: OneString, half: Half, t: number): void {
	strips.begin();
	for (let piece = 0; piece <= PIECES; piece++) {
		const { x, y, wide, there, over } = placeOf(string, half, piece / PIECES, t);
		strips.thread(x, y, wide, between(INK, ICE, over), there);
	}
}
/** The light around it, where it is over the dark. */
function addGlow(strips: Strips, string: OneString, half: Half, t: number): void {
	strips.begin();
	for (let piece = 0; piece <= PIECES; piece++) {
		const { x, y, there, over } = placeOf(string, half, piece / PIECES, t);
		strips.thread(x, y, 20, CYAN, 0.4 * over * there, true);
	}
}
export function addThreads(strips: Strips, t: number): void {
	for (const one of LOOSE) {
		addLoose(strips, one, t);
	}
	for (const add of [addGlow, addString]) {
		for (const string of STRINGS) {
			for (const half of HALVES) {
				add(strips, string, half, t);
			}
		}
	}
}
