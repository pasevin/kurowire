// What the tests of daemons that look first have in common: a clock that needn't be waited for, and a daemon put past it.
import { execFile } from "node:child_process";
import { setTimeout as nap } from "node:timers/promises";
import { BACKGROUND_CONTEXT as context, type EpochMs, type SessionId } from "@earendil-works/pi-roam/v1";
import type { TestServer } from "@earendil-works/pi-roam/v1/testing";
import type { Root } from "../root.ts";
import type { Daemon, LookFirst } from "../shapes.ts";
import { boardOf, edit as editBoard } from "../store.ts";
import { sure } from "../sure.ts";
import type { World } from "./kit.ts";
import type { Use } from "./steps.ts";

/** Seconds no other command of these tests sleeps for: it is looked for on the whole machine. */
export const lasts = (n: number) => 52_000 + (process.pid % 900) * 20 + n;
export const sleeps = (n: number) =>
	new Promise<boolean>((done) => execFile("pgrep", ["-f", `sleep ${lasts(n)}`], (error) => done(error === null)));
/**
 * A command that begins something in a group of its own, called as one of those, and ends. It is none of macOS's own
 * programs: those don't show whose they are once what began them is gone (`docs/daemons.md`).
 */
export const leaves = (n: number) =>
	`"${process.execPath}" -e 'require("child_process").spawn(process.execPath, ["-e", "setTimeout(() => {}, 1e8)", "sleep ${lasts(n)}"], { detached: true, stdio: "ignore" }).unref()'`;
/** Waits until `is` says so. */
export const until = async (is: () => Promise<boolean> | boolean, what: string) => {
	for (let tries = 0; tries < 300; tries++) {
		if (await is()) {
			return;
		}
		await nap(100);
	}
	throw new Error(`never: ${what}`);
};

/** The clock is read more often, and a command has less time, so that a test needn't wait. */
export const FAST = [
	{ file: "engine.ts", from: "const LOOK_MS = 5000;", to: "const LOOK_MS = 300;" },
	{ file: "looking/running.ts", from: "const MOST = MINUTE;", to: "const MOST = 6000;" },
];
export const RULE = { kind: "every", minutes: 60 } as const;

type Changes = Partial<Omit<Daemon, "look">> & { readonly look?: Partial<LookFirst> };
/** What is done with the daemons of the world `of` answers. */
export function looksIn(of: () => World) {
	/** Has the first daemon be another way, past everything. */
	const put = ({ look, ...change }: Changes, on: TestServer = of().t) =>
		on.host.root(
			(root: Root) =>
				editBoard(
					of().grid,
					(now) => ({
						...now,
						daemons: now.daemons.map((one) => ({
							...one,
							...change,
							...(one.look === undefined ? {} : { look: { ...one.look, ...look } }),
						})),
					}),
					root,
				),
			context,
		);
	const starts = (to: SessionId, look: string, more: Partial<Parameters<Use["putDaemon"]>[0]> = {}) =>
		of().as(
			async ({ edit }, ctx) =>
				(await edit.putDaemon({ name: "Watch", prompt: "See to it.", to, rule: RULE, look, ...more }, ctx)).id,
		);
	/** What is stored of the first one, what nobody is told too. */
	const stored = (on: TestServer = of().t) =>
		on.host.root(async (root) => sure((await boardOf(of().grid, root)).board.daemons[0]), context);
	return {
		put,
		starts,
		stored,
		due: () => put({ next: Date.now() as EpochMs }),
		runsNow: (id: string) => of().as(async ({ edit }, ctx) => (await edit.runDaemon({ id }, ctx)).came),
		became: (outcome: Daemon["outcome"]) => of().settled("daemons", ([one]) => one?.outcome === outcome),
		/** A person allows the first one as they read it. */
		allows: async (more: { readonly command?: string; readonly to?: SessionId } = {}) => {
			const { id, to, look } = await stored();
			const { command, place } = sure(look);
			return of().as(({ edit }, ctx) => edit.allowLook({ id, command, to, place, ...more }, ctx));
		},
	};
}
