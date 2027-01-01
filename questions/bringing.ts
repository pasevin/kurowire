// Brings what a person answered to the agent that asked, in their name, and tells what that means for a task it is at: one
// it can't finish without an answer is open until it has read it (`ops/turns.ts`).

import { reportError, type SessionId } from "@earendil-works/pi-roam/v1";
import { kurowireAuthor, tell } from "../deliver.ts";
import { inTurn } from "../lists.ts";
import type { Root } from "../root.ts";
import type { Asked } from "./kept.ts";
import { requestOf } from "./parts.ts";
import { AskedStore } from "./store.ts";

/** What tells one state of `asked` from another. */
export const askedNews = (asked: readonly Asked[]): string[] =>
	asked.map(
		({ id, left, sendings }) =>
			`${id} ${left.length} ${sendings.length} ${sendings.filter((one) => one.delivered).length}`,
	);

/**
 * Says to `session` what was answered and it doesn't have yet. `alone`: somebody waits for what it says to something
 * else, so it reads this in a run of its own, or in the one in which it asked. A stop or a frozen grid keeps back
 * nothing: a person wrote it.
 */
export async function bringAnswers(
	session: SessionId,
	asked: readonly Asked[],
	alone: boolean,
	root: Root,
): Promise<void> {
	const store = await root.get(AskedStore, {});
	await inTurn(asked, async (one) => {
		for (const [sending, { by, name, text, delivered }] of one.sendings.entries()) {
			if (delivered) {
				continue;
			}
			// biome-ignore-start lint/performance/noAwaitInLoops: it reads one after the other.
			const said = await tell(
				session,
				{
					request: requestOf(one, sending),
					author: by === null ? kurowireAuthor() : { kind: "person", person: by, name },
					text,
					alone,
					since: one.at,
					wakes: true,
				},
				root,
			);
			if (said === "busy" || said === "stopped") {
				return;
			}
			if (said === "lost") {
				reportError(
					"kurowire: bringing an answer",
					new Error(`Pi doesn't know answer ${sending} to ${one.id}`),
					root,
				);
			}
			await store.delivered({ id: one.id, sending }, root);
			// biome-ignore-end lint/performance/noAwaitInLoops: it reads one after the other.
		}
	});
}
