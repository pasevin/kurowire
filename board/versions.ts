// Grids as earlier versions of Kurowire stored them, and how each becomes one of today.

import { KindName, num, obj, type Static, str, ThingId } from "@earendil-works/pi-roam/v1";
import { type Board, type BoardV7, type BoardV10, type BoardV11, boardSchema, sameLink } from "../board.ts";
import {
	type Agent,
	Cell,
	Coordinate,
	Hue,
	Id,
	Name,
	OPEN_SETTINGS,
	PinV1,
	Settings,
	SettingsV1,
	SettingsV2,
} from "../shapes.ts";
import { withLink } from "./changes.ts";
import { cellBox, freeSpot, isRoomFor } from "./spots.ts";

const CELL_V1 = { id: Id, name: Name, hue: Hue, sector: Id };

const SIZE_V1 = num({ min: 40, max: 10_000 });

/** A note as grids had it first: only who was linked to it saw it. */
const PinV0 = obj({
	id: Id,
	thing: ThingId,
	kind: KindName,
	name: str({ max: 200 }),
	sector: Id,
	x: Coordinate,
	y: Coordinate,
	w: SIZE_V1,
	h: SIZE_V1,
});

/** A grid as its first version stored it: a cell was the frame around its agents. */
export const BoardV1 = boardSchema(obj(CELL_V1), SettingsV1, PinV0);

/** As its second did: a cell nobody was in had a place. */
export const BoardV2 = boardSchema(obj({ ...CELL_V1, x: Coordinate, y: Coordinate }), SettingsV1, PinV0);

/** As its third did: operators added agents without being told how many. */
export const BoardV3 = boardSchema(Cell, SettingsV1, PinV0);

/** As its fourth did: only who was linked to a note saw it. */
export const BoardV4 = boardSchema(Cell, SettingsV2, PinV0);

/** As its fifth did: agents changed every note they saw, a global one too. */
export const BoardV5 = boardSchema(Cell, SettingsV2, PinV1);

/** As its sixth did: every note kept the size it had. */
export const BoardV6 = boardSchema(Cell, Settings, PinV1);

/** How far a cell's frame stood off its cards, and its head's height, while it was a frame. */
const FRAME = { pad: 24, head: 44 };

/** Its settings as they are now: what they left open stays so. */
export const guarded = (old: Static<typeof BoardV3>): Static<typeof BoardV4> => ({
	...old,
	settings: { ...OPEN_SETTINGS, ...old.settings },
});

/** Its notes as they are now: whoever didn't see one doesn't by an update either. */
export const scoped = (old: Static<typeof BoardV4>): Static<typeof BoardV5> => ({
	...old,
	pins: old.pins.map((pin) => ({ ...pin, scope: "linked" })),
});

/** Its global notes as they are now: a person's to change, until one lets its agents do that. */
export const locked = (old: Static<typeof BoardV5>): Static<typeof BoardV6> => ({
	...old,
	settings: { ...OPEN_SETTINGS, ...old.settings },
});

/** Its notes as they are now: a person may have sized each of them, so none grows by itself. */
export const sized = (old: Static<typeof BoardV6>): Static<typeof BoardV7> => ({
	...old,
	pins: old.pins.map((pin) => ({ ...pin, grows: false })),
	arranged: [],
});

/** As its eleventh did: each note on a card of its own still. */
export const groupless = (old: Static<typeof BoardV10>): Static<typeof BoardV11> => ({ ...old, groups: [] });

/** A grid stored while cells were frames around cards: each a card now where its frame was, its operators beside it. */
export function grown(old: Static<typeof BoardV1> | Static<typeof BoardV2>): Static<typeof BoardV3> {
	const leads = old.agents.filter((agent) => agent.operator && agent.cell !== null);
	let board: Board = {
		...old,
		pins: old.pins.map((pin) => ({ ...pin, scope: "linked", grows: false })),
		groups: [],
		settings: OPEN_SETTINGS,
		arranged: [],
		agents: old.agents.map((agent) => (agent.operator ? { ...agent, cell: null } : agent)),
		cells: [],
	};
	for (const cell of old.cells) {
		const linked = board.agents.find(
			(agent) => agent.operator && old.links.some((link) => sameLink(link, agent.id, cell.id)),
		);
		const spawner = linked?.id ?? leads.find((agent) => agent.cell === cell.id)?.id ?? null;
		const next: Cell = { ...cell, ...cornerOf(old.agents, cell), goal: "", spawner };
		const box = cellBox(board, next);
		const spot = isRoomFor(board, cell.sector, box, 0) ? {} : freeSpot(board, cell.sector, box, box);
		board = { ...board, cells: [...board.cells, { ...next, ...spot }] };
	}
	for (const agent of leads) {
		if (agent.cell !== null) {
			board = withLink(board, agent.id, agent.cell, "person");
		}
	}
	const { arranged: _none, groups: _noneYet, ...parts } = board;
	return { ...parts, pins: old.pins, settings: old.settings, daemons: old.daemons };
}

/** Where the frame of `cell` began: around its cards, or where it stood when nobody was in it. */
function cornerOf(agents: readonly Agent[], cell: { readonly id: string; readonly x?: number; readonly y?: number }) {
	const members = agents.filter((agent) => agent.cell === cell.id);
	return members.length === 0
		? { x: cell.x ?? 0, y: cell.y ?? 0 }
		: {
				x: Math.min(...members.map(({ x }) => x)) - FRAME.pad,
				y: Math.min(...members.map(({ y }) => y)) - FRAME.pad - FRAME.head,
			};
}
