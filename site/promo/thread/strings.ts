// What is left of nine chats from far enough away: a string each. They are plucked, one after the other from the middle
// outwards, and wound up until they can't be any more; there snap.ts takes them.

import { BEATS } from "../beats.ts";
import { part } from "../easing.ts";
import { MIDDLE, pen } from "./pen.ts";

/** Where the middle one hangs: on the right, so there is room for a word on the left. */
export const SIDE = 530;
/** How far apart they are, and how much later each is plucked. */
export const APART = 90;
const LATER = 0.035;
/** From the left to the right: how far each is from the middle one, and where it hangs. */
export const STRINGS = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => ({ k, x: MIDDLE + SIDE + k * APART }));

/** How far string `k` is off its place at height `y`. */
export function swing(t: number, y: number, k: number): number {
	const since = t - BEATS.string - Math.abs(k) * LATER;
	if (since < 0) {
		return 0;
	}
	const plucked = 34 * Math.exp(-since * 6.5) * Math.cos(since * 82);
	const tight = 9 * part(t, BEATS.string + 0.12, BEATS.snap) ** 2 * Math.sin(t * 410 + k * 2);
	const bow = Math.sin((Math.PI * y) / 1080);
	return (k % 2 === 0 ? 1 : -1) * plucked * bow + tight * (bow + 0.4 * Math.sin((Math.PI * 3 * y) / 1080));
}
/** Draws `much` of them. `xOf`: where each hangs, as long as they are still on their way there. */
export function drawStrings(t: number, much: number, xOf: (k: number) => number): void {
	if (much <= 0) {
		return;
	}
	pen.globalAlpha = much;
	pen.strokeStyle = "#0c0d10";
	pen.lineWidth = 5;
	pen.beginPath();
	for (const { k } of STRINGS) {
		const hangs = xOf(k);
		for (let y = -10; y <= 1090; y += 20) {
			const x = hangs + swing(t, y, k);
			if (y < 0) {
				pen.moveTo(x, y);
			} else {
				pen.lineTo(x, y);
			}
		}
	}
	pen.stroke();
}
