// A message to the very letter, from the conversation it stands in. Pi's page has nearly all of each, but takes the signs and the
// links off what is quoted in it.

import { BACKGROUND_CONTEXT, type SessionId, until, withTicks } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { AgentConversation } from "@earendil-works/pi-roam/v1/sessions";
import { type ConversationView, type EntryRecord, useHost } from "@earendil-works/pi-roam/v1/web";
import { useCallback } from "react";
import { queuedWords } from "../ends/shape.ts";
import { toldIn } from "../glimpses.ts";

/** How Pi's list names the row of a message: by its entry, or by its place among those that wait. */
const ROW = /^(?<kind>[eq]):(?<id>\d+)$/u;

/** What reads all of the message in the row named `row`; `undefined`: it can't be had. */
export function useOwnWords(session: SessionId, conversation: ConversationKey) {
	const host = useHost();
	return useCallback(
		async (row: string): Promise<string | undefined> => {
			const { kind, id } = ROW.exec(row)?.groups ?? {};
			if (id === undefined) {
				return undefined;
			}
			return host
				.root(async (ctx) => {
					const feed = withTicks(await ctx.get(AgentConversation, { session, conversation }), "read");
					if (feed === undefined) {
						return;
					}
					if (kind === "q") {
						const view = await until(feed.view, (now) => now !== null, ctx);
						return queuedWords(view as ConversationView, Number(id));
					}
					const entry = Number(id) as never;
					const { items } = await feed.entries({ minEntry: entry, maxEntry: entry, limit: 1 }, ctx);
					return items[0] === undefined ? undefined : toldIn(items[0] as EntryRecord)?.text;
				}, BACKGROUND_CONTEXT)
				.catch(() => undefined);
		},
		[host, session, conversation],
	);
}
