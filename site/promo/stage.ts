// Where the film plays: a grid that lies on the ground, a camera over it, and what stands, runs and shines on it.
//
// Cards are elements the browser turns in space. Lines and lights are drawn point by point on two canvases, one below
// the cards and one above them, through the same camera: they are as thick as they are near.
import { along, clamp, dice, inOut, mix, out, part, soft, spring } from "./easing.ts";

export const $ = <T extends Element = HTMLElement>(selector: string, from: ParentNode = document) =>
	from.querySelector<T & HTMLElement>(selector)!;

/** What happens at second `t` of the film. */
export type Run = (t: number) => void;
/** What stands on the grid; what lies over the picture. */
export const runs: Run[] = [];
export const overlays: Run[] = [];
export const each = (run: Run) => runs.push(run);

// ---- The camera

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
export const DEPTH = 1700;
const CHANNELS = ["x", "y", "s", "rx", "ry", "rz", "dy"] as const;
/** One value through all the views' values, without a stop at any and never past one (Fritsch and Carlson). */
export function through(times: readonly number[], values: readonly number[], t: number): number {
	const next = times.findIndex((time) => time > t);
	if (next <= 0) {
		return values[next === 0 ? 0 : values.length - 1]!;
	}
	const slope = (n: number) => (values[n + 1]! - values[n]!) / (times[n + 1]! - times[n]!);
	const tangent = (n: number) => {
		if (n === 0 || n === values.length - 1) {
			return 0;
		}
		const [a, b] = [slope(n - 1), slope(n)];
		if (a * b <= 0) {
			return 0;
		}
		return Math.sign(a) * Math.min(Math.abs(a + b) / 2, 3 * Math.abs(a), 3 * Math.abs(b));
	};
	const long = times[next]! - times[next - 1]!;
	const k = (t - times[next - 1]!) / long;
	const [a, b] = [values[next - 1]!, values[next]!];
	const [ma, mb] = [tangent(next - 1) * long, tangent(next) * long];
	return (
		(2 * k ** 3 - 3 * k ** 2 + 1) * a +
		(k ** 3 - 2 * k ** 2 + k) * ma +
		(3 * k ** 2 - 2 * k ** 3) * b +
		(k ** 3 - k ** 2) * mb
	);
}
/** Where one looks from at second `t`, on the way through `views`. */
export function cameraAt(views: readonly View[], t: number): Camera {
	let from = 0;
	for (const [n, view] of views.entries()) {
		if (view.cut === true && view.t <= t) {
			from = n;
		}
	}
	const end = views.findIndex((view, n) => n > from && view.cut === true);
	const these = views.slice(from, end < 0 ? undefined : end);
	const times = these.map((view) => view.t);
	const at = Object.fromEntries(
		CHANNELS.map((name) => [
			name,
			// How near it is goes evenly to the eye.
			through(
				times,
				these.map((view) => (name === "s" ? Math.log(view.s) : (view[name] ?? 0))),
				t,
			),
		]),
	) as Record<(typeof CHANNELS)[number], number>;
	return { ...at, s: Math.exp(at.s) };
}

