// What the grid's page keeps outside React's tree: the camera, where the cards are while they are dragged, and what
// each agent does. A pan writes the world's transform and nothing renders; a drag renders the cards that move and the
// links; a status, its own card and row.

import { useCallback, useSyncExternalStore } from "react";
import { type Box, type Camera, clampZoom, type Insets, type Placed, type Point, zoomedTo } from "./geometry.ts";
import type { Glimpse } from "./glimpses.ts";
import { keyOf } from "./kept.ts";
import { sure } from "./sure.ts";

/** Listeners to a value that changes as a whole. */
class Signal {
	readonly #listeners = new Set<() => void>();
	readonly subscribe = (listener: () => void): (() => void) => {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	};
	protected tell(): void {
		for (const listener of [...this.#listeners]) {
			listener();
		}
	}
}

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Below this zoom a card's text can't be read: it says who it is in large instead. */
export const FAR = 0.5;
/** How long the view stands still before it rests. */
const REST = 130;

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
	glide(to: Camera, ms = 320): void {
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
			const eased = 1 - (1 - part) ** 3;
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
		}, 250);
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

/** Where every card is: as the grid has it, and over that as the pointer drags it. */
export class BoxStore extends Signal {
	#base: ReadonlyMap<string, Placed> = new Map();
	#over: ReadonlyMap<string, Placed> = new Map();
	/** Changes with every change: what the links are routed by. */
	version = 0;

	base(boxes: readonly Placed[]): void {
		const next = new Map<string, Placed>();
		for (const box of boxes) {
			const before = this.#base.get(box.id);
			next.set(
				box.id,
				before !== undefined && same(before, box) ? before : { id: box.id, x: box.x, y: box.y, w: box.w, h: box.h },
			);
		}
		if (next.size === this.#base.size && [...next].every(([id, box]) => this.#base.get(id) === box)) {
			return;
		}
		this.#base = next;
		this.#changed();
	}

	drag(boxes: readonly Placed[]): void {
		this.#over = new Map(boxes.map((box) => [box.id, box]));
		this.#changed();
	}

	/** Lets go of what was dragged: the grid has it now, or never will. */
	drop(ids?: readonly string[]): void {
		if (this.#over.size === 0) {
			return;
		}
		this.#over = ids === undefined ? new Map() : new Map([...this.#over].filter(([id]) => !ids.includes(id)));
		this.#changed();
	}

	get dragging(): ReadonlySet<string> {
		return new Set(this.#over.keys());
	}

	of(id: string): Placed | undefined {
		return this.#over.get(id) ?? this.#base.get(id);
	}

	all(): Placed[] {
		return [...this.#base.keys()].map((id) => sure(this.of(id)));
	}

	#changed(): void {
		this.version++;
		this.tell();
	}
}

const same = (a: Box, b: Box) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

export const useBox = (store: BoxStore, id: string) => useSyncExternalStore(store.subscribe, () => store.of(id));
export const useBoxes = (store: BoxStore) => useSyncExternalStore(store.subscribe, () => store.version);

export type Activity = "working" | "needs-you" | "failed" | "stopped" | "answered" | "idle" | "new";
export interface Status {
	readonly activity: Activity;
	/** Why its last run failed, as its session says it. */
	readonly reason: string;
	/** Since when it works. */
	readonly since: number;
	readonly answeredAt: number;
	/** Its main conversation, once its session said. */
	readonly main: string | undefined;
}

const UNKNOWN: Status = { activity: "new", reason: "", since: 0, answeredAt: 0, main: undefined };

/** What each agent does, as its session's row says it, and which answers this person has seen. */
export class StatusStore extends Signal {
	readonly #statuses = new Map<string, Status>();
	/** Changes with every change. */
	version = 0;

	of(id: string): Status {
		return this.#statuses.get(id) ?? UNKNOWN;
	}

