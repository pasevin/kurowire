// What the hints for the first time are made of (`hints.tsx`): a finger of light, and what it does, beat by beat. The map or
// the page goes along with it.

import type { Camera, Point } from "../geometry.ts";
import type { Scene } from "../grid/scene.ts";
import { peek } from "./pager.tsx";
import { raise } from "./world.ts";

interface Beat {
	readonly ms: number;
	/** `part`: how far it is through, 0 to 1, slow at both ends. */
	readonly draw?: (part: number) => void;
}
const HALF = 0.5;
const smooth = (part: number): number => (part < HALF ? 2 * part * part : 1 - (2 - 2 * part) ** 2 / 2);

/** Plays `beats` one after the other, `rounds` times, and answers how to stop it before. `end`: it was seen to its end once. */
export function play(beats: readonly Beat[], rounds: number, end: () => void): () => void {
	const all = Array.from({ length: rounds }, () => beats).flat();
	let frame = 0;
	let at = 0;
	let began = performance.now();
	const step = (now: number) => {
		const beat = all[at];
		if (beat === undefined) {
			end();
			return;
		}
		const part = Math.min(1, Math.max(0, now - began) / beat.ms);
		beat.draw?.(smooth(part));
		if (part === 1) {
			at += 1;
			began = now;
		}
		frame = requestAnimationFrame(step);
	};
	frame = requestAnimationFrame(step);
	return () => {
		cancelAnimationFrame(frame);
		if (at >= beats.length) {
			end();
		}
	};
}

/** How much larger a finger is as it comes, and as it leaves. */
const SIZES = { comes: 0.4, leaves: 0.3 };
/** A finger of light: it comes down, it goes along, it leaves. */
export class Light {
	readonly #element: HTMLElement;
	#at: Point = { x: 0, y: 0 };

	constructor(element: HTMLElement) {
		this.#element = element;
	}
	at(at: Point): void {
		this.#at = at;
		this.#draw(1, 1);
	}
	/** Down on the glass, 0 to 1. */
	comes(at: Point, part: number): void {
		this.#at = at;
		this.#draw(1 + SIZES.comes * (1 - part), part);
	}
	leaves(part: number): void {
		this.#draw(1 + SIZES.leaves * part, 1 - part);
	}
	/** How long it has held already, 0 to 1. */
	holds(part: number): void {
		const fill = this.#element.firstElementChild;
		if (fill instanceof HTMLElement) {
			fill.style.transform = `scale(${part})`;
		}
	}
	#draw(size: number, light: number): void {
		const { x, y } = this.#at;
		this.#element.style.transform = `translate(${x}px, ${y}px) scale(${size})`;
		this.#element.style.opacity = String(light);
	}
}

/** How long a finger takes to come and to leave, and how long it is over before it begins again. */
const COMES = 180;
const LEAVES = 200;
/** Where one finger moves the map, in parts of the screen, and how far, in pixels. */
const PAN = { x: 0.64, y: 0.56, by: { x: -84, y: -52 }, ms: 800, back: 420 };
/** Where two part, how far each is from the middle, in pixels, and by how much the map grows. */
const ZOOM = { y: 0.45, from: 34, to: 78, by: 0.42, ms: 800, back: 700, pause: 700, dx: 0.8, dy: 0.6 };

