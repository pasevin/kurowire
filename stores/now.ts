// The grid's data as it is now.

import { useSyncExternalStore } from "react";
import { Signal } from "./signal.ts";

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