	set(id: string, next: Omit<Status, "activity" | "since"> & { readonly run: Exclude<Activity, "answered"> }): void {
		const before = this.of(id);
		const { run, ...rest } = next;
		const activity = run === "idle" && next.answeredAt > seenAt(id, next.answeredAt) ? "answered" : run;
		const since = activity !== "working" ? 0 : before.activity === "working" ? before.since : Date.now();
		if (
			before.activity === activity &&
			before.reason === rest.reason &&
			before.answeredAt === rest.answeredAt &&
			before.main === rest.main &&
			this.#statuses.has(id)
		) {
			return;
		}
		this.#statuses.set(id, { ...rest, activity, since });
		this.#changed();
	}

	/** The person looks at agent `id`'s newest answer. */
	seen(id: string): void {
		const status = this.of(id);
		if (status.answeredAt === 0) {
			return;
		}
		remember(id, status.answeredAt);
		if (status.activity !== "answered") {
			return;
		}
		this.#statuses.set(id, { ...status, activity: "idle" });
		this.#changed();
	}

	#changed(): void {
		this.version++;
		this.tell();
	}
}

const SEEN = keyOf("seen.");

/** The newest answer of agent `id` this person saw; one never met before starts seen, so old ones raise nothing. */
function seenAt(id: string, now: number): number {
	try {
		const kept = localStorage.getItem(SEEN + id);
		if (kept !== null) {
			return Number(kept);
		}
	} catch {
		return now;
	}
	remember(id, now);
	return now;
}

function remember(id: string, at: number): void {
	try {
		localStorage.setItem(SEEN + id, String(at));
	} catch {
		// Only the mark is lost.
	}
}

export function useStatus(store: StatusStore, id: string): Status {
	return useSyncExternalStore(
		store.subscribe,
		useCallback(() => store.of(id), [store, id]),
	);
}
export const useStatuses = (store: StatusStore) => useSyncExternalStore(store.subscribe, () => store.version);

/** What each agent followed in a glance does and said, told to its own card alone. */
export class GlimpseStore extends Signal {
	readonly #glimpses = new Map<string, Glimpse>();

	of(id: string): Glimpse | undefined {
		return this.#glimpses.get(id);
	}
	set(id: string, next: Glimpse): void {
		const before = this.#glimpses.get(id);
		if (
			before !== undefined &&
			before.now === next.now &&
			before.job === next.job &&
			before.startedAt === next.startedAt &&
			before.endedAt === next.endedAt &&
			before.using.join() === next.using.join() &&
			before.tokens === next.tokens &&
			before.cost === next.cost
		) {
			return;
		}
		this.#glimpses.set(id, next);
		this.tell();
	}
	/** Nobody follows agent `id` any more: what it did right then says nothing now. */
	settle(id: string): void {
		const before = this.#glimpses.get(id);
		if (before !== undefined && before.now !== "") {
			this.set(id, { ...before, now: "" });
		}
	}
}

/** The grid's data and what is selected, for what draws a part of it: each hears only of its own part. */
export class NowStore<T> extends Signal {
	value: T;
	constructor(value: T) {
		super();
		this.value = value;
	}
	set(next: T): void {
		this.value = next;
		this.tell();
	}
}

/** What `pick` takes of `store`: a value that is the same (`Object.is`) while nothing of it changed. */
export const useNow = <T, P>(store: NowStore<T>, pick: (value: T) => P): P =>
	useSyncExternalStore(store.subscribe, () => pick(store.value));

/** The most conversations kept loaded that show nothing now: one gone back to is there at once. */
const KEPT_MAX = 10;

/** How a card's conversation stands: not loaded, loaded but covered, or shown. */
export type Live = "none" | "kept" | "shown";

/**
 * Which cards draw their conversation: those whose conversation can be read now, and the last few that could. Each
 * comes in by itself, one a frame, and never while the person moves the view: drawing one makes the browser work out
 * the styles of all that is drawn, so many at once would hold the page up.
 */
