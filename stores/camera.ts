// Where on the grid the view is, and how close.

import { useSyncExternalStore } from "react";
import { type Box, type Camera, clampZoom, type Insets, type Point, zoomedTo } from "../geometry.ts";
import { keyOf } from "../kept.ts";
import { Signal } from "./signal.ts";

const still = () => globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Below this zoom a card's text can't be read: it says who it is in large instead. */
export const FAR = 0.5;

/** How much closer one step is. */
export const ZOOM_STEP = 1.25;

/** How long the view stands still before it rests. */
const REST = 130;

/** How long a glide takes, and how softly it ends. */
const GLIDE = 320;
const EASE = 3;
/** How long after the last move where the view is gets written down. */
const SAVE = 250;

/** The camera of the sector shown, kept per grid and sector on this device. */
export class CameraStore extends Signal {
	value: Camera = { x: 0, y: 0, zoom: 1 };
	size = { width: 0, height: 0 };
	/** Whether it is too far away for a card's text: decided once the view rests, so a zoom swaps nothing under way. */
	far = false;
	moving = false;
	#key = "";
	#frame = 0;
	#saving: ReturnType<typeof setTimeout> | undefined;
	#rest: ReturnType<typeof setTimeout> | undefined;

	/** Shows `key`'s camera as it was left; whether there was one. */
	open(key: string): boolean {
		this.#key = key;
		cancelAnimationFrame(this.#frame);
		const kept = stored(key);
		if (kept !== undefined) {
			this.jump(kept);
		}
		return kept !== undefined;
	}

	set(next: Camera): void {
		cancelAnimationFrame(this.#frame);
		this.#put(next);
	}

	/** Is there at once, at rest: a view opened, not one moved. */
	jump(to: Camera): void {
		this.set(to);
		clearTimeout(this.#rest);
		this.#settle();
	}

	panBy(dx: number, dy: number): void {
		const { x, y, zoom } = this.value;
		this.set({ x: x - dx / zoom, y: y - dy / zoom, zoom });
	}

	zoomBy(factor: number, at: Point = { x: this.size.width / 2, y: this.size.height / 2 }): void {
		this.set(zoomedTo(this.value, this.value.zoom * factor, at));
	}

	/** Moves there smoothly: a jump the eye can follow. */
	glide(to: Camera, ms = GLIDE): void {
		cancelAnimationFrame(this.#frame);
		if (still()) {
			this.#put(to);
			return;
		}
		const from = this.value;
		const { width, height } = this.size;
		// The middle of the view and the zoom go evenly, so what is shown doesn't swing by.
		const middle = (camera: Camera) => ({
			x: camera.x + width / 2 / camera.zoom,
			y: camera.y + height / 2 / camera.zoom,
		});
		const [start, end] = [middle(from), middle(to)];
		const began = performance.now();
		const step = (now: number) => {
			const part = Math.min(1, (now - began) / ms);
			const eased = 1 - (1 - part) ** EASE;
			const zoom = clampZoom(from.zoom * (to.zoom / from.zoom) ** eased);
			this.#put({
				x: start.x + (end.x - start.x) * eased - width / 2 / zoom,
				y: start.y + (end.y - start.y) * eased - height / 2 / zoom,
				zoom,
			});
			if (part < 1) {
				this.#frame = requestAnimationFrame(step);
			}
		};
		this.#frame = requestAnimationFrame(step);
	}

	resize(width: number, height: number): void {
		if (this.size.width === width && this.size.height === height) {
			return;
		}
		this.size = { width, height };
		this.tell();
	}

	/** What of the grid shows. */
	view(): Box {
		const { x, y, zoom } = this.value;
		return { x, y, w: this.size.width / zoom, h: this.size.height / zoom };
	}

	stop(): void {
		cancelAnimationFrame(this.#frame);
		clearTimeout(this.#saving);
		clearTimeout(this.#rest);
	}

	#settle(): void {
		this.moving = false;
		const far = this.value.zoom < FAR;
		if (far === this.far) {
			return;
		}
		this.far = far;
		this.tell();
	}

	#put(next: Camera): void {
		this.value = next;
		this.moving = true;
		clearTimeout(this.#rest);
		this.#rest = setTimeout(() => this.#settle(), REST);
		this.tell();
		clearTimeout(this.#saving);
		const key = this.#key;
		this.#saving = setTimeout(() => {
			try {
				localStorage.setItem(keyOf(`camera.${key}`), JSON.stringify(next));
			} catch {
				// A full or closed storage only forgets where the view was.
			}
		}, SAVE);
	}
}

function stored(key: string): Camera | undefined {
	try {
		const value = JSON.parse(localStorage.getItem(keyOf(`camera.${key}`)) ?? "null") as Camera | null;
		return value !== null && [value.x, value.y, value.zoom].every(Number.isFinite) ? value : undefined;
	} catch {
		return undefined;
	}
}

/** Room the floating controls take at each edge: what a fit keeps clear. */
export const INSETS: Insets = { top: 72, right: 48, bottom: 96, left: 48 };

export function useCamera<T>(store: CameraStore, pick: (store: CameraStore) => T): T {
	return useSyncExternalStore(store.subscribe, () => pick(store));
}
