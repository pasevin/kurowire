// Runs the command of a daemon where its agent works: in that machine's shell, in the session's folder, with what the
// agent may do there. It ends after a minute, or as soon as it is to, and nothing it began is left behind.

import {
	BACKGROUND_CONTEXT,
	epochNow,
	invalid,
	type SessionId,
	sleep,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import {
	checkMachine,
	type MachineHost,
	type MachineKeep,
	machineAnswer,
	reachMachine,
} from "@earendil-works/pi-roam/v1/server/environments";
import { KEPT, numbered } from "../machine.ts";
import { placeOf, stateOf } from "../ops/settling.ts";
import type { Actor } from "../ops/site.ts";
import type { Root } from "../root.ts";
import { MINUTE, SECOND } from "../time.ts";
import { errorOf, type Ran } from "./rules.ts";

/** How long a command may take, and how often it is asked whether it is to end before. */
const MOST = MINUTE;
const TICK = SECOND / 2;
/** What Pi ends by itself, should nothing else have, and how long the ending may take. */
const GRACE = 20;

/** Whether it is to end before it is through. */
type IsOver = () => Promise<boolean>;

/** In the environment of all a command begins, so that what left its group is found too. */
const MARK = "KUROWIRE_LOOK";
/**
 * Ends all that is left of a command: its group `$1`, what has the mark `$2`, and whatever those began. macOS doesn't show
 * the environment of its own programs: one of these that left the group is found only while what began it is there.
 */
const SWEEP = `g=$1; m=$2
for i in 1 2 3; do
	if [ -d /proc/self ]; then
		own=$(grep -alsF "${MARK}=$m" /proc/[0-9]*/environ 2>/dev/null | cut -d/ -f3 | tr '\\n' ' ')
	else
		own=$(ps -AwwEo pid=,command= | awk -v m="$m" 'index($0, "${MARK}=" m) { printf "%s ", $1 }')
	fi
	all=$(ps -Ao pid=,ppid=,pgid= | awk -v g="$g" -v o="$own" '
		BEGIN { n = split(o, a, " "); for (i = 1; i <= n; i++) K[a[i]] = 1 }
		{ P[$1] = $2; if (g > 1 && $3 == g) K[$1] = 1 }
		END { do { more = 0; for (p in P) if (!(p in K) && (P[p] in K)) { K[p] = 1; more = 1 } } while (more)
			for (p in K) print p }')
	[ -n "$all" ] || exit 0
	kill -KILL $all 2>/dev/null
done
exit 0`;

type Machine = Pick<MachineHost, "env" | "platform">;
/** Ends all there is of the command marked `mark`, whose group is `group`, where that is known. */
const sweep = async ({ env }: Machine, mark: string, group = 0): Promise<void> => {
	// Whoever asked for it may be gone, and Pi itself on its way out.
	await env.exec(
		["sh", "-c", SWEEP, "sh", String(group), marked(mark)],
		{ cwd: "/", timeout: GRACE },
		BACKGROUND_CONTEXT,
	);
};
/** With an end, so that no mark begins with another. */
const marked = (mark: string): string => `${mark}.`;

interface Command {
	readonly command: string;
	/** What finds all it began, in a later life of Pi too. */
	readonly mark: string;
	readonly isOver: IsOver;
}

/**
 * Runs a command in `folder` on `host`. `undefined`: it was ended before it was through, as `isOver` said so, which is
 * asked twice a second. However this ends, nothing of it goes on.
 */
export function runOn(...asked: Parameters<typeof run>): Promise<Ran | undefined> {
	const one = run(...asked);
	going.add(one);
	const over = () => going.delete(one);
	one.then(over, over);
	return one;
}
/** All that run now, tries too. */
const going = new Set<Promise<unknown>>();
/** Waits until all of them are ended, as the server is on its way out: they see that by themselves. */
export async function looksEnd(): Promise<void> {
	await Promise.allSettled(going);
}

async function run(
	host: Machine,
	folder: string,
	{ command, mark, isOver }: Command,
	root: Root,
): Promise<Ran | undefined> {
	if (host.platform !== "posix") {
		return { out: "", err: "", error: "Look first needs macOS or Linux" };
	}
	const number = numbered();
	let [out, err] = ["", ""];
	const began = epochNow();
	/** The command, once it is through. Ended by us and not by whoever asked: that would leave what left its group. */
	const through = host.env.exec(
		// On the command's first line, so that the lines of its errors stay as they are.
		`echo "$$" >&2; ${command}`,
		{
			cwd: folder,
			timeout: MOST / SECOND + GRACE,
			env: { GIT_TERMINAL_PROMPT: "0", [MARK]: marked(mark) },
			onOutput: (text, _context, { stream }) => {
				if (stream === "stderr") {
					err = (err + number.rest(text)).slice(-KEPT.err);
				} else if (out.length < KEPT.out) {
					out += text;
				}
			},
		},
		BACKGROUND_CONTEXT,
	);
	let why: "through" | "late" | "over" | undefined;
	try {
		while (why === undefined) {
			// biome-ignore lint/performance/noAwaitInLoops: it is a clock.
			const isThrough = await Promise.race([through.then(() => true), sleep(TICK, root).then(() => false)]);
			if (isThrough) {
				why = "through";
			} else if (epochNow() - began >= MOST) {
				why = "late";
			} else if (await isOver()) {
				why = "over";
			}
		}
	} finally {
		await sweep(host, mark, number.group());
	}
	const done = await through;
	if (why === "over") {
		return undefined;
	}
	if (why === "late") {
		return { out, err, error: `It took longer than ${MOST / SECOND} seconds, so it was ended` };
	}
	if (!done.ok) {
		return { out, err, error: errorOf(0, done.error.message) };
	}
	const { exitCode } = done.value;
	return { out, err, error: exitCode === 0 ? "" : errorOf(exitCode, err) };
}

/** Where agent `session` works; refused, where that is nowhere. */
export async function whereWorks(session: SessionId, root: Root) {
	// What is in Pi's Archive can't be asked.
	const at = (await stateOf(session, root)) === "there" ? await placeOf(session, root) : undefined;
	if (at === undefined) {
		throw invalid("args", "kurowire: its session is in Pi's Archive");
	}
	if (at === null) {
		throw invalid("args", "kurowire: that agent works in no folder, so there is nowhere to run a command");
	}
	return at;
}
type Place = Awaited<ReturnType<typeof whereWorks>>;

/** Where agent `session` works; refused to an `actor` who may not have agents work on that machine. */
export async function checkLooks(actor: Actor, session: SessionId, root: Root): Promise<Place> {
	const at = await whereWorks(session, root);
	const things = await root.get(Things, {});
	const answer = await machineAnswer(things, actor.from, at.machine, actor.caller, root);
	checkMachine(at.machine, actor.caller, answer);
	return at;
}

/** The machine agent `session` works on, as far as it may do so itself. */
async function machineOf(session: SessionId, { machine }: Place, keep: MachineKeep, root: Root): Promise<MachineHost> {
	const things = await root.get(Things, {});
	const place = session as string as WorkspaceId;
	const agent = { kind: "agent", session } as const;
	checkMachine(machine, agent, await machineAnswer(things, place, machine, agent, root));
	const host = await reachMachine(things, keep, place, machine, root);
	if (host === undefined) {
		throw invalid("args", "kurowire: the machine it works on can't be reached");
	}
	return host;
}

/** Runs a command as agent `session` could itself, in `place`, where it works. */
export const runFor = async (
	session: SessionId,
	place: Place,
	{ keep, ...command }: Command & { readonly keep: MachineKeep },
	root: Root,
): Promise<Ran | undefined> => runOn(await machineOf(session, place, keep, root), place.folder, command, root);

/** Ends what the command marked `mark` left where agent `session` works, as Pi was ended in the middle of it. */
export async function endLeft(session: SessionId, mark: string, keep: MachineKeep, root: Root): Promise<void> {
	const host = await machineOf(session, await whereWorks(session, root), keep, root);
	if (host.platform === "posix") {
		await sweep(host, mark);
	}
}
