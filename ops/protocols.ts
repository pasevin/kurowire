// Protocols: a saved crew put on a grid, and a grid's crew saved as one.

import { type SessionId, type WorkspaceId, withTicks } from "@earendil-works/pi-roam/v1";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { nearestDefaults } from "@earendil-works/pi-roam/v1/server/sessions";
import { withLink } from "../board/changes.ts";
import { pinsOf } from "../board/desk.ts";
import { agentName, freeName } from "../board/names.ts";
import { cellSize, freeSpot } from "../board/spots.ts";
import { checkRoom } from "../board.ts";
import { newId } from "../deliver.ts";
import { boundsOf, type Point } from "../geometry.ts";
import { inTurn } from "../lists.ts";
import { modelForNew, modelOf } from "../models.ts";
import type { Root } from "../root.ts";
import { type Agent, type ModelWish, NAME_MAX, NOTE_MAX, type Pin, type Protocol } from "../shapes.ts";
import { boardOf, edit, GLOBALS_MAX, KurowireStore } from "../store.ts";
import { sure } from "../sure.ts";
import { addAgent } from "./agents.ts";
import { addNote, showNote } from "./notes.ts";
import { type Actor, readySector, type Site } from "./site.ts";

/** The model an agent of `plan` wishes for. One this Pi hasn't doesn't keep a crew saved on another from being put on. */
async function wished(wish: ModelWish, plan: Protocol, { place, root }: Site): Promise<ModelChoice | undefined> {
	try {
		return await modelForNew(wish, place, root);
	} catch (error) {
		if (plan.id !== "crew") {
			return;
		}
		throw error;
	}
}

type Part = Protocol["agents"][number];
/** An agent put on, by the name it has there. */
interface Made {
	readonly id: SessionId;
	readonly name: string;
}
/** A protocol on its way onto a grid. */
interface Job {
	readonly site: Site;
	readonly actor: Actor;
	readonly plan: Protocol;
	readonly sector: string;
	/** Where what stands at `at` in the protocol goes on the grid. */
	readonly place: (at: Point) => Point;
	/** Each key's id on this grid. */
	readonly ids: Map<string, string>;
}

/** Puts protocol `plan` in sector `sector`, at `at` or where there is room: its cells, agents, notes and links. */
export async function applyProtocol(
	site: Site,
	actor: Actor,
	plan: Protocol,
	{ sector, at }: { readonly sector: string; readonly at: Point | undefined },
): Promise<Made[]> {
	const { board } = await boardOf(site.grid, site.root);
	readySector(board, sector);
	if (actor.operator !== null) {
		checkRoom(board, plan.agents.length);
	}
	// An operator leads a cell from beside it, in a crew saved before that too.
	const agents = plan.agents.map((agent) => (agent.operator ? { ...agent, cell: null } : agent));
	const cells = plan.cells.map((cell) => sizedCell(cell, agents));
	const loose = agents.filter(({ cell }) => !cells.some(({ key }) => key === cell));
	const bounds = boundsOf([...loose, ...plan.notes, ...cells]);
	if (bounds === undefined) {
		return [];
	}
	const spot = at ?? freeSpot(board, sector, bounds);
	const place = ({ x, y }: Point) => ({ x: spot.x + x - bounds.x, y: spot.y + y - bounds.y });
	const job: Job = { site, actor, plan, sector, place, ids: new Map() };
	await putCells(job, cells);
	const made = await putAgents(job, agents);
	await putNotes(job);
	await linkAll(job);
	return made;
}

/** A protocol's cell as large as it is with who is in it. One saved while cells were frames stands where its first card did. */
function sizedCell(cell: Protocol["cells"][number], agents: readonly Part[]) {
	const members = agents.filter((agent) => agent.cell === cell.key);
	const corner = boundsOf(members) ?? { x: 0, y: 0 };
	return {
		...cell,
		x: cell.x ?? corner.x,
		y: cell.y ?? corner.y,
		...cellSize(members.length, (cell.goal ?? "") !== ""),
	};
}

async function putCells({ site, sector, place, ids }: Job, cells: readonly ReturnType<typeof sizedCell>[]) {
	for (const { key } of cells) {
		ids.set(key, `cell-${newId()}`);
	}
	await edit(
		site.grid,
		(now) => ({
			...now,
			cells: [
				...now.cells,
				...cells.map(({ key, name, hue, goal = "", x, y }) => ({
					id: sure(ids.get(key)),
					name: freeName(
						now.cells.map((cell) => cell.name),
						name,
					),
					hue,
					sector,
					goal,
					spawner: null,
					...place({ x, y }),
				})),
			],
		}),
		site.root,
	);
}

