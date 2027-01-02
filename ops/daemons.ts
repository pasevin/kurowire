// Daemons as their time comes: a prompt is sent to its agent. One that looks first runs its command, and asks the agent only
// where that says something. That is kept with the daemon before it is sent, under a name of its own, so that a restart
// in between neither loses nor doubles it.

import { type EpochMs, epochNow, invalid, reportError, type ThingId } from "@earendil-works/pi-roam/v1";
import type { MachineKeep } from "@earendil-works/pi-roam/v1/server/environments";
import { isIn, movedTo, nextTime } from "../board/daemons.ts";
import { kurowireAuthor, say } from "../deliver.ts";
import { inTurn } from "../lists.ts";
import { cameOfLook, errorOf, markOfSaid, type Ran } from "../looking/rules.ts";
import { endLeft, runFor, whereWorks } from "../looking/running.ts";
import type { Root } from "../root.ts";
import type { Daemon, LookFirst, Outcome } from "../shapes.ts";
import { boardOf, edit, everyBoard } from "../store.ts";
import { sure } from "../sure.ts";
import { MINUTE } from "../time.ts";
import { runNow } from "../transcript.ts";
import { problemOf, worded } from "../words.ts";

/** A turn missed by longer than this (the Pi was off) is left out. */
const LATE_MS = 10 * MINUTE;
/** How long after it couldn't be told something its agent is tried again. */
const AGAIN = MINUTE;

/** How looks are run: as the server and for as long as that lives, whoever asked for one. */
interface Ways {
	readonly asServer: <T>(run: (root: Root) => Promise<T>) => Promise<T>;
	readonly keep: () => MachineKeep;
	/** Whether the server ends: what goes wrong then is made up for once it is back. */
	readonly isOver: () => boolean;
}
let ways: Ways | undefined;
export function looksGo(by: Ways | undefined): void {
	ways = by;
}

/** A look that goes on. `stop`: it is ended, and that turn is over. */
interface Going {
	readonly grid: ThingId;
	readonly outcome: Promise<Outcome>;
	readonly stop: () => void;
}
/** Those there are, by their daemons: there is never a second one of one daemon. */
const going = new Map<string, Going>();
/** When an agent couldn't be told last what there is for it, by its daemon. */
const failed = new Map<string, number>();

/** Ends the looks of grid `grid` that go on. */
export async function stopLooks(grid: ThingId): Promise<void> {
	const those = [...going.values()].filter((one) => one.grid === grid);
	for (const one of those) {
		one.stop();
	}
	await Promise.allSettled(those.map(({ outcome }) => outcome));
}

/** What there is to do for `daemon` at `now`. `rest`: to end what it left, as Pi was ended in the middle of a look. */
function dueOf({ id, look, on, next, rule, unsaid }: Daemon, isFrozen: boolean, now: number) {
	if (look !== undefined && look.since !== null) {
		return "rest";
	}
	if (isFrozen || look?.allowed === false) {
		return;
	}
	if (unsaid !== undefined) {
		// A paused one holds it. One that goes once is off after that.
		const isHeld = !on && rule.kind !== "once";
		return isHeld || now - (failed.get(id) ?? 0) <= AGAIN ? undefined : "bring";
	}
	if (!on || next === null || next > now) {
		return;
	}
	if (now - next > LATE_MS) {
		return "missed";
	}
	return look === undefined ? "send" : "look";
}

/** Sends every daemon whose time has come, and brings what an agent wasn't told yet. */
export async function runDaemons(root: Root): Promise<void> {
	const now = epochNow();
	const all = (await everyBoard(root)).flatMap(({ grid, board }) =>
		board.daemons.map((daemon) => ({ grid, daemon, due: dueOf(daemon, board.settings.frozen, now) })),
	);
	await inTurn(all, async ({ grid, daemon, due }) => {
		if (going.has(daemon.id)) {
			return;
		}
		if (due === "rest") {
			await endLeft(daemon.to, daemon.id, sure(ways).keep(), root).catch((error) =>
				reportError(`kurowire: what daemon ${daemon.name} left running`, error, root),
			);
			await change(grid, daemon.id, atRest, root);
		} else if (due === "missed") {
			// Nothing came of it when it was due (`cameOf`).
			await change(grid, daemon.id, (one) => ({ ...past(one, now), last: daemon.next, outcome: "none" }), root);
		} else if (due === "send") {
			await send(grid, daemon, false, root);
		} else if (due === "look" || due === "bring") {
			launch(grid, daemon, root);
		}
	});
}

/** Starts a look nobody waits for: a slow one holds up no other daemon. */
function launch(grid: ThingId, daemon: Daemon, root: Root): void {
	const by = sure(ways);
	lookFirst(grid, daemon, false).catch((error) =>
		by.isOver() ? undefined : reportError(`kurowire: daemon ${daemon.name}`, error, root),
	);
}

