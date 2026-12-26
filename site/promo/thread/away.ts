// One steps back from the tool, in two moves: until there are many chats, and then until each of them is a string.

import { BEATS } from "../beats.ts";
import { inOut, part, soft } from "../easing.ts";
import { LEAST } from "./chat.ts";
import { BESIDE, MIDDLE } from "./pen.ts";
import { APART, SIDE } from "./strings.ts";

/** When the first is done, and when the second begins. */
const [MANY, FAR] = [BEATS.away + 0.9, BEATS.string - 0.95];
/** How large the tool still is, 1 at first. Evenly to the eye: as many times smaller in each moment as in the one before. */
export const zoomAt = (t: number) =>
	Math.exp(
		Math.log(0.25) * soft(part(t, BEATS.away, MANY)) +
			Math.log(0.84) * part(t, MANY - 0.25, FAR + 0.25) +
			Math.log(LEAST / 0.25 / 0.84) * inOut(part(t, FAR, BEATS.string)),
	);
/** How much of it is there around the thread: that is gone as soon as one steps back. */
export const frameAt = (t: number) => part(zoomAt(t), 0.78, 1);
/** Where chat `k` stands. The others come in from the sides, and don't quite meet. */
export function placeAt(t: number, k: number): number {
	const z = zoomAt(t);
	const middle = MIDDLE + SIDE * soft(part(t, FAR - 0.1, BEATS.string)) + BESIDE * soft(frameAt(t));
	return middle + k * (1060 * z + APART * (1 - z) + 1500 * z ** 5);
}
/** How far the chats have gone on by then: `much` for the fastest. */
export const goneOn = (t: number, much: number) => much * Math.max(0, t - BEATS.away - 0.15) ** 1.3;
