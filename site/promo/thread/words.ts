// All that is said in the tool with the threads.

import { BEATS } from "../beats.ts";

/** Who says it: the person, the assistant, its code, or what went wrong. */
export type Who = "me" | "ai" | "code" | "err";
export type Row = readonly [who: Who, words: string];
export const PROMPT = "Let’s build a ticket shop\nthat survives opening day.\n";
export const TWIST = "No mistakes.";
/** It starts with these, one on each beat and then more and more. */
export const ROWS: readonly Row[] = [
	["me", `${PROMPT}${TWIST}`],
	["ai", "On it. Postgres, a seat map, and Stripe at the checkout."],
	[
		"code",
		"await db.tx(async (tx) => {\n  const seat = await tx.seats.find(id);\n  if (seat.status !== 'free') throw new SeatTaken(id);\n  await tx.seats.hold(id, buyer);\n});",
	],
	["me", "Two buyers got seat 14C. How?"],
	["ai", "Race condition in holdSeat(). Both reads see status = 'free'."],
	["code", "const seat = await tx.seats.forUpdate(id);\nif (seat.heldUntil > now) throw new SeatTaken(id);"],
	["me", "Postgres or Redis for the holds?"],
	["ai", "Postgres. One source of truth, and SKIP LOCKED is enough."],
	["me", "p95 is 840 ms under load."],
	["ai", "The index on (event_id, status) is missing."],
	["code", "CREATE INDEX CONCURRENTLY seats_free\n  ON seats (event_id) WHERE status = 'free';"],
	["me", "CI is red."],
	["err", "✗ checkout.test.ts:88\n  expected 1 order, got 2"],
	["ai", "Stripe sends the webhook twice. The handler has to be idempotent."],
	["me", "Didn’t we fix that on Tuesday?"],
	["ai", "I don’t see that in this thread."],
	["me", "Rebase it onto main first."],
	["err", "CONFLICT (content): src/seats/hold.ts"],
	["me", "Which migration was the last one?"],
	["ai", "0042_holds.sql, as far as I can tell."],
	["code", "ALTER TABLE seats\n  ADD COLUMN held_until timestamptz;"],
];
/** One a beat: where it all comes to a halt. */
export const ASKS: readonly Row[] = [
	["me", "What did we decide about the holds?"],
	["ai", "I can’t see that in this thread."],
	["me", "Which one was it?"],
];
export const NOTICE = "This thread is getting long. Start a new one?";

export const PROJECT = "ticket-shop";
/** A thread before anything is asked in it. */
export const UNNAMED = "New thread";
/** The threads in the list, the first of them last, and when each comes: the first as its prompt is sent. */
export const THREADS = [
	{ name: "Build a ticket shop", comes: BEATS.send + 0.12 },
	{ name: "Double booking", comes: BEATS.threads[0] },
	{ name: "Seat holds", comes: BEATS.threads[1] },
	{ name: "Stripe webhooks", comes: BEATS.threads[2] },
	{ name: "Double booking (2)", comes: BEATS.threads[3] },
	{ name: "Continue: payments", comes: BEATS.threads[4] },
	{ name: "CI is red", comes: BEATS.threads[5] },
	{ name: "Refunds", comes: BEATS.threads[6] },
	{ name: "Slow checkout", comes: BEATS.threads[7] },
	{ name: "Double booking (3)", comes: BEATS.threads[8] },
	{ name: "CI is red, again", comes: BEATS.threads[9] },
	{ name: "Merge conflict", comes: BEATS.threads[10] },
	{ name: "Which migration?", comes: BEATS.threads[11] },
] as const;
/** Which is the newest at `t`; below 0: there is none yet. */
export const newestAt = (t: number) => THREADS.findLastIndex(({ comes }) => t >= comes);
/** Which is open: the newest, until the question at the end is asked in the third. */
export const openAt = (t: number) => (t >= BEATS.asks[0] - 0.06 ? 2 : Math.max(0, newestAt(t)));
