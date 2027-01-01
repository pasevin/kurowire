// What an agent is told, in turn: the answers to the tasks it gave, and the tasks it was given, each once it is through
// with the one before. And what becomes of a task it was given.
//
// Whoever gave a task gets the words its taker ended with. So that these are about that task and no other, a task is said
// to an agent in a run of its own, and so is an answer it waits for, unless it was given in the run that goes on.

import { type EpochMs, reportError, type SessionId, type ThingId } from "@earendil-works/pi-roam/v1";
import { type Came, cameTo, type Stand } from "../board/answers.ts";
import { agentOf, type Board } from "../board.ts";
import { bringBack, callOff, type End, ended, hand, requestsOf } from "../deliver.ts";
import { inTurn } from "../lists.ts";
import { askedNews, askedParts, bringAnswers, type Part } from "../questions/bringing.ts";
import type { Asked } from "../questions/kept.ts";
import { Queue } from "../queue-contract.ts";
import type { Root } from "../root.ts";
import type { Task } from "../shapes.ts";
import { boardOf, KurowireStore, whole } from "../store.ts";
import { sure } from "../sure.ts";
import { runNow } from "../transcript.ts";

/** The most tasks looked after at once. */
export const LIVE_MAX = 2000;
/** How many tasks are read at a time. */
const PAGE = 500;

/** A task that is open, or over and not brought back. */
export interface Live {
	readonly grid: ThingId;
	readonly task: Task;
}
interface OnBoard extends Live {
	readonly board: Board;
}
export const isOpen = ({ state }: Task) => state === "open";

/** What there is to do for an agent. */
interface Has {
	/** The open tasks it was given, oldest first. */
	readonly tasks: readonly OnBoard[];
	/** Those it gave that are over, by what goes back together. */
	readonly backs: readonly (readonly OnBoard[])[];
	/** Those it gave that are open. */
	readonly out: readonly Task[];
	/** What it asked a person that is open, or whose answer it doesn't have. */
	readonly asked: readonly Asked[];
	/** Whether somebody waits for a task of it, on a frozen grid too. */
	readonly isAwaited: boolean;
}

/** What of `rows` is for `session`. Nothing is done on a frozen grid: what is there counts only `withFrozen`. */
export async function hasNow(
	session: SessionId,
	rows: readonly Live[],
	root: Root,
	{ withFrozen = false, asked = [] }: { readonly withFrozen?: boolean; readonly asked?: readonly Asked[] } = {},
): Promise<Has> {
	const own = rows.filter(({ task }) => task.from === session || (task.to === session && isOpen(task)));
	const boards = new Map<ThingId, Board>();
	await inTurn(new Set(own.map(({ grid }) => grid)), async (grid) => {
		const { board } = await boardOf(grid, root);
		if (withFrozen || !board.settings.frozen) {
			boards.set(grid, board);
		}
	});
	const there = own.flatMap(({ grid, task }): OnBoard[] => {
		const board = boards.get(grid);
		return board === undefined ? [] : [{ grid, task, board }];
	});
	const gave = there.filter(({ task }) => task.from === session);
	const batches = Map.groupBy(gave, ({ task }) => task.batch ?? task.id);
	return {
		tasks: there.filter(({ task }) => task.to === session && isOpen(task)),
		backs: [...batches.values()].filter((batch) => !batch.some(({ task }) => isOpen(task))),
		out: gave.map(({ task }) => task).filter(isOpen),
		asked: asked.filter((one) => one.session === session),
		isAwaited: own.some(({ task }) => task.to === session),
	};
}

/** What tells one state of that from another. */
export const newsOf = ({ tasks, backs, out, asked }: Has): readonly string[][] => [
	tasks.map(({ task }) => task.id),
	backs.flat().map(({ task }) => task.id),
	out.map(({ id }) => id),
	askedNews(asked),
];

interface How {
	/** Whether its session is there: one in Pi's Archive can't be asked or told. */
	readonly isThere: boolean;
	/** Since when it is known that its last run was stopped, if it was. */
	readonly stoppedAt: EpochMs | undefined;
}

/**
 * Tells `session` what is there for it, ends the tasks it has answered, or won't, and gives it the next. Whether it does
 * something with them now: a subagent may, while the agent itself rests, and nothing says when that is over.
 */
