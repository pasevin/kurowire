// What was learned goes on: from where the bug was solved up to the notes, and from there into every night. A light runs
// ahead, its line follows, and is gone a little later.

import { BEATS } from "../beats.ts";
import { AMBER, GREEN } from "../colours.ts";
import { inOut, type Pair, part } from "../easing.ts";
import { lights } from "../stage/lights.ts";
import { type Line, line } from "../stage/line.ts";
import { stroke } from "../stage/marks.ts";
import { KNOWS, NIGHTS } from "../way.ts";

interface Trail {
	readonly of: Line;
	/** From when to when it is drawn, and when that is taken back, from its beginning on. */
	readonly comes: Pair;
	readonly goes: Pair;
	readonly colour: string;
	readonly light: string;
}
/** Around whoever stands left of the notes. */
const AROUND = KNOWS.x - 860 - 330 - 170;
const TRAILS: readonly Trail[] = [
	{
		of: line([
			[8320, -332],
			[8760, -332],
			[8760, KNOWS.y - 200],
			[AROUND, KNOWS.y - 200],
			[AROUND, KNOWS.y + 505],
			[KNOWS.x - 280, KNOWS.y + 505],
			[KNOWS.x - 280, KNOWS.y + 420],
		]),
		comes: BEATS.learned,
		goes: [56.1, 57],
		colour: AMBER,
		light: "#ffd27d",
	},
	{
		of: line([
			[KNOWS.x + 1025, KNOWS.y + 310],
			[KNOWS.x + 1025, NIGHTS.y - 190],
			[NIGHTS.x + 29, NIGHTS.y - 190],
			[NIGHTS.x + 29, NIGHTS.y],
		]),
		comes: [BEATS.nights - 0.62, BEATS.nights],
		goes: [64.2, 65],
		colour: GREEN,
		light: "#8dffb0",
	},
];

export function putTrails(): void {
	for (const { of, comes, light } of TRAILS) {
		lights.push({ of, a: comes[0], b: comes[1], colour: light, size: 2.4, ease: inOut });
	}
}
export function drawTrails(t: number): void {
	for (const { of, comes, goes, colour } of TRAILS) {
		const [from, to] = [inOut(part(t, ...goes)), inOut(part(t, ...comes))];
		stroke(of, colour, 16, 0.24, from, to);
		stroke(of, colour, 3.6, 1, from, to);
	}
}