/** One finger moves the map, then two zoom it. */
export function movesOf({ camera }: Pick<Scene, "camera">, one: Light, two: Light): readonly Beat[] {
	const from = camera.value;
	const { width: w, height: h } = camera.size;
	const { by } = PAN;
	const at = (part: number) => ({ x: w * PAN.x + by.x * part, y: h * PAN.y + by.y * part });
	const shift = (part: number) =>
		camera.set({ ...from, x: from.x - (by.x * part) / from.zoom, y: from.y - (by.y * part) / from.zoom });
	const middle = { x: w / 2, y: h * ZOOM.y };
	/** The two of them, so far from the middle, each to its side. */
	const apart = (px: number): readonly [Point, Point] => [
		{ x: middle.x - px * ZOOM.dx, y: middle.y + px * ZOOM.dy },
		{ x: middle.x + px * ZOOM.dx, y: middle.y - px * ZOOM.dy },
	];
	const zoom = (part: number) => {
		const [a, b] = apart(ZOOM.from + (ZOOM.to - ZOOM.from) * part);
		one.at(a);
		two.at(b);
		const next = from.zoom * (1 + ZOOM.by * part);
		const to: Camera = {
			x: from.x + middle.x / from.zoom - middle.x / next,
			y: from.y + middle.y / from.zoom - middle.y / next,
			zoom: next,
		};
		camera.set(to);
	};
	const [a, b] = apart(ZOOM.from);
	return [
		{ ms: COMES, draw: (part) => one.comes(at(0), part) },
		{
			ms: PAN.ms,
			draw: (part) => {
				one.at(at(part));
				shift(part);
			},
		},
		{ ms: LEAVES, draw: (part) => one.leaves(part) },
		{ ms: PAN.back, draw: (part) => shift(1 - part) },
		{
			ms: COMES,
			draw: (part) => {
				one.comes(a, part);
				two.comes(b, part);
			},
		},
		{ ms: ZOOM.ms, draw: zoom },
		{ ms: ZOOM.back, draw: (part) => zoom(1 - part) },
		{
			ms: LEAVES,
			draw: (part) => {
				one.leaves(part);
				two.leaves(part);
			},
		},
		{ ms: ZOOM.pause },
	];
}

const SWIPE = { x: 0.76, y: 0.52, by: 112, ms: 750, stays: 160, back: 420, pause: 900 };
/** The page goes along to the side, so far that one sees who is next, and comes back. */
export function swipesOf({ width: w, height: h }: { readonly width: number; readonly height: number }, one: Light) {
	const at = (part: number) => ({ x: w * SWIPE.x - SWIPE.by * part, y: h * SWIPE.y });
	const beats: readonly Beat[] = [
		{ ms: COMES, draw: (part) => one.comes(at(0), part) },
		{
			ms: SWIPE.ms,
			draw: (part) => {
				one.at(at(part));
				peek((SWIPE.by * part) / w);
			},
		},
		{ ms: SWIPE.stays },
		{
			ms: SWIPE.back,
			draw: (part) => {
				one.leaves(Math.min(1, part * 2));
				peek((SWIPE.by * (1 - part)) / w);
			},
		},
		{ ms: SWIPE.pause },
	];
	return beats;
}

/** Where a card is held, in parts of it, how long until it comes off the ground, and how far it goes up then. */
const HOLD = { y: 0.62, ms: 420, lifts: 160, by: -34, up: 420, stays: 140, down: 380, pause: 900 };
/** Where on a card at `rect` a finger is that holds it. */
export const holdAt = ({ x, y, width, height }: DOMRectReadOnly): Point => ({
	x: x + width / 2,
	y: y + height * HOLD.y,
});
/** A card under a finger that stays comes off the ground, goes along, and is put back. */
export function holdsOf(card: HTMLElement, rect: DOMRectReadOnly, one: Light): readonly Beat[] {
	const { x, y } = holdAt(rect);
	const carry = (part: number) => {
		one.at({ x, y: y + HOLD.by * part });
		card.style.transform = part === 0 ? "" : `translateY(${HOLD.by * part}px)`;
	};
	return [
		{ ms: COMES, draw: (part) => one.comes({ x, y }, part) },
		{ ms: HOLD.ms, draw: (part) => one.holds(part) },
		{ ms: HOLD.lifts, draw: () => raise(card, "data-held") },
		{ ms: HOLD.up, draw: carry },
		{ ms: HOLD.stays },
		{ ms: HOLD.down, draw: (part) => carry(1 - part) },
		{
			ms: COMES,
			draw: (part) => {
				raise(card, "data-held", false);
				one.holds(1 - part);
				one.leaves(part);
			},
		},
		{ ms: HOLD.pause },
	];
}
/** What a hint had moved of `card` goes back to its place, wherever that was. */
export function putBack(card: HTMLElement): void {
	raise(card, "data-held", false);
	const { transform } = card.style;
	if (transform !== "") {
		card.style.transform = "";
		card.animate([{ transform }, { transform: "none" }], { duration: 140, easing: "ease-out" });
	}
}
