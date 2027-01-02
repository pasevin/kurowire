// What a session is given as it comes to a grid, and gets back once it is off, however it left: its own messaging to other
// sessions is closed there, so uplinks are the one way, and it works in its sector's folder. Off the grid it works where
// it did before, and one that was made there in the project's folder: a sector's own folder goes when that is closed.
//
// There is one way for all of it: `settle` looks whether a session is on a grid now, and makes of it what that asks. It
// can be done twice, and what was missed is made up for: as the server starts, and as a session comes back from Pi's
// archive, where nothing can be done with it.

import {
	idOf,
	invalid,
	reportError,
	type SessionId,
	type ThingId,
	ThingsList,
	until,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { A2A_SWITCHES, MessagesKind } from "@earendil-works/pi-roam/v1/agent-to-agent";
import { type Location, MANAGE } from "@earendil-works/pi-roam/v1/harness";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import { placedLocation } from "@earendil-works/pi-roam/v1/server/environments";
import { nearestDefaults } from "@earendil-works/pi-roam/v1/server/sessions";
import { AgentKind } from "@earendil-works/pi-roam/v1/sessions";
import { movedTo } from "../board/daemons.ts";
import { agentOf, sectorOf } from "../board.ts";
import { isOnFormer } from "../former.ts";
import { type Guest, GuestStore } from "../guests.ts";
import { inTurn } from "../lists.ts";
import { kurowirePlugin } from "../plugin.ts";
import type { Root } from "../root.ts";
import type { Agent, Sector } from "../shapes.ts";
import { boardOf, edit, everyBoard, KurowireStore, whole } from "../store.ts";
import { sure } from "../sure.ts";
import { problemOf } from "../words.ts";

/** A session that is off the grid, and the folder it works in from then on, where that is another. */
export interface Left {
	readonly id: SessionId;
	readonly folder: string;
}

/** What is under way with a session: what comes meanwhile waits, and finds it as that left it. */
const underWay = new Map<SessionId, Promise<unknown>>();

/** Makes of session `session` what being on its grid asks, or being on none; where it works now, once it left. */
export async function settle(session: SessionId, root: Root): Promise<Left | undefined> {
	const before = underWay.get(session);
	const mine = (async () => {
		await before?.catch(() => undefined);
		return settleNow(session, root);
	})();
	underWay.set(session, mine);
	try {
		return await mine;
	} finally {
		if (underWay.get(session) === mine) {
			underWay.delete(session);
		}
	}
}

async function settleNow(session: SessionId, root: Root): Promise<Left | undefined> {
	const guest = await (await root.get(GuestStore, {})).read({ session }, root);
	const on = await (await root.get(KurowireStore, {})).whereAre({ sessions: [session] }, root);
	const at = on.find(({ grid }) => grid === guest?.grid) ?? on[0];
	if (at !== undefined) {
		await comeIn(session, at.grid, guest, root);
		return;
	}
	if (guest !== null) {
		return goOut(guest, root);
	}
	const left = await leftEarlier(session, root);
	return left === undefined ? undefined : goOut(left, root);
}

/** Settles `session` if it is on no grid. */
export async function settleOff(session: SessionId, root: Root): Promise<void> {
	const on = await (await root.get(KurowireStore, {})).whereAre({ sessions: [session] }, root);
	if (on.length === 0) {
		await settle(session, root);
	}
}

/**
 * What can be told of a session that left a grid before 0.15, which wrote nothing down: its messaging is closed as only
 * Kurowire does it, and it works in its folder on, unless that is gone. `undefined`: it isn't one, or its grid is one of
 * the plugin's former name.
 */
async function leftEarlier(session: SessionId, root: Root): Promise<Guest | undefined> {
	if ((await stateOf(session, root)) !== "there") {
		return;
	}
	const fence = await fenceOf(session, root);
	if (fence === null || !(await isUnchanged(session, fence, root)) || (await isOnFormer(session, root))) {
		return;
	}
	const now = await placeOf(session, root);
	const isGone = now !== null && (await whyNot(session as string as WorkspaceId, now, root))?.isGone === true;
	return { session, grid: fence, left: false, stay: { home: null, work: isGone ? now : null, fence } };
}

/** Whether what closes a session's messaging closes all of it, as it was made to: a person's own of that name may not. */
async function isUnchanged(session: SessionId, fence: ThingId, root: Root): Promise<boolean> {
	const at = { workspace: session as string as WorkspaceId, thing: fence as never };
	const messages = withTicks(await root.get(MessagesKind.contract, at), "read");
	const disabled = messages === undefined ? [] : await until(messages.disabled, () => true, root);
	return CLOSED.every((one) => (disabled as readonly string[]).includes(one));
}

/** Closes the messaging of a session on grid `grid`, and has it work in its sector's folder. */
async function comeIn(session: SessionId, grid: ThingId, guest: Guest | null, root: Root): Promise<void> {
	const guests = await root.get(GuestStore, {});
	const { board, place } = await boardOf(grid, root);
	const folder = await folderOf(place, sectorOf(board, agentOf(board, session)?.sector ?? ""), root);
	const now = await placeOf(session, root);
	const project = await folderOf(place, undefined, root);
	const isElsewhere = !(isSame(now, folder) || isSame(now, project));
	const work = guest?.stay.work ?? null;
	const home = guest?.stay.home ?? (work === null && isElsewhere ? now : null);
	const fence = guest?.stay.fence ?? null;
	const as = (stay: Partial<Guest["stay"]>): Guest => ({
		session,
		grid,
		left: false,
		stay: { home, work, fence, ...stay },
	});
	await guests.write(as({}), root);
	const closed = await fenced(session, root);
	await edit(
		grid,
		(on) => ({ ...on, agents: on.agents.map((one) => (one.id === session ? { ...one, fence: closed } : one)) }),
		root,
	);
	// One whose folder a person chose since it was put there stays where it is.
	if (folder !== undefined && !(isSame(now, folder) || isSame(work, folder))) {
		await relocated(session, folder, root);
		// What its daemons look with was allowed where it worked before.
		await edit(
			grid,
			(on) => ({
				...on,
				daemons: on.daemons.map((one) => (one.to === session ? { ...one, ...movedTo(one, folder) } : one)),
			}),
			root,
		);
	}
	await guests.write(as({ fence: closed, work: folder ?? null }), root);
}

/**
 * Has a session that is on no grid work where it did before it came, or else in the project's folder, and opens its
 * messaging. One whose folder a person chose meanwhile stays there.
 */
async function goOut(guest: Guest, root: Root): Promise<Left | undefined> {
	const { session, stay } = guest;
	const guests = await root.get(GuestStore, {});
	const state = await stateOf(session, root);
	if (state === "archived") {
		await guests.write({ ...guest, left: true }, root);
		return;
	}
	let folder: string | undefined;
	if (state === "there") {
		const now = await placeOf(session, root);
		folder = await tried(session, now, await folderAfter(guest, now, root), root);
		await unfence(session, stay.fence, root);
	}
	await guests.forget({ session }, root);
	return folder === undefined ? undefined : { id: session, folder };
}

/**
 * Where a session that works in `now` does once it is off the grid: where it did before it came, or else in the project's
 * folder; `null`: nowhere else. One whose folder a person chose meanwhile stays there.
 */
async function folderAfter({ session, stay }: Guest, now: Location | null, root: Root): Promise<Location | null> {
	if (stay.work === null || !isSame(now, stay.work)) {
		return null;
	}
	const place = session as string as WorkspaceId;
	// Where it was may be gone, or its machine out of reach.
	const isThere = stay.home !== null && (await whyNot(place, stay.home, root)) === undefined;
	return (isThere ? stay.home : await folderOf(place, undefined, root)) ?? null;
}

/** Who of `sessions` would work in another folder off the grid, and in which. */
export async function foldersAfter(sessions: readonly SessionId[], root: Root): Promise<Left[]> {
	const guests = await root.get(GuestStore, {});
	const all: Left[] = [];
	await inTurn(sessions, async (session) => {
		const guest = await guests.read({ session }, root);
		// One in Pi's archive can't be asked, and is settled once it is back.
		const now = guest === null ? null : await placeOf(session, root).catch(() => null);
		const to = guest === null ? null : await folderAfter(guest, now, root);
		if (to !== null && !isSame(now, to)) {
			all.push({ id: session, folder: to.folder });
		}
	});
	return all;
}

/** Settles each of `sessions`, who left a grid: one that can't be is no reason to leave the next. */
export async function settleEach(sessions: readonly SessionId[], root: Root): Promise<Left[]> {
	const left: Left[] = [];
	await inTurn(sessions, async (session) => {
		const one = await settle(session, root).catch((error) =>
			reportError("kurowire: settling a session that left a grid", error, root),
		);
		if (one !== undefined) {
			left.push(one);
		}
	});
	return left;
}

/** Writes down that `sessions` come to grid `grid`, before they are on it. */
export async function expect(sessions: readonly SessionId[], grid: ThingId, root: Root): Promise<void> {
	const stay = { home: null, work: null, fence: null };
	const guests = sessions.map((session) => ({ session, grid, left: false, stay }));
	await (await root.get(GuestStore, {})).add({ guests }, root);
}

/** Writes down of `agents`, on a grid of `place`, what an earlier version didn't: that they work in their sectors' folders. */
export async function recall(
	{ grid, place }: { readonly grid: ThingId; readonly place: WorkspaceId },
	agents: readonly Agent[],
	sectors: readonly Sector[],
	root: Root,
): Promise<void> {
	const project = await folderOf(place, undefined, root);
	const guests = agents.map(({ id, sector, fence }) => {
		const own = sectors.find((each) => each.id === sector);
		const work = project === undefined ? null : inSector(project, own);
		return { session: id, grid, left: false, stay: { home: null, work, fence } };
	});
	await (await root.get(GuestStore, {})).add({ guests }, root);
}

/** How many of them are read at a time. */
const PAGE = 200;

/** Settles who left as the server wasn't there, or was put on only halfway. */
export async function settleAll(root: Root): Promise<void> {
	const { guests } = await root.get(GuestStore, {});
	const boards = await everyBoard(root);
	const places = await (await root.get(Things, {})).archivedOf({ workspaces: boards.map(({ place }) => place) }, root);
	const archived = new Set(places.filter((one) => one.archived).map(({ workspace }) => workspace));
	// Nothing can be read in an archived project: its agents are as they were once it is back.
	const live = boards.filter(({ place }) => !archived.has(place));
	await inTurn(live, async ({ grid, place, board }) =>
		recall({ grid, place }, board.agents, board.sectors, root).catch((error) =>
			reportError("kurowire: reading a grid as the server starts", error, root),
		),
	);
	const onAny = (some: typeof boards) => new Set(some.flatMap(({ board }) => board.agents.map(({ id }) => id)));
	const [on, onLive] = [onAny(boards), onAny(live)];
	const all = await whole((at) => guests.all.page({}, PAGE, root, at));
	const undone = all.filter(({ session, stay }) => !on.has(session) || (stay.work === null && onLive.has(session)));
	await settleEach(
		undone.map(({ session }) => session),
		root,
	);
}

/** Settles who left while Pi had it in its archive, and is back. */
export async function settleBack(root: Root): Promise<void> {
	const { guests } = await root.get(GuestStore, {});
	const waiting = (await guests.left.page({}, PAGE, root)).items.map(({ session }) => session);
	if (waiting.length === 0) {
		return;
	}
	const states = await Promise.all(waiting.map((session) => stateOf(session, root)));
	await settleEach(
		waiting.filter((_session, at) => states[at] !== "archived"),
		root,
	);
}

/** Whether a session is there, in Pi's archive, or deleted. */
export async function stateOf(session: SessionId, root: Root): Promise<"there" | "archived" | "gone"> {
	const things = await root.get(Things, {});
	const [found] = await things.archivedOf({ workspaces: [session as string as WorkspaceId] }, root);
	if (found === undefined) {
		return "gone";
	}
	return found.archived ? "archived" : "there";
}

const FENCE = "Kurowire uplinks only";
const CLOSED = [...A2A_SWITCHES, MANAGE] as const;

/**
 * Closes session `session`'s own messaging to other sessions, so uplinks are the one way: the thing that does; `null`
 * where its session has one of its own already.
 */
async function fenced(session: SessionId, root: Root): Promise<ThingId | null> {
	const there = await fenceOf(session, root);
	if (there !== null) {
		return there;
	}
	try {
		const { thing } = await makeThing(
			await root.get(Things, {}),
			MessagesKind,
			{
				workspace: session,
				name: FENCE,
				input: { disabled: [...CLOSED] },
				by: { kind: "plugin", plugin: kurowirePlugin.name },
			},
			root,
		);
		return thing;
	} catch {
		return null;
	}
}

/** The thing that closes it, where it is one of ours. */
async function fenceOf(session: SessionId, root: Root): Promise<ThingId | null> {
	const { list } = await root.get(ThingsList, { workspace: session, kind: MessagesKind.name, from: "here" });
	const { rows } = await until(list, () => true, root);
	return rows.find(({ name }) => name === FENCE)?.thing ?? null;
}

/** Opens a session's own messaging again. `fence`: what closed it, whatever it is called by now. */
async function unfence(session: SessionId, fence: ThingId | null, root: Root): Promise<void> {
	const things = await root.get(Things, {});
	await inTurn(new Set([fence, await fenceOf(session, root)]), async (thing) => {
		if (thing !== null) {
			await things.remove({ thing }, root).catch(() => undefined);
		}
	});
}

/** Has session `session`, which works in `now`, work in `to` where that is another folder: `to`'s folder where it could be done. */
async function tried(session: SessionId, now: Location | null, to: Location | null | undefined, root: Root) {
	let done: string | undefined;
	if (to && !isSame(now, to)) {
		try {
			await relocated(session, to, root);
			done = to.folder;
		} catch (error) {
			reportError(`kurowire: a session off the grid can't work in ${to.folder}`, error, root);
		}
	}
	return done;
}

const isSame = (a: Location | null, b: Location | null | undefined): boolean =>
	a !== null && a.machine === b?.machine && a.folder === b.folder;

/** Where the agents of `sector` work, or of a place without one; `undefined`: its sessions have no folder of their own. */
export async function folderOf(
	place: WorkspaceId,
	sector: Pick<Sector, "workdir"> | undefined,
	root: Root,
): Promise<Location | undefined> {
	const { location } = await nearestDefaults(place, root);
	if (location?.kind !== "folder") {
		return undefined;
	}
	return inSector(location.location, sector);
}

/** Where the agents of `sector` work in a project that works in `project`. */
function inSector(project: Location, sector: Pick<Sector, "workdir"> | undefined): Location {
	const workdir = sector?.workdir ?? "";
	return workdir === "" ? project : { ...project, folder: workdir as Location["folder"] };
}

/** Refuses a sector whose folder isn't there, or can't be reached, before anybody is sent to it. */
export async function checkFolder(place: WorkspaceId, sector: Sector, root: Root): Promise<void> {
	const at = await folderOf(place, sector, root);
	if (at === undefined) {
		return;
	}
	const no = await whyNot(place, at, root);
	if (no !== undefined) {
		throw invalid(
			"args",
			no.isGone
				? `kurowire: the folder ${at.folder} isn't there any more`
				: `kurowire: the folder ${at.folder} can't be used now: ${no.why}`,
		);
	}
}

/** Why nobody can work in `at`, and whether that is because it is gone; `undefined`: one can. */
const whyNot = async (place: WorkspaceId, at: Location, root: Root) =>
	placedLocation(place, at, root).then(
		() => undefined,
		(error: unknown) => {
			const why = problemOf(error);
			return { why, isGone: why.includes("ENOENT") };
		},
	);

/** A session's agent, which knows where it works. */
async function agentIn(session: SessionId, root: Root) {
	const { list } = await root.get(ThingsList, { workspace: session, kind: AgentKind.name, from: "" });
	const { rows } = await until(list, (now) => now.rows.length > 0, root);
	const own = rows.find((row) => row.from === null);
	return root.get(AgentKind.contract, { workspace: session, thing: sure(idOf(AgentKind, sure(own))) });
}

/** Where session `session` works now; `null`: nowhere. */
export async function placeOf(session: SessionId, root: Root): Promise<Location | null> {
	const agent = await agentIn(session, root);
	await until(agent.main, (key) => key !== null, root);
	return until(agent.location, () => true, root);
}

/** Has session `session` work in `location` from its next step. */
async function relocated(session: SessionId, location: Location, root: Root): Promise<void> {
	const agent = await agentIn(session, root);
	const main = await until(agent.main, (key) => key !== null, root);
	await withTicks(agent, "configure")?.moveLocation({ conversation: sure(main), location }, root);
}
