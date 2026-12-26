// What goes on without anyone asking: a task's answer is brought back once its taker is done, and daemons go off
// by the clock. The engine follows the sessions with an open task (their rows' run state, which their workers
// report) and looks again every few seconds, so nothing depends on one event; all it knows is in the store, so it goes
// on after a restart where it was.

import {
	type Ctx,
	contribute,
	type EpochMs,
	epochNow,
	type FacetHost,
	type PiRoamPrincipal,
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
import { type Answer, agentOf, answerTo, type Board, markOf, nextTime, waitsOn } from "./board.ts";
import type { Daemon, Task } from "./contract.ts";
import { bringBack, ended, give, kurowireAuthor, say } from "./deliver.ts";
import { FORMER_NAME } from "./former.ts";
import { kurowirePlugin } from "./plugin.ts";
import { boardOf, edit, KurowireStore } from "./store.ts";
import { sure } from "./sure.ts";
import { runNow, runOf, saidIn } from "./transcript.ts";

/** How often everything open is looked at again, and the clock read. */
const LOOK_MS = 5000;
/** How long a run may have ended without an answer before a task counts as failed: its start may not show yet. */
const GRACE_MS = 6000;
/** How long an agent that heard from a helper may say nothing to it before what it said earlier is its answer after all. */
const SILENT_MS = 60_000;
/** How far back, in entries, a session is asked for its newest answer: enough to see that it gave another. */
const NEWEST = 20;
/** The most open tasks looked after at once. */
const LIVE_MAX = 2000;
/** A turn missed by longer than this (the Pi was off) is left out. */
const LATE_MS = 10 * 60_000;

interface Live {
	readonly grid: ThingId;
	readonly task: Task;
}

export function serveEngine(host: FacetHost<PiRoamPrincipal>): void {
	contribute(host, kurowirePlugin.id("engine"), (self) => {
		const store = self.get(KurowireStore, {});
		const runtime = self.registry(ServerRuntime);
		const live = self.liveQuery(store.tasks.live, {}, { first: LIVE_MAX });
		self.onLive(async (ctx) => {
			const asServer = <T>(run: (root: Ctx<PiRoamPrincipal>) => Promise<T>) =>
				runAsServer(runtime.value.host, run, ctx);
			const stopped = () => ctx.abortSignal?.aborted === true;
			const guarded = async (what: string, run: () => Promise<unknown>) => {
				try {
					await run();
				} catch (error) {
					if (!stopped()) {
						reportError(`kurowire: ${what}`, error, ctx);
					}
				}
			};
			// One look at a session at a time; one asked for meanwhile follows it.
			const looking = new Map<string, "once" | "again">();
			const look = async (session: SessionId): Promise<void> => {
				if (looking.has(session)) {
					looking.set(session, "again");
					return;
				}
				for (
					let state: string | undefined = "again";
					state === "again" && !stopped();
					state = looking.get(session)
				) {
					looking.set(session, "once");
					await guarded("looking after tasks", () => asServer((root) => settle(session, live.value.rows, root)));
				}
				looking.delete(session);
			};
			const followed = new Map<string, () => void>();
			const follow = (session: SessionId) => {
				const { context, cancel } = withCancel(ctx);
				followed.set(session, () => cancel("no task is open there"));
				void guarded("following a session", async () => {
					try {
						await runAsServer(
							runtime.value.host,
							async (root) => {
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
										void look(session);
									}
									last = state;
								});
								await untilAborted(root);
							},
							context,
						);
					} catch (error) {
						if (context.abortSignal?.aborted !== true) {
							throw error;
						}
					}
				});
			};
			// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
			const sync = (rows: readonly Live[]) => {
				const sessions = new Set(rows.filter(({ task }) => task.state === "open").map(({ task }) => task.to));
				for (const [session, stop] of followed) {
					if (!sessions.has(session as SessionId)) {
						stop();
						followed.delete(session);
					}
				}
				for (const session of sessions) {
					if (!followed.has(session)) {
						follow(session);
					}
				}
				// A change of the open ones may let another go on: a taker waits for its own helpers.
				for (const { task } of rows) {
					void look(task.state === "open" ? task.to : task.from);
				}
				void guarded("bringing answers back", () => asServer((root) => deliverEnded(rows, root)));
			};
			const watch = await live.watch(ctx);
			sync(watch.value.rows);
			watch.start(async (call) => {
				if (call.kind === "value") {
					sync(call.value.rows);
				}
			});
			try {
				while (!stopped()) {
					await sleep(LOOK_MS, ctx);
					sync(live.value.rows);
					await guarded("running daemons", () => asServer((root) => runDaemons(root)));
				}
			} catch (error) {
				if (!stopped()) {
					throw error;
				}
			} finally {
				for (const stop of followed.values()) {
					stop();
				}
				await watch.stop();
			}
		});
	});
}

