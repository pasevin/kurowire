// What goes on without anyone asking: a task's answer is brought back once its taker is done, and daemons go off
// by the clock. The engine follows the sessions with an open task (their rows' run state, which their workers
// report) and looks again every few seconds, so nothing depends on one event; all it knows is in the store, so it goes
// on after a restart where it was.

import {
	type Context,
	contribute,
	type EpochMs,
	epochNow,
	reportError,
	type SessionId,
	sleep,
	type ThingId,
	until,
	untilAborted,
	Workspace,
	withCancel,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { ServerRuntime } from "@earendil-works/pi-roam/v1/server";
import { ROOT_MAIN, SessionControl, type SessionSummary } from "@earendil-works/pi-roam/v1/sessions";
import { runAsServer } from "./as-server.ts";
import { type Answer, answerTo, markOf, waitsOn } from "./board/answers.ts";
import { nextTime } from "./board/daemons.ts";
import { agentOf, type Board } from "./board.ts";
import { bringBack, type End, ended, give, kurowireAuthor, say } from "./deliver.ts";
import { FORMER_NAME } from "./former.ts";
import { inTurn } from "./lists.ts";
import { kurowirePlugin } from "./plugin.ts";
import type { PluginHost, Root } from "./root.ts";
import type { Daemon, Task } from "./shapes.ts";
import { boardOf, edit, everyBoard, KurowireStore } from "./store.ts";
import { sure } from "./sure.ts";
import { MINUTE } from "./time.ts";
import { type Run, runNow, runOf, saidIn } from "./transcript.ts";

/** How often everything open is looked at again, and the clock read. */
const LOOK_MS = 5000;
/** How long a run may have ended without an answer before a task counts as failed: its start may not show yet. */
const GRACE_MS = 6000;
/** How long an agent that heard from a helper may say nothing to it before what it said earlier is its answer after all. */
const SILENT_MS = MINUTE;
/** How far back, in entries, a session is asked for its newest answer: enough to see that it gave another. */
const NEWEST = 20;
/** The most open tasks looked after at once. */
const LIVE_MAX = 2000;
/** A turn missed by longer than this (the Pi was off) is left out. */
const LATE_MS = 10 * MINUTE;

interface Live {
	readonly grid: ThingId;
	readonly task: Task;
}

export function serveEngine(host: PluginHost): void {
	contribute(host, kurowirePlugin.id("engine"), (self) => {
		const runtime = self.registry(ServerRuntime);
		const live = self.liveQuery(self.get(KurowireStore, {}).tasks.live, {}, { first: LIVE_MAX });
		self.onLive(async (ctx) => {
			const engine = new Engine(
				ctx,
				(run, within) => runAsServer(runtime.value.host, run, within),
				() => live.value.rows,
			);
			const watch = await live.watch(ctx);
			engine.sync(watch.value.rows);
			watch.start(async (call) => {
				if (call.kind === "value") {
					engine.sync(call.value.rows);
				}
			});
			try {
				await engine.run();
			} finally {
				engine.stop();
				await watch.stop();
			}
		});
	});
}

type AsServer = <T>(run: (root: Root) => Promise<T>, within: Context) => Promise<T>;

/** Looks after open tasks and daemons while `ctx`, the server's life, goes on. */
class Engine {
	readonly #ctx: Context;
	readonly #asServer: AsServer;
	/** The open tasks now, and those ended and not brought back. */
	readonly #rows: () => readonly Live[];
	/** Sessions looked at now, one look at a time; one asked for meanwhile follows it. */
	readonly #looking = new Map<SessionId, "once" | "again">();
	/** Sessions followed, each with what ends that. */
	readonly #followed = new Map<SessionId, () => void>();

	constructor(ctx: Context, asServer: AsServer, rows: () => readonly Live[]) {
		this.#ctx = ctx;
		this.#asServer = asServer;
		this.#rows = rows;
	}

	get #over(): boolean {
		return this.#ctx.abortSignal?.aborted === true;
	}

	/** Goes on until the server ends: every few seconds everything is looked at again, and the clock is read. */
	async run(): Promise<void> {
		try {
			while (!this.#over) {
				// biome-ignore lint/performance/noAwaitInLoops: it is a clock.
				await sleep(LOOK_MS, this.#ctx);
				this.sync(this.#rows());
				await this.#guarded("running daemons", () => this.#asServer(runDaemons, this.#ctx));
			}
		} catch (error) {
			if (!this.#over) {
				throw error;
			}
		}
	}

	/** Follows whoever has an open task of `rows`, looks at each of them, and brings back what ended. */
	sync(rows: readonly Live[]): void {
		const sessions = new Set(rows.filter(isOpen).map(({ task }) => task.to));
		for (const [session, stop] of this.#followed) {
			if (!sessions.has(session)) {
				stop();
				this.#followed.delete(session);
			}
		}
		for (const session of sessions) {
			if (!this.#followed.has(session)) {
				this.#follow(session);
			}
		}
		// A change of the open ones may let another go on: a taker waits for its own helpers.
		for (const { task } of rows) {
			void this.#look(task.state === "open" ? task.to : task.from);
		}
		void this.#guarded("bringing answers back", () => this.#asServer((root) => deliverEnded(rows, root), this.#ctx));
	}

	stop(): void {
		for (const stop of this.#followed.values()) {
			stop();
		}
	}

	async #look(session: SessionId): Promise<void> {
		if (this.#looking.has(session)) {
			this.#looking.set(session, "again");
			return;
		}
		let again = true;
		while (again && !this.#over) {
			this.#looking.set(session, "once");
			// biome-ignore lint/performance/noAwaitInLoops: the next look is at what came of this one.
			await this.#guarded("looking after tasks", () =>
				this.#asServer((root) => settle(session, this.#rows(), root), this.#ctx),
			);
			again = this.#looking.get(session) === "again";
		}
		this.#looking.delete(session);
	}

	/** Looks at `session` each time it stops working, until nobody waits for it. */
	#follow(session: SessionId): void {
		const { context, cancel } = withCancel(this.#ctx);
		this.#followed.set(session, () => cancel("no task is open there"));
		void this.#guarded("following a session", async () => {
			try {
				await this.#asServer((root) => this.#untilStopped(session, root), context);
			} catch (error) {
				if (context.abortSignal?.aborted !== true) {
					throw error;
				}
			}
		});
	}

	async #untilStopped(session: SessionId, root: Root): Promise<void> {
		const place = withTicks(await root.get(Workspace, { workspace: session }), "present");
		if (place === undefined) {
			return;
		}
		const watch = await place.activity.watch(root);
		let last = "";
		watch.start(async (call) => {
			if (call.kind !== "value") {
				return;
			}
			const { state } = runOf(call.value);
			if (state !== last && state !== "working") {
				void this.#look(session);
			}
			last = state;
		});
		await untilAborted(root);
	}

	/** Does `run`; what goes wrong is reported, unless it is that the server ends. */
	async #guarded(what: string, run: () => Promise<unknown>): Promise<void> {
		try {
			await run();
		} catch (error) {
			if (!this.#over) {
				reportError(`kurowire: ${what}`, error, this.#ctx);
			}
		}
	}
}

