// What the canvas's page keeps outside React's tree: the camera, where the cards are while they are dragged, and what
// each agent does. A pan writes the world's transform and nothing renders; a drag renders the cards that move and the
// links; a status, its own card and row.

import { useCallback, useSyncExternalStore } from "react";
import { type Box, type Camera, clampZoom, type Insets, type Placed, type Point, zoomedTo } from "./geometry.ts";

/** Listeners to a value that changes as a whole. */
class Signal {
	readonly #listeners = new Set<() => void>();
	readonly subscribe = (listener: () => void): (() => void) => {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	};
	protected tell(): void {
		for (const listener of [...this.#listeners]) listener();
	}
}

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The camera of the track shown, kept per canvas and track on this device. */
export class CameraStore extends Signal {
	value: Camera = { x: 0, y: 0, zoom: 1 };
	size = { width: 0, height: 0 };
	#key = "";
	#frame = 0;
	#saving: ReturnType<typeof setTimeout> | undefined;

	/** Shows `key`'s camera as it was left; whether there was one. */
	open(key: string): boolean {
		this.#key = key;
		cancelAnimationFrame(this.#frame);
		const kept = stored(key);
		if (kept !== undefined) this.#put(kept);
		return kept !== undefined;
	}

	set(next: Camera): void {
		cancelAnimationFrame(this.#frame);
		this.#put(next);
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
			if (part < 1) this.#frame = requestAnimationFrame(step);
		};
		this.#frame = requestAnimationFrame(step);
	}

	resize(width: number, height: number): void {
		if (this.size.width === width && this.size.height === height) return;
		this.size = { width, height };
		this.tell();
	}

	/** What of the canvas shows. */
	view(): Box {
		const { x, y, zoom } = this.value;
		return { x, y, w: this.size.width / zoom, h: this.size.height / zoom };
	}

	stop(): void {
		cancelAnimationFrame(this.#frame);
		clearTimeout(this.#saving);
	}

	#put(next: Camera): void {
		this.value = next;
		this.tell();
		clearTimeout(this.#saving);
		const key = this.#key;
		this.#saving = setTimeout(() => {
			try {
				localStorage.setItem(`ghost.relay.camera.${key}`, JSON.stringify(next));
			} catch {
				// A full or closed storage only forgets where the view was.
			}
		}, 250);
	}
}

function stored(key: string): Camera | undefined {
	try {
		const value = JSON.parse(localStorage.getItem(`ghost.relay.camera.${key}`) ?? "null") as Camera | null;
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

/** Where every card is: as the canvas has it, and over that as the pointer drags it. */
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
		if (next.size === this.#base.size && [...next].every(([id, box]) => this.#base.get(id) === box)) return;
		this.#base = next;
		this.#changed();
	}

	drag(boxes: readonly Placed[]): void {
		this.#over = new Map(boxes.map((box) => [box.id, box]));
		this.#changed();
	}

	/** Lets go of what was dragged: the canvas has it now, or never will. */
	drop(ids?: readonly string[]): void {
		if (this.#over.size === 0) return;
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
		return [...this.#base.keys()].map((id) => this.of(id)!);
	}

	#changed(): void {
		this.version++;
		this.tell();
	}
}

const same = (a: Box, b: Box) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

export const useBox = (store: BoxStore, id: string) => useSyncExternalStore(store.subscribe, () => store.of(id));
export const useBoxes = (store: BoxStore) => useSyncExternalStore(store.subscribe, () => store.version);

export type Activity = "working" | "needs-you" | "failed" | "answered" | "idle" | "new";
export type Status = {
	readonly activity: Activity;
	/** Why its last run failed, as its session says it. */
	readonly reason: string;
	/** Since when it works. */
	readonly since: number;
	readonly answeredAt: number;
	/** Its main conversation, once its session said. */
	readonly main: string | undefined;
};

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
		)
			return;
		this.#statuses.set(id, { ...rest, activity, since });
		this.#changed();
	}

	/** The person looks at agent `id`'s newest answer. */
	seen(id: string): void {
		const status = this.of(id);
		if (status.answeredAt === 0) return;
		remember(id, status.answeredAt);
		if (status.activity !== "answered") return;
		this.#statuses.set(id, { ...status, activity: "idle" });
		this.#changed();
	}

	#changed(): void {
		this.version++;
		this.tell();
	}
}

const SEEN = "ghost.relay.seen.";

/** The newest answer of agent `id` this person saw; one never met before starts seen, so old ones raise nothing. */
function seenAt(id: string, now: number): number {
	try {
		const kept = localStorage.getItem(SEEN + id);
		if (kept !== null) return Number(kept);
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

/** The most conversations kept live at once, those in view aside: one scrolled back to is there at once. */
const LIVE_MAX = 10;

/** Which cards draw their conversation: those in view, and the last few that were. */
export class LiveStore extends Signal {
	readonly #inView = new Set<string>();
	#recent: string[] = [];
	#live: ReadonlySet<string> = new Set();

	show(id: string, inView: boolean): void {
		if (inView) {
			this.#inView.add(id);
			this.#recent = [id, ...this.#recent.filter((each) => each !== id)];
		} else this.#inView.delete(id);
		const kept = this.#recent.filter((each) => this.#inView.has(each));
		const rest = this.#recent.filter((each) => !this.#inView.has(each)).slice(0, LIVE_MAX);
		this.#recent = [...kept, ...rest];
		const next = new Set(this.#recent);
		if (next.size === this.#live.size && [...next].every((each) => this.#live.has(each))) return;
		this.#live = next;
		this.tell();
	}

	has(id: string): boolean {
		return this.#live.has(id);
	}
}

export const useIsLive = (store: LiveStore, id: string) => useSyncExternalStore(store.subscribe, () => store.has(id));

export type Step = {
	readonly label: string;
	readonly undo: () => Promise<unknown>;
	readonly redo: () => Promise<unknown>;
};

/** What the person did last on the canvas, to take back and do again. */
export class UndoStack {
	#done: (Step & { readonly doing: Promise<boolean> })[] = [];
	#undone: Step[] = [];

	/**
	 * Does `step`, there to take back at once: an undo pressed before the canvas has it waits for it. One that is refused
	 * is no step.
	 */
	async do(step: Step, run: () => Promise<boolean> = async () => Boolean(await step.redo())): Promise<boolean> {
		const doing = run();
		const kept = { ...step, doing };
		this.#done = [...this.#done.slice(-99), kept];
		this.#undone = [];
		const done = await doing;
		if (!done) this.#done = this.#done.filter((each) => each !== kept);
		return done;
	}

	async undo(): Promise<string | undefined> {
		const step = this.#done.pop();
		if (step === undefined) return undefined;
		if (!(await step.doing)) return this.undo();
		await step.undo();
		this.#undone.push(step);
		return step.label;
	}

	async redo(): Promise<string | undefined> {
		const step = this.#undone.pop();
		if (step === undefined) return undefined;
		await step.redo();
		this.#done.push({ ...step, doing: Promise.resolve(true) });
		return step.label;
	}
}
