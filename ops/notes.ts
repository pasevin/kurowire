// Notes: made, shown, and who sees them. A global one lives in Pi's own Global place, not in the grid's project.

import {
	callerKeyOf,
	epochNow,
	forbidden,
	invalid,
	type SessionId,
	type ThingId,
	ThingPlace,
	until,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import { withLink, without } from "../board/changes.ts";
import { freeSpot, NOTE } from "../board/spots.ts";
import { agentOf } from "../board.ts";
import { newId } from "../deliver.ts";
import { inTurn } from "../lists.ts";
import type { Root } from "../root.ts";
import type { NoteScope, Pin } from "../shapes.ts";
import { boardOf, edit, everyBoard, GLOBALS_MAX, KurowireStore } from "../store.ts";
import { sure } from "../sure.ts";
import { type Actor, placeOfPi, type Site } from "./site.ts";

interface NewNote {
	readonly name: string;
	readonly text: string;
	readonly sector: string;
	readonly scope: NoteScope;
	readonly at: { readonly x: number; readonly y: number } | undefined;
	readonly size?: { readonly w: number; readonly h: number };
}

/** Makes a note, a document of the project or a global one, and shows it. */
export async function addNote(site: Site, actor: Actor, wanted: NewNote): Promise<Pin> {
	const { place, root } = site;
	const things = await root.get(Things, {});
	const global = wanted.scope === "global";
	const pi = await things.pi({}, root);
	if (global) {
		checkGlobal(actor);
		await checkMoreGlobals(root);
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
	return showNote(site, actor, thing, wanted);
}

/** Shows document `thing` as a note; the one that shows it there already, if one does. */
export async function showNote(
	{ grid, root }: Site,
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
	site: Site,
	actor: Actor,
	{ id, scope, leave }: { readonly id: string; readonly scope: NoteScope; readonly leave: boolean },
	ctx: Root,
): Promise<number> {
	const { grid, place, root } = site;
	const { board } = await boardOf(grid, root);
	const thing = board.pins.find((pin) => pin.id === id)?.thing;
	if (thing === undefined) {
		throw invalid("args", "kurowire: that note is not on the grid any more");
	}
	const store = await root.get(KurowireStore, {});
	const global = scope === "global";
	if ((await store.isGlobal({ thing }, root)) !== global) {
		checkGlobal(actor);
		if (global) {
			await checkMoreGlobals(root);
		}
		const others = global ? [] : await elsewhere(thing, place, root);
		if (others.length > 0 && !leave) {
			return others.length;
		}
		await moveAs(thing, global ? await placeOfPi(root) : place, ctx);
		await store.setGlobal({ thing, global, at: epochNow() }, root);
		await inTurn(others, (other) => takeOff(other, thing, root));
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
	const on = (await everyBoard(root)).filter(({ board }) => agentOf(board, session) !== undefined);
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

/** Refuses one more global note than every agent can be told of. */
async function checkMoreGlobals(root: Root): Promise<void> {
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
	return (await everyBoard(root)).flatMap((row) =>
		row.place !== place && row.board.pins.some((pin) => pin.thing === thing) ? [row.grid] : [],
	);
}

/** Takes note `thing` off grid `grid`, where it can't be opened any more. */
const takeOff = (grid: ThingId, thing: ThingId, root: Root) =>
	edit(
		grid,
		(now) =>
			without(
				now,
				now.pins.filter((pin) => pin.thing === thing).map((pin) => pin.id),
			),
		root,
	);