const isOpen = ({ task }: Live) => task.state === "open";

/** What becomes of an open task for now: it is over, is given once more, or is looked at again later. */
type Outcome = { readonly state: End; readonly result: string } | "again" | "later";

/** Ends the open tasks session `session` has answered, or won't. */
async function settle(session: SessionId, rows: readonly Live[], root: Root): Promise<void> {
	const mine = rows.filter((row) => isOpen(row) && row.task.to === session);
	if (mine.length === 0) {
		return;
	}
	const run = await runNow(session, root).catch(() => undefined);
	const store = await root.get(KurowireStore, {});
	await inTurn(mine, async (one) => {
		const { grid, task } = one;
		const { board } = await boardOf(grid, root);
		const outcome = await outcomeOf(one, { board, run, rows }, root);
		const from = agentOf(board, task.from);
		if (outcome === "again" && from !== undefined) {
			await give(grid, from, [task], root);
		} else if (typeof outcome === "object") {
			await store.putTasks({ grid, tasks: [ended(task, outcome.state, outcome.result)], delivered: false }, root);
		}
	});
}

/** What is known as a task is looked at: its grid, its taker's run, and the other tasks. */
interface Seen {
	readonly board: Board;
	readonly run: Run | undefined;
	readonly rows: readonly Live[];
}

