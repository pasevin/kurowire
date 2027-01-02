// Serves what an agent came to last (`contract.ts`). Where nothing is kept it is read from the session itself, once: one that
// worked before this was kept, or whose process ended before it could say it.

import {
	allow,
	constant,
	deny,
	epochOf,
	forbidden,
	type SessionId,
	until,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { callerKey, ServerRuntime, SessionAccess } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation } from "@earendil-works/pi-roam/v1/sessions";
import type { ConversationView } from "@earendil-works/pi-roam/v1/web";
import { runAsServer } from "../as-server.ts";
import type { PluginHost, Root } from "../root.ts";
import { mainOf, runNow } from "../transcript.ts";
import { Ends } from "./contract.ts";
import { endOf } from "./shape.ts";
import { EndStore } from "./store.ts";

export function serveEnds(host: PluginHost): void {
	host.serve(
		Ends,
		({ session }, _principal, { own, may, mayStop }, self) => {
			const store = self.get(EndStore, {});
			const kept = self.liveQuery(store.ends.of, { session }, { first: 1 });
			const runtime = self.registry(ServerRuntime);
			return {
				end: self.derive([kept], ([{ rows }]) => rows[0]?.end ?? null),
				may: constant(may),
				mayStop: constant(mayStop),
				tell: (end, ctx) => {
					if (!own) {
						throw forbidden("kurowire: only the session itself says what it came to");
					}
					return store.put({ session, end }, ctx);
				},
				read: async (_none, ctx) => {
					await runAsServer(runtime.value.host, (root) => oneByOne(() => readEnd(session, root)), ctx);
					return null;
				},
			};
		},
		{
			admit: ({ session }, principal, self) => {
				if (principal.kind === "worker") {
					const own = allow({ own: true, may: false, mayStop: false });
					return constant(principal.session === session ? own : NOT_YOURS);
				}
				const { answer } = self.get(SessionAccess, { session, callerKey: callerKey(principal) });
				return self.derive([answer], ([given]) =>
					principal.kind === "person" && given?.ticks.includes("read")
						? allow({ own: false, may: given.ticks.includes("send"), mayStop: given.ticks.includes("stop") })
						: NOT_YOURS,
				);
			},
		},
	);
}

const NOT_YOURS = deny("kurowire: this session isn't given to you");

/** What was asked for last, done or not. */
let last: Promise<unknown> = Promise.resolve();

/** Does `read` once all that was asked for before is done: each may start a process. */
export function oneByOne<T>(read: () => Promise<T>): Promise<T> {
	const mine = last.then(read);
	last = mine.catch(() => undefined);
	return mine;
}

/** Keeps what session `session` came to, read from it, unless that is known by now or it is at work. */
async function readEnd(session: SessionId, root: Root): Promise<void> {
	const { ends, put } = await root.get(EndStore, {});
	const [run, { items }] = await Promise.all([runNow(session, root), ends.of.page({ session }, 1, root)]);
	const since = Math.max(run.touchedAt, run.answeredAt);
	const conversation = await mainOf(session, root);
	const kept = items[0]?.end;
	const isKept = kept !== undefined && kept.conversation === conversation && kept.at >= since;
	if (run.state === "new" || run.state === "working" || isKept) {
		return;
	}
	const feed = withTicks(await root.get(AgentConversation, { session, conversation }), "read");
	if (feed === undefined) {
		return;
	}
	const view = (await until(feed.view, (now) => now !== null, root)) as ConversationView;
	const failed = run.state === "failed" ? run.reason : undefined;
	const end = endOf(view, { conversation, failed, isWhole: view.before === undefined });
	// As new as what Pi says of it: it isn't read again for that.
	await put({ session, end: { ...end, at: epochOf(Math.max(end.at, since)) } }, root);
}
