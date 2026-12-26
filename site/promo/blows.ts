// What shakes the picture, and what lights it up for a moment.

import { BEATS } from "./beats.ts";
import { out, type Pair, part } from "./easing.ts";

/** Blows the picture shakes under: when, and how hard. */
const KNOCKS: readonly Pair[] = [
	[BEATS.snap, 1.4],
	[BEATS.operator, 0.35],
	...BEATS.crew.map((when) => [when, 0.4] as const),
	[BEATS.merges[0], 0.8],
	[BEATS.merges[1], 0.9],
	[BEATS.merges[2], 1.3],
	[BEATS.issue, 0.6],
	[BEATS.found, 0.5],
	[BEATS.pending[1], 0.5],
	...BEATS.lateMerges.map((when) => [when, 0.55] as const),
	...BEATS.gates.map((when) => [when, 0.8] as const),
	[BEATS.live, 1.7],
];
/** How far it is off its place. */
export const shakenAt = (t: number) =>
	KNOCKS.filter(([when]) => t > when && t < when + 1).reduce(
		(sum, [when, much]) => sum + much * Math.exp(-(t - when) * 9) * Math.sin((t - when) * 64),
		0,
	);

/** Cuts onto something light: a flash over the picture, and how bright it is. */
const CUTS: readonly Pair[] = [
	[BEATS.opening.live, 0.85],
	[BEATS.end, 0.5],
];
/** Cuts onto something dark, and what lights a picture up: light from the middle of it. */
const SPARKS: readonly Pair[] = [
	[BEATS.rewind[0], 0.55],
	[BEATS.app, 0.3],
	[BEATS.zoom, 0.35],
	[BEATS.stamps[0], 0.45],
	[BEATS.live, 0.75],
];
/** How much light is left at `t` of those that last so `long`. */
const left = (list: readonly Pair[], long: number) => (t: number) =>
	Math.max(
		0,
		...list
			.filter(([when]) => t >= when && t < when + long)
			.map(([when, much]) => much * (1 - out(part(t, when, when + long)))),
	);
export const flashAt = left(CUTS, 0.4);
export const sparkAt = left(SPARKS, 0.7);
