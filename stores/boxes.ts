// Where every card stands. A card that is moved goes there by one style written on it, and is drawn on a layer of its own
// meanwhile: neither it nor anything else is rendered, or painted, for its place alone.

import { type RefObject, useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { type Box, boundsOf, type Placed } from "../geometry.ts";
import { sure } from "../sure.ts";
import { Bell } from "./bell.ts";
import { Glides } from "./glides.ts";
import { listenTo, Signal } from "./signal.ts";

/** How large a card is. */
export type Size = Pick<Box, "w" | "h">;

/** The most cards that each get a layer of their own while they are moved: every one takes as much memory as it is large. */
const LAYERS = 24;

const NOBODY: ReadonlyMap<string, string> = new Map();
/** What else is known of the cards: one of another sector that is drawn on, and which card somebody or something is in. */
interface Around {
	readonly aside?: Placed | undefined;
	readonly within?: ReadonlyMap<string, string>;
}
/** `box` in the middle of `card`. */
const onto = (card: Box | undefined, box: Placed): Placed | undefined =>
	card && { ...box, x: card.x + (card.w - box.w) / 2, y: card.y + (card.h - box.h) / 2 };

/**
 * For how long a card is new, in milliseconds: it stands at once where it is put then. An undo, or an operator, often has it come
 * somewhere, and puts it where it belongs a moment later.
 */
const NEW = 1000;

/** Where every card is: as the grid has it, and over that as the pointer drags it. Where it is drawn may be on its way there. */
export class BoxStore extends Signal {
	#base: ReadonlyMap<string, Placed> = new Map();
	#over: ReadonlyMap<string, Placed> = new Map();
	/** Those that were pressed on their way, each where it was caught. */
	readonly #held = new Map<string, Placed>();
	/** In which card each is that has none of its own; and those on their way into one, which were cards until then. */
	#within = NOBODY;
	#leaving = new Map<string, Placed>();
	/** Those of them that are still to be seen: one list while it is the same ones. */
	#left: readonly Placed[] = [];
	/** When each came that came from nowhere. */
	readonly #came = new Map<string, number>();
	/** Where every card is now: one list while none changes, so what is worked out from it is worked out once. */
	#all: readonly Placed[] = [];
	#drawn: readonly Placed[] = [];
	#dragging: ReadonlySet<string> = new Set();
	#moving: ReadonlySet<string> = new Set();
	/** A card of another sector that is drawn on, out of sight: it is none of those that stand here. */
	#aside: Placed | undefined;
	#ids: ReadonlySet<string> = new Set();
	readonly #sizes = new Map<string, Size>();
	readonly #glides = new Glides((isSomeThere) => this.#draw(isSomeThere));
	readonly #sees: (way: Box) => boolean;
	readonly #moves = new Bell();
	/** Rung as cards have come to where they were put. */
	readonly arrives = new Bell();
	/** Tells of each picture in which one is drawn elsewhere, too. */
	readonly onDrawn = listenTo([this, this.#moves]);

	/** `sees`: whether one would see a card go all over `way`. Any other is there at once. */
	constructor(sees: (way: Box) => boolean = () => false) {
		super();
		this.#sees = sees;
	}

	base(boxes: readonly Placed[], { aside, within = NOBODY }: Around = {}): void {
		const isAside = this.#aside?.id !== aside?.id;
		this.#aside = aside;
		const wasWithin = this.#within;
		this.#within = within;
		const before = this.#base;
		const next = new Map<string, Placed>();
		for (const box of boxes) {
			const was = before.get(box.id);
			next.set(
				box.id,
				was !== undefined && same(was, box) ? was : { id: box.id, x: box.x, y: box.y, w: box.w, h: box.h },
			);
		}
		if (!isAside && next.size === before.size && [...next].every(([id, box]) => before.get(id) === box)) {
			return;
		}
		this.#base = next;
		this.#follow(before, wasWithin);
		this.#changed();
	}

	/** Has the cards go from where they stood `before`, or were in another card, to where they belong now. */
	#follow(before: ReadonlyMap<string, Placed>, wasWithin: ReadonlyMap<string, string>): void {
		for (const [id, was] of before) {
			if (!this.#base.has(id)) {
				this.#leave(was, onto(this.#base.get(this.#within.get(id) ?? ""), was));
				this.#came.delete(id);
			}
		}
		for (const [id, box] of this.#base) {
			const was = before.get(id) ?? onto(before.get(wasWithin.get(id) ?? ""), box);
			if (was === undefined) {
				this.#came.set(id, performance.now());
			} else if (was !== box && !this.#held.has(id)) {
				this.#send(was, box);
			}
		}
	}

	/** `was` is no card any more: `into` is its place on the one it is in now, and it goes there. */
	#leave(was: Placed, into: Placed | undefined): void {
		if (into === undefined) {
			this.#glides.stop([was.id]);
			return;
		}
		this.#leaving.set(was.id, into);
		this.#send(was, into);
	}

	/** Has a card that was put from `was` to `box` glide there from where it is drawn. While the person moves something none does. */
	#send(was: Placed, box: Placed): void {
		const { id, w, h } = box;
		if (was.x === box.x && was.y === box.y) {
			return;
		}
		const at = this.#glides.at.get(id);
		const from = at ?? was;
		const isNew = at === undefined && performance.now() - (this.#came.get(id) ?? Number.NEGATIVE_INFINITY) < NEW;
		if (!isNew && this.#over.size === 0 && this.#sees(sure(boundsOf([{ x: from.x, y: from.y, w, h }, box])))) {
			this.#glides.send(id, from, box);
		} else {
			this.#glides.stop([id]);
		}
	}

	/** `ids` are in the hand: one that was on its way stays where it was caught, and goes on once it is let go without a move. */
	hold(ids: readonly string[]): void {
		for (const id of ids) {
			const [box, at] = [this.#base.get(id), this.#glides.at.get(id)];
			if (box !== undefined && at !== undefined) {
				this.#held.set(id, { ...box, ...at });
			}
		}
		if (this.#held.size > 0) {
			this.#glides.stop(ids);
			this.#changed();
		}
	}

	drag(boxes: readonly Placed[]): void {
		this.#over = new Map(boxes.map((box) => [box.id, box]));
		this.#held.clear();
		this.#glides.stop();
		this.#changed();
	}

	/** Lets go of what was dragged: the grid has it now, or never will. Of `ids` alone, whatever is in the hand by now. */
	drop(ids?: readonly string[]): void {
		if (ids !== undefined) {
			if (ids.some((id) => this.#over.has(id))) {
				this.#over = new Map([...this.#over].filter(([id]) => !ids.includes(id)));
				this.#changed();
			}
			return;
		}
		if (this.#over.size + this.#held.size === 0) {
			return;
		}
		this.#over = new Map();
		const caught = [...this.#held.values()];
		this.#held.clear();
		for (const was of caught) {
			const box = this.#base.get(was.id);
			if (box !== undefined) {
				this.#send(was, box);
			}
		}
		this.#changed();
	}

	/** Those that are dragged. */
	get dragging(): ReadonlySet<string> {
		return this.#dragging;
	}
	/** Those on the move: they, and those on their way. */
	get moving(): ReadonlySet<string> {
		return this.#moving;
	}

	of(id: string): Placed | undefined {
		return this.#here(id) ?? (this.#aside?.id === id ? this.#aside : undefined);
	}
	#here(id: string): Placed | undefined {
		return this.#over.get(id) ?? this.#held.get(id) ?? this.#base.get(id);
	}
	/** Where card `id` is drawn. */
	drawnOf(id: string): Placed | undefined {
		const [box, at] = [this.of(id) ?? this.#left.find((each) => each.id === id), this.#glides.at.get(id)];
		return box === undefined || at === undefined ? box : { ...box, ...at };
	}

	all(): readonly Placed[] {
		return this.#all;
	}
	/** Those on their way into another card. */
	leaving(): readonly Placed[] {
		return this.#left;
	}
	/** Where all of them are drawn: what a press hits, and what the uplinks go to. */
	drawn(): readonly Placed[] {
		return this.#drawn;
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
		return this.#moving.size <= LAYERS && this.#moving.has(id);
	}

	#changed(): void {
		if (this.#base.size !== this.#ids.size || [...this.#base.keys()].some((id) => !this.#ids.has(id))) {
			this.#ids = new Set(this.#base.keys());
		}
		this.#all = [...this.#base.keys()].map((id) => sure(this.#here(id)));
		this.#dragging = new Set(this.#over.keys());
		this.#place();
		this.tell();
	}

	/** Takes where all of them are drawn now. */
	#place(): void {
		const { at } = this.#glides;
		const left = [...this.#leaving.values()].filter(({ id }) => at.has(id) && !this.#base.has(id));
		if (left.length !== this.#left.length || left.some((box, n) => box !== this.#left[n])) {
			this.#left = left;
			this.#leaving = new Map(left.map((box) => [box.id, box]));
		}
		this.#drawn = at.size === 0 ? this.#all : this.#all.map((box) => ({ ...box, ...at.get(box.id) }));
		this.#moving = at.size === 0 ? this.#dragging : new Set([...this.#dragging, ...at.keys()]);
	}
	#draw(isSomeThere: boolean): void {
		this.#place();
		this.#moves.ring();
		if (isSomeThere) {
			this.arrives.ring();
		}
	}
}

const same = (a: Box, b: Box) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

/** How large card `id` is; `undefined`: it doesn't stand here. What reads it renders as that changes, not as it is moved. */
export const useSize = (store: BoxStore, id: string) => useSyncExternalStore(store.subscribe, () => store.sizeOf(id));

/** Keeps `element` where card `id` is drawn. */
export function useStands(store: BoxStore, id: string, element: RefObject<HTMLElement | null>): void {
	useLayoutEffect(() => {
		const { current } = element;
		if (current === null) {
			return;
		}
		let last: Placed | undefined;
		const stand = () => {
			const box = store.drawnOf(id);
			if (box !== undefined && (box.x !== last?.x || box.y !== last.y)) {
				last = box;
				current.style.setProperty("translate", `${box.x}px ${box.y}px`);
			}
			current.toggleAttribute("data-lifted", store.isLifted(id));
		};
		stand();
		return store.onDrawn(stand);
	}, [store, id, element]);
}

export const useStanding = (store: BoxStore): ReadonlySet<string> =>
	useSyncExternalStore(store.subscribe, () => store.ids);

/** Where all of them are drawn. */
export const useDrawn = (store: BoxStore): readonly Placed[] =>
	useSyncExternalStore(store.onDrawn, () => store.drawn());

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