export class LiveStore extends Signal {
	readonly #wanted = new Set<string>();
	/** What is loaded, the one shown last first. */
	#loaded: readonly string[] = [];
	#shown: ReadonlySet<string> = new Set();
	#frame = 0;
	readonly #busy: () => boolean;

	/** `busy`: whether the view moves now. */
	constructor(busy: () => boolean) {
		super();
		this.#busy = busy;
	}

	/** Card `id`'s conversation can be read from here, or not. */
	want(id: string, wanted: boolean): void {
		if (wanted) {
			this.#wanted.add(id);
		} else {
			this.#wanted.delete(id);
			if (this.#shown.has(id)) {
				this.#shown = new Set([...this.#shown].filter((each) => each !== id));
				this.tell();
			}
		}
		this.#go();
	}

	/** Lets go of a conversation at once: its card shows none. */
	drop(id: string): void {
		this.#wanted.delete(id);
		if (!this.#loaded.includes(id)) {
			return;
		}
		this.#loaded = this.#loaded.filter((each) => each !== id);
		this.#shown = new Set([...this.#shown].filter((each) => each !== id));
		this.tell();
	}

	of(id: string): Live {
		return this.#shown.has(id) ? "shown" : this.#loaded.includes(id) ? "kept" : "none";
	}

	stop(): void {
		cancelAnimationFrame(this.#frame);
		this.#frame = 0;
	}

	#go(): void {
		if (this.#frame === 0) {
			this.#frame = requestAnimationFrame(this.#step);
		}
	}

	/** One conversation shown, or one too many let go. */
	readonly #step = (): void => {
		this.#frame = 0;
		const waiting = [...this.#wanted].filter((id) => !this.#shown.has(id));
		const idle = this.#loaded.filter((id) => !this.#wanted.has(id));
		if (waiting.length === 0 && idle.length <= KEPT_MAX) {
			return;
		}
		if (!this.#busy()) {
			// Those loaded already first: they are there at once.
			const next = waiting.find((id) => this.#loaded.includes(id)) ?? waiting[0];
			if (next === undefined) {
				this.#loaded = this.#loaded.filter((id) => id !== idle.at(-1));
			} else {
				this.#loaded = [next, ...this.#loaded.filter((id) => id !== next)];
				this.#shown = new Set([...this.#shown, next]);
			}
			this.tell();
		}
		this.#go();
	};
}

export const useLive = (store: LiveStore, id: string): Live =>
	useSyncExternalStore(store.subscribe, () => store.of(id));

export interface Step {
	readonly label: string;
	readonly undo: () => Promise<unknown>;
	readonly redo: () => Promise<unknown>;
}

/** What the person did last on the grid, to take back and do again. */
export class UndoStack {
	#done: (Step & { readonly doing: Promise<boolean> })[] = [];
	#undone: (Step & { readonly undoing: Promise<unknown> })[] = [];

	/**
	 * Does `step`, there to take back at once: an undo pressed before the grid has it waits for it. One that is refused
	 * is no step.
	 */
	async do(step: Step, run: () => Promise<boolean> = async () => Boolean(await step.redo())): Promise<boolean> {
		const doing = run();
		const kept = { ...step, doing };
		this.#done = [...this.#done.slice(-99), kept];
		this.#undone = [];
		const done = await doing;
		if (!done) {
			this.#done = this.#done.filter((each) => each !== kept);
		}
		return done;
	}

	async undo(): Promise<string | undefined> {
		const step = this.#done.pop();
		if (step === undefined) {
			return undefined;
		}
		if (!(await step.doing)) {
			return this.undo();
		}
		// There to do again at once, too.
		const undoing = Promise.resolve(step.undo());
		this.#undone.push({ ...step, undoing });
		await undoing;
		return step.label;
	}

	async redo(): Promise<string | undefined> {
		const step = this.#undone.pop();
		if (step === undefined) {
			return undefined;
		}
		await step.undoing;
		const doing = Promise.resolve(step.redo()).then(() => true);
		this.#done.push({ ...step, doing });
		await doing;
		return step.label;
	}
}