const world = $("#world");
let matrix = new DOMMatrix();
/** How far down the picture lies what the camera looks at. */
let horizon = 540;
/** Looks through `view`, `shaken` by a blow. */
export function look(view: Camera, shaken: number): void {
	horizon = 540 + view.dy;
	$("#stage").style.perspectiveOrigin = `50% ${horizon}px`;
	world.style.top = `${horizon}px`;
	matrix = new DOMMatrix()
		.translate(shaken * 4, shaken * 9, DEPTH * (1 - 1 / view.s))
		.rotateAxisAngle(1, 0, 0, view.rx)
		.rotateAxisAngle(0, 1, 0, view.ry)
		.rotateAxisAngle(0, 0, 1, view.rz)
		.translate(-view.x, -view.y);
	world.style.transform = matrix.toString();
}
/** Where a point of the grid is on the screen, and how large something there is; `k` below 0: behind the camera. */
export function seen(x: number, y: number, z = 0): { x: number; y: number; k: number } {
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

// ---- What stands on the grid

export interface Item {
	readonly el: HTMLElement;
	readonly x: number;
	readonly y: number;
	readonly w: number;
	readonly h: number;
}
const items: Item[] = [];
export function put(html: string, x: number, y: number, w: number, h: number, className = ""): Item {
	const el = document.createElement("div");
	el.className = className;
	el.style.width = `${w}px`;
	el.style.height = `${h}px`;
	el.innerHTML = html;
	world.append(el);
	const item = { el, x, y, w, h };
	items.push(item);
	sharpen(item, SHARP);
	place(item, {});
	return item;
}
/** How many times as large as it is each is drawn: the camera comes close, and the browser enlarges what it has drawn. */
const drawn = new Map<HTMLElement, number>();
const SHARP = 1.5;
/** Draws `item` for a camera that comes as near as `much`. */
export function sharpen({ el }: Item, much: number): void {
	if (drawn.get(el) === much) {
		return;
	}
	drawn.set(el, much);
	el.style.zoom = `${much}`;
}
export interface Pose {
	x?: number;
	y?: number;
	z?: number;
	s?: number;
	o?: number;
}
const hidden = new Set<HTMLElement>();
/** How far each is from where it was put. */
const moved = new Map<HTMLElement, { readonly x: number; readonly y: number }>();
/** What stands on the ground and faces who comes along the road: where it lies says nothing about whether it is seen. */
const upright = new Set<HTMLElement>();
export function fade(el: HTMLElement, o: number): void {
	el.style.opacity = `${o}`;
	if (o <= 0.002) {
		hidden.add(el);
	} else {
		hidden.delete(el);
	}
}
export function place({ el, x: left, y: top, w, h }: Item, { x = 0, y = 0, z = 0, s = 1, o = 1 }: Pose): void {
	const much = drawn.get(el) ?? 1;
	// Its own lengths are as many times as long, these as well.
	const [ax, ay] = [left + x + (w * (1 - s)) / 2, top + y + (h * (1 - s)) / 2];
	el.style.transform = `translate3d(${ax / much}px, ${ay / much}px, ${z / much}px) scale(${s / much})`;
	moved.set(el, { x, y });
	fade(el, o);
}
/** Upright on the ground at `x`, its foot on the road, facing back along it. */
export function stand(item: Item, x: number, scale: number): void {
	upright.add(item.el);
	sharpen(item, 1);
	item.el.style.transform = `translate3d(${x}px, ${(-item.w * scale) / 2}px, ${item.h * scale}px) rotateZ(90deg) rotateX(-90deg) scale(${scale})`;
}
/** Lands from above, `at` its moment. */
export const lands = (t: number, at: number): Required<Pick<Pose, "o" | "s" | "z">> => ({
	o: part(t, at - 0.02, at + 0.1),
	s: mix(0.8, 1, spring(part(t, at, at + 0.7))),
	z: 110 * (1 - out(part(t, at, at + 0.5))),
});
/**
 * What isn't in the picture isn't drawn: it is a long way from the first day to the last. `until`: nor is what lies
 * further along than that.
 */

export function cull(rz: number, until?: number): void {
	for (const { el, x, y, w, h } of items) {
		const by = moved.get(el) ?? { x: 0, y: 0 };
		if (until !== undefined && x + by.x > until - 300 && !upright.has(el)) {
			fade(el, Number(el.style.opacity) * clamp((until - x - by.x) / 300));
		}
		const mid = seen(x + by.x + w / 2, y + by.y + h / 2);
		const wide = (Math.hypot(w, h) / 2 + 60) * Math.max(mid.k, 0.05) * 1.7;
		const outside =
			mid.k <= 0 ? Math.abs(rz) < 40 : mid.x < -wide || mid.x > 1920 + wide || mid.y < -wide || mid.y > 1080 + wide;
		const away = !upright.has(el) && (outside || (mid.k > 0 && mid.k < 0.03));
		el.style.visibility = hidden.has(el) || away ? "hidden" : "visible";
		if (upright.has(el)) {
			continue;
		}
		// Far down the road it is as dark as the road.
		if (Math.abs(rz) > 40) {
			el.style.filter = mid.k < 0.32 ? `brightness(${0.25 + 0.75 * clamp((mid.k - 0.03) / 0.29)})` : "";
		} else if (el.style.filter !== "") {
			el.style.filter = "";
		}
	}
}
/** Shows `html` in `el` only when it changes. */
const kept = new WeakMap<Element, string>();
export const show = (el: Element, html: string) => {
	if (kept.get(el) === html) {
		return;
	}
	kept.set(el, html);
	el.innerHTML = html;
};

// ---- Lines

export interface Line {
	readonly x: Float32Array;
	readonly y: Float32Array;
	readonly long: number;
}
/** How finely a line is drawn, and how round its corners are. */
const [STEP, ROUND] = [9, 38];
export function line(points: readonly (readonly [number, number])[]): Line {
	const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
	const towards = ([x, y]: readonly [number, number], [tx, ty]: readonly [number, number]) => {
		const far = Math.hypot(tx - x, ty - y);
		const k = Math.min(ROUND, far / 2) / far;
		return `${mix(x, tx, k)} ${mix(y, ty, k)}`;
	};
	path.setAttribute(
		"d",
		points
			.map((point, n) => {
				const [before, after] = [points[n - 1], points[n + 1]];
				if (before === undefined) {
					return `M${point.join(" ")}`;
				}
				if (after === undefined) {
					return `L${point.join(" ")}`;
				}
				return `L${towards(point, before)}Q${point.join(" ")} ${towards(point, after)}`;
			})
			.join(""),
	);
	const long = path.getTotalLength();
	const count = Math.ceil(long / STEP) + 1;
	const [x, y] = [new Float32Array(count), new Float32Array(count)];
	for (let n = 0; n < count; n++) {
		const at = path.getPointAtLength((long * n) / (count - 1));
		x[n] = at.x;
		y[n] = at.y;
	}
	return { x, y, long };
}
export const pointOn = ({ x, y }: Line, k: number) => {
	const at = clamp(k) * (x.length - 1);
	const [n, rest] = [Math.min(x.length - 2, Math.floor(at)), at - Math.min(x.length - 2, Math.floor(at))];
	return { x: mix(x[n]!, x[n + 1]!, rest), y: mix(y[n]!, y[n + 1]!, rest) };
};

const canvas = (id: string) => {
	const element = $<HTMLCanvasElement>(id) as unknown as HTMLCanvasElement;
	const dots = window.devicePixelRatio;
	element.width = 1920 * dots;
	element.height = 1080 * dots;
	// A light is hundreds of faint ones over each other: with eight bits a colour they add up to a pattern.
	const pen = element.getContext("2d", { colorType: "float16" } as CanvasRenderingContext2DSettings)!;
	return {
		pen,
		clear: () => {
			pen.setTransform(dots, 0, 0, dots, 0, 0);
			pen.globalAlpha = 1;
			pen.globalCompositeOperation = "source-over";
			pen.clearRect(0, 0, 1920, 1080);
		},
	};
};
export const under = canvas("#under");
export const over = canvas("#over");
const GRAIN = (() => {
	const tile = document.createElement("canvas");
	tile.width = tile.height = 512;
	const pen = tile.getContext("2d")!;
	const image = pen.createImageData(512, 512);
	for (let n = 0; n < image.data.length; n++) {
		image.data[n] = n % 4 === 3 ? 255 : 256 * dice(n * 0.37 + 5);
	}
	pen.putImageData(image, 0, 0);
	return tile;
})();
/**
 * A grain finer than the smallest step of a colour, another at each moment. A screen has 256 steps, and a soft light in
 * the dark is rings on it; a picture is several moments, and between them the steps are gone.
 */
export function grain({ pen }: { readonly pen: CanvasRenderingContext2D }, t: number): void {
	const [x, y] = [Math.floor(512 * dice(t * 977)), Math.floor(512 * dice(t * 1409 + 3))];
	pen.save();
	pen.setTransform(1, 0, 0, 1, -x, -y);
	pen.globalCompositeOperation = "lighter";
	pen.globalAlpha = 1.35 / 255;
	pen.fillStyle = pen.createPattern(GRAIN, "repeat")!;
	pen.fillRect(0, 0, pen.canvas.width + 512, pen.canvas.height + 512);
	pen.restore();
}

/** How much of the air is between here and there: what is far away is faint. */
const air = (k: number) => clamp((k - 0.035) / 0.2);
interface Dash {
	readonly on: number;
	readonly off: number;
	readonly at: number;
}
/** Draws `of` from `a` to `b` (parts of its length), `width` thick on the grid. */
export function stroke(of: Line, colour: string, width: number, alpha: number, a = 0, b = 1, dash?: Dash): void {
	const { pen } = under;
	if (alpha <= 0.004 || b <= a) {
		return;
	}
	const last = of.x.length - 1;
	const [first, final] = [a * last, b * last];
	pen.strokeStyle = colour;
	pen.lineCap = "butt";
	pen.lineJoin = "round";
	let started: number | undefined;
	let from: { x: number; y: number; k: number } | undefined;
	const finish = () => {
		if (started !== undefined) {
			pen.stroke();
		}
		started = undefined;
	};
	const whole = dash === undefined ? 0 : dash.on + dash.off;
	for (let n = Math.floor(first); n <= Math.ceil(final); n++) {
		const at = clamp(n, first, final);
		const point = pointOn(of, at / last);
		const on = seen(point.x, point.y);
		const lit = dash === undefined || ((((at / last) * of.long - dash.at) % whole) + whole) % whole < dash.on;
		if (on.k <= 0 || !lit || Math.abs(on.x - 960) > 3400 || Math.abs(on.y - 540) > 2600) {
			finish();
			from = on.k > 0 ? on : undefined;
			continue;
		}
		if (started === undefined || Math.abs(on.k / started - 1) > 0.06) {
			finish();
			pen.beginPath();
			pen.lineWidth = Math.max(0.9, width * on.k);
			pen.globalAlpha = alpha * air(on.k);
			if (from !== undefined) {
				pen.moveTo(from.x, from.y);
			} else {
				pen.moveTo(on.x, on.y);
			}
			started = on.k;
		}
		pen.lineTo(on.x, on.y);
		from = on;
	}
	finish();
}
/** An uplink: idle, or with work on it, which runs along it as in the app. `light`: how much of it can be seen. */
export function uplink(
	of: Line,
	t: number,
	drawn: number,
	live: number,
	colour = "#35dcff",
	back = false,
	light = 1,
): void {
	stroke(of, "#2a5a76", 2.8, light, 0, drawn);
	if (live <= 0) {
		return;
	}
	stroke(of, colour, 16, 0.24 * live, 0, drawn);
	stroke(of, colour, 3.6, live, 0, drawn, { on: 30, off: 24, at: (back ? -1 : 1) * t * 150 });
}
export function disc(x: number, y: number, radius: number, colour: string, alpha = 1, ring = 0): void {
	const on = seen(x, y);
	if (on.k <= 0 || on.x < -80 || on.x > 2000 || on.y < -80 || on.y > 1160) {
		return;
	}
	const { pen } = under;
	const r = Math.max(0.8, radius * on.k);
	pen.globalAlpha = alpha * air(on.k);
	pen.beginPath();
	pen.arc(on.x, on.y, r, 0, Math.PI * 2);
	if (ring > 0) {
		pen.strokeStyle = colour;
		pen.lineWidth = Math.max(0.7, ring * on.k);
		pen.stroke();
		return;
	}
	pen.fillStyle = colour;
	pen.fill();
	if (on.k * radius > 3) {
		pen.beginPath();
		pen.arc(on.x, on.y, r * 0.44, 0, Math.PI * 2);
		pen.fillStyle = "#05070b";
		pen.fill();
	}
}
/** A ring that runs out over the ground from `x`, `y`. */
export function ring(x: number, y: number, t: number, at: number, colour: string, size: number, much = 0.9): void {
	const k = part(t, at, at + 0.7);
	if (t < at || k >= 1) {
		return;
	}
	const { pen } = under;
	const radius = size * out(k);
	pen.strokeStyle = colour;
	pen.globalAlpha = much * (1 - k) ** 1.6;
	pen.beginPath();
	for (let n = 0; n <= 64; n++) {
		const turn = (n / 64) * Math.PI * 2;
		const on = seen(x + Math.cos(turn) * radius, y + Math.sin(turn) * radius);
		if (on.k <= 0) {
			return;
		}
		pen.lineWidth = Math.max(1, 13 * (1 - k) * on.k);
		if (n === 0) {
			pen.moveTo(on.x, on.y);
		} else {
			pen.lineTo(on.x, on.y);
		}
	}
	pen.stroke();
}
/** A commit on its branch, from `at` on. */
export function commit(x: number, y: number, t: number, at: number, colour: string, size = 11): void {
	if (t < at) {
		return;
	}
	const k = part(t, at, at + 0.6);
	if (k < 1) {
		disc(x, y, size + 46 * out(k), colour, 0.8 * (1 - k), 4 * (1 - k) + 0.5);
	}
	disc(x, y, size * mix(0.2, 1, spring(part(t, at, at + 0.4))), colour);
}

// ---- Lights: what runs along a line, and what flashes where it lands

export interface Light {
	readonly of: Line;
	readonly a: number;
	readonly b: number;
	readonly back?: boolean;
	readonly colour: string;
	readonly size?: number;
	readonly ease?: (k: number) => number;
	/** Its own time, where that isn't the film's; and how bright it is. */
	readonly clock?: (t: number) => number;
	readonly power?: (t: number) => number;
}
export const lights: Light[] = [];
/** Of how many lights a light's tail is made. */
const TAIL = 190;
export interface Flash {
	readonly x: number;
	readonly y: number;
	readonly at: number;
	readonly colour: string;
	readonly size: number;
}
export const flashes: Flash[] = [];
export function glow(x: number, y: number, radius: number, colour: string, alpha: number): void {
	if (alpha <= 0.004 || radius < 0.4 || x < -radius || x > 1920 + radius || y < -radius || y > 1080 + radius) {
		return;
	}
	const { pen } = over;
	const light = pen.createRadialGradient(x, y, 0, x, y, radius);
	light.addColorStop(0, colour);
	light.addColorStop(1, "transparent");
	pen.globalAlpha = Math.min(1, alpha);
	pen.fillStyle = light;
	pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
const dust = Array.from({ length: 640 }, (_, n) => ({
	x: -900 + dice(n) * 25_600,
	y: -2700 + dice(n + 1000) * 4200,
	z: -160 + dice(n + 2000) * 900,
	r: 0.6 + dice(n + 3000) * 1.5,
}));
/** How much light is on in the room, 0 to 1. */
export const room = { light: 1 };
export function drawLights(t: number, at = t): void {
	over.clear();
	over.pen.globalCompositeOperation = "lighter";
	for (const one of room.light > 0.01 ? dust : []) {
		const on = seen(one.x + Math.sin(at * 0.3 + one.r * 9) * 22, one.y + Math.cos(at * 0.26 + one.r * 7) * 20, one.z);
		if (on.k <= 0 || on.k > 3) {
			continue;
		}
		glow(
			on.x,
			on.y,
			Math.max(1.3, one.r * on.k * 2),
			"#9cc4e2",
			0.55 * room.light * air(on.k) * (1 - part(on.k, 1.8, 3)),
		);
	}
	for (const { of, a, b, back = false, colour, size = 1, ease = soft, clock, power } of lights) {
		const now = clock?.(t) ?? t;
		if (now < a || now > b + 0.3) {
			continue;
		}
		const go = ease(part(now, a, b));
		const fades = (1 - part(now, b, b + 0.3)) * (power?.(t) ?? 1);
		if (fades <= 0) {
			continue;
		}
		for (let tail = 0; tail < TAIL; tail++) {
			const at_ = go - (tail * (385 / TAIL) * size) / of.long;
			if (at_ < 0) {
				break;
			}
			const point = pointOn(of, back ? 1 - at_ : at_);
			const on = seen(point.x, point.y, 2);
			if (on.k <= 0) {
				continue;
			}
			const left = (1 - tail / TAIL) ** 2.4 * fades;
			// So close to each other that they are a streak, not beads.
			glow(on.x, on.y, 22 * on.k * size, colour, left * 0.26 * (70 / TAIL));
			if (tail < TAIL / 4) {
				glow(on.x, on.y, 8 * on.k * size, "#ffffff", left * 0.46 * (70 / TAIL));
			}
			if (tail === 0) {
				glow(on.x, on.y, 100 * on.k * size, colour, left * 0.5);
			}
		}
	}
	for (const { x, y, at: when, colour, size } of flashes) {
		const k = part(t, when, when + 0.9);
		if (t < when || k >= 1) {
			continue;
		}
		const on = seen(x, y, 6);
		if (on.k > 0) {
			glow(on.x, on.y, size * on.k * (0.35 + 0.65 * out(k)), colour, 0.75 * (1 - k) ** 2);
		}
	}
}

// ---- The ground

/** What the air looks like from a second on: each scene has its own light. */
const AIR: readonly (readonly [number, readonly [number, number, number]])[] = [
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
const airAt = (t: number, n: 0 | 1 | 2) =>
	Math.round(
		along(
			AIR.map(([at, colour]) => [at, colour[n]] as const),
			t,
		),
	);
/** From where to where along the way the days have marks of their own. */
export const unmarked: [number, number] = [0, 0];
/** Where the light that opens the grid starts: where its first card stands. */
const FIRST = { x: 210, y: -490 } as const;
/** `opened`: how long the threads have been gone, in seconds; below 0 it is a grid as always. `power`: how much light is on. */
export function drawGround({ x, y, s, rx, rz }: Camera, t: number, opened: number, power: number): void {
	const { pen } = under;
	under.clear();
	const [r, g, b] = [mix(5, airAt(t, 0), power), mix(7, airAt(t, 1), power), mix(11, airAt(t, 2), power)].map(
		Math.round,
	) as [number, number, number];
	const light = pen.createRadialGradient(1060, 360, 0, 1060, 360, 1280);
	light.addColorStop(0, `rgb(${r} ${g} ${b})`);
	light.addColorStop(
		0.55,
		`rgb(${Math.round(mix(5, r, 0.42))} ${Math.round(mix(7, g, 0.42))} ${Math.round(mix(11, b, 0.42))})`,
	);
	light.addColorStop(1, "#05070b");
	pen.fillStyle = light;
	pen.fillRect(0, 0, 1920, 1080);
	// The grid: only lines near enough to be told apart.
	const gap = s > 0.75 ? 40 : 200;
	// After the threads it has no end: lines as far as one can see, and a light that runs out over them.
	const endless = opened >= 0 ? part(rx, 12, 40) : 0;
	// Looking along the road, back or ahead, it goes far.
	const reach = (Math.abs(rz) > 40 ? 9000 : 2600) / Math.max(0.35, s);
	const [left, right] = [
		Math.floor((x - (rz < -40 ? 2500 : reach)) / gap) * gap,
		x + (rz > 40 ? 1500 : rz < -40 ? Math.min(reach, 9500) : reach),
	];
	const high = Math.max(2400, reach * 0.8);
	const [top, bottom] = [Math.floor((Math.min(0, y) - high) / gap) * gap, Math.max(0, y) + high];
	pen.strokeStyle = "#7fb4dc";
	const run = (ax: number, ay: number, bx: number, by: number, alpha: number) => {
		const parts = 24;
		let was = seen(ax, ay, -9);
		for (let n = 1; n <= parts; n++) {
			const is = seen(mix(ax, bx, n / parts), mix(ay, by, n / parts), -9);
			if (was.k > 0 && is.k > 0) {
				pen.globalAlpha = alpha * clamp(air(is.k) * 1.1);
				pen.lineWidth = Math.max(0.6, 1.1 * is.k);
				pen.beginPath();
				pen.moveTo(was.x, was.y);
				pen.lineTo(is.x, is.y);
				pen.stroke();
			}
			was = is;
		}
	};
	if (endless > 0) {
		drawEndless(x, y, endless, opened);
		// Up close it is the grid as it always is.
		if (endless === 1) {
			return;
		}
	}
	const near = (1 - endless) * power;
	for (let at = left; at < right; at += gap) {
		run(at, top, at, bottom, (at % 200 === 0 ? 0.15 : 0.062) * near);
	}
	for (let at = top; at < bottom; at += gap) {
		run(left, at, right, at, (at % 200 === 0 ? 0.15 : 0.062) * near);
	}
	// Along the way: a mark a day, a longer one a week.
	for (let day = Math.max(5, Math.floor((x - reach) / 100)); day < Math.min(232, (x + reach) / 100); day++) {
		if (day * 100 < unmarked[0] || day * 100 > unmarked[1]) {
			run(day * 100, 14, day * 100, 14 + (day % 7 === 1 ? 30 : 13), 0.5 * near);
		}
	}
}
/** The grid to the horizon, `much` of it: what the light from `FIRST` has reached. */
function drawEndless(x: number, y: number, much: number, opened: number): void {
	const { pen } = under;
	const front = 60_000 * part(opened, 0, 1.8) ** 1.95;
	const SPAN = 200;
	const line_ = (ax: number, ay: number, bx: number, by: number, strong: number) => {
		// Shorter pieces near, longer ones far: a line is straight, but its light isn't even.
		const parts = 46;
		let was = seen(ax, ay, -9);
		for (let n = 1; n <= parts; n++) {
			const k = n / parts;
			const [px, py] = [mix(ax, bx, k), mix(ay, by, k)];
			const is = seen(px, py, -9);
			if (was.k > 0 && is.k > 0 && !(was.x < -60 && is.x < -60) && !(was.x > 1980 && is.x > 1980)) {
				const away = Math.hypot(px - FIRST.x, py - FIRST.y);
				const reached = clamp((front - away) / (400 + away * 0.12));
				const crest = Math.exp(-(((front - away) / (420 + away * 0.17)) ** 2)) * (1 - part(opened, 1.25, 1.8));
				const alpha = (strong * reached + 1.5 * crest) * clamp((is.k - 0.018) / 0.12) * much;
				if (alpha > 0.004) {
					pen.globalAlpha = Math.min(1, alpha);
					pen.strokeStyle = crest > 0.12 ? "#8fe9ff" : "#7fb4dc";
					pen.lineWidth = Math.max(0.7, 1.6 * is.k * (1 + crest));
					pen.beginPath();
					pen.moveTo(was.x, was.y);
					pen.lineTo(is.x, is.y);
					pen.stroke();
				}
			}
			was = is;
		}
	};
	const [west, east] = [Math.floor((x - 26_000) / SPAN) * SPAN, x + 26_000];
	const [north, south] = [Math.floor((y - 60_000) / SPAN) * SPAN, y + 4600];
	for (let at = west; at < east; at += SPAN) {
		const far = Math.abs(at - x) > 9000;
		if (far && at % 1000 !== 0) {
			continue;
		}
		line_(at, south, at, north, at % 1000 === 0 ? 0.46 : 0.22);
	}
	for (let at = north; at < south; at += SPAN) {
		const far = y - at > 12_000;
		if (far && at % 1000 !== 0) {
			continue;
		}
		line_(west, at, east, at, at % 1000 === 0 ? 0.46 : 0.22);
	}
	// Where it reaches the horizon, that lights up, and stays a little lighter than it was.
	const edge = seen(x, y - 60_000, -9);
	const dawn = part(opened, 0.8, 1.35) * (0.55 - 0.3 * part(opened, 1.7, 3.6)) * much;
	if (edge.k > 0 && dawn > 0) {
		const light = pen.createRadialGradient(edge.x, 0, 0, edge.x, 0, 1250);
		light.addColorStop(0, "rgb(53 220 255 / 60%)");
		light.addColorStop(0.45, "rgb(53 220 255 / 16%)");
		light.addColorStop(1, "transparent");
		pen.globalAlpha = dawn;
		pen.fillStyle = light;
		pen.save();
		pen.translate(0, edge.y);
		pen.scale(1, 0.13);
		pen.fillRect(-200, -1250, 2320, 2500);
		pen.restore();
	}
}

/** Off until its moment, a flicker, then on. */
export const flicker = (t: number, at: number) =>
	t >= at + 0.32
		? 1
		: t < at
			? 0
			: t < at + 0.05
				? 1
				: t < at + 0.1
					? 0.15
					: t < at + 0.17
						? 0.9
						: t < at + 0.21
							? 0.4
							: 1;
/** Branches off main at `from`, runs along `y`, and comes back to it at `to`. */
export const branchOf = (from: number, to: number, y: number, bend = 200) =>
	line([
		[from, 0],
		[from + bend, 0],
		[from + bend, y],
		[to - bend, y],
		[to - bend, 0],
		[to, 0],
	]);
/** How far the head of a branch is, that leaves at `at` and is home at `home`: steady while it works, then quickly. */
export const headAt = (t: number, at: number, home: number, last = 0.35, far = 0.9) =>
	mix(0, far, part(t, at, home - last)) + (1 - far) * inOut(part(t, home - last, home));
