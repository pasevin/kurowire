// How a cell does, as one.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { useMemo, useSyncExternalStore } from "react";
import { type Pill, pillOf } from "../glance/pill.tsx";
import { type Doing, doing, useStill } from "../kurowire.ts";
import { listenTo } from "../stores/signal.ts";

/** What most asks for a look comes first: it is how the cell does. */
const URGENCY: readonly Doing["tone"][] = ["needs", "failed", "working", "waiting", "answered", "stopped", "idle"];

export interface CellDoing {
	/** Its most urgent agent's. */
	readonly tone: Doing["tone"];
	readonly running: readonly SessionId[];
	/** Whether any of them ever answered. */
	readonly answered: boolean;
}

export function useCellDoing(ids: readonly string[]): CellDoing {
	const { now, statuses } = useStill();
	const key = ids.join();
	const subscribe = useMemo(() => listenTo([now, statuses]), [now, statuses]);
	// As one text, which is the same while nothing of it changed.
	const said = useSyncExternalStore(subscribe, () => {
		const all = key
			.split(",")
			.filter(Boolean)
			.map((id) => ({ id, tone: doing({ data: now.value.data, statuses }, id).tone }));
		const tone = URGENCY.find((each) => all.some((one) => one.tone === each)) ?? "idle";
		const answered = all.some(({ id }) => statuses.of(id).answeredAt > 0) ? "answered" : "";
		return [tone, answered, all.flatMap((one) => (one.tone === "working" ? one.id : [])).join()].join(" ");
	});
	return useMemo(() => {
		const [tone, answered, running] = said.split(" ") as [Doing["tone"], string, string];
		return { tone, answered: answered !== "", running: running.split(",").filter(Boolean) as SessionId[] };
	}, [said]);
}

/** The pill of a cell of `size` agents: where several could be at it, it says how many are. */
export function cellPill({ tone, answered, running }: CellDoing, size: number): Pill {
	const pill = pillOf(tone, answered);
	return tone === "working" && size > 1 ? { ...pill, word: `${running.length} running` } : pill;
}