async function outcomeOf(one: Live, { board, run, rows }: Seen, root: Root): Promise<Outcome> {
	if (run === undefined || agentOf(board, one.task.to) === undefined) {
		return { state: "failed", result: "The agent is no longer on the grid." };
	}
	if (board.settings.frozen || run.state === "working" || waits(one, rows)) {
		return "later";
	}
	const answer = await said(one, board, root);
	// It heard from a helper after its last words and has said nothing since: they are no answer when its run failed,
	// which shows a moment later.
	if (answer && (answer.heard === null || !isOver(run))) {
		return answeredBy(one, answer, board, root);
	}
	// Nothing yet: a run that is only starting shows idle a moment.
	if (epochNow() - Math.max(one.task.at, run.touchedAt) < GRACE_MS) {
		return "later";
	}
	if (answer === undefined) {
		return unplaced(run);
	}
	return isOver(run) && (await newest(one.task.to, root)) !== undefined ? endOf(run) : "later";
}

/** What becomes of a task with an answer: it is one once its taker has nothing more to say, having heard from its helpers. */
async function answeredBy(one: Live, { heard }: Answer, board: Board, root: Root): Promise<Outcome> {
	if (heard !== null && epochNow() - heard < SILENT_MS) {
		return "later";
	}
	const last = await surely(one, board, root);
	return last && last.heard === heard ? { state: "done", result: last.words } : "later";
}

/**
 * What becomes of a task whose input isn't there while its taker does nothing: a person's Stop withdrew it, or it was
 * never placed (the Pi went down between writing it and giving it). Given again under its own request id, it is placed
 * once at most.
 */
const unplaced = ({ state }: Run): Outcome =>
	state === "stopped"
		? { state: "cancelled", result: "A person stopped the agent before it started on it." }
		: "again";

/** Whether a run ended without its agent having said its last word. */
const isOver = ({ state }: Run) => state === "failed" || state === "stopped";

/** How a task ends whose taker's run did, without an answer. */
const endOf = ({ state, reason }: Run): Outcome =>
	state === "failed"
		? { state: "failed", result: `The agent's run failed${reason === "" ? "" : ` (${reason})`}.` }
		: { state: "cancelled", result: "A person stopped the agent while it worked on it." };

/** Whether the taker of `one` gave work on that isn't back: its answer is the one it gives once it is. */
function waits({ grid, task }: Live, rows: readonly Live[]): boolean {
	const here = rows.filter((row) => row.grid === grid);
	const open = here.filter((row) => row.task.state === "open").map((row) => row.task);
	// An answer to it on its way back, too.
	return (
		waitsOn(open, task.to).length > 0 || here.some((row) => row.task.from === task.to && row.task.state !== "open")
	);
}

/** What the taker of `one` has answered to it so far. */
async function said({ task }: Live, board: Board, root: Root): Promise<Answer | null | undefined> {
	const helpers = new Set<string>([kurowirePlugin.name, FORMER_NAME]);
	for (const agent of board.agents) {
		if (agent.id !== task.from) {
			helpers.add(agent.id);
		}
	}
	const conversation = await mainOf(task.to, root);
	const mark = markOf(task.id);
	return answerTo(await saidIn(task.to, conversation, (text) => text.includes(mark), root), task.id, helpers);
}

/**
 * The answer to `one`, if its taker is through with it. What is known of a session from outside is a moment behind: it
 * may have given work on, or been told what came of it, and "Waiting for the review" would go back as its answer. So it
 * is asked itself, before its tasks and its words are read and after. It works from the moment it is given something to
 * read (Pi writes both at once). When it did nothing in between, all that was read belongs together.
 */
async function surely(one: Live, board: Board, root: Root): Promise<Answer | null | undefined> {
	const before = await newest(one.task.to, root);
	if (before === undefined) {
		return undefined;
	}
	const { items } = await (await root.get(KurowireStore, {})).tasks.live.page({}, LIVE_MAX, root);
	if (waits(one, items)) {
		return undefined;
	}
	const answer = await said(one, board, root);
	return (await newest(one.task.to, root)) === before ? answer : undefined;
}

