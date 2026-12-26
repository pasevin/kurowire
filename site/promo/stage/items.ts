// What stands on the grid: elements the browser turns in space, put there once and moved at every moment.

import { sure } from "../../../sure.ts";
import type { Run } from "../beats.ts";
import { clamp, mix, out, part, spring } from "../easing.ts";
import { find } from "../page.ts";
import { type Camera, isAlongRoad, type Seen, seen } from "./camera.ts";

const runs: Run[] = [];
/** Does this at every moment at which the grid is in the picture. */
export const each = (run: Run) => runs.push(run);
/** All that stands on the grid, as it is at `t`. */
export function moveAll(t: number): void {
	for (const run of runs) {
		run(t);
	}
}

export interface Item {
	readonly el: HTMLElement;
	readonly x: number;
	readonly y: number;
	readonly w: number;
	readonly h: number;
}
export type Box = readonly [x: number, y: number, w: number, h: number];
const world = find("#world");
const items: Item[] = [];
/** Puts `html` on the grid. Where two meet, the later one lies over the other. */
export function put(html: string, [x, y, w, h]: Box, className: string): Item {
	const el = document.createElement("div");
	el.className = className;
	el.style.width = `${w}px`;
	el.style.height = `${h}px`;
	el.innerHTML = html;
	world.append(el);
	const item = { el, x, y, w, h };
	items.push(item);
	enlarge(item, 1.5);
	place(item, {});
	return item;
}

/** How many times as large as it is each is drawn: the camera comes close, and the browser enlarges what it has drawn. */
const larger = new Map<HTMLElement, number>();
function enlarge({ el }: Item, much: number): void {
	larger.set(el, much);
	el.style.zoom = `${much}`;
}
/** What one doesn't see: it needn't be drawn. */
const hidden = new Set<HTMLElement>();
export function fade(el: HTMLElement, o: number): void {
	el.style.opacity = `${o}`;
	if (o <= 0.002) {
		hidden.add(el);
	} else {
		hidden.delete(el);
	}
}
/** How far from where it was put something is, how large, and how much of it is there. */
export interface Pose {
	x?: number;
	y?: number;
	z?: number;
	s?: number;
	o?: number;
}
/** How far each is from where it was put. */
const moved = new Map<HTMLElement, { readonly x: number; readonly y: number }>();
export function place({ el, x: left, y: top, w, h }: Item, { x = 0, y = 0, z = 0, s = 1, o = 1 }: Pose): void {
	const much = sure(larger.get(el));
	// Its own lengths are as many times as long, these as well.
	const [ax, ay] = [left + x + (w * (1 - s)) / 2, top + y + (h * (1 - s)) / 2];
	el.style.transform = `translate3d(${ax / much}px, ${ay / much}px, ${z / much}px) scale(${s / much})`;
	moved.set(el, { x, y });
	fade(el, o);
}
/** Lands from above, `at` its moment. */
export const lands = (t: number, at: number): Required<Pick<Pose, "o" | "s" | "z">> => ({
	o: part(t, at - 0.02, at + 0.1),
	s: mix(0.8, 1, spring(part(t, at, at + 0.7))),
	z: 110 * (1 - out(part(t, at, at + 0.5))),
});

/** What stands on the ground and faces who comes along the road: where it lies says nothing about whether it is seen. */
const upright = new Set<HTMLElement>();
/** Upright on the ground at `x`, its foot on the road, facing back along it. */
export function stand(item: Item, x: number, scale: number): void {
	upright.add(item.el);
	enlarge(item, 1);
	item.el.style.transform = `translate3d(${x}px, ${(-item.w * scale) / 2}px, ${item.h * scale}px) rotateZ(90deg) rotateX(-90deg) scale(${scale})`;
}

/**
 * What isn't in the picture isn't drawn: it is a long way from the first day to the last. `until`: nor is what lies
 * further along than that.
 */
export function cull(view: Camera, until = Number.POSITIVE_INFINITY): void {
	const road = isAlongRoad(view);
	for (const { el, x: left, y: top, w, h } of items) {
		if (upright.has(el)) {
			el.style.visibility = hidden.has(el) ? "hidden" : "visible";
			continue;
		}
		const by = sure(moved.get(el));
		const [x, y] = [left + by.x, top + by.y];
		if (x > until - 300) {
			fade(el, Number(el.style.opacity) * clamp((until - x) / 300));
		}
		const middle = seen(x + w / 2, y + h / 2);
		const there = !hidden.has(el) && inPicture(middle, Math.hypot(w, h), road);
		el.style.visibility = there ? "visible" : "hidden";
		// Far down the road it is as dark as the road.
		const dark = road && middle.k < 0.32;
		el.style.filter = dark ? `brightness(${0.25 + 0.75 * clamp((middle.k - 0.03) / 0.29)})` : "";
	}
}
/** Whether a card whose middle is there, and that is `across` from corner to corner, reaches into the picture. */
function inPicture({ x, y, k }: Seen, across: number, road: boolean): boolean {
	if (k <= 0) {
		return road;
	}
	const reach = (across / 2 + 60) * Math.max(k, 0.05) * 1.7;
	return k >= 0.03 && x >= -reach && x <= 1920 + reach && y >= -reach && y <= 1080 + reach;
}
