// Putting words in front of an agent, and on the grid: messages, tasks and their answers. Each goes under a
// request id of its own, so one sent again after a restart is placed once.

import { epochNow, type SessionId, type ThingId } from "@earendil-works/pi-roam/v1";
import type { InputAuthor } from "@earendil-works/pi-roam/v1/harness";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { markOf } from "./board/answers.ts";
import { agentOf, type Board } from "./board.ts";
import { inTurn } from "./lists.ts";
import { kurowirePlugin } from "./plugin.ts";
import type { Root } from "./root.ts";
import type { Agent, Task, Traffic } from "./shapes.ts";
import { KurowireStore } from "./store.ts";
import { problemOf } from "./words.ts";

/** Kurowire itself, where no one agent speaks. */
export const kurowireAuthor = (name = "Kurowire"): InputAuthor => ({
	kind: "plugin",
	plugin: kurowirePlugin.name,
	name,
});
const agentAuthor = (agent: Agent): InputAuthor => ({ kind: "agent", session: agent.id, name: agent.name });

/** Something said to an agent. Under one `requestId` it is placed once, however often it is sent. */
interface Saying {
	readonly to: SessionId;
	readonly text: string;
	readonly author: InputAuthor;
	readonly requestId: string;
	/** While it works: read at its next step, or once it is done. */
	readonly whenBusy: "steer" | "followUp";
}

export async function say({ to, ...said }: Saying, root: Root): Promise<void> {
	await (await root.get(SessionControl, { session: to })).send(said, root);
}

/** The most letters of what went between two agents that the grid shows, and of an answer that is brought back. */
const SHOWN = 300;
const RESULT = 200_000;

export async function show(grid: ThingId, traffic: Omit<Traffic, "at">, root: Root): Promise<void> {
	const text = traffic.text.length > SHOWN ? `${traffic.text.slice(0, SHOWN - 1)}…` : traffic.text;
	await (await root.get(KurowireStore, {})).note({ grid, traffic: { ...traffic, text, at: epochNow() } }, root);
}

/** What the taker of `task` reads. */
const taskText = (task: Task) => `${markOf(task.id)} ${task.title}\n\n${task.details}`;

/** Gives `tasks` to their takers, each once the one before it is done. */
export async function give(grid: ThingId, from: Agent, tasks: readonly Task[], root: Root): Promise<void> {
	const store = await root.get(KurowireStore, {});
	// Written first: the engine watches for the answer before there can be one.
	await store.putTasks({ grid, tasks: [...tasks], delivered: false }, root);
	await Promise.all(
		tasks.map(async (task) => {
			const { id, to, title } = task;
			try {
				await say(
					{
						to,
						text: taskText(task),
						author: agentAuthor(from),
						requestId: `kurowire:${id}`,
						whenBusy: "followUp",
					},
					root,
				);
				await show(grid, { id, kind: "task", from: from.id, to, text: title }, root);
			} catch (error) {
				const failed = ended(task, "failed", `It couldn't be given: ${problemOf(error)}`);
				await store.putTasks({ grid, tasks: [failed], delivered: false }, root);
			}
		}),
	);
}

/** How a task ends. */
export type End = Exclude<Task["state"], "open">;

export const ended = (task: Task, state: End, result: string): Task => ({
	...task,
	state,
	result: result.slice(0, RESULT),
	endedAt: epochNow(),
});

/** Brings the answers of `tasks`, one or a whole batch, back to who gave them, and notes them delivered. */
export async function bringBack(grid: ThingId, board: Board, tasks: readonly Task[], root: Root): Promise<void> {
	const [first] = tasks;
	if (first === undefined) {
		return;
	}
	// Who gave it may have left the grid meanwhile: nobody waits for it.
	if (agentOf(board, first.from) !== undefined) {
		const { text, author } = tasks.length === 1 ? answerOf(first, board) : answersOf(tasks, board);
		const requestId = `kurowire:back:${first.batch ?? first.id}`;
		await say({ to: first.from, text, author, requestId, whenBusy: "steer" }, root);
		await inTurn(tasks, (task) => show(grid, broughtBack(task), root));
	}
	await (await root.get(KurowireStore, {})).putTasks({ grid, tasks: [...tasks], delivered: true }, root);
}

/** One answer, from whoever gave it. */
function answerOf(task: Task, board: Board): Pick<Saying, "text" | "author"> {
	const taker = agentOf(board, task.to);
	return {
		text: `[${headOf(task)}]\n\n${task.result}`,
		author: taker === undefined ? kurowireAuthor() : agentAuthor(taker),
	};
}

/** The answers of a batch, together. */
function answersOf(tasks: readonly Task[], board: Board): Pick<Saying, "text" | "author"> {
	const nameOf = (id: string) => agentOf(board, id)?.name ?? "An agent no longer here";
	const all = tasks.map((task) => `## [${headOf(task)}] from ${nameOf(task.to)}\n\n${task.result}`);
	return {
		text: `All ${tasks.length} tasks of this batch are back.\n\n${all.join("\n\n")}`,
		author: kurowireAuthor(),
	};
}

/** What the grid shows of an answer on its way back. */
const broughtBack = ({ id, from, to, state, title, result }: Task): Omit<Traffic, "at"> => ({
	id: `${id}:back`,
	from: to,
	to: from,
	...(state === "done" ? { kind: "result", text: title } : { kind: "failed", text: `${title}: ${result}` }),
});

const CAME: Record<Task["state"], string> = {
	open: "Cancelled:",
	done: "Answer to",
	failed: "No answer to",
	cancelled: "Cancelled:",
};
const headOf = ({ state, id, title }: Task) => `${CAME[state]} task ${id}: ${title}`;

/** An id is written in this many different letters; so many of them say when it was made, the others are by chance. */
const LETTERS = 36;
const ID = { time: 6, chance: 2 };

let latest = 0;
/**
 * A short id nothing else has. Asked twice in one millisecond, it goes on by one: of two tasks given out together with
 * one id, the first would be lost under the second.
 */
export function newId(): string {
	latest = Math.max(latest + 1, epochNow());
	const chance = Math.floor(Math.random() * LETTERS ** ID.chance);
	const time = latest % LETTERS ** ID.time;
	return `${time.toString(LETTERS)}${chance.toString(LETTERS).padStart(ID.chance, "0")}`;
}
