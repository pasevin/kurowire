// What feeds a card shown in a glance: its agent's conversation, followed while it works, and read once when it ended.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { AgentConversation } from "@earendil-works/pi-roam/v1/sessions";
import { type ConversationView, slotOf, useHeld, useHost, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { memo, useEffect, useEffectEvent, useMemo, useRef } from "react";
import { glimpseOf } from "../glimpses.ts";
import { useStill } from "../kurowire.ts";
import { type Status, useStatus } from "../stores/statuses.ts";
import { useTurn } from "../stores/turns.ts";
import { Ended, UNREAD } from "./ended.ts";

/** Which end of its a session stands at: another one once it answered again, failed or was stopped. */
function endOf({ activity, answeredAt }: Status): string {
	if (activity === "failed" || activity === "stopped") {
		return `${activity} ${answeredAt}`;
	}
	return answeredAt === 0 ? "" : String(answeredAt);
}

/** Reads what a card shown in a glance says, while it is in view; draws nothing. */
export const GlanceFeed = memo(function GlanceFeedView({ id }: { readonly id: SessionId }) {
	const { statuses, turns } = useStill();
	const status = useStatus(statuses, id);
	const [ended] = usePageSlot(Ended, id);
	const working = status.activity === "working";
	const end = endOf(status);
	const unread = end !== "" && ended?.of !== end;
	const turn = useTurn(turns, id, status.main !== undefined && unread && !working);
	if (status.main === undefined || !(working || turn)) {
		return null;
	}
	return <Follow end={working ? "" : end} id={id} main={status.main as ConversationKey} />;
});

const VIEW = ["view"] as const;
/** How often a glance is worked out again while an answer streams in. */
const EVERY = 200;

const Follow = memo(function FollowView({
	id,
	main,
	end,
}: {
	readonly id: SessionId;
	readonly main: ConversationKey;
	/** The end this is read for; `""`: it still works. */
	readonly end: string;
}) {
	const { glimpses } = useStill();
	const ended = slotOf(useHost(), Ended, id);
	const params = useMemo(() => ({ session: id, conversation: main }), [id, main]);
	const hold = useHeld(AgentConversation, params, VIEW);
	// Durable's view, `null` until it arrived.
	const view =
		hold.kind === "ready" ? ((hold.held.data.view ?? undefined) as ConversationView | undefined) : undefined;
	const refused = hold.kind === "unavailable" || hold.kind === "failed";
	const due = useRef<ReturnType<typeof setTimeout>>(undefined);
	const look = useEffectEvent(() => {
		due.current = undefined;
		if (view === undefined) {
			return;
		}
		const { now, ...rest } = glimpseOf(view);
		glimpses.set(id, { ...rest, now });
		if (end === "" || view.docs["pi.live"]?.run !== undefined) {
			return;
		}
		ended.set((before) =>
			// Asked further back than what was read.
			rest.job === "" && before !== null
				? { ...before, tokens: rest.tokens, cost: rest.cost, of: end }
				: { ...rest, of: end },
		);
	});
	useEffect(() => {
		if (view === undefined) {
			return;
		}
		if (end === "") {
			due.current ??= setTimeout(look, EVERY);
		} else {
			look();
		}
	}, [view, end]);
	useEffect(() => {
		if (refused && end !== "") {
			ended.set((before) => ({ ...(before ?? UNREAD), of: end }));
		}
	}, [refused, end, ended]);
	useEffect(
		() => () => {
			clearTimeout(due.current);
			due.current = undefined;
			glimpses.settle(id);
		},
		[glimpses, id],
	);
	return null;
});