/** Ends the open tasks session `session` has answered, or won't. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
async function settle(session: SessionId, rows: readonly Live[], root: Ctx<PiRoamPrincipal>): Promise<void> {
	const mine = rows.filter(({ task }) => task.state === "open" && task.to === session);
	if (mine.length === 0) {
		return;
	}
	const run = await runNow(session, root).catch(() => undefined);
	const store = await root.get(KurowireStore, {});
	const end = (live: Live, state: "done" | "failed" | "cancelled", result: string) =>
		store.putTasks({ grid: live.grid, tasks: [ended(live.task, state, result)], delivered: false }, root);
	for (const one of mine) {
		const { board } = await boardOf(one.grid, root);
		if (agentOf(board, session) === undefined || run === undefined) {
			await end(one, "failed", "The agent is no longer on the grid.");
			continue;
		}
		if (board.settings.frozen || run.state === "working") {
			continue;
		}
		if (waits(one, rows)) {
			continue;
		}
		const answer = await said(one, board, root);
		// It heard from a helper after its last words and has said nothing since: they are no answer when its run failed,
		// which shows a moment later.
		const heard = answer ? answer.heard : null;
		const over = heard !== null && (run.state === "failed" || run.state === "stopped");
		if (heard !== null && !over && epochNow() - heard < SILENT_MS) {
			continue;
		}
		if (answer && !over) {
			const sure = await surely(one, board, root);
			if (sure && sure.heard === heard) {
				await end(one, "done", sure.words);
			}
			continue;
		}
		// Nothing yet: a run that is only starting shows idle a moment.
		if (epochNow() - Math.max(one.task.at, run.touchedAt) < GRACE_MS) {
			continue;
		}
		if (answer === undefined) {
			// Its input isn't there and the agent does nothing: withdrawn by a person's Stop, or never placed (the Pi went
			// down between writing it and giving it). Given again under its own request id, it is placed once at most.
			if (run.state === "stopped") {
				await end(one, "cancelled", "A person stopped the agent before it started on it.");
			} else {
				const from = agentOf(board, one.task.from);
				if (from !== undefined) {
					await give(one.grid, from, [one.task], root);
				}
			}
			continue;
		}
		if ((run.state !== "failed" && run.state !== "stopped") || (await newest(session, root)) === undefined) {
			continue;
		}
		if (run.state === "failed") {
			await end(one, "failed", `The agent's run failed${run.reason === "" ? "" : ` (${run.reason})`}.`);
		} else {
			await end(one, "cancelled", "A person stopped the agent while it worked on it.");
		}
	}
}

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
async function said({ task }: Live, board: Board, root: Ctx<PiRoamPrincipal>): Promise<Answer | null | undefined> {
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
async function surely(one: Live, board: Board, root: Ctx<PiRoamPrincipal>): Promise<Answer | null | undefined> {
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
async function newest(session: SessionId, root: Ctx<PiRoamPrincipal>): Promise<string | undefined> {
	const control = await root.get(SessionControl, { session });
	// One that can't be asked, such as an archived one, says nothing more.
	const now = await control.answer({ entries: NEWEST }, root).catch(() => ({ state: "idle", answers: [] }) as const);
	return now.state === "working" ? undefined : JSON.stringify(now.answers.at(-1) ?? null);
}

async function mainOf(session: SessionId, root: Ctx<PiRoamPrincipal>): Promise<SessionSummary["main"]> {
	const place = withTicks(await root.get(Workspace, { workspace: session }), "present");
	if (place === undefined) {
		return ROOT_MAIN;
	}
	// Sent only while followed: one look.
	const { summary } = await until(place.activity, () => true, root);
	return (summary as SessionSummary | null)?.main ?? ROOT_MAIN;
}

/** Brings back what ended: each alone, a batch once all of it has. */
async function deliverEnded(rows: readonly Live[], root: Ctx<PiRoamPrincipal>): Promise<void> {
	const batches = new Map<string, Live[]>();
	for (const row of rows) {
		const key = row.task.batch ?? row.task.id;
		batches.set(key, [...(batches.get(key) ?? []), row]);
	}
	for (const batch of batches.values()) {
		if (batch.some(({ task }) => task.state === "open")) {
			continue;
		}
		const { grid } = sure(batch[0]);
		const store = await root.get(KurowireStore, {});
		// Read again: another look may have brought it back meanwhile.
		const now = await Promise.all(batch.map(({ task }) => store.task({ id: task.id }, root)));
		if (now.some((row) => row === null || row.delivered)) {
			continue;
		}
		const { board } = await boardOf(grid, root);
		if (board.settings.frozen) {
			continue;
		}
		await bringBack(
			grid,
			board,
			now.map((row) => sure(row).task),
			root,
		);
	}
}

