// Agents: made, put on a grid, moved, taken off and put back.

import {
	type Caller,
	callerKeyOf,
	forbidden,
	idOf,
	invalid,
	reportError,
	type SessionId,
	sessionOf,
	type ThingId,
	ThingsList,
	until,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { A2A_SWITCHES, MessagesKind } from "@earendil-works/pi-roam/v1/agent-to-agent";
import { MANAGE, type ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { makeThing, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentKind, SessionControl, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { checkInCell, movedTo, withLink, without } from "../board/changes.ts";
import { checkName, freeName } from "../board/names.ts";
import { CARD, crewSpot, freeSpot } from "../board/spots.ts";
import { agentOf, type Board, cellOf, checkRoom, sectorOf } from "../board.ts";
import { GridKind } from "../contract.ts";
import { inTurn } from "../lists.ts";
import { type Project, projectAt } from "../machine.ts";
import type { Root } from "../root.ts";
import { type Agent, type Cell, CORE, type Link, type Pin, type Sector, type Sponsor } from "../shapes.ts";
import { boardOf, edit } from "../store.ts";
import { sure } from "../sure.ts";
import { type Actor, actorKind, readySector, type Site } from "./site.ts";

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
export async function addAgent(site: Site, actor: Actor, wanted: NewAgent): Promise<Agent> {
	const { grid, place, root } = site;
	const { board } = await boardOf(grid, root);
	checkName(board, wanted.name);
	checkInCell(wanted);
	if (actor.operator !== null) {
		checkRoom(board, 1);
	}
	const sector = readySector(board, wanted.sector);
	if (wanted.cell !== null && cellOf(board, wanted.cell)?.sector !== sector.id) {
		throw invalid("args", "kurowire: that cell isn't in this sector");
	}
	const session = await makeSession(site, actor, wanted, sector);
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
		const after = await edit(grid, (now) => withAgent(now, agent, wanted, actor), root);
		return sure(agentOf(after, session));
	} catch (error) {
		// Its card couldn't be put on: no session nobody sees is left behind.
		await setAway(place, session, true, root).catch(() => undefined);
		throw error;
	}
}

/** A session of the project's for agent `wanted`, working in the folder of its sector. */
async function makeSession(site: Site, actor: Actor, wanted: NewAgent, sector: Sector): Promise<SessionId> {
	const { place, root } = site;
	const project = sector.workdir === "" ? undefined : await projectAt(site, actor);
	const location =
		project === undefined
			? undefined
			: ({
					kind: "folder",
					location: { machine: project.machine, folder: sector.workdir as never },
				} as const);
	const { workspace } = await makeWorkspace(
		await root.get(Things, {}),
		SessionWorkspace,
		{
			workspace: place,
			name: wanted.name,
			input: {
				...(wanted.model === undefined ? {} : { model: wanted.model }),
				...(location === undefined ? {} : { location }),
			},
			by: actor.sponsor,
		},
		root,
	);
	return sessionOf(workspace);
}

/** `now` with the card of `agent` and its uplinks. All that was checked before its session was made is checked again. */
function withAgent(now: Board, agent: Agent, wanted: NewAgent, actor: Actor): Board {
	checkName(now, wanted.name);
	// Several spawned at once each found room before the others were there.
	if (actor.operator !== null) {
		checkRoom(now, 1);
	}
	readySector(now, agent.sector);
	const added = { ...now, agents: [...now.agents, { ...agent, ...spotFor(now, wanted, actor.operator) }] };
	return wanted.linkTo.reduce((linked, other) => withLink(linked, agent.id, other, actorKind(actor)), added);
}

/** Where a new agent goes: where it was put, else by whoever spawned it, or whom a person gives it an uplink to. */
function spotFor(now: Board, { at, cell, linkTo, sector, size }: NewAgent, spawner: Agent | null) {
	// In a cell it is a row: it gets a place of its own when it leaves.
	const inside = cellOf(now, cell);
	if (inside !== undefined) {
		return { x: inside.x, y: inside.y };
	}
	const near = agentOf(now, spawner?.id ?? linkTo[0] ?? "");
	return (
		at ?? (near?.sector === sector && near.cell === null ? crewSpot(now, near, size) : freeSpot(now, sector, size))
	);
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
	await inTurn(agents, async ({ fence }) => {
		if (fence !== null) {
			await things.remove({ thing: fence }, root).catch(() => undefined);
		}
	});
}

/** Puts session `session` away with what it is, or brings it back. */
export async function setAway(place: WorkspaceId, session: SessionId, archived: boolean, root: Root): Promise<void> {
	const move = withTicks(await root.get(Workspace, { workspace: place }), "move");
	await move?.archiveWorkspace({ workspace: session, archived }, root);
}

/** Puts a session that is in the project already on the grid, for a person who may change it. */
export async function adopt(
	site: Site,
	actor: Actor,
	{
		session,
		name,
		sector,
		at,
	}: { session: SessionId; name: string; sector: string; at: { x: number; y: number } | undefined },
): Promise<void> {
	const { grid, root } = site;
	await checkMayChange(session, actor.caller, root);
	const { list } = await root.get(ThingsList, { workspace: session, kind: GridKind.name, from: "" });
	const { rows } = await until(list, () => true, root);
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
export async function moveAgents(site: Site, actor: Actor, ids: readonly SessionId[], to: string): Promise<void> {
	const { grid, root } = site;
	const { board } = await boardOf(grid, root);
	const sector = readySector(board, to);
	const moving = ids.filter((id) => (agentOf(board, id)?.sector ?? to) !== to);
	if (moving.length === 0) {
		return;
	}
	const project = await projectAt(site, actor);
	if (project !== undefined) {
		await inTurn(moving, (id) => relocated(id, project, sector, root));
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
	const { list } = await root.get(ThingsList, { workspace: session, kind: AgentKind.name, from: "" });
	const { rows } = await until(list, (now) => now.rows.length > 0, root);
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
export async function remove(site: Site, ids: readonly string[], archive: boolean): Promise<void> {
	const { grid, place, root } = site;
	const { board } = await boardOf(grid, root);
	const agents = board.agents.filter((agent) => ids.includes(agent.id));
	await edit(grid, (now) => without(now, ids), root);
	if (archive) {
		await inTurn(agents, async (agent) => {
			// Put away while it works, it would go on unseen.
			await stop(agent.id, root).catch(() => false);
			await setAway(place, agent.id, true, root).catch((error) =>
				reportError("kurowire: archiving a session", error, root),
			);
		});
	} else {
		await unfence(agents, root);
	}
}

/** What a removal took off a grid. */
export interface Removed {
	readonly agents: readonly Agent[];
	readonly pins: readonly Pin[];
	readonly links: readonly Link[];
	/** Cells dissolved, each with who was in it and is on the grid still. */
	readonly cells?: readonly { readonly cell: Cell; readonly members: readonly string[] }[] | undefined;
}

/** Puts back what a removal took, for the person who took it. */
export async function putBack({ grid, place, root }: Site, actor: Actor, removed: Removed): Promise<void> {
	const agents: Agent[] = [];
	await inTurn(removed.agents, async (agent) => {
		await setAway(place, agent.id, false, root).catch(() => undefined);
		await checkMayChange(agent.id, actor.caller, root);
		// What the page says of itself counts for nothing: whom it is an operator for is this person.
		const fence = (await fenced(agent.id, actor.sponsor, root)) ?? agent.fence;
		agents.push({ ...agent, fence, sponsor: agent.operator ? actor.sponsor : null });
	});
	await edit(grid, (now) => restored(now, { ...removed, agents }), root);
}

/** `board` with what was removed, as far as there is a place for it still. */
function restored(board: Board, { agents, pins, links, cells = [] }: Removed): Board {
	const now = withCellsBack(board, cells);
	const sector = (id: string) => (sectorOf(now, id)?.state === "ready" ? id : CORE);
	const names = now.agents.map((agent) => agent.name);
	const back = agents
		.filter((agent) => agentOf(now, agent.id) === undefined)
		.map((agent) => {
			const name = freeName(names, agent.name);
			names.push(name);
			const inside = agent.operator ? undefined : cellOf(now, agent.cell);
			return { ...agent, name, sector: sector(agent.sector), cell: inside?.id ?? null };
		});
	const notes = pins
		.filter((pin) => !now.pins.some((each) => each.id === pin.id))
		.map((pin) => ({ ...pin, sector: sector(pin.sector) }));
	const whole = { ...now, agents: [...now.agents, ...back], pins: [...now.pins, ...notes] };
	return links.reduce((next, { a, b }) => withLink(next, a, b, "person"), whole);
}

/** `board` with those of `cells` that are gone and whose sector is still open, and who was in them. */
function withCellsBack(board: Board, cells: NonNullable<Removed["cells"]>): Board {
	const missing = cells.filter(
		({ cell }) => cellOf(board, cell.id) === undefined && sectorOf(board, cell.sector)?.state === "ready",
	);
	return {
		...board,
		cells: [...board.cells, ...missing.map(({ cell }) => cell)],
		agents: board.agents.map((agent) => {
			const into = missing.find(({ cell, members }) => members.includes(agent.id) && cell.sector === agent.sector);
			return into === undefined || agent.operator ? agent : { ...agent, cell: into.cell.id };
		}),
	};
}

export async function stop(session: SessionId, root: Root): Promise<boolean> {
	return (await (await root.get(SessionControl, { session })).stop({}, root)).stopped;
}
