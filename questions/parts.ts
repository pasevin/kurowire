// What an agent asked a person while it was at a task, as parts of what that task comes to.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { runMark } from "../board/answers.ts";
import type { Root } from "../root.ts";
import type { Asked } from "./kept.ts";
import { askedSince } from "./store.ts";

/** What answer `sending` to matter `id` goes under with its agent. */
export const requestOf = ({ id }: Pick<Asked, "id">, sending: number) => `kurowire:asked:${id}:${sending}`;

/** A part of what a task came to: when it was given on or asked, and what its answer went under; none: it isn't there. */
export interface Part {
	readonly id: string;
	readonly at: number;
	readonly requests: readonly string[];
}

/** What `session` asked since `at` and can't go on without: each answer a part, and what is open one that isn't back. */
export async function askedParts(session: SessionId, at: Asked["at"], root: Root): Promise<readonly Part[]> {
	return (await askedSince(session, at, root))
		.filter(({ waits }) => waits)
		.flatMap((asked) => [
			...asked.sendings.map((_one, n) => ({
				id: `${asked.id} ${n}`,
				at: asked.at,
				requests: [requestOf(asked, n)],
			})),
			...(asked.left.length === 0 ? [] : [{ id: `${asked.id} open`, at: asked.at, requests: [] }]),
			// Closed by the agent: what it says in that run is its answer, unless it is told of it.
			...(asked.closed?.run === null || asked.closed === null || asked.sendings.some(({ by }) => by === null)
				? []
				: [{ id: `${asked.id} closed`, at: asked.at, requests: [runMark(asked.closed.run)] }]),
		]);
}
