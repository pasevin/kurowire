// Turns at reading how a conversation ended, so that a grid of many doesn't ask for all at once.

import { useEffect, useSyncExternalStore } from "react";
import { Signal } from "./signal.ts";

/** How many conversations are read at once only to say how they ended: each may wake its session. */
const AT_ONCE = 3;

/** Turns at something only a few may do at once, in the order asked. */
export class Turns extends Signal {
	#line: readonly string[] = [];

	/** Asks for a turn for `id`; what it answers gives it back. */
	join(id: string): () => void {
		this.#line = [...this.#line, id];
		this.tell();
		return () => {
			const at = this.#line.indexOf(id);
			this.#line = this.#line.toSpliced(at, at === -1 ? 0 : 1);
			this.tell();
		};
	}
	has(id: string): boolean {
		return this.#line.slice(0, AT_ONCE).includes(id);
	}
}

/** Whether it is `id`'s turn, while it wants one. */
export function useTurn(turns: Turns, id: string, wanted: boolean): boolean {
	useEffect(() => (wanted ? turns.join(id) : undefined), [turns, id, wanted]);
	return useSyncExternalStore(turns.subscribe, () => wanted && turns.has(id));
}
