// What a search looks at next.

import { sure } from "../sure.ts";

/** The one above `at`; the first has none but itself. */
const above = (at: number): number => Math.max(0, Math.floor((at - 1) / 2));

/** States of a search, the lowest rank first. */
export class Heap {
	readonly #items: { readonly state: number; readonly rank: number }[] = [];

	push(state: number, rank: number): void {
		this.#items.push({ state, rank });
		let at = this.#items.length - 1;
		while (this.#rankAt(at) < this.#rankAt(above(at))) {
			this.#swap(at, above(at));
			at = above(at);
		}
	}

	pop(): number | undefined {
		const [first] = this.#items;
		const last = this.#items.pop();
		if (first === undefined || last === undefined) {
			return undefined;
		}
		if (this.#items.length > 0) {
			this.#items[0] = last;
			this.#sink();
		}
		return first.state;
	}

	/** Takes the first one down to where nothing below it ranks lower. */
	#sink(): void {
		let at = 0;
		let below = this.#lowerBelow(at);
		while (this.#rankAt(below) < this.#rankAt(at)) {
			this.#swap(at, below);
			at = below;
			below = this.#lowerBelow(at);
		}
	}

	/** The lower one of the two below `at`. */
	#lowerBelow(at: number): number {
		const [left, right] = [at * 2 + 1, at * 2 + 2];
		return this.#rankAt(right) < this.#rankAt(left) ? right : left;
	}

	#rankAt(at: number): number {
		return this.#items[at]?.rank ?? Number.POSITIVE_INFINITY;
	}

	#swap(a: number, b: number): void {
		const items = this.#items;
		[items[a], items[b]] = [sure(items[b]), sure(items[a])];
	}
}
