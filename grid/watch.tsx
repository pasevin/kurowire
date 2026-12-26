// How every agent on the grid does, followed for all of its page.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { SessionSummary } from "@earendil-works/pi-roam/v1/sessions";
import { useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { memo, useEffect } from "react";
import type { Standing, StatusStore } from "../stores/statuses.ts";

const ACTIVITY = ["activity"] as const;

/** Follows one agent's session into the statuses; draws nothing. */
export const Watch = memo(function WatchView({
	id,
	statuses,
}: {
	readonly id: SessionId;
	readonly statuses: StatusStore;
}) {
	const hold = useWorkspace(id, ACTIVITY);
	const activity = hold.kind === "ready" ? hold.held.data.activity : undefined;
	useEffect(() => {
		if (activity === undefined) {
			return;
		}
		const summary = activity.summary as SessionSummary | null;
		statuses.set(id, {
			run: runOf(activity.attention, summary),
			reason: summary?.reason ?? "",
			answeredAt: summary?.answeredAt ?? 0,
			main: summary?.main,
		});
	}, [activity, id, statuses]);
	return null;
});

/** What an agent does, by what Pi says of its session: `attention`, and the summary of its last run. */
function runOf(attention: string, summary: SessionSummary | null): Exclude<Standing, "answered"> {
	if (attention === "needs-you") {
		return "needs-you";
	}
	if (attention === "working" || summary?.run === "busy") {
		return "working";
	}
	if (summary === null) {
		return "new";
	}
	return summary.run === "failed" || summary.run === "stopped" ? summary.run : "idle";
}