export async function goOn(session: SessionId, has: Has, { isThere, stoppedAt }: How, root: Root): Promise<boolean> {
	const there = await stillOn(has.tasks, isThere, root);
	if (isThere) {
		await bringAnswers(session, has.asked, has.isAwaited, root);
	}
	const isNew = (at: EpochMs | null) => stoppedAt === undefined || (at ?? 0) > stoppedAt;
	/** Answers it won't read, as a person stopped it. They stay, for when it works again. */
	const kept = new Set<string>();
	const alone = has.backs.length > 0 && (await hasBegun(there, root));
	await inTurn(has.backs, async (batch) => {
		const at = sure(batch[0]);
		const tasks = batch.map(({ task }) => task);
		if (agentOf(at.board, session) !== undefined && !isThere) {
			return;
		}
		const wakes = tasks.some(({ endedAt }) => isNew(endedAt));
		if ((await bringBack(at, tasks, { alone, wakes }, root)) === "stopped") {
			for (const { id } of tasks) {
				kept.add(id);
			}
		}
	});
	const { waiting, isAtOne } = await endThose(there, kept, root);
	for (const one of waiting) {
		// biome-ignore lint/performance/noAwaitInLoops: the next one is given once this one isn't.
		if (!(await wasRefused(one, isNew(one.task.at), root))) {
			return true;
		}
	}
	return isAtOne;
}

/** Whether one of `tasks`, all of one taker, was given to it: somebody waits for what it says. */
async function hasBegun(tasks: readonly OnBoard[], root: Root): Promise<boolean> {
	const [first] = tasks;
	if (first === undefined) {
		return false;
	}
	const queue = await root.get(Queue, { session: first.task.to });
	return (await queue.stands({ requests: tasks.map(({ task }) => requestsOf(task).task) }, root)).length > 0;
}

/** Gives the taker of `one` that task, if it does nothing else; whether that is over without. */
async function wasRefused({ grid, board, task }: OnBoard, wakes: boolean, root: Root): Promise<boolean> {
	const from = agentOf(board, task.from);
	const said = await hand(task, from, wakes, root);
	if (said === "stopped") {
		await end(task, endOf(STOPPED, false), root);
		return true;
	}
	if (said === "lost") {
		reportError(
			"kurowire: giving a task",
			new Error(`Pi doesn't know task ${task.id} on grid ${grid} by its name`),
			root,
		);
		await end(task, LOST, root);
		return true;
	}
	if (said === "said" && !(await isStillOpen(task, root))) {
		// Taken back in this very moment.
		await callOff(task, root);
	}
	return false;
}

/** The id of the task `session` is at in the run that goes on; `null`: that is for none. */
export async function taskAtHand(session: SessionId, root: Root): Promise<string | null> {
	const { items } = await (await root.get(KurowireStore, {})).tasks.live.page({}, LIVE_MAX, root);
	const own = items.filter(({ task }) => task.to === session && isOpen(task));
	const came = own.length === 0 ? [] : [...(await allCome(own, new Set(), root))];
	return came.find(([, { kind }]) => kind === "waits")?.[0] ?? null;
}

interface Ending {
	readonly state: End;
	readonly result: string;
}
const LEFT: Ending = { state: "failed", result: "The agent is no longer on the grid." };
const LOST: Ending = {
	state: "failed",
	result: "Kurowire gave the agent this task and can't find it there any more, so it can't tell what became of it.",
};

/** Those of `tasks`, all of one taker, that is on their grid; the others are over. */
async function stillOn(tasks: readonly OnBoard[], isThere: boolean, root: Root): Promise<readonly OnBoard[]> {
	const isOn = ({ board, task }: OnBoard) => isThere && agentOf(board, task.to) !== undefined;
	const left = tasks.filter((one) => !isOn(one));
	const came = isThere && left.length > 0 ? await allCome(left, new Set(), root) : undefined;
	await inTurn(left, async ({ task }) => {
		const last = came?.get(task.id);
		await end(task, last?.kind === "answered" ? answerOf(last.words) : LEFT, root);
	});
	return tasks.filter(isOn);
}

/** Which of the open tasks of `sessions` end as a person stops them now. One that only waits for a helper goes on. */
export async function endedByStop(sessions: readonly SessionId[], root: Root): Promise<string[]> {
	const { items } = await (await root.get(KurowireStore, {})).tasks.live.page({}, LIVE_MAX, root);
	const all = await Promise.all(
		sessions.map(async (session) => {
			const { tasks, backs } = await hasNow(session, items, root, { withFrozen: true });
			// What is back and waits for its turn won't be read then.
			const kept = new Set(backs.flat().map(({ task }) => task.id));
			const came = tasks.length === 0 ? new Map<string, Came>() : await allCome(tasks, kept, root);
			return [...came].flatMap(([id, { kind }]) => (kind === "out" || kind === "answered" ? [] : [id]));
		}),
	);
	return all.flat();
}

/**
 * Ends the open tasks of `session`, which was taken off its grid. Done before it is archived: what one in Pi's Archive
 * answered can't be read.
 */
export async function endTasksOf(session: SessionId, root: Root): Promise<void> {
	const { tasks } = await root.get(KurowireStore, {});
	const { items } = await tasks.live.page({}, LIVE_MAX, root);
	const own = items.filter(({ task }) => isOpen(task) && task.to === session);
	const isThere = (await runNow(session, root).catch(() => undefined)) !== undefined;
	const onBoards = await Promise.all(
		own.map(async (one) => ({ ...one, board: (await boardOf(one.grid, root)).board })),
	);
	await stillOn(onBoards, isThere, root);
}

