// What goes on without anyone asking: agents get their next task and the answers to those they gave (`ops/turns.ts`), and
// daemons go off by the clock (`ops/daemons.ts`). The engine follows the sessions that have a task or gave one (their rows'
// run state, which their workers report) and looks again every few seconds, so nothing depends on one event; all it needs
// is in the store, so it goes on after a restart where it was.

import {
	type Context,
	contribute,
	type EpochMs,
	epochNow,
	reportError,
	type SessionId,
	sleep,
	untilAborted,
	Workspace,
	withCancel,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { ServerRuntime } from "@earendil-works/pi-roam/v1/server";
import { MachineConnections } from "@earendil-works/pi-roam/v1/server/environments";
import { runAsServer } from "./as-server.ts";
import { looksEnd } from "./looking/running.ts";
import { looksGo, runDaemons } from "./ops/daemons.ts";
import { settleAll, settleBack } from "./ops/settling.ts";
import { goOn, hasNow, isOpen, LIVE_MAX, type Live, newsOf } from "./ops/turns.ts";
import { kurowirePlugin } from "./plugin.ts";
import { closeOver } from "./questions/closing.ts";
import type { Asked } from "./questions/kept.ts";
import { ASKED_MAX, AskedStore } from "./questions/store.ts";
import type { PluginHost, Root } from "./root.ts";
import { KurowireStore } from "./store.ts";
import { runNow, runOf } from "./transcript.ts";
import { problemOf } from "./words.ts";

/** How often everything open is looked at again, and the clock read. */
const LOOK_MS = 5000;

export function serveEngine(host: PluginHost): void {
	contribute(host, kurowirePlugin.id("engine"), (self) => {
		const runtime = self.registry(ServerRuntime);
		const connections = self.registry(MachineConnections);
		const live = self.liveQuery(self.get(KurowireStore, {}).tasks.live, {}, { first: LIVE_MAX });
		const asked = self.liveQuery(self.get(AskedStore, {}).asked.live, {}, { first: ASKED_MAX });
		self.onLive(async (ctx) => {
			const engine = new Engine(
				ctx,
				(run, within) => runAsServer(runtime.value.host, run, within),
				() => live.value.rows,
				() => asked.value.rows,
			);
			const watch = await live.watch(ctx);
			const answers = await asked.watch(ctx);
			looksGo({
				asServer: (run) => runAsServer(runtime.value.host, run, ctx),
				keep: () => connections.value,
				isOver: () => ctx.abortSignal?.aborted === true,
			});
			engine.sync();
			watch.start(async () => engine.sync());
			answers.start(async () => engine.sync());
			try {
				await engine.run();
			} finally {
				await looksEnd();
				looksGo(undefined);
				engine.stop();
				await watch.stop();
				await answers.stop();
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
	/** What agents asked a person that is open, or whose answer isn't with them. */
	readonly #asked: () => readonly Asked[];
	/** Sessions looked at now, one look at a time; one asked for meanwhile follows it. */
	readonly #looking = new Map<SessionId, "once" | "again">();
	/** Sessions followed, each with what ends that. */
	readonly #followed = new Map<SessionId, () => void>();
	/** What was known of each session as it was looked at last. */
	readonly #quiet = new Map<SessionId, string>();
	/** Those a stop ended the last run of, each since when that is known. */
	readonly #stopped = new Map<SessionId, EpochMs>();
	/** What went wrong last, by what was done: it is said once, not each time it is tried again. */
	readonly #wrong = new Map<string, string>();

	constructor(ctx: Context, asServer: AsServer, rows: () => readonly Live[], asked: () => readonly Asked[]) {
		this.#ctx = ctx;
		this.#asServer = asServer;
		this.#rows = rows;
		this.#asked = asked;
	}

	get #over(): boolean {
		return this.#ctx.abortSignal?.aborted === true;
	}

	/** Goes on until the server ends: every few seconds everything is looked at again, and the clock is read. */
	async run(): Promise<void> {
		try {
			await this.#guarded("settling who left while the server was off", () => this.#asServer(settleAll, this.#ctx));
			while (!this.#over) {
				// biome-ignore lint/performance/noAwaitInLoops: it is a clock.
				await sleep(LOOK_MS, this.#ctx);
				this.sync();
				await this.#guarded("settling who is back from the archive", () => this.#asServer(settleBack, this.#ctx));
				await this.#guarded("running daemons", () => this.#asServer(runDaemons, this.#ctx));
			}
		} catch (error) {
			if (!this.#over) {
				throw error;
			}
		}
	}

	/** Follows whoever has a task, gave one or waits for a person's answer, and looks at each of them. */
	sync(): void {
		const sessions = new Set([
			...this.#rows().flatMap(({ task }) => (isOpen(task) ? [task.to, task.from] : [task.from])),
			...this.#asked().map(({ session }) => session),
		]);
		for (const [session, stop] of this.#followed) {
			if (!sessions.has(session)) {
				stop();
				this.#followed.delete(session);
				this.#quiet.delete(session);
				this.#stopped.delete(session);
			}
		}
		for (const session of sessions) {
			if (!this.#followed.has(session)) {
				this.#follow(session);
			}
			void this.#look(session);
		}
		void this.#guarded("closing questions that are over", () =>
			this.#asServer((root) => closeOver(this.#asked(), root), this.#ctx),
		);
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
			await this.#guarded(`looking after the tasks of ${session}`, () =>
				this.#asServer((root) => this.#turn(session, root), this.#ctx),
			);
			again = this.#looking.get(session) === "again";
		}
		this.#looking.delete(session);
	}

	/** Has `session` go on with its tasks, unless nothing is new of it since the last time. */
	async #turn(session: SessionId, root: Root): Promise<void> {
		const run = await runNow(session, root).catch(() => undefined);
		if (run?.state !== "stopped") {
			this.#stopped.delete(session);
		} else if (!this.#stopped.has(session)) {
			this.#stopped.set(session, epochNow());
		}
		const has = await hasNow(session, this.#rows(), root, { asked: this.#asked() });
		const news = JSON.stringify([run, newsOf(has)]);
		// One that rests isn't asked again and again: that would keep its worker awake.
		if (this.#quiet.get(session) !== news) {
			this.#quiet.delete(session);
			const how = { isThere: run !== undefined, stoppedAt: this.#stopped.get(session) };
			const isAtOne = await goOn(session, has, how, root);
			// What it does itself is news once it is over; what a subagent does for it need not be.
			if (!isAtOne || run?.state === "working") {
				this.#quiet.set(session, news);
			}
		}
	}

	/** Looks at `session` each time it answers or stops working, until nobody waits for it. */
	#follow(session: SessionId): void {
		const { context, cancel } = withCancel(this.#ctx);
		this.#followed.set(session, () => cancel("no task is open there"));
		void this.#guarded("following a session", async () => {
			try {
				await this.#asServer((root) => this.#eachAnswer(session, root), context);
			} catch (error) {
				if (context.abortSignal?.aborted !== true) {
					throw error;
				}
			}
		});
	}

	async #eachAnswer(session: SessionId, root: Root): Promise<void> {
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
			// One that goes on with its next task never stops: that it answered says so.
			const { state, answeredAt } = runOf(call.value);
			const now = `${state} ${answeredAt}`;
			if (now !== last) {
				void this.#look(session);
			}
			last = now;
		});
		await untilAborted(root);
	}

	/** Does `run`; what goes wrong is reported, unless it is that the server ends. */
	async #guarded(what: string, run: () => Promise<unknown>): Promise<void> {
		try {
			await run();
			this.#wrong.delete(what);
		} catch (error) {
			const why = problemOf(error);
			if (!this.#over && this.#wrong.get(what) !== why) {
				this.#wrong.set(what, why);
				reportError(`kurowire: ${what}`, error, this.#ctx);
			}
		}
	}
}
