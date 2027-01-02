// What agents left running, as a person and the agents ask of it.

import { callerKeyOf, epochNow, forbidden, invalid, type SessionId, sleep } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { END, reached } from "../machine.ts";
import type { Site } from "../ops/site.ts";
import type { Root } from "../root.ts";
import type { Change, Kept } from "../runs/shape.ts";
import { RunStore, runsOf } from "../runs/store.ts";
import { lineOf, lookAt, readLast, targetsOf } from "../runs/watching.ts";
import { sure } from "../sure.ts";
import { SECOND } from "../time.ts";
import { sessionOfAgent } from "./callers.ts";
import type { Calls, Members } from "./calls.ts";

const known = async ({ grid, root }: Site, id: string): Promise<Kept> => {
	const kept = (await runsOf(grid, root)).find(({ run }) => run.id === id);
	if (kept === undefined) {
		throw invalid("args", "kurowire: nothing is known of that any more");
	}
	return kept;
};
const change = async ({ root }: Site, to: Change) => (await root.get(RunStore, {})).change(to, root);

/** How often it is looked for one that may have begun just now. */
const TRIES = 4;

/**
 * What agent `session` left running, by its name or a part of its command; without `name` the one begun last. One that is
 * over may only be called the same: it is meant where none runs, or, `isOver`, where the agent says how it ended.
 */
async function ownRun(site: Site, session: SessionId, name: string | undefined, isOver: boolean): Promise<Kept> {
	let over: Kept | undefined;
	for (let tries = 1; tries <= TRIES; tries++) {
		// What ended since the last look would pass for one that runs.
		// biome-ignore lint/performance/noAwaitInLoops: again only where it isn't there yet.
		await lookAt(site, true);
		const mine = (await runsOf(site.grid, site.root)).filter(({ run }) => run.session === session);
		const named = mine.filter(
			({ words }) => name === undefined || words.name === name || words.command.includes(name),
		);
		const running = named.find(({ run }) => run.state === "running");
		[over] = named;
		if (running !== undefined || (isOver && over !== undefined)) {
			return running ?? sure(over);
		}
		await sleep(SECOND, site.root);
	}
	if (over !== undefined) {
		return over;
	}
	throw invalid("args", "kurowire: you left nothing like that running");
}

export const runCalls = ({ caller, asked, onGrid }: Calls) => {
	/** Whether Pi lets the caller read what agent `session` did. */
	const reads = async (session: SessionId, root: Root) => {
		if (caller.kind === "agent") {
			return caller.session === session;
		}
		const things = await root.get(Things, {});
		return (
			(await things.answerOf({ workspace: session, thing: session, callerKey: callerKeyOf(caller) }, root)) !== null
		);
	};
	return {
		lookAtRuns: (_none, ctx) =>
			onGrid(ctx, async (site) => {
				const { grid, root } = site;
				// An agent's session says so as a command of its left something.
				await lookAt(site, caller.kind === "agent");
				const all = await runsOf(grid, root);
				const readable = new Map(
					await Promise.all(
						[...new Set(all.map(({ run }) => run.session))].map(
							async (session) => [session, await reads(session, root)] as const,
						),
					),
				);
				return all.flatMap(({ run, words }) =>
					readable.get(run.session) === true ? [{ ...words, line: lineOf(grid, run.id) || words.line }] : [],
				);
			}),
		readRun: ({ id }, ctx) =>
			onGrid(ctx, async (site) => {
				const { run, words } = await known(site, id);
				if (!(await reads(run.session, site.root))) {
					throw forbidden("kurowire: you may not read that agent's conversation");
				}
				return { text: await readLast(site, words) };
			}),
		hideRun: ({ id, hidden }, ctx) =>
			asked(ctx, async (site) => {
				await change(site, { id, hidden });
				return null;
			}),
		stopRuns: ({ ids }, ctx) =>
			asked(ctx, async (site, actor) => {
				const there = await reached(site, actor);
				// Its numbers are of now: one that is over may have left them to somebody else's.
				await lookAt(site, true);
				const those = (await runsOf(site.grid, site.root)).filter(
					({ run }) => ids.includes(run.id) && run.state === "running",
				);
				await Promise.all(
					those.map(({ run: { id } }) =>
						there?.project.shell(["sh", "-c", END, "sh", ...targetsOf(site.grid, id)], there.project.folder),
					),
				);
				// A look that goes on doesn't know who ended it.
				await lookAt(site, true);
				await Promise.all(
					those.map(({ run: { id } }) =>
						change(site, { id, was: "ended", state: "stopped", endedAt: epochNow() }),
					),
				);
				return null;
			}),
		noteRun: ({ run: name, state, progress, wake, ...said }, ctx) =>
			onGrid(ctx, async (site) => {
				const { run, words } = await ownRun(site, sessionOfAgent(caller), name, state !== undefined);
				const ended = state === undefined ? {} : { state, endedAt: run.endedAt ?? epochNow(), wake: false };
				await change(site, {
					id: run.id,
					...(progress === undefined ? {} : { progress }),
					...(wake === undefined ? {} : { wake }),
					...(said.name === undefined ? {} : { name: said.name }),
					...ended,
				});
				const called = said.name ?? words.name;
				return { run: called };
			}),
	} satisfies Partial<Members>;
};
