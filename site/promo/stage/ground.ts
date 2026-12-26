// The ground, below everything: the light in the air, and the grid that lies there.

import { along, mix, type Pair, part } from "../easing.ts";
import { wipe } from "../pen.ts";
import type { Camera } from "./camera.ts";
import { under as pen } from "./canvas.ts";
import { drawEndless, drawGrid } from "./grid.ts";

type Colour = readonly [red: number, green: number, blue: number];
const coloured = (channel: (n: 0 | 1 | 2) => number): Colour => [
	Math.round(channel(0)),
	Math.round(channel(1)),
	Math.round(channel(2)),
];
const rgb = (colour: Colour) => `rgb(${colour.join(" ")})`;
/** What is left where there is no light. */
const DARK: Colour = [5, 7, 11];
/** What the air looks like from a second on: each scene has its own light. */
const AIR: readonly (readonly [at: number, colour: Colour])[] = [
	[8, [15, 27, 44]],
	[12, [16, 26, 44]],
	[30, [10, 26, 42]],
	[33, [13, 28, 46]],
	[34.6, [32, 17, 42]],
	[36.4, [20, 24, 46]],
	[43.6, [14, 27, 46]],
	[49.6, [15, 26, 44]],
	[50.2, [40, 14, 16]],
	[53.8, [34, 15, 28]],
	[54.3, [11, 38, 30]],
	[55.4, [22, 30, 22]],
	[56.4, [38, 29, 13]],
	[63.4, [38, 30, 14]],
	[64.8, [10, 34, 30]],
	[69.6, [12, 42, 33]],
	[70.6, [13, 31, 46]],
	[76, [10, 22, 38]],
	[78.2, [13, 30, 44]],
	[90, [22, 21, 52]],
	[94, [20, 20, 54]],
	[96, [34, 22, 66]],
	[98.4, [36, 24, 66]],
	[102, [46, 31, 58]],
];
const airAt = (t: number) =>
	coloured((n) =>
		along(
			AIR.map(([at, colour]) => [at, colour[n]] as const),
			t,
		),
	);
/** `colour` as so much light shows it. */
const lit = (colour: Colour, much: number) => coloured((n) => mix(DARK[n], colour[n], much));

/**
 * `opened`: how long the threads have been gone, in seconds; undefined: it is a grid as always. `power`: how much light is
 * on. `bare`: from where to where along the way the days have marks of their own.
 */
export function drawGround(
	view: Camera,
	t: number,
	{ opened, power, bare }: { readonly opened: number | undefined; readonly power: number; readonly bare: Pair },
): void {
	wipe(pen);
	const colour = lit(airAt(t), power);
	const light = pen.createRadialGradient(1060, 360, 0, 1060, 360, 1280);
	light.addColorStop(0, rgb(colour));
	light.addColorStop(0.55, rgb(lit(colour, 0.42)));
	light.addColorStop(1, rgb(DARK));
	pen.fillStyle = light;
	pen.fillRect(0, 0, 1920, 1080);
	// After the threads it has no end. Up close it is the grid as it always is.
	const endless = opened === undefined ? 0 : part(view.rx, 12, 40);
	if (opened !== undefined && endless > 0) {
		drawEndless(view, endless, opened);
	}
	if (endless < 1) {
		drawGrid(view, (1 - endless) * power, bare);
	}
}
