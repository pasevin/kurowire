// What a conversation came to when it last ended: read once and kept on this device, so a grid of many wakes no sessions.

import { arr, int, nullable, num, obj, type SessionId, str } from "@earendil-works/pi-roam/v1";
import { plugin, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { useMemo, useSyncExternalStore } from "react";
import type { Glimpse } from "../glimpses.ts";
import { useStill } from "../kurowire.ts";
import { Using } from "../tool-words.ts";

/** `of`: which end of it this was. */
type End = Omit<Glimpse, "now"> & { readonly of: string };
/** One record a session. */
export const Ended = plugin("pasevin.kurowire").pageSlot<End | null>("glimpse", {
	initial: null,
	stored: {
		version: 2,
		schema: nullable(
			obj({
				of: str(),
				job: str(),
				startedAt: int(),
				endedAt: int(),
				using: arr(Using),
				tokens: num(),
				cost: num(),
			}),
		),
	},
});

/** What one knows of a conversation nobody could read. */
export const UNREAD: Omit<Glimpse, "now"> = { job: "", startedAt: 0, endedAt: 0, using: [], tokens: 0, cost: 0 };

/** What is known of agent `id` in a glance: as it is followed, else as it last ended. */
export function useGlimpse(id: SessionId): Glimpse {
	const { glimpses } = useStill();
	const [ended] = usePageSlot(Ended, id);
	const live = useSyncExternalStore(glimpses.subscribe, () => glimpses.of(id));
	return useMemo(() => {
		const before: Glimpse = { ...(ended ?? UNREAD), now: "" };
		if (live === undefined) {
			return before;
		}
		// Asked further back than what was read: the job stays the one known.
		if (live.job === "") {
			return { ...before, now: live.now, using: live.using, cost: Math.max(live.cost, before.cost) };
		}
		return live;
	}, [live, ended]);
}