/** What session `session` said last and when, told apart from anything it says later; `undefined` while it works. */
async function newest(session: SessionId, root: Root): Promise<string | undefined> {
	const control = await root.get(SessionControl, { session });
	// One that can't be asked, such as an archived one, says nothing more.
	const now = await control.answer({ entries: NEWEST }, root).catch(() => ({ state: "idle", answers: [] }) as const);
	return now.state === "working" ? undefined : JSON.stringify(now.answers.at(-1) ?? null);
}

async function mainOf(session: SessionId, root: Root): Promise<SessionSummary["main"]> {
	const place = withTicks(await root.get(Workspace, { workspace: session }), "present");
	if (place === undefined) {
		return ROOT_MAIN;
	}
	// Sent only while followed: one look.
	const { summary } = await until(place.activity, () => true, root);
	return (summary as SessionSummary | null)?.main ?? ROOT_MAIN;
}

/** Brings back what ended: each alone, a batch once all of it has. */
async function deliverEnded(rows: readonly Live[], root: Root): Promise<void> {
	const batches = Map.groupBy(rows, ({ task }) => task.batch ?? task.id);
	await inTurn(batches.values(), async (batch) => {
		if (!batch.some(isOpen)) {
			await deliver(batch, root);
		}
	});
}

async function deliver(batch: readonly Live[], root: Root): Promise<void> {
	const { grid } = sure(batch[0]);
	const store = await root.get(KurowireStore, {});
	// Read again: another look may have brought it back meanwhile.
	const now = await Promise.all(batch.map(({ task }) => store.task({ id: task.id }, root)));
	const tasks = now.flatMap((row) => (row === null || row.delivered ? [] : [row.task]));
	if (tasks.length < batch.length) {
		return;
	}
	const { board } = await boardOf(grid, root);
	if (!board.settings.frozen) {
		await bringBack(grid, board, tasks, root);
	}
}

/** Sends every daemon whose time has come. */
async function runDaemons(root: Root): Promise<void> {
	const now = epochNow();
	const due = (await everyBoard(root)).flatMap(({ grid, board }) =>
		board.settings.frozen
			? []
			: board.daemons.flatMap((daemon) =>
					daemon.on && daemon.next !== null && daemon.next <= now
						? [{ grid, daemon, late: now - daemon.next > LATE_MS }]
						: [],
				),
	);
	await inTurn(due, ({ grid, daemon, late }) => fire(grid, daemon, { late }, root));
}

/** Sends `daemon` now and sets its next time; left out while its agent works, or when its time is long past. */
export async function fire(
	grid: ThingId,
	daemon: Daemon,
	{ late, asked = false }: { readonly late: boolean; readonly asked?: boolean },
	root: Root,
): Promise<void> {
	const now = epochNow();
	const write = (change: Partial<Daemon>) =>
		edit(
			grid,
			(board) => ({
				...board,
				daemons: board.daemons.map((each) => (each.id === daemon.id ? { ...each, ...change } : each)),
			}),
			root,
		);
	// Its next time is written first, so a failure on the way never sends it twice.
	const next = asked ? daemon.next : (nextTime(daemon.rule, now) as EpochMs | null);
	await write({ next, last: now, ...(next === null && !asked ? { on: false } : {}) });
	let outcome: Daemon["outcome"] = "sent";
	try {
		if (late || (daemon.skipBusy && !asked && (await runNow(daemon.to, root)).state === "working")) {
			outcome = "skipped";
		} else {
			await say(
				{
					to: daemon.to,
					text: daemon.prompt,
					author: kurowireAuthor(`Daemon: ${daemon.name}`),
					requestId: `kurowire:daemon:${daemon.id}:${now}`,
					whenBusy: "followUp",
				},
				root,
			);
		}
	} catch (error) {
		outcome = "failed";
		reportError(`kurowire: daemon ${daemon.name}`, error, root);
	}
	await write({ outcome });
}