/** Sends every daemon whose time has come. */
async function runDaemons(root: Ctx<PiRoamPrincipal>): Promise<void> {
	const store = await root.get(KurowireStore, {});
	const now = epochNow();
	const { items } = await store.boards.all.page({}, 1000, root);
	for (const { grid, board } of items) {
		if (board.settings.frozen) {
			continue;
		}
		for (const daemon of board.daemons) {
			if (!daemon.on || daemon.next === null || daemon.next > now) {
				continue;
			}
			await fire(grid, daemon, { late: now - daemon.next > LATE_MS }, root);
		}
	}
}

/** Sends `daemon` now and sets its next time; left out while its agent works, or when its time is long past. */
export async function fire(
	grid: ThingId,
	daemon: Daemon,
	{ late, asked = false }: { readonly late: boolean; readonly asked?: boolean },
	root: Ctx<PiRoamPrincipal>,
): Promise<void> {
	const now = epochNow();
	let outcome: Daemon["outcome"] = "sent";
	// Its next time is written first, so a failure on the way never sends it twice.
	const next = asked ? daemon.next : (nextTime(daemon.rule, now) as EpochMs | null);
	const write = (change: Partial<Daemon>) =>
		edit(
			grid,
			(board) => ({
				...board,
				daemons: board.daemons.map((each) => (each.id === daemon.id ? { ...each, ...change } : each)),
			}),
			root,
		);
	await write({ next, last: now, ...(next === null && !asked ? { on: false } : {}) });
	try {
		if (late || (daemon.skipBusy && !asked && (await runNow(daemon.to, root)).state === "working")) {
			outcome = "skipped";
		} else {
			await say(
				daemon.to,
				daemon.prompt,
				kurowireAuthor(`Daemon: ${daemon.name}`),
				`kurowire:daemon:${daemon.id}:${now}`,
				"followUp",
				root,
			);
		}
	} catch (error) {
		outcome = "failed";
		reportError(`kurowire: daemon ${daemon.name}`, error, root);
	}
	await write({ outcome });
}
