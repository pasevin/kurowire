// Putting words in front of an agent, and on the canvas: messages, handoffs and their answers. Each goes under a
// request id of its own, so one sent again after a restart is placed once.

import {
	type Ctx,
	type EpochMs,
	epochNow,
	type PiRoamPrincipal,
	type SessionId,
	type ThingId,
} from "@earendil-works/pi-roam/v1";
import type { InputAuthor } from "@earendil-works/pi-roam/v1/harness";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { agentOf, type Board, markOf } from "./board.ts";
import type { Agent, Handoff, Traffic } from "./contract.ts";
import { relayPlugin } from "./plugin.ts";
import { RelayStore } from "./store.ts";

/** Relay itself, where no one agent speaks. */
export const relayAuthor = (name = "Relay"): InputAuthor => ({ kind: "plugin", plugin: relayPlugin.name, name });
const agentAuthor = (agent: Agent): InputAuthor => ({ kind: "agent", session: agent.id, name: agent.name });

export async function say(
	to: SessionId,
	text: string,
	author: InputAuthor,
	requestId: string,
	whenBusy: "steer" | "followUp",
	root: Ctx<PiRoamPrincipal>,
): Promise<void> {
	const control = await root.get(SessionControl, { session: to });
	await control.send({ text, author, requestId, whenBusy }, root);
}

export async function show(
	canvas: ThingId,
	traffic: Omit<Traffic, "text" | "at"> & { readonly text: string },
	root: Ctx<PiRoamPrincipal>,
): Promise<void> {
	const text = traffic.text.length > 300 ? `${traffic.text.slice(0, 299)}…` : traffic.text;
	await (await root.get(RelayStore, {})).note({ canvas, traffic: { ...traffic, text, at: epochNow() } }, root);
}

/** What the taker of `handoff` reads. */
export const taskText = (handoff: Handoff) => `${markOf(handoff.id)} ${handoff.title}\n\n${handoff.task}`;

/** Gives `handoffs` to their takers, each once the one before it is done. */
export async function give(
	canvas: ThingId,
	from: Agent,
	handoffs: readonly Handoff[],
	root: Ctx<PiRoamPrincipal>,
): Promise<void> {
	const store = await root.get(RelayStore, {});
	// Written first: the engine watches for the answer before there can be one.
	await store.putHandoffs({ canvas, handoffs: [...handoffs], delivered: false }, root);
	await Promise.all(
		handoffs.map(async (handoff) => {
			try {
				await say(handoff.to, taskText(handoff), agentAuthor(from), `relay:${handoff.id}`, "followUp", root);
				await show(
					canvas,
					{ id: handoff.id, kind: "handoff", from: from.id, to: handoff.to, text: handoff.title },
					root,
				);
			} catch (error) {
				const result = `It couldn't be given: ${error instanceof Error ? error.message : String(error)}`;
				await store.putHandoffs({ canvas, handoffs: [ended(handoff, "failed", result)], delivered: false }, root);
			}
		}),
	);
}

export const ended = (handoff: Handoff, state: "done" | "failed" | "cancelled", result: string): Handoff => ({
	...handoff,
	state,
	result: result.slice(0, 200_000),
	endedAt: epochNow(),
});

/** Brings the answers of `handoffs`, one or a whole batch, back to who gave them, and notes them delivered. */
export async function bringBack(
	canvas: ThingId,
	board: Board,
	handoffs: readonly Handoff[],
	root: Ctx<PiRoamPrincipal>,
): Promise<void> {
	const first = handoffs[0];
	if (first === undefined) return;
	const store = await root.get(RelayStore, {});
	const nameOf = (id: string) => agentOf(board, id)?.name ?? "An agent no longer here";
	// Who gave it may have left the canvas meanwhile: nobody waits for it.
	if (agentOf(board, first.from) !== undefined) {
		const taker = agentOf(board, first.to);
		const single = handoffs.length === 1;
		const text = single
			? `${headOf(first, "")}\n\n${first.result}`
			: `All ${handoffs.length} handoffs of this batch are back.\n\n${handoffs
					.map((handoff) => `## ${headOf(handoff, nameOf(handoff.to))}\n\n${handoff.result}`)
					.join("\n\n")}`;
		const author = single && taker !== undefined ? agentAuthor(taker) : relayAuthor();
		await say(first.from, text, author, `relay:back:${first.batch ?? first.id}`, "steer", root);
		for (const handoff of handoffs)
			await show(
				canvas,
				{
					id: `${handoff.id}:back`,
					kind: handoff.state === "done" ? "result" : "failed",
					from: handoff.to,
					to: handoff.from,
					text: handoff.state === "done" ? handoff.title : `${handoff.title}: ${handoff.result}`,
				},
				root,
			);
	}
	await store.putHandoffs({ canvas, handoffs: [...handoffs], delivered: true }, root);
}

const headOf = (handoff: Handoff, by: string) => {
	const what = handoff.state === "done" ? "Answer to" : handoff.state === "failed" ? "No answer to" : "Cancelled:";
	return `[${what} handoff ${handoff.id}: ${handoff.title}]${by === "" ? "" : ` from ${by}`}`;
};

export const newId = (at: EpochMs = epochNow()) =>
	`${(at % 2_176_782_336).toString(36)}${Math.floor(Math.random() * 1_296)
		.toString(36)
		.padStart(2, "0")}`;
