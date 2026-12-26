// The way of the camera: along `main` from scene to scene, onto the road at its end, and once, at first, back over all of
// it.

import { BEATS } from "./beats.ts";
import { mix } from "./easing.ts";
import { type Camera, cameraAt, DEPTH, type View } from "./stage/camera.ts";
import { AGAIN, backBy, KNOWS, NIGHTS } from "./way.ts";
import { isBack } from "./worlds.ts";

/** Standing on the road at `eye`, `up` above it, looking along it to where it ends: the horizon at `high` in the picture. */
function onRoad(t: number, eye: number, up: number, high: number, tilt: number): View {
	const turn = (tilt * Math.PI) / 180;
	return {
		t,
		x: eye + up * Math.tan(turn),
		y: 0,
		s: (DEPTH * Math.cos(turn)) / up,
		rx: tilt,
		rz: -90,
		dy: high - 540 + DEPTH / Math.tan(turn),
	};
}
const VIEWS: readonly View[] = [
	// A grid without an end, and one card on it.
	{ t: 29.8, x: 420, y: -900, s: 0.13, rx: 79, rz: 10, cut: true },
	{ t: 31.1, x: 330, y: -700, s: 0.185, rx: 74, rz: 6 },
	{ t: 32.8, x: 300, y: -560, s: 0.235, rx: 69, rz: 4 },
	{ t: 34.1, x: -40, y: -432, s: 1.16, rx: 12, ry: 8 },
	{ t: 35.9, x: -30, y: -430, s: 1.22, rx: 9, ry: 5 },
	// The crew; and near, as each is told what it is for.
	{ t: 37.4, x: 780, y: -176, s: 0.76, rx: 20, rz: -3 },
	{ t: 38.1, x: 800, y: -182, s: 0.77, rx: 18, rz: -2 },
	{ t: 38.95, x: 890, y: -452, s: 0.955, rx: 8, rz: -0.5 },
	{ t: 40.4, x: 900, y: -450, s: 0.965, rx: 8, rz: 0.2 },
	{ t: 42.4, x: 920, y: -400, s: 0.95, rx: 11, rz: 1.4 },
	{ t: 43.5, x: 935, y: -372, s: 0.93, rx: 13, rz: 2 },
	// Three branches.
	{ t: 44.9, x: 3560, y: -104, s: 0.79, rx: 33, rz: -6 },
	{ t: 46.5, x: 4400, y: -110, s: 0.76, rx: 34, rz: -4 },
	{ t: 47.6, x: 5180, y: -106, s: 0.79, rx: 31, rz: 1 },
	{ t: 48.6, x: 6020, y: -140, s: 0.92, rx: 25, rz: 3 },
	{ t: 49.5, x: 6420, y: -150, s: 0.94, rx: 20, rz: 2 },
	// One hard bug.
	{ t: 50.45, x: 7720, y: -90, s: 1.06, rx: 8, ry: 6 },
	{ t: 53.4, x: 7800, y: -92, s: 1.1, rx: 4, ry: -2 },
	{ t: 54.2, x: 7770, y: -300, s: 1.24, rx: 5, ry: -3 },
	{ t: 54.9, x: 7860, y: -312, s: 1.22, rx: 6, ry: -4 },
	// What the project knows.
	{ t: 56.3, x: KNOWS.x, y: KNOWS.y + 238, s: 0.68, rx: 6, ry: 3 },
	{ t: 61.2, x: KNOWS.x + 10, y: KNOWS.y + 236, s: 0.7, rx: 4, ry: 0 },
	{ t: 62.1, x: KNOWS.x + 30, y: KNOWS.y + 26, s: 0.76, rx: 4, ry: -2 },
	{ t: 63.4, x: KNOWS.x + 60, y: KNOWS.y + 24, s: 0.77, rx: 5, ry: -4 },
	// Night after night, and on to where they are at work.
	{ t: 64.8, x: NIGHTS.x + 890, y: -210, s: 0.88, rx: 8, ry: 5 },
	{ t: 68.4, x: NIGHTS.x + 890, y: -212, s: 0.91, rx: 6, ry: -1 },
	{ t: 69.3, x: NIGHTS.x + 1010, y: -226, s: 0.93, rx: 6, ry: -2 },
	{ t: 70.5, x: AGAIN + 990, y: -216, s: 0.835, rx: 9, ry: 3 },
	// It stands still as everything stops: when the light is back, all of it is where it was.
	{ t: 72, x: AGAIN + 1030, y: -214, s: 0.85, rx: 8, ry: 1 },
	{ t: 76.4, x: AGAIN + 1040, y: -212, s: 0.856, rx: 8, ry: 0.6 },
	{ t: 78.2, x: AGAIN + 1050, y: -212, s: 0.87, rx: 7, ry: -1 },
	{ t: 80, x: AGAIN + 1060, y: -214, s: 0.89, rx: 7, ry: -3 },
	// Twelve branches.
	{ t: 90, x: 16_950, y: -60, s: 0.64, rx: 47, rz: -14, cut: true },
	{ t: 91.6, x: 18_400, y: -40, s: 0.52, rx: 51, rz: -8 },
	{ t: 93, x: 21_000, y: -30, s: 0.56, rx: 47, rz: 3 },
	{ t: 93.7, x: 22_300, y: -20, s: 0.72, rx: 55, rz: -30 },
	// Down onto the road, through both gates, and back until all of it is in the picture.
	onRoad(94.55, 21_900, 620, 690, 77),
	onRoad(95, 22_900, 560, 700, 78),
	onRoad(95.5, 24_700, 560, 720, 78),
	onRoad(95.98, 26_100, 600, 890, 78),
	onRoad(97.5, 25_500, 620, 912, 78),
	onRoad(99.4, 16_600, 960, 486, 72),
	onRoad(102, 15_000, 1060, 452, 71),
];

/** Back over all of it, to where nothing is but the place where the first card will stand. */
export function rewinding(t: number): Camera {
	const k = backBy(t);
	const fast = Math.sin(Math.PI * k);
	return {
		x: mix(22_100, -116, k) - 60 * (1 - k) * (t - BEATS.rewind[0]),
		y: mix(-60, -366, k ** 3),
		s: mix(0.6, 0.86, k ** 3) - 0.16 * fast,
		rx: mix(34, 20, k) + 10 * fast,
		ry: 0,
		rz: mix(8, -3, k),
		dy: 0,
	};
}
/** Where one looks from at second `t`. */
export const viewAt = (t: number) => (isBack(t) ? rewinding(t) : cameraAt(VIEWS, t));
