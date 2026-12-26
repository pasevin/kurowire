// The camera over the grid: where it looks from at each moment, and where in the picture it then sees a point.

import { through } from "../easing.ts";
import { find } from "../page.ts";
import type { Point } from "../pen.ts";

export interface Camera {
	/** What it looks at, and how large that is. */
	readonly x: number;
	readonly y: number;
	readonly s: number;
	/** How far it is turned, in degrees. */
	readonly rx: number;
	readonly ry: number;
	readonly rz: number;
	/** How far below the middle of the picture lies what it looks at. */
	readonly dy: number;
}
export type View = Partial<Camera> & {
	readonly t: number;
	readonly x: number;
	readonly y: number;
	readonly s: number;
	/** A cut: nothing leads here from the one before. */
	readonly cut?: true;
};

/** Whether it looks along the road, not across it. */
export const isAlongRoad = ({ rz }: Camera) => rz < -40;

/** Where one looks from at second `t`, on the way through `views`. */
export function cameraAt(views: readonly View[], t: number): Camera {
	// From the last cut to the next.
	const from = Math.max(
		0,
		views.findLastIndex((view) => view.cut === true && view.t <= t),
	);
	const end = views.findIndex((view, n) => n > from && view.cut === true);
	const these = views.slice(from, end < 0 ? undefined : end);
	const at = (one: (view: View) => number | undefined) =>
		through(
			these.map((view) => [view.t, one(view) ?? 0] as const),
			t,
		);
	return {
		x: at((view) => view.x),
		y: at((view) => view.y),
		// How near it is goes evenly to the eye.
		s: Math.exp(at((view) => Math.log(view.s))),
		rx: at((view) => view.rx),
		ry: at((view) => view.ry),
		rz: at((view) => view.rz),
		dy: at((view) => view.dy),
	};
}

/** How far the eye is from the picture: as far as film.css says. */
export const DEPTH = 1700;
const [stage, world] = [find("#stage"), find("#world")];
let matrix = new DOMMatrix();
/** How far down the picture lies what the camera looks at. */
let horizon = 540;
/** Looks through `view`, `shaken` by a blow. */
export function look(view: Camera, shaken = 0): void {
	horizon = 540 + view.dy;
	stage.style.perspectiveOrigin = `50% ${horizon}px`;
	world.style.top = `${horizon}px`;
	matrix = new DOMMatrix()
		.translate(shaken * 4, shaken * 9, DEPTH * (1 - 1 / view.s))
		.rotateAxisAngle(1, 0, 0, view.rx)
		.rotateAxisAngle(0, 1, 0, view.ry)
		.rotateAxisAngle(0, 0, 1, view.rz)
		.translate(-view.x, -view.y);
	world.style.transform = matrix.toString();
}

/** Where something is in the picture, and how many times as large as it is; `k` below 0: it is behind the camera. */
export type Seen = Point & { readonly k: number };
/** Where a point of the grid is in the picture. */
export function seen(x: number, y: number, z = 0): Seen {
	const [px, py, pz] = [
		matrix.m11 * x + matrix.m21 * y + matrix.m31 * z + matrix.m41,
		matrix.m12 * x + matrix.m22 * y + matrix.m32 * z + matrix.m42,
		matrix.m13 * x + matrix.m23 * y + matrix.m33 * z + matrix.m43,
	];
	const far = DEPTH - pz;
	if (far < 40) {
		return { x: 0, y: 0, k: -1 };
	}
	const k = DEPTH / far;
	return { x: 960 + px * k, y: horizon + py * k, k };
}
