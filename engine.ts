// What goes on without anyone asking: a handoff's answer is brought back once its taker is done, and schedules go off
// by the clock. The engine follows the sessions with an open handoff (their rows' run state, which their workers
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
import type { Handoff, Schedule } from "./contract.ts";
import { bringBack, ended, give, relayAuthor, say } from "./deliver.ts";
import { relayPlugin } from "./plugin.ts";
import { boardOf, edit, RelayStore } from "./store.ts";
import { runNow, runOf, saidIn } from "./transcript.ts";

/** How often everything open is looked at again, and the clock read. */
const LOOK_MS = 5_000;
/** How long a run may have ended without an answer before a handoff counts as failed: its start may not show yet. */
const GRACE_MS = 6_000;
/** The most open handoffs looked after at once. */
const LIVE_MAX = 2_000;
/** A turn missed by longer than this (the Pi was off) is left out. */
const LATE_MS = 10 * 60_000;

type Live = { readonly canvas: ThingId; readonly handoff: Handoff };

export function serveEngine(host: FacetHost<PiRoamPrincipal>): void {
	contribute(host, relayPlugin.id("engine"), (self) => {
		const store = self.get(RelayStore, {});
		const runtime = self.registry(ServerRuntime);
		const live = self.liveQuery(store.handoffs.live, {}, { first: LIVE_MAX });
		self.onLive(async (ctx) => {
			const asServer = <T>(run: (root: Ctx<PiRoamPrincipal>) => Promise<T>) => runtime.value.host.root(run, ctx);
			const stopped = () => ctx.abortSignal?.aborted === true;
			const guarded = async (what: string, run: () => Promise<unknown>) => {
				try {
					await run();
				} catch (error) {
					if (!stopped()) reportError(`relay: ${what}`, error, ctx);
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
					await guarded("looking after handoffs", () =>
						asServer((root) => settle(session, live.value.rows, root)),
					);
				}
				looking.delete(session);
			};
			const followed = new Map<string, () => void>();
			const follow = (session: SessionId) => {
				const { context, cancel } = withCancel(ctx);
				followed.set(session, () => cancel("no handoff is open there"));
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
				const sessions = new Set(
					rows.filter(({ handoff }) => handoff.state === "open").map(({ handoff }) => handoff.to),
				);
				for (const [session, stop] of followed)
					if (!sessions.has(session as SessionId)) {
						stop();
						followed.delete(session);
					}
				for (const session of sessions) if (!followed.has(session)) follow(session);
				// A change of the open ones may let another go on: a taker waits for its own helpers.
				for (const { handoff } of rows) void look(handoff.state === "open" ? handoff.to : handoff.from);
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
					await guarded("running schedules", () => asServer((root) => runSchedules(root)));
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

/** Ends the open handoffs session `session` has answered, or won't. */
async function settle(session: SessionId, rows: readonly Live[], root: Ctx<PiRoamPrincipal>): Promise<void> {
	const mine = rows.filter(({ handoff }) => handoff.state === "open" && handoff.to === session);
	if (mine.length === 0) return;
	const run = await runNow(session, root).catch(() => undefined);
	const store = await root.get(RelayStore, {});
	const end = (live: Live, state: "done" | "failed" | "cancelled", result: string) =>
		store.putHandoffs(
			{ canvas: live.canvas, handoffs: [ended(live.handoff, state, result)], delivered: false },
			root,
		);
	for (const one of mine) {
		const { board } = await boardOf(one.canvas, root);
		if (agentOf(board, session) === undefined || run === undefined) {
			await end(one, "failed", "The agent is no longer on the canvas.");
			continue;
		}
		if (board.settings.paused || run.state === "working") continue;
		const open = rows.filter(({ canvas, handoff }) => canvas === one.canvas && handoff.state === "open");
		// It gave work on: its answer is the one it gives once that is back.
		if (
			waitsOn(
				open.map(({ handoff }) => handoff),
				session,
			).length > 0
		)
			continue;
		// An answer to it on its way back, too.
		if (
			rows.some(
				({ canvas, handoff }) => canvas === one.canvas && handoff.from === session && handoff.state !== "open",
			)
		)
			continue;
		const helpers = new Set<string>([relayPlugin.name]);
		for (const agent of board.agents) if (agent.id !== one.handoff.from) helpers.add(agent.id);
		const conversation = await mainOf(session, root);
		const mark = markOf(one.handoff.id);
		const said = await saidIn(session, conversation, (text) => text.includes(mark), root);
		const answer = answerTo(said, one.handoff.id, helpers);
		if (typeof answer === "string") {
			await end(one, "done", answer);
			continue;
		}
		// Nothing yet: a run that is only starting shows idle a moment.
		if (epochNow() - Math.max(one.handoff.at, run.touchedAt) < GRACE_MS) continue;
		if (answer === undefined) {
			// Its input isn't there and the agent does nothing: withdrawn by a person's Stop, or never placed (the Pi went
			// down between writing it and giving it). Given again under its own request id, it is placed once at most.
			if (run.state === "stopped")
				await end(one, "cancelled", "A person stopped the agent before it started on it.");
			else {
				const from = agentOf(board, one.handoff.from);
				if (from !== undefined) await give(one.canvas, from, [one.handoff], root);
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
		const key = row.handoff.batch ?? row.handoff.id;
		batches.set(key, [...(batches.get(key) ?? []), row]);
	}
	for (const batch of batches.values()) {
		if (batch.some(({ handoff }) => handoff.state === "open")) continue;
		const { canvas } = batch[0]!;
		const store = await root.get(RelayStore, {});
		// Read again: another look may have brought it back meanwhile.
		const now = await Promise.all(batch.map(({ handoff }) => store.handoff({ id: handoff.id }, root)));
		if (now.some((row) => row === null || row.delivered)) continue;
		const { board } = await boardOf(canvas, root);
		if (board.settings.paused) continue;
		await bringBack(
			canvas,
			board,
			now.map((row) => row!.handoff),
			root,
		);
	}
}

/** Sends every schedule whose time has come. */
async function runSchedules(root: Ctx<PiRoamPrincipal>): Promise<void> {
	const store = await root.get(RelayStore, {});
	const now = epochNow();
	const { items } = await store.boards.all.page({}, 1_000, root);
	for (const { canvas, board } of items) {
		if (board.settings.paused) continue;
		for (const schedule of board.schedules) {
			if (!schedule.on || schedule.next === null || schedule.next > now) continue;
			await fire(canvas, schedule, { late: now - schedule.next > LATE_MS }, root);
		}
	}
}

/** Sends `schedule` now and sets its next time; left out while its agent works, or when its time is long past. */
export async function fire(
	canvas: ThingId,
	schedule: Schedule,
	{ late, asked = false }: { readonly late: boolean; readonly asked?: boolean },
	root: Ctx<PiRoamPrincipal>,
): Promise<void> {
	const now = epochNow();
	let outcome: Schedule["outcome"] = "sent";
	// Its next time is written first, so a failure on the way never sends it twice.
	const next = asked ? schedule.next : (nextTime(schedule.rule, now) as EpochMs | null);
	const write = (change: Partial<Schedule>) =>
		edit(
			canvas,
			(board) => ({
				...board,
				schedules: board.schedules.map((each) => (each.id === schedule.id ? { ...each, ...change } : each)),
			}),
			root,
		);
	await write({ next, last: now, ...(next === null && !asked ? { on: false } : {}) });
	try {
		if (late || (schedule.skipBusy && !asked && (await runNow(schedule.to, root)).state === "working"))
			outcome = "skipped";
		else
			await say(
				schedule.to,
				schedule.prompt,
				relayAuthor(`Schedule: ${schedule.name}`),
				`relay:schedule:${schedule.id}:${now}`,
				"followUp",
				root,
			);
	} catch (error) {
		outcome = "failed";
		reportError(`relay: schedule ${schedule.name}`, error, root);
	}
	await write({ outcome });
}
