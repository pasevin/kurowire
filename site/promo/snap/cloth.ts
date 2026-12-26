// The cloth itself, in strips from the edges of the picture to the tear. Where it is whole it trembles with the string
// that holds it; where it is loose it flies.

import { BEATS } from "../beats.ts";
import { clamp, dice, mix, part } from "../easing.ts";
import { STRINGS, swing } from "../thread/strings.ts";
import { CYAN, type Strips } from "./strips.ts";
import { cutAt, endAt, foldAt, goneAt, type Half, hangsAt, longAt, looseAt, nearString } from "./tear.ts";

/** Of how many strips it is, how wide each is, and of how many pieces each half of one. */
const [COUNT, WIDE, PIECES] = [768, 3, 64];
/** The light at its end, from inside of it to out over the dark: how far from there, and how much. */
const RIM = [
	{ out: -5, there: 0 },
	{ out: 0, there: 0.75 },
	{ out: 7, there: 0.3 },
	{ out: 30, there: 0 },
];
/** How many corners there are at most. */
export const CLOTH_CORNERS = COUNT * 2 * (PIECES + 1 + RIM.length) * 2;

interface Strip {
	readonly middle: number;
	/** What holds it, and how far it opens there: no two of them alike. */
	readonly string: (typeof STRINGS)[number] | undefined;
	readonly opens: number;
}
const CLOTH: readonly Strip[] = Array.from({ length: COUNT }, (_, n) => {
	// It reaches out of the picture on both sides, so that no end of it is ever seen.
	const middle = 960 + (n + 0.5 - COUNT / 2) * WIDE;
	const string = STRINGS.find((one) => Math.abs(one.x - middle) < 45);
	return { middle, string, opens: 0.55 * (0.35 + 0.65 * dice(n + 200)) };
});

/** Seconds since the middle string went; how far all are wound up; and how far what is printed has moved on the paper. */
export interface Moment {
	readonly t: number;
	readonly pulled: number;
	readonly slid: number;
}
/** One side of half a strip, and how long it is loose there. */
interface Side {
	readonly across: -1 | 1;
	readonly x: number;
	readonly since: number;
}
/** A corner of it where it is whole: the string takes it along, and it opens a little beside that. */
function addWhole(strips: Strips, { string, opens }: Strip, { across, x }: Side, y: number, moment: Moment): void {
	const { t, pulled, slid } = moment;
	const near = string === undefined ? 0 : Math.exp(-(((x - string.x) / 17) ** 2));
	const swings = string === undefined ? 0 : swing(t + BEATS.snap, y, string.k) * near * 0.85;
	const gap = opens * pulled * near * Math.sin((Math.PI * clamp(y, 0, 1080)) / 1080);
	strips.paper(x + swings - across * gap * WIDE * 0.5, y, x - slid, y, across, 0, 1);
}
/** A corner of it where it is loose, `k` of the way from the edge to its end. */
function addLoose(strips: Strips, half: Half, { across, x, since }: Side, k: number, { t, slid }: Moment): void {
	const long = longAt(x, half);
	const y = mix(hangsAt(half), cutAt(x), k);
	// It is brighter where it turns to the light, and cooler where it turns away. At its end there is light behind it.
	const turned = Math.tanh(((foldAt(x + 5, k, long, since) - foldAt(x - 5, k, long, since)) / 10) * 1.1);
	const shade =
		1 -
		(turned > 0 ? 0.17 : 0.07) * turned -
		0.1 * nearString(x, 9) * part(since, 0, 0.1) * k -
		0.05 * part(since, 0.1, 0.6);
	const rim = part(k, 0.93, 1) ** 2 * part(since, 0, 0.06);
	strips.paper(
		x + foldAt(x, k, long, since),
		y + goneAt(x, half, k, long, t),
		x - slid,
		y,
		across,
		0.85 * rim,
		mix(shade, 1.08, rim),
	);
}
function addRim(strips: Strips, half: Half, sides: readonly Side[], t: number): void {
	strips.begin();
	for (const { out, there } of RIM) {
		for (const { x, since } of sides) {
			const y = endAt(x, half, t) + (half === "upper" ? out : -out);
			strips.plain(x + foldAt(x, 1, longAt(x, half), since), y, CYAN, 0, there * part(since, 0, 0.05), true);
		}
	}
}
function addHalf(strips: Strips, strip: Strip, half: Half, moment: Moment): void {
	const sides = ([-1, 1] as const).map((across) => {
		const x = strip.middle + (across * WIDE) / 2;
		return { across, x, since: moment.t - looseAt(x) };
	});
	strips.begin();
	for (let piece = 0; piece <= PIECES; piece++) {
		// Closer to each other towards the torn end.
		const k = 1 - (1 - piece / PIECES) ** 1.7;
		for (const side of sides) {
			if (side.since <= 0) {
				addWhole(strips, strip, side, mix(hangsAt(half), cutAt(side.x), k), moment);
			} else {
				addLoose(strips, half, side, k, moment);
			}
		}
	}
	if (sides.every(({ since }) => since > 0)) {
		addRim(strips, half, sides, moment.t);
	}
}
export function addCloth(strips: Strips, moment: Moment): void {
	for (const strip of CLOTH) {
		addHalf(strips, strip, "upper", moment);
		addHalf(strips, strip, "lower", moment);
	}
}
