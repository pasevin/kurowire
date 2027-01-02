// Daemons of a grid: made, changed, sent now and deleted, and the commands they look with. One that an agent wrote waits
// for a person: it runs with what the agent it is for may do there, by the clock and with nobody looking.

import { type EpochMs, epochNow, forbidden, invalid } from "@earendil-works/pi-roam/v1";
import { isIn, movedTo, nextTime } from "../board/daemons.ts";
import { agentOf, type Board } from "../board.ts";
import { newId } from "../deliver.ts";
import { cut, hiddenIn, shown, TOLD } from "../looking/rules.ts";
import { checkLooks, runFor } from "../looking/running.ts";
import { fire, stopLooks } from "../ops/daemons.ts";
import { type Actor, actorKind, type Site } from "../ops/site.ts";
import type { Daemon, LookFirst } from "../shapes.ts";
import { boardOf, edit } from "../store.ts";
import type { Calls, Members } from "./calls.ts";

type Args = Parameters<Members["putDaemon"]>[0];

export const daemonCalls = ({ grid, asked, changed }: Calls) => {
	/**
	 * Where a command of `args` is to run, unless it is as it was. Refused, where `actor` may not have it run there or it
	 * doesn't read as it is.
	 */
	const placeFor = async ({ root }: Site, actor: Actor, board: Board, args: Args) => {
		const before = board.daemons.find((each) => each.id === args.id);
		const look = lookOf(before, args, { by: actorKind(actor), place: NOWHERE });
		if (look === undefined || look === before?.look) {
			return NOWHERE;
		}
		checkReads(look.command);
		if (agentOf(board, args.to) === undefined) {
			throw notOnIt();
		}
		return checkLooks(actor, args.to, root);
	};
	return {
		putDaemon: (args, ctx) =>
			asked(ctx, async (site, actor, board) => {
				const id = args.id ?? `daemon-${newId()}`;
				const from: From = { by: actorKind(actor), place: await placeFor(site, actor, board, args) };
				await edit(grid, (now) => withDaemon(now, id, args, from), site.root);
				return { id };
			}),
		changeDaemon: ({ id, ...change }, ctx) =>
			asked(ctx, async (site, actor, board) => {
				const args = (now: Board) => ({ ...bare(daemonOf(now, id)), ...change });
				const from: From = { by: actorKind(actor), place: await placeFor(site, actor, board, args(board)) };
				await edit(grid, (now) => withDaemon(now, id, args(now), from), site.root);
				return null;
			}),
		removeDaemon: ({ id }, ctx) =>
			changed(ctx, (board) => ({ ...board, daemons: board.daemons.filter((each) => each.id !== id) })),
		runDaemon: ({ id }, ctx) =>
			asked(ctx, async ({ root }, _actor, board) => ({ came: await fire(grid, daemonOf(board, id), root) })),
		allowLook: ({ id, ...read }, ctx) =>
			asked(ctx, async ({ root }, actor, board) => {
				checkPerson(actor);
				checkThis(daemonOf(board, id), read);
				const place = await checkLooks(actor, read.to, root);
				if (place.machine !== read.place.machine || place.folder !== read.place.folder) {
					await edit(
						grid,
						(now) => withOne(now, { ...daemonOf(now, id), ...movedTo(daemonOf(now, id), place) }),
						root,
					);
					throw changedSince();
				}
				await edit(grid, (now) => withOne(now, allowedOf(checkThis(daemonOf(now, id), read))), root);
				return null;
			}),
		tryLook: ({ to, command }, ctx) =>
			asked(ctx, async ({ keep, root }, actor, board) => {
				checkPerson(actor);
				checkReads(command);
				if (board.settings.frozen) {
					throw invalid("args", "kurowire: the grid is frozen, and no command runs until it goes on");
				}
				if (agentOf(board, to) === undefined) {
					throw notOnIt();
				}
				const place = await checkLooks(actor, to, root);
				const isOver = async () => (await boardOf(grid, root)).board.settings.frozen;
				const ran = await runFor(to, place, { command, mark: `try-${newId()}`, keep, isOver }, root);
				if (ran === undefined) {
					return { said: "", more: 0, error: "The grid was frozen, so it was ended" };
				}
				const { text, more } = cut(ran.out.trimEnd(), TOLD);
				const said = shown(text);
				return { said: said.trim() === "" ? "" : said, more, error: ran.error };
			}),
		stopLooks: (_none, ctx) =>
			asked(ctx, async () => {
				await stopLooks(grid);
				return null;
			}),
	} satisfies Partial<Members>;
};

