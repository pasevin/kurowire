// The lights over the cards: what runs along a line, what flashes where it lands, and the dust in the air. Whatever
// happens on the grid adds its own, once; from then on they come and go by the film's time.

import { dice, out, part, soft } from "../easing.ts";
import { wipe } from "../pen.ts";
import { seen } from "./camera.ts";
import { air, over as pen } from "./canvas.ts";
import { type Line, pointOn } from "./line.ts";

/** Runs along `of` from second `a` to second `b`, or back along it. */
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

/** A round light in the picture, brightest in its middle. */
export function glow(x: number, y: number, radius: number, colour: string, alpha: number): void {
	if (alpha <= 0.004 || radius < 0.4 || x < -radius || x > 1920 + radius || y < -radius || y > 1080 + radius) {
		return;
	}
	const light = pen.createRadialGradient(x, y, 0, x, y, radius);
	light.addColorStop(0, colour);
	light.addColorStop(1, "transparent");
	pen.globalAlpha = Math.min(1, alpha);
	pen.fillStyle = light;
	pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

const DUST = Array.from({ length: 640 }, (_, n) => ({
	x: -900 + dice(n) * 25_600,
	y: -2700 + dice(n + 1000) * 4200,
	z: -160 + dice(n + 2000) * 900,
	r: 0.6 + dice(n + 3000) * 1.5,
}));
/** `light`: how much light is on for it to be seen in. */
function drawDust(t: number, light: number): void {
	for (const { x, y, z, r } of DUST) {
		const on = seen(x + Math.sin(t * 0.3 + r * 9) * 22, y + Math.cos(t * 0.26 + r * 7) * 20, z);
		if (on.k > 0 && on.k <= 3) {
			const much = 0.55 * light * air(on.k) * (1 - part(on.k, 1.8, 3));
			glow(on.x, on.y, Math.max(1.3, r * on.k * 2), "#9cc4e2", much);
		}
	}
}
/** A light with its head after `head` of its way, and its tail behind it: hundreds of small ones over each other. */
function drawStreak({ of, back = false, colour, size = 1 }: Light, head: number, much: number): void {
	for (let tail = 0; tail < TAIL; tail++) {
		const along = head - (tail * (385 / TAIL) * size) / of.long;
		if (along < 0) {
			break;
		}
		const { x, y } = pointOn(of, back ? 1 - along : along);
		const on = seen(x, y, 2);
		if (on.k <= 0) {
			continue;
		}
		const left = (1 - tail / TAIL) ** 2.4 * much;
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
function drawLight(light: Light, t: number): void {
	const { a, b, ease = soft, clock, power } = light;
	const now = clock?.(t) ?? t;
	if (now < a || now > b + 0.3) {
		return;
	}
	const much = (1 - part(now, b, b + 0.3)) * (power?.(t) ?? 1);
	if (much > 0) {
		drawStreak(light, ease(part(now, a, b)), much);
	}
}
function drawFlash({ x, y, at, colour, size }: Flash, t: number): void {
	const k = part(t, at, at + 0.9);
	if (t < at || k >= 1) {
		return;
	}
	const on = seen(x, y, 6);
	if (on.k > 0) {
		glow(on.x, on.y, size * on.k * (0.35 + 0.65 * out(k)), colour, 0.75 * (1 - k) ** 2);
	}
}
/** `light`: how much light is on, 0 to 1. The dust goes by the film's own time, `real`, also while that is wound back. */
export function drawLights(t: number, real: number, light: number): void {
	wipe(pen);
	pen.globalCompositeOperation = "lighter";
	if (light > 0.01) {
		drawDust(real, light);
	}
	for (const one of lights) {
		drawLight(one, t);
	}
	for (const flash of flashes) {
		drawFlash(flash, t);
	}
}
