// What a person or an operator does to a grid, once it is known they may (`server.ts`): agents made, moved and taken off,
// sectors opened, merged and closed, notes, protocols. All of it runs as the server, for who asked.

import {
	BACKGROUND_CONTEXT,
	type Caller,
	type Ctx,
	callerKeyOf,
	epochNow,
	forbidden,
	idOf,
	invalid,
	type PiRoamPrincipal,
	reportError,
	type SessionId,
	sessionOf,
	type ThingId,
	ThingPlace,
	ThingsList,
	until,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { A2A_SWITCHES, MessagesKind } from "@earendil-works/pi-roam/v1/agent-to-agent";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { MANAGE } from "@earendil-works/pi-roam/v1/harness";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { makeThing, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import type { MachineKeep } from "@earendil-works/pi-roam/v1/server/environments";
import { nearestDefaults } from "@earendil-works/pi-roam/v1/server/sessions";
import { AgentKind, SessionControl, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	agentName,
	agentOf,
	type Board,
	branchName,
	CARD,
	cellOf,
	cellSize,
	checkInCell,
	checkName,
	checkRoom,
	crewSpot,
	freeName,
	freeSpot,
	movedTo,
	NOTE,
	pinsOf,
	sameLink,
	sectorOf,
	withLink,
	without,
	withoutCells,
} from "./board.ts";
import {
	type Agent,
	type Cell,
	CORE,
	type GitState,
	GridKind,
	type Hue,
	type NoteScope,
	type Pin,
	type Protocol,
	type Sector,
	type Sponsor,
} from "./contract.ts";
import { newId } from "./deliver.ts";
import {
	addWorktree,
	branchIn,
	commitAll,
	freeBranch,
	hasCommits,
	merge,
	removeWorktree,
	repositoryOf,
	stateOf,
	unmergedIn,
} from "./git.ts";
import { type Project, projectAt } from "./machine.ts";
import { modelForNew, modelOf } from "./models.ts";
import { boardOf, edit, GLOBALS_MAX, KurowireStore, whole } from "./store.ts";
import { sure } from "./sure.ts";

/** Who asks: the caller, whom it is made for, and whether it is an operator (and which). */
export interface Actor {
	readonly caller: Caller;
	readonly sponsor: Sponsor;
	readonly operator: Agent | null;
	/** Where the caller is let in: a person at the project, an agent at its session. */
	readonly from: WorkspaceId;
}

export interface Desk {
	readonly grid: ThingId;
	readonly place: WorkspaceId;
	readonly keep: MachineKeep;
	readonly root: Ctx<PiRoamPrincipal>;
}

type Root = Ctx<PiRoamPrincipal>;

export const actorKind = (actor: Actor) => (actor.operator === null ? "person" : "operator");

const readySector = (board: Board, id: string): Sector => {
	const sector = sectorOf(board, id);
	if (sector === undefined) {
		throw invalid("args", "kurowire: that sector is closed");
	}
	if (sector.state === "preparing") {
		throw invalid("args", `kurowire: ${sector.name} is still being prepared`);
	}
	if (sector.state !== "ready") {
		throw invalid("args", `kurowire: ${sector.name} can't be used: ${sector.problem || sector.state}`);
	}
	return sector;
};

// Agents

export interface NewAgent {
	readonly name: string;
	readonly role: string;
	readonly brief: string;
	readonly operator: boolean;
	readonly sector: string;
	readonly cell: string | null;
	readonly model: ModelChoice | undefined;
	readonly at: { readonly x: number; readonly y: number } | undefined;
	readonly size: { readonly w: number; readonly h: number };
	readonly linkTo: readonly string[];
}

/** Makes agent `wanted`: a session of the project's, working in its sector's folder, and its card. */
export async function addAgent(desk: Desk, actor: Actor, wanted: NewAgent): Promise<Agent> {
	const { grid, place, keep, root } = desk;
	const { board } = await boardOf(grid, root);
	checkName(board, wanted.name);
	checkInCell(wanted);
	if (actor.operator !== null) {
		checkRoom(board, 1);
	}
	const sector = readySector(board, wanted.sector);
	const cell = cellOf(board, wanted.cell);
	if (wanted.cell !== null && cell?.sector !== sector.id) {
		throw invalid("args", "kurowire: that cell isn't in this sector");
	}
	const project = sector.workdir === "" ? undefined : await projectAt(place, actor.caller, actor.from, keep, root);
	const things = await root.get(Things, {});
	const by = actor.sponsor;
	const { workspace } = await makeWorkspace(
		things,
		SessionWorkspace,
		{
			workspace: place,
			name: wanted.name,
			input: {
				...(wanted.model === undefined ? {} : { model: wanted.model }),
				...(project === undefined
					? {}
					: {
							location: {
								kind: "folder",
								location: { machine: project.machine, folder: sector.workdir as never },
							},
						}),
			},
			by,
		},
		root,
	);
	const session = sessionOf(workspace);
	const agent: Agent = {
		id: session,
		name: wanted.name,
		role: wanted.role,
		brief: wanted.brief,
		operator: wanted.operator,
		sector: sector.id,
		cell: wanted.cell,
		x: 0,
		y: 0,
		...wanted.size,
		spawner: actor.operator?.id ?? null,
		sponsor: wanted.operator ? actor.sponsor : null,
		fence: await fenced(session, actor.sponsor, root),
	};
	try {
		const after = await edit(
			grid,
			(now) => {
				checkName(now, wanted.name);
				// Several spawned at once each found room before the others were there.
				if (actor.operator !== null) {
					checkRoom(now, 1);
				}
				readySector(now, sector.id);
				// By whoever spawned it, or whom a person gives it an uplink to.
				const near = agentOf(now, actor.operator?.id ?? wanted.linkTo[0] ?? "");
				// In a cell it is a row: it gets a place of its own when it leaves.
				const inside = cellOf(now, wanted.cell);
				const spot =
					inside !== undefined
						? { x: inside.x, y: inside.y }
						: (wanted.at ??
							(near?.sector === sector.id && near.cell === null
								? crewSpot(now, near, wanted.size)
								: freeSpot(now, sector.id, wanted.size)));
				const added = { ...now, agents: [...now.agents, { ...agent, ...spot }] };
				return wanted.linkTo.reduce((linked, other) => withLink(linked, session, other, actorKind(actor)), added);
			},
			root,
		);
		return sure(agentOf(after, session));
	} catch (error) {
		// Its card couldn't be put on: no session nobody sees is left behind.
		await setAway(place, session, true, root).catch(() => undefined);
		throw error;
	}
}

/**
 * Closes session `session`'s own messaging to other sessions, so uplinks are the one way: the thing that does; `null`
 * where its session has one of its own already.
 */
async function fenced(session: SessionId, by: Sponsor, root: Root): Promise<ThingId | null> {
	const things = await root.get(Things, {});
	try {
		const { thing } = await makeThing(
			things,
			MessagesKind,
			{
				workspace: session,
				name: "Kurowire uplinks only",
				input: { disabled: [...A2A_SWITCHES, MANAGE] },
				by,
			},
			root,
		);
		return thing;
	} catch {
		return null;
	}
}

/** Opens `agents`' own messaging again, as it was before they were on the grid. */
export async function unfence(agents: readonly Agent[], root: Root): Promise<void> {
	const things = await root.get(Things, {});
	for (const { fence } of agents) {
		if (fence !== null) {
			await things.remove({ thing: fence }, root).catch(() => undefined);
		}
	}
}

/** Puts session `session` away with what it is, or brings it back. */
export async function setAway(place: WorkspaceId, session: SessionId, archived: boolean, root: Root): Promise<void> {
	const move = withTicks(await root.get(Workspace, { workspace: place }), "move");
	await move?.archiveWorkspace({ workspace: session, archived }, root);
}

/** Puts a session that is in the project already on the grid, for a person who may change it. */
export async function adopt(
	desk: Desk,
	actor: Actor,
	{
		session,
		name,
		sector,
		at,
	}: { session: SessionId; name: string; sector: string; at: { x: number; y: number } | undefined },
): Promise<void> {
	const { grid, root } = desk;
	await checkMayChange(session, actor.caller, root);
	const listed = await root.get(ThingsList, { workspace: session, kind: GridKind.name, from: "" });
	const rows = (await until(listed.list, () => true, root)).rows;
	if (!rows.some((row) => row.thing === grid)) {
		throw invalid("args", "kurowire: that session isn't in this grid's project");
	}
	const { board } = await boardOf(grid, root);
	if (agentOf(board, session) !== undefined) {
		throw invalid("args", "kurowire: that session is on the grid already");
	}
	readySector(board, sector);
	const fence = await fenced(session, actor.sponsor, root);
	await edit(
		grid,
		(now) => ({
			...now,
			agents: [
				...now.agents,
				{
					id: session,
					name: freeName(
						now.agents.map((agent) => agent.name),
						name,
					),
					role: "",
					brief: "",
					operator: false,
					sector,
					cell: null,
					...(at ?? freeSpot(now, sector, CARD)),
					...CARD,
					spawner: null,
					sponsor: null,
					fence,
				},
			],
		}),
		root,
	);
}

/** Refuses a person who may not change session `session` itself (Editor there): the grid acts for them, not past them. */
async function checkMayChange(session: SessionId, caller: Caller, root: Root): Promise<void> {
	const things = await root.get(Things, {});
	const answer = await things.answerOf({ workspace: session, thing: session, callerKey: callerKeyOf(caller) }, root);
	if (answer?.ticks.includes("rename") !== true) {
		throw forbidden("kurowire: that session isn't yours to change");
	}
}

/** Moves agents to sector `to`: their sessions work in its folder from their next step. */
export async function moveAgents(desk: Desk, actor: Actor, ids: readonly SessionId[], to: string): Promise<void> {
	const { grid, place, keep, root } = desk;
	const { board } = await boardOf(grid, root);
	const sector = readySector(board, to);
	const moving = ids.filter((id) => (agentOf(board, id)?.sector ?? to) !== to);
	if (moving.length === 0) {
		return;
	}
	const project = await projectAt(place, actor.caller, actor.from, keep, root);
	if (project !== undefined) {
		for (const id of moving) {
			await relocated(id, project, sector, root);
		}
	}
	await edit(
		grid,
		(now) => {
			readySector(now, to);
			return movedTo(now, moving, to);
		},
		root,
	);
}

async function relocated(session: SessionId, project: Project, sector: Sector, root: Root): Promise<void> {
	const listed = await root.get(ThingsList, { workspace: session, kind: AgentKind.name, from: "" });
	const rows = (await until(listed.list, (list) => list.rows.length > 0, root)).rows;
	const own = rows.find((row) => row.from === null);
	const thing = own === undefined ? undefined : idOf(AgentKind, own);
	if (thing === undefined) {
		return;
	}
	const agent = await root.get(AgentKind.contract, { workspace: session, thing });
	const main = await until(agent.main, (key) => key !== null, root);
	const folder = sector.workdir === "" ? project.folder : sector.workdir;
	await withTicks(agent, "configure")?.moveLocation(
		{ conversation: sure(main), location: { machine: project.machine, folder: folder as never } },
		root,
	);
}

/** Takes `ids` off the grid; `archive`: their sessions put away. */
export async function remove(desk: Desk, ids: readonly string[], archive: boolean): Promise<void> {
	const { grid, place, root } = desk;
	const { board } = await boardOf(grid, root);
	const agents = board.agents.filter((agent) => ids.includes(agent.id));
	await edit(grid, (now) => without(now, ids), root);
	if (archive) {
		for (const agent of agents) {
			// Put away while it works, it would go on unseen.
			await stop(agent.id, root).catch(() => false);
			await setAway(place, agent.id, true, root).catch((error) =>
				reportError("kurowire: archiving a session", error, root),
			);
		}
	} else {
		await unfence(agents, root);
	}
}

/** Puts back what a removal took, for the person who took it. */
export async function putBack(
	desk: Desk,
	actor: Actor,
	{
		agents,
		pins,
		links,
		cells = [],
	}: {
		agents: readonly Agent[];
		pins: readonly Pin[];
		links: readonly { a: string; b: string }[];
		cells?: readonly { readonly cell: Cell; readonly members: readonly string[] }[] | undefined;
	},
): Promise<void> {
	const { grid, place, root } = desk;
	const back: Agent[] = [];
	for (const agent of agents) {
		await setAway(place, agent.id, false, root).catch(() => undefined);
		await checkMayChange(agent.id, actor.caller, root);
		// What the page says of itself counts for nothing: whom it is an operator for is this person.
		const fence = (await fenced(agent.id, actor.sponsor, root)) ?? agent.fence;
		back.push({ ...agent, fence, sponsor: agent.operator ? actor.sponsor : null });
	}
	await edit(
		grid,
		(current) => {
			const missing = cells.filter(
				({ cell }) => cellOf(current, cell.id) === undefined && sectorOf(current, cell.sector)?.state === "ready",
			);
			const now: Board = {
				...current,
				cells: [...current.cells, ...missing.map(({ cell }) => cell)],
				agents: current.agents.map((agent) => {
					const into = missing.find(
						({ cell, members }) => members.includes(agent.id) && cell.sector === agent.sector,
					);
					return into === undefined || agent.operator ? agent : { ...agent, cell: into.cell.id };
				}),
			};
			const sector = (id: string) => (sectorOf(now, id)?.state === "ready" ? id : CORE);
			const fresh = back.filter((agent) => agentOf(now, agent.id) === undefined);
			const names = now.agents.map((agent) => agent.name);
			let next: Board = {
				...now,
				agents: [
					...now.agents,
					...fresh.map((agent) => {
						const name = freeName(names, agent.name);
						names.push(name);
						const inside = agent.operator ? undefined : cellOf(now, agent.cell);
						return { ...agent, name, sector: sector(agent.sector), cell: inside?.id ?? null };
					}),
				],
				pins: [
					...now.pins,
					...pins
						.filter((pin) => !now.pins.some((each) => each.id === pin.id))
						.map((pin) => ({ ...pin, sector: sector(pin.sector) })),
				],
			};
			for (const { a, b } of links) {
				next = withLink(next, a, b, "person");
			}
			return next;
		},
		root,
	);
}

export async function stop(session: SessionId, root: Root): Promise<boolean> {
	return (await (await root.get(SessionControl, { session })).stop({}, root)).stopped;
}

// Notes

interface NewNote {
	readonly name: string;
	readonly text: string;
	readonly sector: string;
	readonly scope: NoteScope;
	readonly at: { readonly x: number; readonly y: number } | undefined;
	readonly size?: { readonly w: number; readonly h: number };
}

/** Makes a note, a document of the project or a global one, and shows it. */
export async function addNote(desk: Desk, actor: Actor, wanted: NewNote): Promise<Pin> {
	const { place, root } = desk;
	const things = await root.get(Things, {});
	const global = wanted.scope === "global";
	const pi = await things.pi({}, root);
	if (global) {
		await checkMoreGlobals(actor, root);
		const there = await things.answerOf({ workspace: pi, thing: pi, callerKey: callerKeyOf(actor.caller) }, root);
		if (there?.ticks.includes("make") !== true) {
			throw notYours();
		}
	}
	const { thing } = await makeThing(
		things,
		DocumentKind,
		{
			workspace: global ? pi : place,
			name: wanted.name,
			input: { markdown: wanted.text },
			by: actor.sponsor,
		},
		root,
	);
	if (global) {
		await (await root.get(KurowireStore, {})).setGlobal({ thing, global, at: epochNow() }, root);
	}
	return showNote(desk, actor, thing, wanted);
}

/** Shows document `thing` as a note; the one that shows it there already, if one does. */
async function showNote(
	{ grid, root }: Desk,
	actor: Actor,
	thing: ThingId,
	{ name, sector, scope, at, size = NOTE }: Omit<NewNote, "text">,
): Promise<Pin> {
	const id = `pin-${newId()}`;
	const isIt = (pin: Pin) => pin.thing === thing && pin.sector === sector;
	const board = await edit(
		grid,
		(now) => {
			if (now.pins.some(isIt)) {
				return now;
			}
			const near = actor.operator === null ? undefined : agentOf(now, actor.operator.id);
			const spot = at ?? freeSpot(now, sector, size, near?.sector === sector ? near : undefined);
			const pin: Pin = { id, thing, kind: DocumentKind.name, name, sector, scope, ...spot, ...size };
			const added = { ...now, pins: [...now.pins, pin] };
			return actor.operator === null ? added : withLink(added, id, actor.operator.id, "operator");
		},
		root,
	);
	return sure(board.pins.find(isIt));
}

/**
 * Says who sees note `id`. A global one lives in Pi's own Global place, which every project's agents reach: its
 * document moves there, and back, as the person who asks, in their own call `ctx`. Back in this project it can't be
 * opened in others: their grids lose it, once `leave` says so. Answers how many such grids there are while it doesn't.
 */
export async function setScope(
	desk: Desk,
	actor: Actor,
	{ id, scope, leave }: { readonly id: string; readonly scope: NoteScope; readonly leave: boolean },
	ctx: Root,
): Promise<number> {
	const { grid, place, root } = desk;
	const { board } = await boardOf(grid, root);
	const thing = board.pins.find((pin) => pin.id === id)?.thing;
	if (thing === undefined) {
		throw invalid("args", "kurowire: that note is not on the grid any more");
	}
	const store = await root.get(KurowireStore, {});
	const global = scope === "global";
	if ((await store.isGlobal({ thing }, root)) !== global) {
		if (global) {
			await checkMoreGlobals(actor, root);
		} else {
			checkGlobal(actor);
		}
		const others = global ? [] : await elsewhere(thing, place, root);
		if (others.length > 0 && !leave) {
			return others.length;
		}
		await moveAs(thing, global ? await (await root.get(Things, {})).pi({}, root) : place, ctx);
		await store.setGlobal({ thing, global, at: epochNow() }, root);
		for (const other of others) {
			await edit(
				other,
				(now) =>
					without(
						now,
						now.pins.flatMap((pin) => (pin.thing === thing ? [pin.id] : [])),
					),
				root,
			);
		}
	}
	if (!global) {
		await edit(
			grid,
			(now) => ({ ...now, pins: now.pins.map((pin) => (pin.thing === thing ? { ...pin, scope } : pin)) }),
			root,
		);
	}
	return 0;
}

/**
 * Why the agents of session `session` may not change `thing`; `""`: they may. What stands in a global note holds in every
 * project, so none of them changes one by itself, on a grid or not, until a person lets those of its grid do that.
 */
export async function whyLocked(thing: ThingId, session: SessionId, root: Root): Promise<string> {
	const store = await root.get(KurowireStore, {});
	if (!(await store.isGlobal({ thing }, root))) {
		return "";
	}
	const all = await whole((at) => store.boards.all.page({}, 100, root, at));
	const on = all.filter(({ board }) => agentOf(board, session) !== undefined);
	if (on.some(({ board }) => board.settings.agentsEditGlobals)) {
		return "";
	}
	const how = on.length === 0 ? "" : ", or that they can let you, in the grid's settings under Guardrails";
	return `kurowire: this is a global note, which agents in every project read, so changing it is the person's. You can tell them what should change${how}`;
}

/** Refuses an operator what changes what the agents of every project are told. */
function checkGlobal(actor: Actor): void {
	if (actor.operator !== null) {
		throw forbidden(
			"kurowire: a global note is visible to every agent in every project, so what is global is the person's to say: they choose it on the note's card. Yours to choose are linked and grid",
		);
	}
}

async function checkMoreGlobals(actor: Actor, root: Root): Promise<void> {
	checkGlobal(actor);
	const { items } = await (await root.get(KurowireStore, {})).globals.all.page({}, GLOBALS_MAX, root);
	if (items.length >= GLOBALS_MAX) {
		throw invalid(
			"args",
			`kurowire: there are ${GLOBALS_MAX} global notes already, and every agent is told of each; make one of them visible to one grid first`,
		);
	}
}

const notYours = () =>
	forbidden(
		"kurowire: a global note lives in Pi's Global place, and you may not put one there. An owner of this Pi may",
	);

/** Moves document `thing` to place `to`, as who made the call `ctx`. */
async function moveAs(thing: ThingId, to: WorkspaceId, ctx: Root): Promise<void> {
	const from = await until((await ctx.get(ThingPlace, { thing })).workspace, () => true, ctx);
	if (from === to) {
		return;
	}
	const there = await ctx.get(Workspace, { workspace: to }).catch(() => undefined);
	const move = there === undefined ? undefined : withTicks(there, "move");
	if (move === undefined) {
		throw notYours();
	}
	await move.moveThing({ thing, from }, ctx);
}

/** The grids of other projects than `place` that show document `thing`. */
async function elsewhere(thing: ThingId, place: WorkspaceId, root: Root): Promise<ThingId[]> {
	const { boards } = await root.get(KurowireStore, {});
	const all = await whole((at) => boards.all.page({}, 100, root, at));
	return all.flatMap((row) =>
		row.place !== place && row.board.pins.some((pin) => pin.thing === thing) ? [row.grid] : [],
	);
}

// Sectors

const HUES: readonly Hue[] = ["green", "violet", "amber", "teal", "red", "blue"];

export interface NewSector {
	readonly name: string;
	readonly kind: "worktree" | "shared";
	readonly branch: string | undefined;
	readonly base: string | undefined;
	readonly carry: boolean;
	readonly seed: boolean;
}

/** Opens a sector: shown at once, and usable once its worktree is there (the answer waits for it). */
export async function openSector(desk: Desk, actor: Actor, wanted: NewSector): Promise<Sector> {
	const { grid, place, keep, root } = desk;
	const project = await projectAt(place, actor.caller, actor.from, keep, root);
	const id = `sector-${newId()}`;
	const put = (change: Partial<Sector>) =>
		edit(
			grid,
			(now) => ({
				...now,
				sectors: now.sectors.map((sector) => (sector.id === id ? { ...sector, ...change } : sector)),
			}),
			root,
		);
	const start = (more: Partial<Sector>) =>
		edit(
			grid,
			(now) => ({
				...now,
				sectors: [
					...now.sectors,
					{
						id,
						name: freeName(
							now.sectors.map((sector) => sector.name),
							wanted.name,
						),
						hue: sure(HUES[(now.sectors.length - 1) % HUES.length]),
						kind: wanted.kind,
						branch: "",
						folder: "",
						workdir: "",
						state: "ready",
						problem: "",
						report: null,
						at: epochNow(),
						...more,
					},
				],
			}),
			root,
		);
	if (wanted.kind === "shared") {
		return sure(sectorOf(await start({}), id));
	}
	if (project === undefined) {
		throw invalid(
			"args",
			"kurowire: this project has no folder of its own, so a sector can't have a worktree; make it share the folder",
		);
	}
	const { shell, folder } = project;
	const repository = await repositoryOf(shell, folder);
	if (repository === undefined) {
		throw invalid(
			"args",
			`kurowire: ${folder} is not in a git repository. Run git init there, or make the sector share the folder`,
		);
	}
	if (!(await hasCommits(shell, repository.root))) {
		if (!wanted.seed) {
			throw invalid(
				"args",
				"kurowire: the repository has no commit yet, and a branch starts from one. Make a first commit, or ask for an empty one",
			);
		}
		const made = await shell(["git", "commit", "--allow-empty", "-m", "Initial commit"], repository.root);
		if (made.code !== 0) {
			throw invalid("args", `kurowire: git couldn't make a first commit: ${made.err.trim().slice(0, 300)}`);
		}
	}
	const branch = wanted.branch ?? (await freeBranch(shell, repository.root, branchName(wanted.name)));
	await start({ branch, state: "preparing" });
	try {
		const made = await addWorktree(shell, { repository, branch, base: wanted.base, carry: wanted.carry });
		const board = await put({ state: "ready", folder: made.folder, workdir: made.workdir, problem: made.problem });
		return sure(sectorOf(board, id));
	} catch (error) {
		// Nothing half made stays on the grid: the refusal says why.
		await edit(grid, (now) => ({ ...now, sectors: now.sectors.filter((sector) => sector.id !== id) }), root);
		throw error;
	}
}

/** What a worktree sector's git commands need; refused for one without a worktree. */
async function worktreeOf(desk: Desk, actor: Actor, id: string) {
	const { board } = await boardOf(desk.grid, desk.root);
	const sector = sectorOf(board, id);
	if (sector === undefined) {
		throw invalid("args", "kurowire: that sector is closed already");
	}
	const project = await projectAt(desk.place, actor.caller, actor.from, desk.keep, desk.root);
	const repository = project === undefined ? undefined : await repositoryOf(project.shell, project.folder);
	return { sector, project, repository, board };
}

/** Closes a sector: its worktree and branch go, its agents' sessions are put away. Work not merged is kept in a ref. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
export async function closeSector(
	desk: Desk,
	actor: Actor,
	id: string,
	discard: boolean,
	squashed = false,
): Promise<string> {
	const { grid, root } = desk;
	if (id === CORE) {
		throw invalid("args", "kurowire: Core is the project itself; it stays");
	}
	const { sector, project, repository } = await worktreeOf(desk, actor, id);
	if (sector.state === "preparing") {
		throw invalid("args", `kurowire: ${sector.name} is still being prepared`);
	}
	const own = sector.kind === "worktree" && sector.folder !== "";
	if (own && project !== undefined && repository !== undefined && !discard && !squashed) {
		const { commits, files } = await unmergedIn(project.shell, { ...sector, root: repository.root });
		const lost = [
			commits > 0 ? `${commits} commit${commits === 1 ? "" : "s"}` : "",
			files.length > 0 ? `${files.length} uncommitted file${files.length === 1 ? "" : "s"}` : "",
		].filter((each) => each !== "");
		if (lost.length > 0) {
			throw invalid(
				"args",
				`kurowire: ${sector.name} has work that isn't merged (${lost.join(" and ")}). Merge it, or close it with discard`,
			);
		}
	}
	const board = await edit(
		grid,
		(now) => ({
			...now,
			sectors: now.sectors.map((each) => (each.id === id ? { ...each, state: "closing" as const } : each)),
		}),
		root,
	);
	try {
		// Its agents first: nothing writes in a folder that goes.
		const ids = [
			...board.agents.filter((agent) => agent.sector === id).map((agent) => agent.id as string),
			...board.pins.filter((pin) => pin.sector === id).map((pin) => pin.id),
		];
		await remove(desk, ids, true);
		let recovery = "";
		if (own && project !== undefined && repository !== undefined) {
			recovery = await removeWorktree(project.shell, { ...sector, root: repository.root, squashed });
		}
		await edit(
			grid,
			(now) => ({
				...withoutCells(
					now,
					now.cells.filter((cell) => cell.sector === id).map((cell) => cell.id),
				),
				sectors: now.sectors.filter((each) => each.id !== id),
			}),
			root,
		);
		return recovery;
	} catch (error) {
		const problem = `It couldn't be closed: ${error instanceof Error ? error.message : String(error)}`;
		await edit(
			grid,
			(now) => ({
				...now,
				sectors: now.sectors.map((each) => (each.id === id ? { ...each, state: "ready" as const, problem } : each)),
			}),
			root,
		);
		throw error;
	}
}

export async function mergeSector(
	desk: Desk,
	actor: Actor,
	{ id, message, squash, close }: { id: string; message: string | undefined; squash: boolean; close: boolean },
): Promise<{ commit: string; into: string; closed: boolean }> {
	const { sector, project, repository } = await worktreeOf(desk, actor, id);
	if (sector.kind !== "worktree" || project === undefined || repository === undefined) {
		throw invalid("args", `kurowire: ${sector.name} works in the project's own folder; there is nothing to merge`);
	}
	const words = message === undefined || message.trim() === "" ? `Merge ${sector.name}` : message;
	const merged = await merge(project.shell, { ...sector, root: repository.root, message: words, squash });
	if (close) {
		await closeSector(desk, actor, id, false, squash);
	}
	return { ...merged, closed: close };
}

export async function commitSector(desk: Desk, actor: Actor, id: string, message: string): Promise<string> {
	const { sector, project, repository } = await worktreeOf(desk, actor, id);
	if (project === undefined || repository === undefined) {
		throw invalid("args", "kurowire: there is no git repository here");
	}
	return commitAll(project.shell, sector.kind === "worktree" ? sector.folder : repository.root, message);
}

export async function inspect(desk: Desk, actor: Actor, only: readonly string[] | undefined): Promise<GitState[]> {
	const { board } = await boardOf(desk.grid, desk.root);
	const blank = {
		branch: "",
		base: "",
		ahead: 0,
		behind: 0,
		dirty: 0,
		files: [],
		added: 0,
		removed: 0,
		conflicts: [],
	};
	const sectors = board.sectors.filter((sector) => sector.state === "ready" && only?.includes(sector.id) !== false);
	const project = await projectAt(desk.place, actor.caller, actor.from, desk.keep, desk.root);
	const repository = project === undefined ? undefined : await repositoryOf(project.shell, project.folder);
	if (project === undefined || repository === undefined) {
		return sectors.map((sector) => ({ ...blank, sector: sector.id, repo: false, problem: "" }));
	}
	const { root } = repository;
	return Promise.all(
		sectors.map(async (sector) => {
			const own = sector.kind === "worktree";
			try {
				const branch = own ? sector.branch : await branchIn(project.shell, root);
				return await stateOf(project.shell, {
					sector: sector.id,
					root,
					folder: own ? sector.folder : root,
					branch: own ? branch : "",
				});
			} catch (error) {
				const problem = error instanceof Error ? error.message : String(error);
				return { ...blank, sector: sector.id, repo: true, problem };
			}
		}),
	);
}

// Protocols

/** Puts protocol `plan` in sector `sector`: its cells, agents, notes and links. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
export async function applyProtocol(
	desk: Desk,
	actor: Actor,
	plan: Protocol,
	sector: string,
	at: { x: number; y: number } | undefined,
): Promise<{ id: SessionId; name: string }[]> {
	const { grid, root } = desk;
	const { board } = await boardOf(grid, root);
	readySector(board, sector);
	if (actor.operator !== null) {
		checkRoom(board, plan.agents.length);
	}
	// An operator leads a cell from beside it, in a crew saved before that too.
	const agents = plan.agents.map((agent) => (agent.operator ? { ...agent, cell: null } : agent));
	const leads = plan.agents.flatMap(({ key, operator, cell }) =>
		operator && cell !== null ? [{ a: key, b: cell }] : [],
	);
	const inCell = (key: string) => agents.filter((agent) => agent.cell === key);
	const cells = plan.cells.map((cell) => {
		const members = inCell(cell.key);
		// One saved while cells were frames stands where its first card did.
		const corner = (of: "x" | "y") => (members.length === 0 ? 0 : Math.min(...members.map((agent) => agent[of])));
		return {
			...cell,
			x: cell.x ?? corner("x"),
			y: cell.y ?? corner("y"),
			...cellSize(members.length, (cell.goal ?? "") !== ""),
		};
	});
	const boxes = [...agents.filter(({ cell }) => !cells.some(({ key }) => key === cell)), ...plan.notes, ...cells];
	if (boxes.length === 0) {
		return [];
	}
	const [left, top] = [Math.min(...boxes.map((box) => box.x)), Math.min(...boxes.map((box) => box.y))];
	const size = {
		w: Math.max(...boxes.map((box) => box.x + box.w)) - left,
		h: Math.max(...boxes.map((box) => box.y + box.h)) - top,
	};
	const spot = at ?? freeSpot(board, sector, size);
	const place = (box: { x: number; y: number }) => ({ x: spot.x + box.x - left, y: spot.y + box.y - top });
	// Each key's id on this grid.
	const ids = new Map<string, string>();
	await edit(
		grid,
		(now) => ({
			...now,
			cells: [
				...now.cells,
				...cells.map((cell) => {
					const id = ids.get(cell.key) ?? `cell-${newId()}`;
					ids.set(cell.key, id);
					return {
						id,
						name: freeName(
							now.cells.map((each) => each.name),
							cell.name,
						),
						hue: cell.hue,
						sector,
						goal: cell.goal ?? "",
						spawner: null,
						...place(cell),
					};
				}),
			],
		}),
		root,
	);
	const made: { id: SessionId; name: string }[] = [];
	for (const agent of agents) {
		const { board: now } = await boardOf(grid, root);
		const name = agentName(
			now.agents.map((each) => each.name),
			agent.name,
			agent.role,
		);
		const { id } = await addAgent(desk, actor, {
			name,
			role: agent.role,
			brief: agent.brief,
			operator: agent.operator,
			sector,
			cell: agent.cell === null ? null : (ids.get(agent.cell) ?? null),
			// A model this Pi hasn't doesn't keep a crew saved on another from being put on: the project's own does.
			model:
				agent.wish === undefined
					? undefined
					: await modelForNew(agent.wish, desk.place, root).catch((error) => {
							if (plan.id === "crew") {
								throw error;
							}
							return undefined;
						}),
			at: place(agent),
			size: { w: agent.w, h: agent.h },
			linkTo: [],
		});
		ids.set(agent.key, id);
		made.push({ id, name });
	}
	const store = await root.get(KurowireStore, {});
	for (const note of plan.notes) {
		const by = { ...actor, operator: null };
		const linked = plan.links.some(({ a, b }) => a === note.key || b === note.key);
		// One nobody said a scope of is for whom its links name.
		const scope = note.scope === "global" ? "grid" : (note.scope ?? (linked ? "linked" : "grid"));
		const wanted = { name: note.name, sector, scope, at: place(note), size: { w: note.w, h: note.h } };
		const same = note.scope === "global" ? note.thing : undefined;
		const pin =
			same !== undefined && (await store.isGlobal({ thing: same }, root))
				? await showNote(desk, by, same, wanted)
				: await addNote(desk, by, { ...wanted, text: note.text });
		ids.set(note.key, pin.id);
	}
	await edit(
		grid,
		(now) => {
			const linked = [...plan.links, ...leads].reduce((on, { a, b }) => {
				const [from, to] = [ids.get(a), ids.get(b)];
				return from === undefined || to === undefined ? on : withLink(on, from, to, "person");
			}, now);
			// Each cell knows the operator it answers to.
			return {
				...linked,
				cells: linked.cells.map((cell) => {
					const mine = cells.some(({ key }) => ids.get(key) === cell.id);
					const lead = linked.agents.find((agent) => agent.operator && joinedTo(linked, agent.id, cell.id));
					return mine && cell.spawner === null && lead !== undefined ? { ...cell, spawner: lead.id } : cell;
				}),
			};
		},
		root,
	);
	return made;
}

const joinedTo = (board: Board, a: string, b: string) => board.links.some((link) => sameLink(link, a, b));

/** Saves what `ids` name on the grid as a protocol; notes with their words now. */
export async function protocolOf(
	desk: Desk,
	ids: readonly string[],
	name: string,
	description: string,
): Promise<Protocol> {
	const { board } = await boardOf(desk.grid, desk.root);
	const agents = board.agents.filter((agent) => ids.includes(agent.id));
	const { globals } = await desk.root.get(KurowireStore, {});
	const global = (await globals.all.page({}, GLOBALS_MAX, desk.root)).items.map(({ thing }) => thing);
	const pins = pinsOf(
		board.pins.filter((pin) => ids.includes(pin.id) && pin.kind === DocumentKind.name),
		global,
	);
	const things = await desk.root.get(Things, {});
	const cells = board.cells.filter((cell) => ids.includes(cell.id) || agents.some((agent) => agent.cell === cell.id));
	const keys = new Set([
		...agents.map(({ id }) => id as string),
		...pins.map(({ id }) => id),
		...cells.map(({ id }) => id),
	]);
	const notes = await Promise.all(
		pins.map(async ({ id, thing, scope, name, x, y, w, h }) => {
			const document = await desk.root.get(DocumentKind.contract, { workspace: desk.place, thing: thing as never });
			const text = (await withTicks(document, "read")?.readText({}, desk.root))?.markdown ?? "";
			const title = (await things.nameOf({ thing }, desk.root)) || name;
			return {
				key: id,
				name: title.slice(0, 60),
				text: text.slice(0, 50_000),
				scope,
				...(scope === "global" ? { thing } : {}),
				x,
				y,
				w,
				h,
			};
		}),
	);
	// Whose model isn't the project's own keeps it.
	const usual = (await nearestDefaults(desk.place, desk.root)).model;
	const wishes = new Map(
		await Promise.all(
			agents.map(async ({ id }) => {
				const model = await modelOf(id, desk.root).catch(() => null);
				const same = model === null || (model.model === usual?.model && model.thinking === usual.thinking);
				return [id, same ? {} : { wish: { model: model.model as string, effort: model.thinking } }] as const;
			}),
		),
	);
	return {
		id: `protocol-${newId()}`,
		name,
		description,
		agents: agents.map(({ id, name: called, role, brief, operator, cell, x, y, w, h }) => ({
			key: id,
			name: called,
			role,
			brief,
			operator,
			cell,
			...wishes.get(id),
			x,
			y,
			w,
			h,
		})),
		cells: cells.map(({ id, name: called, hue, goal, x, y }) => ({
			key: id,
			name: called,
			hue,
			...(goal === "" ? {} : { goal }),
			x,
			y,
		})),
		notes,
		links: board.links.filter((link) => keys.has(link.a) && keys.has(link.b)),
	};
}

/** Work that goes on whether or not who asked for it waits. */
export const inBackground = BACKGROUND_CONTEXT;
