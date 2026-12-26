// How the cloth tears: from the string in the middle to both sides, and aslant. Its two halves fly back to the edges they
// hang from, the torn end first and the rest after it, in folds. `x` is a place across the picture, `t` the seconds since
// the middle string went, and `since` the seconds the cloth is loose at that place.

import { sure } from "../../../sure.ts";
import { clamp, mix, part, soft } from "../easing.ts";
import { STRINGS } from "../thread/strings.ts";

/** Where it starts: at the string in the middle. */
const FIRST = { x: sure(STRINGS[4]).x, y: 520 } as const;
/** How fast it tears to the sides, in pixels a second; and how fast it is known along the cloth that its end is loose. */
const [RUNS, TOLD] = [3300, 4800];

/** Something that changes slowly from one place on the cloth to the next: neighbours move alike. */
const drift = (x: number, seed: number) =>
	Math.sin(x * 0.0061 + seed) * 0.6 +
	Math.sin(x * 0.0149 + seed * 2.3) * 0.28 +
	Math.sin(x * 0.0331 + seed * 4.1) * 0.12;
/** How near to one of the strings `x` is, 0 to 1. */
export const nearString = (x: number, within: number) =>
	STRINGS.reduce((most, one) => Math.max(most, Math.exp(-(((x - one.x) / within) ** 2))), 0);
/** When the tear is there: it starts round, not as a point. */
export const looseAt = (x: number) => (Math.hypot(x - FIRST.x, 130) - 130) / RUNS;
/** Where it tears: aslant, and never straight. */
export const cutAt = (x: number) => FIRST.y + (x - FIRST.x) * 0.17 + 34 * drift(x, 1.7);

/** The upper half of the cloth, and the lower one: which edge of the picture each hangs from, a little beside it. */
export type Half = "upper" | "lower";
export const HALVES = ["upper", "lower"] as const;
export const hangsAt = (half: Half) => (half === "upper" ? -80 : 1160);
/** How far it is from there to where it tears. */
export const longAt = (x: number, half: Half) => Math.abs(cutAt(x) - hangsAt(half));

/** Where the string pulls, the cloth is ahead of the rest of it. */
const pull = (x: number, since: number) =>
	62 * nearString(x, 15) * soft(part(since, 0, 0.09)) * (1 - 0.7 * part(since, 0.25, 0.8));
/** Where the torn end of a half is. */
export function endAt(x: number, half: Half, t: number): number {
	const [cut, since] = [cutAt(x), t - looseAt(x)];
	if (since <= 0) {
		return cut;
	}
	// It goes with a jerk, and then on; and nowhere quite as fast as next to it.
	const takes = 0.96 + 0.1 * drift(x, 5.2);
	const gone = 1 - (1 - clamp(since / takes)) ** 2.5;
	return half === "upper" ? cut - gone * (cut + 260) - pull(x, since) : cut + gone * (1340 - cut) + pull(x, since);
}
/** How far the cloth has gone there, `k` of its `long` way from the edge to its end: what is further back is told later. */
export const goneAt = (x: number, half: Half, k: number, long: number, t: number) =>
	(endAt(x, half, t - ((1 - k) * long) / TOLD) - cutAt(x)) * mix(0.74, 1, k);
/** How far to the side it is blown there. */
export function foldAt(x: number, k: number, long: number, since: number): number {
	const far = (1 - k) * long;
	const known = since - far / TOLD;
	if (known <= 0) {
		return 0;
	}
	const grows = soft(part(known, 0, 0.26)) * Math.exp(-since * 0.8);
	const turn = x * 0.0068 + 2.8 * drift(x, 0.4);
	const large = 44 * Math.sin(far * 0.0078 - since * 7.2 + turn) * (0.2 + 0.8 * k);
	const small = 12 * Math.sin(far * 0.0172 - since * 13 + turn * 2.3 + 1.3) * (0.3 + 0.7 * k);
	// From where it started it is blown to both sides.
	const side = Math.tanh((x - FIRST.x) / 130);
	const apart = side * 165 * Math.exp(-Math.abs(x - FIRST.x) / 520) * soft(part(since, 0, 0.75)) * k ** 1.3;
	return grows * (large + small) + apart;
}
