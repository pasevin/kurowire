// Everything stops: there is no light, for days, and then it comes back, one after the other.

import { BEATS } from "../beats.ts";
import { part, stepped } from "../easing.ts";

/** When they are there again: what they know, the operator, whoever stands right of it, and then all of it. */
export const [REMEMBERS, WAKES, RIGHT, ALL] = BEATS.back;
/** What is left of a thing that has no light: one sees that it is still there. */
const ASLEEP = 0.075;

/** Off until its moment, a flicker, then on. */
const flicker = (t: number, at: number) =>
	stepped(t, 0, [at, 1], [at + 0.05, 0.15], [at + 0.1, 0.9], [at + 0.17, 0.4], [at + 0.21, 1]);
/** How much light there is at `t`: it flickers, and is gone, `late` after the first; from `back` on it is there again. */
export function power(t: number, late: number, back: number, least = ASLEEP): number {
	if (t < BEATS.stop) {
		return 1;
	}
	if (t >= back) {
		return Math.max(least, flicker(t, back));
	}
	const since = t - BEATS.stop;
	const falters = stepped(since, 0.3, [0.05, 0.95], [0.1, 0.22], [0.15, 0.8]);
	const dies = 0.8 * (1 - part(since, 0.21 + late, 0.4 + late)) ** 1.6;
	return Math.max(least, since < 0.21 ? falters : dies);
}
/** The time of those who work: it stands still while there is no light. */
export const work = (t: number) => (t < BEATS.stop ? t : Math.max(BEATS.stop, t - (BEATS.resume - BEATS.stop)));