/** One after the other: each finds the names of those before it taken. */
async function putAgents(job: Job, agents: readonly Part[]): Promise<Made[]> {
	const { site, actor, plan, sector, place, ids } = job;
	const made: Made[] = [];
	await inTurn(agents, async ({ key, name: called, role, brief, operator, cell, wish, x, y, w, h }) => {
		const { board } = await boardOf(site.grid, site.root);
		const name = agentName(
			board.agents.map((agent) => agent.name),
			called,
			role,
		);
		const { id } = await addAgent(site, actor, {
			name,
			role,
			brief,
			operator,
			sector,
			cell: cell === null ? null : (ids.get(cell) ?? null),
			model: wish === undefined ? undefined : await wished(wish, plan, site),
			at: place({ x, y }),
			size: { w, h },
			linkTo: [],
		});
		ids.set(key, id);
		made.push({ id, name });
	});
	return made;
}

async function putNotes({ site, actor, plan, sector, place, ids }: Job): Promise<void> {
	const store = await site.root.get(KurowireStore, {});
	const by = { ...actor, operator: null };
	await inTurn(plan.notes, async ({ key, name, text, scope: said, thing, x, y, w, h }) => {
		// One nobody said a scope of is for whom its links name.
		const linked = plan.links.some(({ a, b }) => a === key || b === key);
		const scope = said ?? (linked ? "linked" : "grid");
		const wanted = { name, sector, scope: scope === "global" ? "grid" : scope, at: place({ x, y }), size: { w, h } };
		// A global one is that one again, as long as it is global.
		const same = scope === "global" && thing !== undefined && (await store.isGlobal({ thing }, site.root));
		const pin = same ? await showNote(site, by, thing, wanted) : await addNote(site, by, { ...wanted, text });
		ids.set(key, pin.id);
	});
}

/** Its links, and one from each operator to the cell it was saved in: it leads that. */
async function linkAll({ site, plan, ids }: Job): Promise<void> {
	const leads = plan.agents.flatMap(({ key, operator, cell }) =>
		operator && cell !== null ? [{ a: key, b: cell }] : [],
	);
	const links = [...plan.links, ...leads].flatMap(({ a, b }) => {
		const [from, to] = [ids.get(a), ids.get(b)];
		return from === undefined || to === undefined ? [] : [{ from, to }];
	});
	await edit(
		site.grid,
		(now) => links.reduce((board, { from, to }) => withLink(board, from, to, "person"), now),
		site.root,
	);
}

/** Saves what `ids` name on the grid as a protocol; notes with their words now. */
export async function protocolOf(
	{ grid, place, root }: Site,
	ids: readonly string[],
	name: string,
	description: string,
): Promise<Protocol> {
	const { board } = await boardOf(grid, root);
	const agents = board.agents.filter((agent) => ids.includes(agent.id));
	const cells = board.cells.filter((cell) => ids.includes(cell.id) || agents.some((agent) => agent.cell === cell.id));
	const pins = board.pins.filter((pin) => ids.includes(pin.id) && pin.kind === DocumentKind.name);
	const keys = new Set<string>([...agents, ...pins, ...cells].map(({ id }) => id));
	const usual = (await nearestDefaults(place, root)).model;
	return {
		id: `protocol-${newId()}`,
		name,
		description,
		agents: await Promise.all(agents.map((agent) => savedAgent(agent, usual, root))),
		cells: cells.map(({ id, name: called, hue, goal, x, y }) => ({
			key: id,
			name: called,
			hue,
			...(goal === "" ? {} : { goal }),
			x,
			y,
		})),
		notes: await savedNotes(pins, place, root),
		links: board.links.filter((link) => keys.has(link.a) && keys.has(link.b)),
	};
}

/** An agent as a protocol keeps it. Whose model isn't the project's `usual` one keeps it. */
async function savedAgent(agent: Agent, usual: ModelChoice | null, root: Root): Promise<Part> {
	const { id, name, role, brief, operator, cell, x, y, w, h } = agent;
	const model = await modelOf(id, root).catch(() => null);
	const same = model === null || (model.model === usual?.model && model.thinking === usual.thinking);
	return {
		key: id,
		name,
		role,
		brief,
		operator,
		cell,
		...(same ? {} : { wish: { model: model.model as string, effort: model.thinking } }),
		x,
		y,
		w,
		h,
	};
}

/** Notes as a protocol keeps them: their words now, under the names their documents have. */
async function savedNotes(pins: readonly Pin[], place: WorkspaceId, root: Root): Promise<Protocol["notes"]> {
	const { globals } = await root.get(KurowireStore, {});
	const global = (await globals.all.page({}, GLOBALS_MAX, root)).items.map(({ thing }) => thing);
	const things = await root.get(Things, {});
	return Promise.all(
		pinsOf(pins, global).map(async ({ id, thing, scope, name, x, y, w, h }) => {
			const document = await root.get(DocumentKind.contract, { workspace: place, thing: thing as never });
			const text = (await withTicks(document, "read")?.readText({}, root))?.markdown ?? "";
			const title = (await things.nameOf({ thing }, root)) || name;
			return {
				key: id,
				name: title.slice(0, NAME_MAX),
				text: text.slice(0, NOTE_MAX),
				scope,
				...(scope === "global" ? { thing } : {}),
				x,
				y,
				w,
				h,
			};
		}),
	);
}
