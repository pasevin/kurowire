// Putting words in front of an agent, and on the grid: messages, tasks and their answers. Each goes under a
// request id of its own, so one sent again after a restart is placed once.

import { type Ctx, epochNow, type PiRoamPrincipal, type SessionId, type ThingId } from "@earendil-works/pi-roam/v1";
import type { InputAuthor } from "@earendil-works/pi-roam/v1/harness";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { agentOf, type Board, markOf } from "./board.ts";
import type { Agent, Task, Traffic } from "./contract.ts";
import { kurowirePlugin } from "./plugin.ts";
import { KurowireStore } from "./store.ts";

/** Kurowire itself, where no one agent speaks. */
export const kurowireAuthor = (name = "Kurowire"): InputAuthor => ({
	kind: "plugin",
	plugin: kurowirePlugin.name,
	name,
});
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
	grid: ThingId,
	traffic: Omit<Traffic, "text" | "at"> & { readonly text: string },
	root: Ctx<PiRoamPrincipal>,
): Promise<void> {
	const text = traffic.text.length > 300 ? `${traffic.text.slice(0, 299)}…` : traffic.text;
	await (await root.get(KurowireStore, {})).note({ grid, traffic: { ...traffic, text, at: epochNow() } }, root);
}

/** What the taker of `task` reads. */
export const taskText = (task: Task) => `${markOf(task.id)} ${task.title}\n\n${task.details}`;

/** Gives `tasks` to their takers, each once the one before it is done. */
export async function give(
	grid: ThingId,
	from: Agent,
	tasks: readonly Task[],
	root: Ctx<PiRoamPrincipal>,
): Promise<void> {
	const store = await root.get(KurowireStore, {});
	// Written first: the engine watches for the answer before there can be one.
	await store.putTasks({ grid, tasks: [...tasks], delivered: false }, root);
	await Promise.all(
		tasks.map(async (task) => {
			try {
				await say(task.to, taskText(task), agentAuthor(from), `kurowire:${task.id}`, "followUp", root);
				await show(grid, { id: task.id, kind: "task", from: from.id, to: task.to, text: task.title }, root);
			} catch (error) {
				const result = `It couldn't be given: ${error instanceof Error ? error.message : String(error)}`;
				await store.putTasks({ grid, tasks: [ended(task, "failed", result)], delivered: false }, root);
			}
		}),
	);
}

export const ended = (task: Task, state: "done" | "failed" | "cancelled", result: string): Task => ({
	...task,
	state,
	result: result.slice(0, 200_000),
	endedAt: epochNow(),
});

/** Brings the answers of `tasks`, one or a whole batch, back to who gave them, and notes them delivered. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
export async function bringBack(
	grid: ThingId,
	board: Board,
	tasks: readonly Task[],
	root: Ctx<PiRoamPrincipal>,
): Promise<void> {
	const first = tasks[0];
	if (first === undefined) {
		return;
	}
	const store = await root.get(KurowireStore, {});
	const nameOf = (id: string) => agentOf(board, id)?.name ?? "An agent no longer here";
	// Who gave it may have left the grid meanwhile: nobody waits for it.
	if (agentOf(board, first.from) !== undefined) {
		const taker = agentOf(board, first.to);
		const single = tasks.length === 1;
		const text = single
			? `${headOf(first, "")}\n\n${first.result}`
			: `All ${tasks.length} tasks of this batch are back.\n\n${tasks
					.map((task) => `## ${headOf(task, nameOf(task.to))}\n\n${task.result}`)
					.join("\n\n")}`;
		const author = single && taker !== undefined ? agentAuthor(taker) : kurowireAuthor();
		await say(first.from, text, author, `kurowire:back:${first.batch ?? first.id}`, "steer", root);
		for (const task of tasks) {
			await show(
				grid,
				{
					id: `${task.id}:back`,
					kind: task.state === "done" ? "result" : "failed",
					from: task.to,
					to: task.from,
					text: task.state === "done" ? task.title : `${task.title}: ${task.result}`,
				},
				root,
			);
		}
	}
	await store.putTasks({ grid, tasks: [...tasks], delivered: true }, root);
}

const headOf = (task: Task, by: string) => {
	const what = task.state === "done" ? "Answer to" : task.state === "failed" ? "No answer to" : "Cancelled:";
	return `[${what} task ${task.id}: ${task.title}]${by === "" ? "" : ` from ${by}`}`;
};

let latest = 0;
/**
 * A short id nothing else has. Asked twice in one millisecond, it goes on by one: of two tasks given out together with
 * one id, the first would be lost under the second.
 */
export function newId(): string {
	latest = Math.max(latest + 1, epochNow());
	const chance = Math.floor(Math.random() * 1296);
	return `${(latest % 2_176_782_336).toString(36)}${chance.toString(36).padStart(2, "0")}`;
}