/** Has `daemon` go now, whatever its time; what came of it. */
export async function fire(grid: ThingId, daemon: Daemon, root: Root): Promise<Outcome> {
	if (daemon.look === undefined && daemon.unsaid === undefined) {
		return send(grid, daemon, true, root);
	}
	if ((await boardOf(grid, root)).board.settings.frozen) {
		throw invalid("args", "kurowire: the grid is frozen, and nothing is looked at until it goes on");
	}
	if (daemon.look?.allowed === false) {
		throw invalid("args", "kurowire: a person has to allow its command first, on the grid in Daemons");
	}
	return lookFirst(grid, daemon, true);
}

/** Changes daemon `id` by what `to` says of it as it is then. */
const change = (grid: ThingId, id: string, to: (daemon: Daemon) => Change, root: Root) =>
	edit(
		grid,
		(board) => ({
			...board,
			daemons: board.daemons.map((each) => (each.id === id ? changed(each, to(each)) : each)),
		}),
		root,
	);

/** `daemon` changed by `to`; what it is told has as `undefined` it has no more. */
function changed(daemon: Daemon, { unsaid, ...to }: Change): Daemon {
	const { unsaid: before, ...rest } = { ...daemon, ...to };
	const now = unsaid === undefined ? before : unsaid;
	return now === undefined || now === null ? rest : { ...rest, unsaid: now };
}
/** What changes of a daemon. `unsaid`: `null`, there is nothing any more. */
type Change = Partial<Omit<Daemon, "unsaid">> & { readonly unsaid?: Daemon["unsaid"] | null };

/** That a daemon doesn't look now. */
const atRest = ({ look: of }: Daemon): Change => (of === undefined ? {} : { look: { ...of, since: null } });

/** `daemon`'s clock once its turn of `at` is over; the last one switches it off. */
function past({ on, rule }: Daemon, at: EpochMs): Pick<Daemon, "next" | "on"> {
	const next = on ? (nextTime(rule, at) as EpochMs | null) : null;
	return { next, on: on && next !== null };
}

/** Sends `daemon` its prompt now; left out while its agent works, unless somebody `asked` for it. */
async function send(grid: ThingId, daemon: Daemon, asked: boolean, root: Root): Promise<Outcome> {
	const { id, to, prompt, skipBusy } = daemon;
	const now = epochNow();
	// Its next time is written first, so a failure on the way never sends it twice.
	await change(grid, id, (one) => ({ ...(asked ? {} : past(one, now)), last: now, outcome: "sent" }), root);
	let outcome: Outcome = "sent";
	try {
		if (skipBusy && !asked && (await runNow(to, root)).state === "working") {
			outcome = "skipped";
		} else {
			await tell(daemon, now, prompt, root);
		}
	} catch (error) {
		outcome = "failed";
		reportError(`kurowire: daemon ${daemon.name}`, error, root);
	}
	await change(grid, id, () => ({ outcome }), root);
	return outcome;
}

/** Says `text` to the agent of a daemon, of its turn `at`: once, however often that is done. */
const tell = ({ id, name, to }: Daemon, at: EpochMs, text: string, root: Root) =>
	say(
		{
			to,
			text,
			author: kurowireAuthor(`Daemon: ${name}`),
			requestId: `kurowire:daemon:${id}:${at}`,
			whenBusy: "followUp",
		},
		root,
	);

/** Has `daemon` look, unless it does: then what comes of that. */
function lookFirst(grid: ThingId, daemon: Daemon, asked: boolean): Promise<Outcome> {
	const there = going.get(daemon.id);
	if (there !== undefined) {
		return there.outcome;
	}
	const { asServer, keep } = sure(ways);
	let isStopped = false;
	const outcome = asServer((root) =>
		lookNow({ grid, id: daemon.id, asked, keep: keep(), isStopped: () => isStopped }, root),
	).finally(() => going.delete(daemon.id));
	going.set(daemon.id, {
		grid,
		outcome,
		stop: () => {
			isStopped = true;
		},
	});
	return outcome;
}

interface Turn {
	readonly grid: ThingId;
	readonly id: string;
	/** Whether somebody asked for it, whatever its time. */
	readonly asked: boolean;
	readonly keep: MachineKeep;
	readonly isStopped: () => boolean;
}
type Looks = Daemon & { readonly look: LookFirst };

async function lookNow(turn: Turn, root: Root): Promise<Outcome> {
	const { grid, id, asked } = turn;
	const { board } = await boardOf(grid, root);
	const daemon = board.daemons.find((each) => each.id === id);
	if (daemon === undefined || daemon.look?.allowed === false || board.settings.frozen) {
		return "none";
	}
	if (daemon.unsaid !== undefined) {
		return bring(grid, daemon, root);
	}
	const isDue = asked || (daemon.on && daemon.next !== null && daemon.next <= epochNow());
	// One that isn't due just looked.
	return isDue && mayLook(daemon) ? lookWith(daemon, turn, root) : "none";
}

