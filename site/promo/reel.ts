// The app's own picture in the film: from one message out to the whole project. The studio takes it picture by picture
// (studio/scenes/shop.ts, "launch-zoom"), at the very moments the film shows. Nothing in it waits, and nothing jumps.

import { sure } from "../../sure.ts";
import { clamp, mix, part, soft } from "./easing.ts";

/** How long it is, in seconds. */
export const LONG = 10;
/** When the view goes out, and when it is there. */
const [GOES, THERE] = [3.55, 8.35];
/** Off softly, soon at its fastest, and a long way to a stand. */
const WAY = (() => {
	const steps = 4000;
	const sums = new Float64Array(steps + 1);
	for (let n = 1; n <= steps; n++) {
		const k = (n - 0.5) / steps;
		sums[n] = sure(sums[n - 1]) + k ** 1.35 * (1 - k) ** 2.15;
	}
	return (k: number) => {
		const at = clamp(k) * steps;
		const n = Math.min(steps - 1, Math.floor(at));
		return mix(sure(sums[n]), sure(sums[n + 1]), at - n) / sure(sums[steps]);
	};
})();
/**
 * How far out the view is at second `t`, 0 to 1, evenly to the eye. While a title is read it goes back slowly, and
 * once it has arrived it is not quite still.
 */
export const outBy = (t: number) =>
	0.875 * WAY(part(t, GOES, THERE)) + 0.11 * soft(part(t, -2.4, 6.4)) + 0.03 * soft(part(t, 4, LONG + 6));

export interface Camera {
	readonly x: number;
	readonly y: number;
	readonly zoom: number;
}
/** The view from `from` to `to`, `k` of the way: a zoom and nothing else, so there is a point that stays where it is. */
export function between(from: Camera, to: Camera, k: number): Camera {
	const zoom = Math.exp(mix(Math.log(from.zoom), Math.log(to.zoom), k));
	const one = (a: number, b: number) => {
		const still = (a * from.zoom - b * to.zoom) / (from.zoom - to.zoom);
		return still - ((still - a) * from.zoom) / zoom;
	};
	return { x: one(from.x, to.x), y: one(from.y, to.y), zoom };
}

/** Pictures a second; and of how many moments one is while the view moves: the shutter is open for half its time. */
const RATE = 60;
const MOMENTS = 4;
const moves = (frame: number) => frame / RATE > GOES - 0.05 && frame / RATE < THERE + 0.05;
/** From afar the app says less, and that larger. When it begins to, and when it does. */
const FAR = [5.75, 6.55] as const;
/** The one becomes the other quickly: two texts over each other can't be read. */
const TURNS = [5.96, 6.34] as const;
/** How much of what it says from afar is there at `t`. */
export const farBy = (t: number) => soft(part(t, ...TURNS));

export interface Shot {
	readonly t: number;
}
const LAYERS = { near: [0, FAR[1] + 0.05], far: [FAR[0] - 0.05, LONG] } as const;
export type Layer = keyof typeof LAYERS;
const numbered = (layer: Layer) => {
	const [first, last] = LAYERS[layer];
	const shots: Shot[] = [];
	const at = new Map<string, number>();
	for (let frame = Math.floor(first * RATE); frame < Math.ceil(last * RATE); frame++) {
		for (let moment = 0; moment < (moves(frame) ? MOMENTS : 1); moment++) {
			at.set(`${frame}-${moment}`, shots.length);
			shots.push({ t: (frame + moment / MOMENTS / 2) / RATE });
		}
	}
	return { shots, at };
};
const ALL = { near: numbered("near"), far: numbered("far") } as const;
/** The moments it is taken at. */
export const shotsOf = (layer: Layer): readonly Shot[] => ALL[layer].shots;
/** Which of them shows second `t`. */
export function shotAt(layer: Layer, t: number): number | undefined {
	const frame = Math.floor(t * RATE + 1e-4);
	const moment = Math.min(MOMENTS - 1, Math.round((t * RATE - frame) * 2 * MOMENTS));
	return ALL[layer].at.get(`${frame}-${moment}`) ?? ALL[layer].at.get(`${frame}-0`);
}
