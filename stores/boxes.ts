// Where every card stands. A card that is moved goes there by one style written on it, and is drawn on a layer of its own
// meanwhile: neither it nor anything else is rendered, or painted, for its place alone.

import { type RefObject, useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import type { Box, Placed } from "../geometry.ts";
import { Signal } from "./signal.ts";

/** How large a card is. */
export type Size = Pick<Box, "w" | "h">;

/** The most cards that each get a layer of their own while they are moved: every one takes as much memory as it is large. */
const LAYERS = 24;

/** Where every card is: as the grid has it, and over that as the pointer drags it. */
export class BoxStore extends Signal {
	#base: ReadonlyMap<string, Placed> = new Map();
	#over: ReadonlyMap<string, Placed> = new Map();
	/** Where every card is now: one list while none changes, so what is worked out from it is worked out once. */
	#all: readonly Placed[] = [];
	#dragging: ReadonlySet<string> = new Set();
	/** A card of another sector that is drawn on, out of sight: it is none of those that stand here. */
	#aside: Placed | undefined;
	#ids: ReadonlySet<string> = new Set();
	readonly #sizes = new Map<string, Size>();

	base(boxes: readonly Placed[], aside?: Placed): void {
		const isAside = this.#aside?.id !== aside?.id;
		this.#aside = aside;
		const next = new Map<string, Placed>();
		for (const box of boxes) {
			const before = this.#base.get(box.id);
			next.set(
				box.id,
				before !== undefined && same(before, box) ? before : { id: box.id, x: box.x, y: box.y, w: box.w, h: box.h },
			);
		}
		if (!isAside && next.size === this.#base.size && [...next].every(([id, box]) => this.#base.get(id) === box)) {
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

	/** Those on the move. */
	get dragging(): ReadonlySet<string> {
		return this.#dragging;
	}

	of(id: string): Placed | undefined {
		return this.#over.get(id) ?? this.#base.get(id) ?? (this.#aside?.id === id ? this.#aside : undefined);
	}

	all(): readonly Placed[] {
		return this.#all;
	}

	/** Who stands here: the same answer while nobody comes or goes. */
	get ids(): ReadonlySet<string> {
		return this.#ids;
	}

	/** How large card `id` is: the same answer while that stays, wherever it goes. */
	sizeOf(id: string): Size | undefined {
		const box = this.of(id);
		const before = this.#sizes.get(id);
		if (box === undefined || (before !== undefined && before.w === box.w && before.h === box.h)) {
			return box === undefined ? undefined : before;
		}
		const size = { w: box.w, h: box.h };
		this.#sizes.set(id, size);
		return size;
	}

	/** Whether card `id` is on the move, and few enough are for each to have a layer of its own. */
	isLifted(id: string): boolean {
		return this.#dragging.size <= LAYERS && this.#dragging.has(id);
	}

	#changed(): void {
		if (this.#base.size !== this.#ids.size || [...this.#base.keys()].some((id) => !this.#ids.has(id))) {
			this.#ids = new Set(this.#base.keys());
		}
		this.#all = [...this.#base].map(([id, box]) => this.#over.get(id) ?? box);
		this.#dragging = new Set(this.#over.keys());
		this.tell();
	}
}

const same = (a: Box, b: Box) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

export const useBox = (store: BoxStore, id: string) => useSyncExternalStore(store.subscribe, () => store.of(id));

/** How large card `id` is; `undefined`: it doesn't stand here. What reads it renders as that changes, not as it is moved. */
export const useSize = (store: BoxStore, id: string) => useSyncExternalStore(store.subscribe, () => store.sizeOf(id));

/** Keeps `element` where card `id` stands. */
export function useStands(store: BoxStore, id: string, element: RefObject<HTMLElement | null>): void {
	useLayoutEffect(() => {
		const { current } = element;
		if (current === null) {
			return;
		}
		let last: Placed | undefined;
		const stand = () => {
			const box = store.of(id);
			if (box !== undefined && (box.x !== last?.x || box.y !== last.y)) {
				last = box;
				current.style.setProperty("translate", `${box.x}px ${box.y}px`);
			}
			current.toggleAttribute("data-lifted", store.isLifted(id));
		};
		stand();
		return store.subscribe(stand);
	}, [store, id, element]);
}

export const useStanding = (store: BoxStore): ReadonlySet<string> =>
	useSyncExternalStore(store.subscribe, () => store.ids);

export const useBoxes = (store: BoxStore): readonly Placed[] =>
	useSyncExternalStore(store.subscribe, () => store.all());

/** How often what only shows in small where the cards are hears of one that is moved, in milliseconds. */
const CALM = 100;

/** The same for what may be a little behind while something is moved: it isn't drawn anew for each picture. */
export function useBoxesCalmly(store: BoxStore): readonly Placed[] {
	const [all, setAll] = useState(() => store.all());
	useEffect(() => {
		let wait: ReturnType<typeof setTimeout> | undefined;
		const take = () => {
			wait = undefined;
			setAll(store.all());
		};
		const hear = () => {
			if (store.dragging.size === 0) {
				clearTimeout(wait);
				take();
			} else {
				wait ??= setTimeout(take, CALM);
			}
		};
		hear();
		const stop = store.subscribe(hear);
		return () => {
			stop();
			clearTimeout(wait);
		};
	}, [store]);
	return all;
}
