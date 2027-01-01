// The fingers on the map. One moves it, two zoom it, a tap opens a card, holding lifts one. Nothing on the map scrolls or is
// pressed by itself, so every finger there is the map's. All that moves is where the view is (`stores/camera.ts`): nothing is
// drawn for it.

import type { PointerEvent as ReactPointerEvent } from "react";
import { boundsOf, type Camera, type Placed, type Point, toGrid } from "../geometry.ts";
import type { Gesture } from "../grid/gestures.ts";
import { NO_MARKS } from "../grid/marks.tsx";
import type { Scene } from "../grid/scene.ts";
import { did } from "./known.ts";
import { isStill } from "./motion.ts";
import { abreastAt, atCard, HIT, nearest, pastEnd, rangeOf, readingAt, restOf, softly, TOUGH } from "./sizes.ts";
import { elementOf, raise } from "./world.ts";

/** What a finger is on. */
const CARD = ":is([data-kurowire-card], [data-kurowire-cell], [data-kurowire-group])";
/** A row of a card that holds several, and how high one is at least that a finger hits, in pixels. */
const ROW = "[data-row]";
const ROW_HIT = 43;
/** What floats over the map has presses of its own. */
const SOLID = "[data-kurowire-solid]";

/** How long a finger rests on a card before that gives way under it: not where it only begins to move the map. */
const GIVES = 60;
/** How far a finger goes, in pixels, before it moves something; how long it stays to hold. */
const SLACK = 8;
const HOLD = 420;
/** How soon a second tap follows, and how near. */
const TWICE = { ms: 300, px: 32 };
/** So far a thumb slides after two taps for twice the size. */
const DOUBLE = 130;
/** The map glides so long, and softly; back to where it may be a little sooner. */
const GLIDE = { ms: 300, back: 260, ease: 4 };
/** What a throw keeps of its speed in a millisecond, and past the last card; how slow it ends, and what of it counts. */
const ROLL = { keeps: 0.9965, past: 0.98, until: 0.04, counts: 90, least: 8, longest: 40 };
/** The last places of a finger, for how fast it was. */
const TRAIL = 12;
/** So far off, in pixels, or by so much, the map isn't where it should rest. */
const OFF = { px: 0.5, zoom: 0.001 };
/** How much a trackpad's pinch zooms by what it says. */
const WHEEL = 0.01;

interface Finger extends Point {
	readonly id: number;
}
interface Timed extends Point {
	readonly t: number;
}
type Two = readonly [Point, Point];

type Doing =
	/** Down, and nothing yet; `slides`: it is the second of two, and zooms if it moves. */
	/** `on`: the card it went down on, and `held` what that holds there. */
	| {
			readonly kind: "press";
			readonly from: Point;
			readonly on: string | undefined;
			readonly held: string | undefined;
			readonly slides: boolean;
	  }
	| { readonly kind: "pan"; last: Point }
	| { readonly kind: "slide"; readonly from: Point; readonly camera: Camera }
	| { readonly kind: "pinch"; readonly from: Two; readonly camera: Camera }
	/** It holds a card; `moved`: it has gone somewhere with it. */
	| {
			readonly kind: "lift";
			readonly id: string;
			readonly from: Point;
			readonly held: Gesture;
			moved: boolean;
	  }
	| { readonly kind: "none" };

/** What comes of a finger. */
export interface Told {
	/** A tap on a card large enough to be hit. `held`: what it holds, where the tap was on the row of that. */
	readonly open: (id: string, held: string | undefined) => void;
	/** Held and let go of where it was: what one can do with it. On bare ground: what can be put there. */
	readonly menu: (id: string | undefined, at: Point) => void;
	/** Lifts a card, as one moves it. `aims`: how far from the finger what counts is, in pixels. */
	readonly lift: (id: string, event: ReactPointerEvent, aims: Point) => Gesture;
	/** Lets go of it where it is. */
	readonly land: (id: string, end: () => void) => void;
	/** Which one is in the hand; `undefined`: none is any more. */
	readonly hold: (id: string | undefined) => void;
}

const apart = (a: Point, b: Point): number => Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
const middle = ([a, b]: Two): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const isSolid = ({ target }: Event): boolean => target instanceof Element && target.closest(SOLID) !== null;
/** The row at `target`, if a finger hits that alone. */
function rowAt(target: Element | null): HTMLElement | undefined {
	const row = target?.closest<HTMLElement>(ROW) ?? undefined;
	return row !== undefined && row.getBoundingClientRect().height >= ROW_HIT ? row : undefined;
}
const idOf = ({ dataset }: HTMLElement): string | undefined =>
	dataset.kurowireCard ?? dataset.kurowireCell ?? dataset.kurowireGroup;

