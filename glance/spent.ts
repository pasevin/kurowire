// What several agents' work came to, as one.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { slotOf, useHost } from "@earendil-works/pi-roam/v1/web";
import { useMemo, useSyncExternalStore } from "react";
import type { Glimpse } from "../glimpses.ts";
import { useStill } from "../kurowire.ts";
import { listenTo } from "../stores/signal.ts";
import { MINUTE } from "../time.ts";
import { Ended, UNREAD } from "./ended.ts";

/** `began` and `ended`: when, 0 where that isn't known or hasn't been. */
export interface Spent {
	readonly cost: number;
	readonly began: number;
	readonly ended: number;
}

interface Work extends Pick<Glimpse, "cost" | "startedAt" | "endedAt"> {
	readonly id: SessionId;
}

/** What `all` did as one. While some of it runs: since when. Else the last piece of it, by those who were at it together. */
function together(all: readonly Work[], running: readonly SessionId[]): Spent {
	const cost = all.reduce((sum, each) => sum + each.cost, 0);
	const begun = all.filter(({ startedAt }) => startedAt > 0);
	const starts = (works: readonly Work[]) => works.map(({ startedAt }) => startedAt);
	const busy = begun.filter(({ id }) => running.includes(id));
	if (busy.length > 0) {
		return { cost, began: Math.min(...starts(busy)), ended: 0 };
	}
	const last = begun.filter(({ endedAt }) => endedAt >= Math.max(...starts(begun)) - MINUTE);
	return last.length === 0
		? { cost, began: 0, ended: 0 }
		: { cost, began: Math.min(...starts(last)), ended: Math.max(...last.map(({ endedAt }) => endedAt)) };
}

/** What `ids` did as one, `running` those of them at work. */
export function useSpent(ids: readonly SessionId[], running: readonly SessionId[]): Spent {
	const { glimpses } = useStill();
	const host = useHost();
	const key = ids.join();
	const slots = useMemo(
		() =>
			key
				.split(",")
				.filter(Boolean)
				.map((id) => ({ id: id as SessionId, slot: slotOf(host, Ended, id) })),
		[host, key],
	);
	const subscribe = useMemo(() => listenTo([glimpses, ...slots.map(({ slot }) => slot)]), [glimpses, slots]);
	// As one text, which is the same while nothing of it changed.
	const said = useSyncExternalStore(subscribe, () => {
		const all = slots.map(({ id, slot }) => {
			const [live, ended] = [glimpses.of(id), slot.read()];
			const { startedAt, endedAt } = (live !== undefined && live.startedAt > 0 ? live : ended) ?? UNREAD;
			return { id, cost: Math.max(live?.cost ?? 0, ended?.cost ?? 0), startedAt, endedAt };
		});
		const { cost, began, ended } = together(all, running);
		return `${cost} ${began} ${ended}`;
	});
	const [cost, began, ended] = said.split(" ").map(Number) as [number, number, number];
	return { cost, began, ended };
}
