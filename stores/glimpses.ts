// What every agent's card says of its work.

import type { Glimpse } from "../glimpses.ts";
import { Signal } from "./signal.ts";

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
