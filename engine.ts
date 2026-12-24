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
import { ROOT_MAIN, type SessionSummary } from "@earendil-works/pi-roam/v1/sessions";
import { agentOf, answerTo, markOf, nextTime, waitsOn } from "./board.ts";
import type { Daemon, Task } from "./contract.ts";
import { bringBack, ended, give, kurowireAuthor, say } from "./deliver.ts";
import { FORMER_NAME } from "./former.ts";
import { kurowirePlugin } from "./plugin.ts";
import { boardOf, edit, KurowireStore } from "./store.ts";
import { runNow, runOf, saidIn } from "./transcript.ts";

/** How often everything open is looked at again, and the clock read. */
const LOOK_MS = 5_000;
/** How long a run may have ended without an answer before a task counts as failed: its start may not show yet. */
const GRACE_MS = 6_000;
/** The most open tasks looked after at once. */
const LIVE_MAX = 2_000;
/** A turn missed by longer than this (the Pi was off) is left out. */
const LATE_MS = 10 * 60_000;

type Live = { readonly grid: ThingId; readonly task: Task };

export function serveEngine(host: FacetHost<PiRoamPrincipal>): void {
	contribute(host, kurowirePlugin.id("engine"), (self) => {
		const store = self.get(KurowireStore, {});
		const runtime = self.registry(ServerRuntime);
		const live = self.liveQuery(store.tasks.live, {}, { first: LIVE_MAX });
		self.onLive(async (ctx) => {
			const asServer = <T>(run: (root: Ctx<PiRoamPrincipal>) => Promise<T>) => runtime.value.host.root(run, ctx);
			const stopped = () => ctx.abortSignal?.aborted === true;
			const guarded = async (what: string, run: () => Promise<unknown>) => {
				try {
					await run();
				} catch (error) {
					if (!stopped()) reportError(`kurowire: ${what}`, error, ctx);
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
						await runtime.value.host.root(async (root) => {
							const place = withTicks(await root.get(Workspace, { workspace: session }), "present");
							if (place === undefined) return;
							const watch = await place.activity.watch(root);
							let last = "";
							watch.start(async (call) => {
								if (call.kind !== "value") return;
								const { state } = runOf(call.value);
								if (state !== last && state !== "working") void look(session);
								last = state;
							});
							await untilAborted(root);
						}, context);
					} catch (error) {
						if (context.abortSignal?.aborted !== true) throw error;
					}
				});
			};
			const sync = (rows: readonly Live[]) => {
				const sessions = new Set(rows.filter(({ task }) => task.state === "open").map(({ task }) => task.to));
				for (const [session, stop] of followed)
					if (!sessions.has(session as SessionId)) {
						stop();
						followed.delete(session);
					}
				for (const session of sessions) if (!followed.has(session)) follow(session);
				// A change of the open ones may let another go on: a taker waits for its own helpers.
				for (const { task } of rows) void look(task.state === "open" ? task.to : task.from);
				void guarded("bringing answers back", () => asServer((root) => deliverEnded(rows, root)));
			};
			const watch = await live.watch(ctx);
			sync(watch.value.rows);
			watch.start(async (call) => {
				if (call.kind === "value") sync(call.value.rows);
			});
			try {
				while (!stopped()) {
					await sleep(LOOK_MS, ctx);
					sync(live.value.rows);
					await guarded("running daemons", () => asServer((root) => runDaemons(root)));
				}
			} catch (error) {
				if (!stopped()) throw error;
			} finally {
				for (const stop of followed.values()) stop();
				await watch.stop();
			}
		});
	});
}

/** Ends the open tasks session `session` has answered, or won't. */
async function settle(session: SessionId, rows: readonly Live[], root: Ctx<PiRoamPrincipal>): Promise<void> {
	const mine = rows.filter(({ task }) => task.state === "open" && task.to === session);
	if (mine.length === 0) return;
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
		if (board.settings.frozen || run.state === "working") continue;
		const open = rows.filter(({ grid, task }) => grid === one.grid && task.state === "open");
		// It gave work on: its answer is the one it gives once that is back.
		if (
			waitsOn(
				open.map(({ task }) => task),
				session,
			).length > 0
		)
			continue;
		// An answer to it on its way back, too.
		if (rows.some(({ grid, task }) => grid === one.grid && task.from === session && task.state !== "open")) continue;
		const helpers = new Set<string>([kurowirePlugin.name, FORMER_NAME]);
		for (const agent of board.agents) if (agent.id !== one.task.from) helpers.add(agent.id);
		const conversation = await mainOf(session, root);
		const mark = markOf(one.task.id);
		const said = await saidIn(session, conversation, (text) => text.includes(mark), root);
		const answer = answerTo(said, one.task.id, helpers);
		if (typeof answer === "string") {
			await end(one, "done", answer);
			continue;
		}
		// Nothing yet: a run that is only starting shows idle a moment.
		if (epochNow() - Math.max(one.task.at, run.touchedAt) < GRACE_MS) continue;
		if (answer === undefined) {
			// Its input isn't there and the agent does nothing: withdrawn by a person's Stop, or never placed (the Pi went
			// down between writing it and giving it). Given again under its own request id, it is placed once at most.
			if (run.state === "stopped")
				await end(one, "cancelled", "A person stopped the agent before it started on it.");
			else {
				const from = agentOf(board, one.task.from);
				if (from !== undefined) await give(one.grid, from, [one.task], root);
			}
			continue;
		}
		if (run.state === "failed")
			await end(one, "failed", `The agent's run failed${run.reason === "" ? "" : ` (${run.reason})`}.`);
		else if (run.state === "stopped")
			await end(one, "cancelled", "A person stopped the agent while it worked on it.");
	}
}

async function mainOf(session: SessionId, root: Ctx<PiRoamPrincipal>): Promise<SessionSummary["main"]> {
	const place = withTicks(await root.get(Workspace, { workspace: session }), "present");
	if (place === undefined) return ROOT_MAIN;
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
		if (batch.some(({ task }) => task.state === "open")) continue;
		const { grid } = batch[0]!;
		const store = await root.get(KurowireStore, {});
		// Read again: another look may have brought it back meanwhile.
		const now = await Promise.all(batch.map(({ task }) => store.task({ id: task.id }, root)));
		if (now.some((row) => row === null || row.delivered)) continue;
		const { board } = await boardOf(grid, root);
		if (board.settings.frozen) continue;
		await bringBack(
			grid,
			board,
			now.map((row) => row!.task),
			root,
		);
	}
}

/** Sends every daemon whose time has come. */
async function runDaemons(root: Ctx<PiRoamPrincipal>): Promise<void> {
	const store = await root.get(KurowireStore, {});
	const now = epochNow();
	const { items } = await store.boards.all.page({}, 1_000, root);
	for (const { grid, board } of items) {
		if (board.settings.frozen) continue;
		for (const daemon of board.daemons) {
			if (!daemon.on || daemon.next === null || daemon.next > now) continue;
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
		if (late || (daemon.skipBusy && !asked && (await runNow(daemon.to, root)).state === "working"))
			outcome = "skipped";
		else
			await say(
				daemon.to,
				daemon.prompt,
				kurowireAuthor(`Daemon: ${daemon.name}`),
				`kurowire:daemon:${daemon.id}:${now}`,
				"followUp",
				root,
			);
	} catch (error) {
		outcome = "failed";
		reportError(`kurowire: daemon ${daemon.name}`, error, root);
	}
	await write({ outcome });
}