const notOnIt = () => invalid("args", "kurowire: that agent is not on the grid");
function checkPerson({ operator }: Actor): void {
	if (operator !== null) {
		throw forbidden("kurowire: that is a person's to do");
	}
}

/** Daemon `id` of `board`; refused once it is gone. */
function daemonOf(board: Board, id: string): Daemon {
	const daemon = board.daemons.find((each) => each.id === id);
	if (daemon === undefined) {
		throw invalid("args", "kurowire: that daemon is gone");
	}
	return daemon;
}
/** What of it is given to change it: what it looks with stays, unless that is said. */
const bare = ({ look: _look, unsaid: _unsaid, ...daemon }: Daemon) => daemon;
const withOne = (board: Board, daemon: Daemon): Board => ({
	...board,
	daemons: board.daemons.map((each) => (each.id === daemon.id ? daemon : each)),
});

function checkReads(command: string): void {
	const hidden = hiddenIn(command);
	if (hidden !== undefined) {
		throw invalid("args", `kurowire: that command has a letter in it that nobody sees (${hidden}). Write it without`);
	}
}

const changedSince = () => invalid("args", "kurowire: it was changed meanwhile. Read it again");
type Read = Omit<Parameters<Members["allowLook"]>[0], "id">;
/** `daemon`, if it looks with that very command for that very agent in that very place; the person read no other one. */
function checkThis(daemon: Daemon, { command, to, place }: Read): Daemon & { readonly look: LookFirst } {
	const { look } = daemon;
	if (look?.command !== command || daemon.to !== to || !isIn(look, place)) {
		throw changedSince();
	}
	return { ...daemon, look };
}
/** `daemon` with its command allowed, its clock from now on. One whose only time went by meanwhile goes at once. */
function allowedOf(daemon: Daemon & { readonly look: LookFirst }): Daemon {
	const now = epochNow();
	const next = daemon.on ? ((nextTime(daemon.rule, now) ?? now) as EpochMs) : null;
	return daemon.look.allowed ? daemon : { ...daemon, next, look: { ...daemon.look, allowed: true, moved: false } };
}

/** Who says what a daemon looks with, and where that would run. */
interface From {
	readonly by: ReturnType<typeof actorKind>;
	readonly place: LookFirst["place"];
}
const NOWHERE: LookFirst["place"] = { machine: "", folder: "" };

/** What a daemon looks with, by what `args` say of it: as it was, where that is the same. Another agent works elsewhere. */
function lookOf(before: Daemon | undefined, { look, to }: Args, { by, place }: From): LookFirst | undefined {
	const command = (look ?? before?.look?.command ?? "").trim();
	if (command === "") {
		return undefined;
	}
	// A page of before, which doesn't know of it, says nothing of it, and nobody read it there.
	const allowed = by === "person" && look !== undefined;
	const isSame = before?.look?.command === command && before.to === to;
	if (isSame && before.look && (before.look.allowed || !allowed)) {
		return before.look;
	}
	return {
		command,
		allowed,
		place: { machine: place.machine, folder: place.folder },
		moved: false,
		since: null,
		error: "",
		failures: 0,
		heard: "",
	};
}

/** `board` with daemon `id` as `args` say; what they leave open stays as it was. */
function withDaemon(board: Board, id: string, args: Args, from: From): Board {
	const { name, prompt, to, rule } = args;
	if (agentOf(board, to) === undefined) {
		throw notOnIt();
	}
	const before = board.daemons.find((each) => each.id === id);
	const on = args.on ?? before?.on ?? true;
	// With the very rule it has, its clock goes on: another name doesn't put off its turn.
	const goesOn = before?.on === on && before.rule === rule;
	const next = goesOn ? before.next : (nextTime(rule, epochNow()) as EpochMs | null);
	if (on && next === null) {
		throw invalid("args", "kurowire: that time is past already");
	}
	const look = lookOf(before, args, from);
	// What came of another command says nothing of this one.
	const { last, outcome } =
		before !== undefined && look === before.look ? before : ({ last: null, outcome: "none" } as const);
	const daemon: Daemon = {
		id,
		name,
		prompt,
		to,
		rule,
		on,
		skipBusy: args.skipBusy ?? before?.skipBusy ?? true,
		next: on ? next : null,
		last,
		outcome,
		...(look === undefined ? {} : { look }),
		// What was found goes to whoever has it now, by another command too.
		...(before?.unsaid === undefined ? {} : { unsaid: before.unsaid }),
	};
	const daemons = board.daemons.map((each) => (each === before ? daemon : each));
	return { ...board, daemons: before === undefined ? [...daemons, daemon] : daemons };
}
