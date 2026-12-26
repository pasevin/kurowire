// Which conversations are drawn.

import { useSyncExternalStore } from "react";
import { Signal } from "./signal.ts";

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
		if (this.#shown.has(id)) {
			return "shown";
		}
		return this.#loaded.includes(id) ? "kept" : "none";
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
