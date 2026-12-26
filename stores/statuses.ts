// How every agent does.

import { useCallback, useSyncExternalStore } from "react";
import { keyOf } from "../kept.ts";
import { Signal } from "./signal.ts";

/** How an agent stands: as its session does, and whether its answer was seen. */
export type Standing = "working" | "needs-you" | "failed" | "stopped" | "answered" | "idle" | "new";

export interface Status {
	readonly activity: Standing;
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

	set(id: string, next: Omit<Status, "activity" | "since"> & { readonly run: Exclude<Standing, "answered"> }): void {
		const before = this.of(id);
		const { run, ...rest } = next;
		const activity = run === "idle" && next.answeredAt > seenAt(id, next.answeredAt) ? "answered" : run;
		const goesOn = before.activity === "working" ? before.since : Date.now();
		const since = activity === "working" ? goesOn : 0;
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

	/** The person looks at agent `id`'s answer of `answeredAt`; its session's row may say only later that there is one. */
	seen(id: string, answeredAt: number): void {
		remember(id, Math.max(answeredAt, seenAt(id, answeredAt)));
		const status = this.of(id);
		if (status.activity !== "answered" || status.answeredAt > answeredAt) {
			return;
		}
		this.#statuses.set(id, { ...status, activity: "idle" });
		this.#changed();
	}

	#changed(): void {
		this.version += 1;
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