export class Hand {
	readonly #scene: Scene;
	readonly #told: Told;
	readonly #fingers: Finger[] = [];
	#doing: Doing = { kind: "none" };
	#hold: ReturnType<typeof setTimeout> | undefined;
	#press: ReturnType<typeof setTimeout> | undefined;
	#given: HTMLElement | undefined;
	#tapped: Timed | undefined;
	#trail: Timed[] = [];

	constructor(scene: Scene, told: Told) {
		this.#scene = scene;
		this.#told = told;
	}

	/** Hears the fingers on `stage` until what it answers is called. */
	attach(stage: HTMLElement): () => void {
		const heard = new AbortController();
		const { signal } = heard;
		const active = { signal, passive: false };
		stage.addEventListener("pointerdown", this.#down, { signal });
		stage.addEventListener("pointermove", this.#move, { signal });
		stage.addEventListener("pointerup", this.#up, { signal });
		stage.addEventListener("pointercancel", this.#cancel, { signal });
		stage.addEventListener("wheel", this.#wheel, active);
		stage.addEventListener("contextmenu", (event) => event.preventDefault(), { signal });
		// What a tap opened lies under the finger by now: the click that follows would press something in it.
		stage.addEventListener(
			"touchend",
			(event) => {
				if (event.cancelable && !isSolid(event)) {
					event.preventDefault();
				}
			},
			active,
		);
		return () => {
			heard.abort();
			this.#unpress();
		};
	}

	get #boxes(): readonly Placed[] {
		return this.#scene.boxes.all();
	}
	#pointOf({ clientX, clientY }: MouseEvent): Point {
		const { left, top } = this.#scene.stage.current?.getBoundingClientRect() ?? { left: 0, top: 0 };
		return { x: clientX - left, y: clientY - top };
	}
	#glide(to: Camera, ms = GLIDE.ms): void {
		this.#scene.camera.glide(to, ms, GLIDE.ease);
	}

	readonly #down = (event: PointerEvent): void => {
		if (event.button !== 0 || isSolid(event)) {
			return;
		}
		const at = this.#pointOf(event);
		if (event.isPrimary) {
			// There is no other one on the screen, whatever wasn't heard of the last.
			this.#fingers.length = 0;
		}
		this.#fingers.push({ id: event.pointerId, ...at });
		this.#capture(event.pointerId);
		this.#unpress();
		if (this.#fingers.length > 1) {
			this.#second();
			return;
		}
		const { camera } = this.#scene;
		const wasGoing = camera.isGoing;
		camera.halt();
		this.#trail = [{ ...at, t: event.timeStamp }];
		// A finger on a map that still rolls stops it, and opens nothing.
		this.#doing = wasGoing ? { kind: "pan", last: at } : this.#pressed(event, at);
	};

	/** The finger is the map's wherever it goes. One that is lifted by now can't be held any more. */
	#capture(finger: number): void {
		try {
			this.#scene.stage.current?.setPointerCapture(finger);
		} catch {
			// What it began ends with its own `pointerup`.
		}
	}

