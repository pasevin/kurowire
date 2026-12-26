// The way through the film: `main`, the wire time runs along, from left to right, and where things are beside it.

import { BEATS } from "./beats.ts";
import { along, inOut, mix, out, type Pair, part, soft } from "./easing.ts";
import type { Point } from "./pen.ts";
import { line, pointOn } from "./stage/line.ts";

/** The middle of the first card: the way begins there, and goes back there. */
export const HOME = { x: 210, y: -490 } as const;
/** What the project knows: above the way, for everybody to see. */
export const KNOWS = { x: 10_300, y: -1800 } as const;
/** The nights: 26 weeks, Monday first. */
export const NIGHTS = { x: 12_500, y: -560, step: 69 } as const;
/** Where they are at work as everything stops, and where they go on from. */
export const AGAIN = 14_700;
/** `main` ends here as everything stops, and now is there when it goes on: as many days later. */
export const [ENDS, GOES_ON] = [AGAIN + 640, AGAIN + 2110];
export const DAYS_OFF = 21;
/** The end of `main`, where the road to the shop begins, and the shop. */
export const [LAST, SHOP] = [23_220, 33_600];

/** It leaves the first card below and goes right. */
export const main = line([
	[HOME.x, -200],
	[HOME.x, 0],
	[LAST, 0],
]);
/** How far along `main` a place on its straight part is, 0 to 1. */
export const alongMain = (x: number) => (main.long - (LAST - x)) / main.long;
/** How far `main` has come at each second. */
const TIP: readonly Pair[] = [
	[34.4, 0],
	[36, 440],
	[43.4, 1500],
	[44, 2960],
	[45, 3700],
	[47.8, 5600],
	[48, 5760],
	[48.5, 6230],
	[49, 6760],
	[50, 7700],
	[50.5, 8180],
	[54, 8760],
	[55, 9100],
	[64, NIGHTS.x],
	[69.4, NIGHTS.x + 17.4 * NIGHTS.step],
	[70.5, ENDS - 90],
	[72, ENDS],
	[76, ENDS],
	[90, 16_940],
	[91.4, 19_300],
	[92, 20_760],
	[93.4, 22_660],
	[94, LAST],
];
/** As everything is back, `main` goes on from where it ended: through the days nothing was done, up to now. */
export const [CATCHES, CAUGHT] = [BEATS.resume, BEATS.resume + 0.5];
/** Whether now stands apart from the end of `main`: while nobody works. */
export const isApart = (t: number) => t >= BEATS.stop && t < CAUGHT;
/** How far `main` has come, 0 to 1. */
export function tipAt(t: number): number {
	// The first of it comes out of the first card and turns right.
	if (t < 36) {
		return inOut(part(t, 34.4, 36)) * alongMain(440);
	}
	if (t >= CATCHES && t < BEATS.stamps[0]) {
		const caught = mix(ENDS, GOES_ON, inOut(part(t, CATCHES, CAUGHT)));
		return alongMain(mix(caught, GOES_ON + 380, soft(part(t, CAUGHT + 0.6, 80))));
	}
	return alongMain(along(TIP, t));
}

/** The days go by one after the other, from the first of these seconds to the last. */
export const [ALONE, WAITS] = BEATS.days;
/** How many of them have. */
export function dayAt(t: number): number {
	const day = part(t, ALONE, WAITS) * DAYS_OFF;
	return Math.floor(day) + out(part(day % 1, 0, 0.55));
}
/** Now, the red dot: where `main` ends, but when nobody works. Then it goes on alone, a day at a time. */
export const nowAt = (t: number): Point =>
	isApart(t) ? { x: mix(ENDS, GOES_ON, dayAt(t) / DAYS_OFF), y: 0 } : pointOn(main, tipAt(t));

/** The way now takes back: along `main`, up into the first card, and to the middle of it. */
export const backwards = line([
	[HOME.x, HOME.y],
	[HOME.x, 0],
	[LAST, 0],
]);
/** How much of the way back is behind it at `t`: score.py goes by the same line. */
export const backBy = (t: number) => soft(part(t, ...BEATS.count)) ** 1.1;
/** How far along `backwards` it is then, and where. */
export const backTo = (t: number) => mix((22_660 - HOME.x - HOME.y) / backwards.long, 0, backBy(t));
export const backAt = (t: number): Point => pointOn(backwards, backTo(t));