async function lookWith(daemon: Looks, turn: Turn, root: Root): Promise<Outcome> {
	const { grid, id, asked, isStopped } = turn;
	const at = epochNow();
	const over = (one: Daemon): Change => ({ ...(asked ? {} : past(one, at)), last: at });
	// What a command tells may be told only once: nothing is asked that couldn't be passed on.
	if (daemon.skipBusy && !asked && (await runNow(daemon.to, root)).state === "working") {
		await change(grid, id, (one) => ({ ...over(one), outcome: "skipped" }), root);
		return "skipped";
	}
	const ran = await ranFor(turn, daemon, at, root);
	if (ran === "moved") {
		if (asked) {
			throw invalid("args", "kurowire: its agent works somewhere else now. Allow its command there first");
		}
		return "none";
	}
	if (ran === undefined) {
		const outcome: Outcome = isStopped() ? "stopped" : "none";
		// Frozen, it is due still; what somebody changed has its own time.
		await change(
			grid,
			id,
			(one) => ({ ...atRest(one), ...(outcome === "stopped" ? { ...over(one), outcome } : {}) }),
			root,
		);
		return outcome;
	}
	const came = cameOfLook(daemon, ran, { at, heard: await markOfSaid(ran.out) });
	const after = await change(
		grid,
		id,
		// Another command since has nothing to do with it.
		(one) => (isSame(one, daemon) ? { ...over(one), ...came, look: keptYes(came.look, one.look) } : {}),
		root,
	);
	const now = after.daemons.find((each) => each.id === id);
	return now?.unsaid !== undefined && mayLook(now) && !after.settings.frozen ? bring(grid, now, root) : came.outcome;
}

/** `look` as it came out, with the yes as it is by now: its agent may have been moved while it ran. */
const keptYes = (look: LookFirst, { allowed, moved, place }: LookFirst = look): LookFirst => ({
	...look,
	allowed,
	moved,
	place,
});
const mayLook = (daemon: Daemon): daemon is Looks => daemon.look?.allowed === true;
const isSame = (one: Daemon, other: Looks) => one.to === other.to && one.look?.command === other.look.command;

/**
 * Runs the command of `daemon` in the very place it is allowed in, if its agent works there; `moved`: it doesn't any more, and
 * that is to be allowed anew. `undefined`: it was ended, by whoever froze the grid, stopped it or changed it.
 */
async function ranFor({ grid, id, keep, isStopped }: Turn, daemon: Looks, at: EpochMs, root: Root) {
	let isShown = false;
	const isOver = async (): Promise<boolean> => {
		if (isStopped()) {
			return true;
		}
		const { board } = await boardOf(grid, root).catch(() => ({ board: undefined }));
		const now = board?.daemons.find((each) => each.id === id);
		if (!(board && now && mayLook(now) && isSame(now, daemon)) || board.settings.frozen || (daemon.on && !now.on)) {
			return true;
		}
		if (!isShown && epochNow() - at > SHOWN) {
			isShown = true;
			await change(grid, id, (one) => (one.look === undefined ? {} : { look: { ...one.look, since: at } }), root);
		}
		return false;
	};
	try {
		const place = await whereWorks(daemon.to, root);
		if (!isIn(daemon.look, place)) {
			await change(grid, id, (one) => movedTo(one, place), root);
			return "moved";
		}
		return await runFor(daemon.to, place, { command: daemon.look.command, mark: id, keep, isOver }, root);
	} catch (error) {
		if (root.abortSignal?.aborted === true) {
			throw error;
		}
		const why = worded(problemOf(error));
		return { out: "", err: why, error: errorOf(0, why) } satisfies Ran;
	}
}
/** How long one goes on before the grid says so. */
const SHOWN = 1000;

/** Tells the agent of `daemon` what there is for it. What can't be told now stays, and is tried again. */
async function bring(grid: ThingId, daemon: Daemon, root: Root): Promise<Outcome> {
	const { id, look: of } = daemon;
	const { at, text } = sure(daemon.unsaid);
	try {
		await tell(daemon, at, text, root);
	} catch (error) {
		if (ways?.isOver() !== false) {
			throw error;
		}
		failed.set(id, epochNow());
		reportError(`kurowire: daemon ${daemon.name}`, error, root);
		await change(grid, id, () => ({ outcome: "failed" }), root);
		return "failed";
	}
	failed.delete(id);
	const outcome: Outcome = (of?.failures ?? 0) > 0 ? "broke" : "sent";
	await change(grid, id, ({ unsaid }) => ({ outcome, ...(unsaid?.at === at ? { unsaid: null } : {}) }), root);
	return outcome;
}