	#pressed(event: PointerEvent, at: Point): Doing {
		const target = event.target instanceof Element ? event.target : null;
		const card = target?.closest<HTMLElement>(CARD) ?? null;
		const on = card === null ? undefined : idOf(card);
		const row = rowAt(target);
		const { t, ...last } = this.#tapped ?? { t: Number.NEGATIVE_INFINITY, ...at };
		const slides = on === undefined && event.timeStamp - t < TWICE.ms && apart(last, at) < TWICE.px;
		if (!slides) {
			this.#hold = setTimeout(() => this.#held(event, at, on), HOLD);
		}
		if (card !== null) {
			this.#press = setTimeout(() => {
				this.#given = row ?? card;
				this.#given.setAttribute("data-pressed", "");
			}, GIVES);
		}
		return { kind: "press", from: at, on, held: row?.dataset.row, slides };
	}

	#unpress(): void {
		clearTimeout(this.#hold);
		clearTimeout(this.#press);
		this.#given?.removeAttribute("data-pressed");
		this.#given = undefined;
	}

	/** Two are down: whatever the first began is dropped. */
	#second(): void {
		const [a, b] = this.#fingers;
		if (this.#fingers.length > 2 || a === undefined || b === undefined) {
			return;
		}
		this.#scene.camera.halt();
		this.#letDown();
		this.#scene.pinching.current = true;
		did("move");
		this.#doing = { kind: "pinch", from: [a, b], camera: this.#scene.camera.value };
	}

	#held(event: PointerEvent, from: Point, on: string | undefined): void {
		this.#unpress();
		this.#doing = { kind: "none" };
		if (on === undefined) {
			this.#told.menu(undefined, toGrid(this.#scene.camera.value, from));
			return;
		}
		this.#scene.pinching.current = true;
		did("hold");
		const held = this.#told.lift(on, event as unknown as ReactPointerEvent, this.#aimsOf(on, from));
		this.#told.hold(on);
		raise(this.#cardOf(on), "data-held");
		this.#doing = { kind: "lift", id: on, from, held, moved: false };
	}
	/** From the finger to the middle of the card: the finger hides what is under it, so one aims with the card. */
	#aimsOf(id: string, from: Point): Point {
		const { boxes, camera } = this.#scene;
		const { x, y, zoom } = camera.value;
		const box = boxes.drawnOf(id);
		return box === undefined
			? { x: 0, y: 0 }
			: { x: (box.x + box.w / 2 - x) * zoom - from.x, y: (box.y + box.h / 2 - y) * zoom - from.y };
	}
	#cardOf(id: string): HTMLElement | undefined {
		return elementOf(this.#scene.stage, id);
	}
	/** What was lifted stands where it was. */
	#letDown(): void {
		if (this.#doing.kind === "lift") {
			this.#doing.held.drop?.();
			this.#scene.boxes.drop();
			this.#scene.mark(NO_MARKS);
			raise(this.#cardOf(this.#doing.id), "data-held", false);
			this.#told.hold(undefined);
		}
		this.#doing = { kind: "none" };
	}

	readonly #move = (event: PointerEvent): void => {
		const finger = this.#fingers.findIndex(({ id }) => id === event.pointerId);
		if (finger === -1) {
			return;
		}
		const at = this.#pointOf(event);
		this.#fingers[finger] = { id: event.pointerId, ...at };
		const doing = this.#doing;
		const { camera } = this.#scene;
		switch (doing.kind) {
			case "press":
				if (apart(doing.from, at) >= SLACK) {
					did("move");
					this.#unpress();
					this.#doing = doing.slides
						? { kind: "slide", from: doing.from, camera: camera.value }
						: { kind: "pan", last: at };
				}
				break;
			case "pan":
				camera.set(this.#shifted(at.x - doing.last.x, at.y - doing.last.y));
				doing.last = at;
				this.#trail = [...this.#trail.slice(1 - TRAIL), { ...at, t: event.timeStamp }];
				break;
			case "slide":
				this.#zoom(doing.camera, 2 ** ((at.y - doing.from.y) / DOUBLE), doing.from);
				break;
			case "pinch":
				this.#pinch(doing);
				break;
			case "lift":
				doing.moved ||= apart(doing.from, at) > SLACK;
				if (doing.moved) {
					doing.held.move(event as unknown as ReactPointerEvent);
				}
				break;
			case "none":
				break;
		}
	};

	/** The view as a finger moves it so far, in pixels: past its end it goes along less. */
	#shifted(dx: number, dy: number): Camera {
		const { x, y, zoom } = this.#scene.camera.value;
		const past = this.#past;
		const part = (gone: number, by: number) => (gone !== 0 && Math.sign(gone) === -Math.sign(by) ? TOUGH : 1);
		return { x: x - (dx / zoom) * part(past.x, dx), y: y - (dy / zoom) * part(past.y, dy), zoom };
	}
	get #past(): Point {
		const { camera } = this.#scene;
		return pastEnd(camera.value, boundsOf(this.#boxes), camera.size);
	}
	#zoom(from: Camera, by: number, at: Point): void {
		const { camera } = this.#scene;
		camera.set(softly(from, from.zoom * by, at, rangeOf(this.#boxes, camera.size)));
	}
	/** What was between two fingers is between them still. */
	#pinch({ from, camera }: Extract<Doing, { kind: "pinch" }>): void {
		const [a, b] = this.#fingers;
		if (a === undefined || b === undefined) {
			return;
		}
		const [before, now] = [middle(from), middle([a, b])];
		const range = rangeOf(this.#boxes, this.#scene.camera.size);
		const near = softly(camera, (camera.zoom * apart(a, b)) / apart(...from), before, range);
		this.#scene.camera.set({
			x: near.x + (before.x - now.x) / near.zoom,
			y: near.y + (before.y - now.y) / near.zoom,
			zoom: near.zoom,
		});
	}

	readonly #up = (event: PointerEvent): void => {
		const finger = this.#fingers.findIndex(({ id }) => id === event.pointerId);
		if (finger === -1) {
			return;
		}
		this.#fingers.splice(finger, 1);
		this.#unpress();
		const doing = this.#doing;
		const [left] = this.#fingers;
		if (left !== undefined) {
			// The one that stays goes on moving the map.
			if (doing.kind === "pinch") {
				this.#doing = { kind: "pan", last: left };
				this.#trail = [];
			}
			return;
		}
		this.#scene.pinching.current = false;
		this.#doing = { kind: "none" };
		this.#tapped = undefined;
		this.#ended(doing, event);
	};

	/** The last finger was lifted from `doing`. */
	#ended(doing: Doing, event: PointerEvent): void {
		switch (doing.kind) {
			case "press":
				this.#tap(doing, event);
				break;
			case "pan":
				this.#throw(event.timeStamp);
				break;
			case "lift":
				if (doing.moved) {
					this.#told.land(doing.id, () => doing.held.end(event as unknown as ReactPointerEvent));
					raise(this.#cardOf(doing.id), "data-held", false);
					// At the edge it went along, and a little too far.
					if (this.#past.x !== 0 || this.#past.y !== 0) {
						this.#settle();
					}
				} else {
					this.#doing = doing;
					this.#letDown();
					this.#told.menu(doing.id, toGrid(this.#scene.camera.value, doing.from));
				}
				break;
			case "slide":
			case "pinch":
				this.#settle();
				break;
			case "none":
				break;
		}
	}

	#tap({ on, held, slides }: Extract<Doing, { kind: "press" }>, event: PointerEvent): void {
		const at = this.#pointOf(event);
		if (on === undefined) {
			if (slides) {
				this.#closer(at);
			} else {
				this.#tapped = { ...at, t: event.timeStamp };
			}
			return;
		}
		const { boxes, camera } = this.#scene;
		const box = boxes.of(on);
		if (box === undefined || box.w * camera.value.zoom >= HIT) {
			this.#told.open(on, held);
		} else {
			// No finger hits one that small: it goes near it first.
			this.#glide(atCard(box, this.#boxes, camera.size, abreastAt(camera.size)));
		}
	}

	/** Two taps on bare ground: from afar to reading size, and back. */
	#closer(at: Point): void {
		const { value, size } = this.#scene.camera;
		const [far, near] = [abreastAt(size), readingAt(size)];
		const box = nearest(this.#boxes, toGrid(value, at));
		if (box !== undefined) {
			this.#glide(atCard(box, this.#boxes, size, value.zoom > (far + near) / 2 ? far : near));
		}
	}

	#throw(now: number): void {
		const recent = this.#trail.filter(({ t }) => now - t < ROLL.counts);
		const [first, last] = [recent[0], recent.at(-1)];
		const ms = (last?.t ?? 0) - (first?.t ?? 0);
		if (first === undefined || last === undefined || ms < ROLL.least || isStill()) {
			this.#settle();
			return;
		}
		let [vx, vy] = [(last.x - first.x) / ms, (last.y - first.y) / ms];
		let before = performance.now();
		this.#scene.camera.go((at) => {
			const passed = Math.min(ROLL.longest, Math.max(1, at - before));
			before = at;
			const { x, y } = this.#past;
			const keeps = (x === 0 && y === 0 ? ROLL.keeps : ROLL.past) ** passed;
			[vx, vy] = [vx * keeps, vy * keeps];
			if (Math.hypot(vx, vy) < ROLL.until) {
				queueMicrotask(() => this.#settle());
				return;
			}
			return { at: this.#shifted(vx * passed, vy * passed) };
		});
	}

	/** It comes to rest: back from past its end, and at reading size with a card in the middle. */
	#settle(): void {
		const { camera } = this.#scene;
		const { value } = camera;
		const to = restOf(value, this.#boxes, camera.size);
		const isFar = Math.hypot(to.x - value.x, to.y - value.y) * value.zoom > OFF.px;
		if (isFar || Math.abs(to.zoom - value.zoom) > OFF.zoom) {
			this.#glide(to, GLIDE.back);
		}
	}

	readonly #cancel = (event: PointerEvent): void => {
		this.#unpress();
		this.#letDown();
		const finger = this.#fingers.findIndex(({ id }) => id === event.pointerId);
		if (finger !== -1) {
			this.#fingers.splice(finger, 1);
		}
		this.#scene.pinching.current = this.#fingers.length > 1;
		this.#settle();
	};

	readonly #wheel = (event: WheelEvent): void => {
		event.preventDefault();
		if (event.ctrlKey) {
			this.#zoom(this.#scene.camera.value, Math.exp(-event.deltaY * WHEEL), this.#pointOf(event));
		} else {
			this.#scene.camera.set(this.#shifted(-event.deltaX, -event.deltaY));
		}
	};
}
