// How many pixels the picture moves in a second, about: render.ts takes the more moments of it the faster it is.

import { sure } from "../../sure.ts";
import { BEATS } from "./beats.ts";
import { GONE } from "./snap.ts";
import { type Camera, look, seen } from "./stage/camera.ts";
import { viewAt } from "./views.ts";
import { isApp, isGrid } from "./worlds.ts";

/** How fast what lies over the grid moves by itself; undefined: it stands still, or there is nothing. */
function own(t: number): number | undefined {
	const { tool, send, notice, asks, away, snap } = BEATS;
	if (t >= tool && t < tool + 0.6) {
		return 3600;
	}
	if (t > send && t < send + 0.5) {
		return 2000;
	}
	if (t > notice && t < asks[0] + 0.2) {
		return 2400;
	}
	// The strings tremble faster than a picture lasts.
	if (t > away && t < snap) {
		return 3000;
	}
	if (t >= snap && t < snap + GONE) {
		return 4000;
	}
	return undefined;
}
/** How fast the camera moves the picture: the fastest of nine points around the middle of it. */
function camera(t: number): number {
	const [now, soon] = [viewAt(t), viewAt(t + 1 / 240)];
	const spots = [-1, 0, 1].flatMap((h) =>
		[-1, 0, 1].map((v) => [now.x + (h * 800) / now.s, now.y + (v * 420) / now.s] as const),
	);
	const seenBy = (view: Camera) => {
		look(view);
		return spots.map(([x, y]) => seen(x, y));
	};
	const [here, then] = [seenBy(now), seenBy(soon)];
	const far = here.map((a, n) => {
		const b = sure(then[n]);
		const outside = a.k <= 0 || b.k <= 0 || a.x < -200 || a.x > 2120 || a.y < -200 || a.y > 1280;
		return outside ? 0 : Math.hypot(b.x - a.x, b.y - a.y) * 240;
	});
	return Math.max(...far);
}
export function pace(t: number): number {
	// Of the app there are as many moments as the studio took (reel.ts).
	if (isApp(t)) {
		return 0;
	}
	return own(t) ?? (isGrid(t) ? camera(t) : 0);
}
