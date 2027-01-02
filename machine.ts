// The project a grid is in, as its server code works on it: where its agents work, and commands on that machine.

import { type FolderPath, forbidden } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { Things } from "@earendil-works/pi-roam/v1/server";
import {
	checkMachine,
	type MachineHost,
	machineAnswer,
	reachMachine,
} from "@earendil-works/pi-roam/v1/server/environments";
import { nearestDefaults } from "@earendil-works/pi-roam/v1/server/sessions";
import { LATE, type Shell } from "./git.ts";
import type { Actor, Site } from "./ops/site.ts";
import type { Root } from "./root.ts";
import { MINUTE, SECOND } from "./time.ts";
import { counted } from "./words.ts";

/** How much of what a command says is kept: the end of its errors, the beginning of the rest. */
export const KEPT = { err: 16_384, out: 33_554_432 };

/** A project's own folder, its machine, and commands there. */
export interface Project {
	readonly machine: MachineId;
	readonly folder: FolderPath;
	readonly shell: Shell;
}

/**
 * The project the grid of `site` is in, for `actor`, who must be let work on its machine; `undefined`: its sessions have
 * no folder of their own (each a scratch folder).
 */
export async function projectAt(site: Site, actor: Actor): Promise<Project | undefined> {
	return (await reached(site, actor))?.project;
}

/** The same with its machine as Pi reaches it; without `actor` for the server itself, which only looks what runs there. */
export async function reached({ place, keep, root }: Omit<Site, "grid">, actor?: Actor) {
	const { location } = await nearestDefaults(place, root);
	if (location === null || location.kind !== "folder") {
		return;
	}
	const { machine, folder } = location.location;
	const things = await root.get(Things, {});
	if (actor !== undefined) {
		const { caller, from } = actor;
		checkMachine(machine, caller, await machineAnswer(things, from, machine, caller, root));
	}
	const host = await reachMachine(things, keep, place, machine, root);
	if (host === undefined) {
		throw forbidden("kurowire: the project's machine can't be reached");
	}
	if (host.platform !== "posix") {
		const shell: Shell = async () => ({ code: 1, out: "", err: "Sectors need macOS or Linux" });
		return { host, project: { machine, folder, shell } satisfies Project };
	}
	return { host, project: { machine, folder, shell: shellOn(host, root) } satisfies Project };
}

/** Asks `$@`, processes and groups of them, to end; whatever hasn't after a moment is ended. */
export const END = `[ $# -gt 0 ] || exit 0
kill -TERM "$@" 2>/dev/null
for i in 1 2 3 4 5 6 7 8 9 10; do
	left=; for t; do kill -0 "$t" 2>/dev/null && left=1; done
	[ -n "$left" ] || exit 0; sleep 0.3
done
kill -KILL "$@" 2>/dev/null; exit 0`;
/** Says the number of its group as the first line of its errors, and is the command from then on. */
const SAYS = 'echo "$$" >&2; exec "$@"';
const IS_NUMBER = /^\d+\n$/u;
/** Takes that line off what a command says as its errors. One that couldn't even begin doesn't say it. */
export function numbered() {
	let first = "";
	return {
		/** What of `text` comes after it. */
		rest: (text: string): string => {
			if (first.endsWith("\n")) {
				return text;
			}
			const all = first + text;
			const end = all.indexOf("\n") + 1;
			first = end === 0 ? all : all.slice(0, end);
			if (end === 0) {
				return "";
			}
			return IS_NUMBER.test(first) ? all.slice(end) : all;
		},
		/** The number; 0: it wasn't said yet. */
		group: (): number => (IS_NUMBER.test(first) ? Number(first) : 0),
	};
}
/** What Pi ends by itself, should nothing else have: later than `END` needs. */
const GRACE = 10 * SECOND;
const NOT_THERE = 127;
/** Nothing waits on a person, and an agent's own git never waits on a look of ours. */
const ENV = {
	GIT_TERMINAL_PROMPT: "0",
	GIT_OPTIONAL_LOCKS: "0",
	GIT_PAGER: "cat",
	GIT_EDITOR: "true",
	LC_ALL: "C",
};

type Done = Awaited<ReturnType<MachineHost["env"]["exec"]>>;
/** What came of `program`, whose errors were `err`. */
function endOf(program: string | undefined, done: Done, err: string): { readonly code: number; readonly err: string } {
	const code = done.ok ? done.value.exitCode : NOT_THERE;
	if (done.ok ? code === NOT_THERE : done.error.code === "spawn_error") {
		return { code, err: `${program} is not installed there` };
	}
	return { code, err: done.ok ? err : done.error.message };
}

/** Runs commands on `host`. */
function shellOn({ env }: MachineHost, root: Root): Shell {
	return async (argv, cwd, { timeoutMs = MINUTE, gently = false } = {}) => {
		let [out, err, isLate] = ["", "", false];
		const number = numbered();
		// Killed at once, git would leave its locks, and nothing could be done there any more.
		const ask = () => {
			isLate = true;
			const groups = number.group() > 1 ? [`-${number.group()}`] : [];
			void env.exec(["sh", "-c", END, "sh", ...groups], { cwd }, root);
		};
		const timer = gently ? setTimeout(ask, timeoutMs) : undefined;
		const done = await env.exec(
			gently ? ["sh", "-c", SAYS, "sh", ...argv] : argv,
			{
				cwd,
				// Pi counts it in seconds.
				timeout: (timeoutMs + (gently ? GRACE : 0)) / SECOND,
				env: ENV,
				onOutput: (text, _context, { stream }) => {
					if (stream === "stderr") {
						err = (err + (gently ? number.rest(text) : text)).slice(-KEPT.err);
					} else if (out.length < KEPT.out) {
						out += text;
					}
				},
			},
			root,
		);
		clearTimeout(timer);
		return isLate || (!done.ok && done.error.code === "timeout")
			? { code: LATE, out, err: `it took longer than ${counted(timeoutMs / MINUTE, "minute")}, so it was ended` }
			: { out, ...endOf(argv[0], done, err) };
	};
}
