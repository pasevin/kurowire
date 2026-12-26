// Where every card stands.

import { useSyncExternalStore } from "react";
import type { Box, Placed } from "../geometry.ts";
import { Signal } from "./signal.ts";

/** Where every card is: as the grid has it, and over that as the pointer drags it. */
export class BoxStore extends Signal {
	#base: ReadonlyMap<string, Placed> = new Map();
	#over: ReadonlyMap<string, Placed> = new Map();
	/** Where every card is now: one list while none changes, so what is worked out from it is worked out once. */
	#all: readonly Placed[] = [];
	#dragging: ReadonlySet<string> = new Set();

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

	/** Those on the move. */
	get dragging(): ReadonlySet<string> {
		return this.#dragging;
	}

	of(id: string): Placed | undefined {
		return this.#over.get(id) ?? this.#base.get(id);
	}

	all(): readonly Placed[] {
		return this.#all;
	}

	#changed(): void {
		this.#all = [...this.#base].map(([id, box]) => this.#over.get(id) ?? box);
		this.#dragging = new Set(this.#over.keys());
		this.tell();
	}
}

const same = (a: Box, b: Box) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

export const useBox = (store: BoxStore, id: string) => useSyncExternalStore(store.subscribe, () => store.of(id));

export const useBoxes = (store: BoxStore): readonly Placed[] =>
	useSyncExternalStore(store.subscribe, () => store.all());
