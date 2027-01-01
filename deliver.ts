// Putting words in front of an agent, and on the grid: messages, tasks and their answers. Each goes under a
// request id of its own, so one sent again after a restart is placed once. When an agent gets its next one: `ops/turns.ts`.

import { ChordError, epochNow, type SessionId, sleep, type ThingId } from "@earendil-works/pi-roam/v1";
import type { InputAuthor } from "@earendil-works/pi-roam/v1/harness";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { agentOf, type Board } from "./board.ts";
import { inTurn } from "./lists.ts";
import { kurowirePlugin } from "./plugin.ts";
import { askedParts, type Part } from "./questions/parts.ts";
import { Queue } from "./queue-contract.ts";
import type { Root } from "./root.ts";
import type { Agent, Task, Traffic } from "./shapes.ts";
import { KurowireStore, liveRows, whole } from "./store.ts";
import { sure } from "./sure.ts";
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

/** How often one is tried whose session can't be reached, and how long after the time before. */
const TRIES = { most: 20, after: 250 };

/** Does `send`, again where it didn't get there. */
async function sent<T>(send: () => Promise<T>, root: Root): Promise<T> {
	for (let tried = 1; ; tried++) {
		try {
			// biome-ignore lint/performance/noAwaitInLoops: again only where it didn't get there.
			return await send();
		} catch (error) {
			// One that was put away and is back already: its former worker is closing still.
			if (!(error instanceof ChordError && error.code === "unavailable") || tried === TRIES.most) {
				throw error;
			}
			await sleep(TRIES.after, root);
		}
	}
}

export async function say({ to, ...said }: Saying, root: Root): Promise<void> {
	await sent(async () => (await root.get(SessionControl, { session: to })).send(said, root), root);
}

/** What somebody waits for an answer to, or what answers it; `say` in `contract.ts` tells how it is said. */
type Telling = Omit<Parameters<Awaited<ReturnType<typeof queueOf>>["say"]>[0], "behind">;
const queueOf = (session: SessionId, root: Root) => root.get(Queue, { session });
export async function tell(to: SessionId, telling: Telling, root: Root) {
	const behind = telling.alone ? await openWith(to, root) : { tasks: [], parts: [] };
	return sent(async () => (await queueOf(to, root)).say({ ...telling, behind }, root), root);
}

/** What `session` may not be through with: its open tasks, and what it gave on and asked since the first of them. */
async function openWith(session: SessionId, root: Root) {
	const open = (await liveRows(root)).filter(({ task }) => task.to === session && task.state === "open");
	return {
		tasks: open.map(({ task }) => requestsOf(task).task),
		parts: (await partsSince(open, root)).map(({ at, requests }) => ({ at, requests: [...requests] })),
	};
}

/** How many tasks are read at a time. */
const PAGE = 500;
/** What the taker of `tasks`, oldest first, gave on itself, and what it asked a person, since it was given the first of them. */
export async function partsSince(
	tasks: readonly { readonly grid: ThingId; readonly task: Task }[],
	root: Root,
): Promise<readonly Part[]> {
	const [oldest] = tasks;
	if (oldest === undefined) {
		return [];
	}
	const { to, at: since } = oldest.task;
	const store = await root.get(KurowireStore, {});
	const all = await Promise.all(
		[...Map.groupBy(tasks, ({ grid }) => grid)].map(([grid, [first]]) =>
			whole((after) => store.given.since.page({ grid, at: sure(first).task.at }, PAGE, root, after)),
		),
	);
	const given = all.flat().filter(({ from }) => from === to);
	return [
		...given.map((part): Part => ({ id: part.id, at: part.at, requests: requestsOf(part).back })),
		...(await askedParts(to, since, root)),
	];
}

/** The most letters of what went between two agents that the grid shows, of an answer, and of all that go back together. */
const SHOWN = 300;
const RESULT = 200_000;
const TOGETHER = 800_000;

/** `words`, cut where they are longer than `most`, which it says. */
const cut = (words: string, most: number): string =>
	words.length <= most
		? words
		: `${words.slice(0, most)}\n\n[Cut here by Kurowire: ${words.length - most} more letters of ${words.length}.]`;

const requestOf = (id: string) => `kurowire:${id}`;
const offOf = (id: string) => `kurowire:off:${id}`;
const backOf = ({ id, batch }: Pick<Task, "id" | "batch">) => `kurowire:back:${batch ?? id}`;

/**
 * What a task goes under with its taker, and its answer with who gave it: that is the taker's, or Kurowire's own. `off`:
 * that it was taken back. Pi keeps what came of each under this name, those of before 0.15 too.
 */
export const requestsOf = (task: Pick<Task, "id" | "batch" | "from" | "to">) => ({
	task: `inputs:agent:${task.from}:${requestOf(task.id)}`,
	off: `inputs:plugin:${kurowirePlugin.name}:${offOf(task.id)}`,
	back: [`inputs:agent:${task.to}:${backOf(task)}`, `inputs:plugin:${kurowirePlugin.name}:${backOf(task)}`] satisfies [
		string,
		string,
	] as [string, string],
});