/**
 * Ends those of `tasks`, all of one taker, that it has answered, or won't. Those it hasn't been given, and whether it isn't
 * through with something it was told for one of the others.
 */
async function endThose(
	tasks: readonly OnBoard[],
	kept: ReadonlySet<string>,
	root: Root,
): Promise<{ readonly waiting: readonly OnBoard[]; readonly isAtOne: boolean }> {
	if (tasks.length === 0) {
		return { waiting: [], isAtOne: false };
	}
	const all = await allCome(tasks, kept, root);
	const cameOf = ({ task }: OnBoard) => sure(all.get(task.id));
	await inTurn(tasks, async (one) => {
		const came = cameOf(one);
		if (came.kind === "answered") {
			await end(one.task, answerOf(came.words), root);
		} else if (came.kind === "ended") {
			await end(one.task, endOf(came.reason, came.read), root);
		} else if (came.kind === "left") {
			// Of before tasks were given one at a time. Taken out first: whoever gave it may give it again.
			await (await root.get(Queue, { session: one.task.to })).withdraw({ request: requestsOf(one.task).task }, root);
			await end(one.task, endOf(came.reason, false), root);
		}
	});
	return {
		waiting: tasks.filter((one) => cameOf(one).kind === "unplaced"),
		isAtOne: tasks.some((one) => cameOf(one).kind === "waits"),
	};
}

/** Whether `task` is open now: it may have been taken back while it was looked at. */
const isStillOpen = async ({ id }: Task, root: Root) =>
	(await (await root.get(KurowireStore, {})).task({ id }, root))?.task.state === "open";

async function end(task: Task, { state, result }: Ending, root: Root): Promise<void> {
	await (await root.get(KurowireStore, {})).endTask({ task: ended(task, state, result) }, root);
}

/** What each of `tasks`, all of one taker, came to so far, by its id. `kept`: those it gave whose answers it won't read. */
async function allCome(
	tasks: readonly Live[],
	kept: ReadonlySet<string>,
	root: Root,
): Promise<ReadonlyMap<string, Came>> {
	const { to } = sure(tasks[0]).task;
	const store = await root.get(KurowireStore, {});
	const queue = await root.get(Queue, { session: to });
	const grids = Map.groupBy(tasks, ({ grid }) => grid);
	/** What the taker gave on itself, and what it asked a person, since it was given the first of them. */
	const givenOn = async () => {
		const all = await Promise.all(
			[...grids].map(([grid, [first]]) =>
				whole((after) => store.given.since.page({ grid, at: sure(first).task.at }, PAGE, root, after)),
			),
		);
		const given = all.flat().filter(({ from }) => from === to);
		return [
			...given.map((part): Part => ({ id: part.id, at: part.at, requests: requestsOf(part).back })),
			...(await askedParts(to, sure(tasks[0]).task.at, root)),
		];
	};
	const stands = new Map<string, Stand | undefined>([...kept].map((id) => [id, { kind: "left", reason: STOPPED }]));
	const ask = async (all: readonly Pick<Part, "id" | "requests">[]) => {
		const answers = await queue.stands({ requests: all.flatMap(({ requests }) => requests) }, root);
		for (const { id, requests } of all) {
			stands.set(id, answers.find(({ request }) => requests.includes(request))?.stand);
		}
	};
	await ask(tasks.map(({ task }) => ({ id: task.id, requests: [requestsOf(task).task] })));
	while (true) {
		// Read after what was asked for: all it gave on before it said that is there now.
		// biome-ignore lint/performance/noAwaitInLoops: what is asked next is known from what was said.
		const parts = await givenOn();
		const fresh = parts.filter(({ id }) => !stands.has(id));
		if (fresh.length === 0) {
			const standOf = ({ id }: Pick<Part, "id">) => stands.get(id);
			return new Map(tasks.map(({ task }) => [task.id, cameTo(standOf(task), parts, standOf)]));
		}
		await ask(fresh);
	}
}

/** What an agent's answer is when it ended without words. */
const WORDLESS = "It ended without a word.";
const answerOf = (words: string): Ending => ({ state: "done", result: words.trim() === "" ? WORDLESS : words });

/** What Pi says of a run or an input that was stopped. */
const STOPPED = "aborted";

/** How a task ends whose taker's run ended for `reason` and without an answer; `read`: whether it had begun on it. */
function endOf(reason: string, read: boolean): Ending {
	const when = read ? "while it worked on it" : "before it started on it";
	return reason === STOPPED
		? { state: "cancelled", result: `The agent was stopped ${when}.` }
		: { state: "failed", result: `The agent's run failed${reason === "" ? "" : ` (${reason})`} ${when}.` };
}