export async function show(grid: ThingId, traffic: Omit<Traffic, "at">, root: Root): Promise<void> {
	const text = traffic.text.length > SHOWN ? `${traffic.text.slice(0, SHOWN - 1)}…` : traffic.text;
	await (await root.get(KurowireStore, {})).note({ grid, traffic: { ...traffic, text, at: epochNow() } }, root);
}

/** What the taker of `task` reads. */
const taskText = (task: Task) => `[Task ${task.id}] ${task.title}\n\n${task.details}`;

/** Gives `task` to its taker once that does nothing else; what came of it (`say` in `contract.ts`). */
export const hand = (task: Task, from: Agent | undefined, wakes: boolean, root: Root) =>
	tell(
		task.to,
		{
			request: requestsOf(task).task,
			author: from === undefined ? { kind: "agent", session: task.from, name: GONE } : agentAuthor(from),
			text: taskText(task),
			alone: true,
			since: null,
			wakes,
		},
		root,
	);
const GONE = "An agent no longer here";

/** Gives `tasks` to their takers. One at work gets them one at a time, each once it is through with what it does. */
export async function give(grid: ThingId, from: Agent, tasks: readonly Task[], root: Root): Promise<void> {
	const store = await root.get(KurowireStore, {});
	// Written first: the engine watches for the answer before there can be one, and gives what has to wait.
	await store.putTasks({ grid, tasks: [...tasks], delivered: false }, root);
	const each = [...Map.groupBy(tasks, ({ to }) => to).values()];
	await Promise.all(
		each.map((own) =>
			inTurn(own, async (task) => {
				const { id, to, title } = task;
				try {
					// Asked by somebody just now: one that was stopped works again.
					await hand(task, from, true, root);
					await show(grid, { id, kind: "task", from: from.id, to, text: title }, root);
				} catch (error) {
					await store.endTask({ task: ended(task, "failed", `It couldn't be given: ${problemOf(error)}`) }, root);
				}
			}),
		),
	);
}

/** How a task ends. */
export type End = Exclude<Task["state"], "open">;

export const ended = (task: Task, state: End, result: string): Task => ({
	...task,
	state,
	result: cut(result, RESULT),
	endedAt: epochNow(),
});

/**
 * Lets the taker of `task` know that it was taken back. One that hasn't read it never will; any other is told, at its next
 * step while it works. It isn't stopped: that would end its other work too, and what a person talks about with it.
 */
export async function callOff(task: Task, root: Root): Promise<void> {
	const queue = await queueOf(task.to, root);
	const { task: request, off } = requestsOf(task);
	if ((await queue.withdraw({ request }, root)) || (await queue.stands({ requests: [request] }, root)).length === 0) {
		return;
	}
	// Said by Kurowire: from who gave the task it would be theirs.
	const text = `[${headOf(task)}]\n\n${CALLED_OFF}`;
	await tell(task.to, { request: off, author: kurowireAuthor(), text, alone: false, since: null, wakes: true }, root);
}
const CALLED_OFF =
	"This task was taken back from you. Nobody waits for its answer any more, and what you say to it reaches nobody. " +
	"What you changed for it so far stays as it is. Anything else you were asked still stands.";

/**
 * Brings the answers of `tasks`, one or a whole batch, back to who gave them, and notes them delivered. `alone`: somebody
 * waits for what that one says. What came of it (`say` in `contract.ts`): only `said` has them there.
 */
export async function bringBack(
	{ grid, board }: { readonly grid: ThingId; readonly board: Board },
	tasks: readonly Task[],
	how: Pick<Telling, "alone" | "wakes">,
	root: Root,
) {
	const first = sure(tasks[0]);
	// Who gave it may have left the grid meanwhile: nobody waits for it.
	if (agentOf(board, first.from) !== undefined) {
		const { text, author } = tasks.length === 1 ? answerOf(first, board) : answersOf(tasks, board);
		const [taker, own] = requestsOf(first).back;
		const request = author.kind === "agent" ? taker : own;
		const said = await tell(first.from, { request, author, text, since: first.at, ...how }, root);
		if (said !== "said") {
			return said;
		}
		await inTurn(tasks, (task) => show(grid, broughtBack(task), root));
	}
	await (await root.get(KurowireStore, {})).putTasks({ grid, tasks: [...tasks], delivered: true }, root);
	return "said";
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
	const nameOf = (id: string) => agentOf(board, id)?.name ?? GONE;
	const most = Math.floor(TOGETHER / tasks.length);
	const all = tasks.map((task) => `## [${headOf(task)}] from ${nameOf(task.to)}\n\n${cut(task.result, most)}`);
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
