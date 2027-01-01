// What of the grid is drawn: the cards of the sector shown, but for the crews folded away, each as large as this person
// has it.

import { useMemo, useSyncExternalStore } from "react";
import { awayIn, crewsOf } from "../board/crews.ts";
import { cellBox, loosePins } from "../board/spots.ts";
import { membersOf, notesOf } from "../board.ts";
import type { CellView } from "../cells/cell-card.tsx";
import { ALL_OPEN, type Collapses, foldedCrews, isCollapsed, onCollapse, SMALL, useCollapses } from "../collapsed.ts";
import type { Placed } from "../geometry.ts";
import type { GroupView } from "../groups/group-card.tsx";
import type { Data } from "../kurowire.ts";
import { EDGE, type Pin } from "../shapes.ts";
import { NONE } from "./scene.ts";

/** What the conversation of an agent opened in its cell takes beside the rows. */
const READER = { w: 440, h: 560 };

/** Who leads whom, and who is folded away, nobody on a phone; `hinting`: the operator whose fold button is pointed at. */
export function useCrews({ agents, cells, links }: Data, hinting: string | undefined, isPhone: boolean) {
	const kept = useSyncExternalStore(onCollapse, foldedCrews);
	const folded = isPhone ? ALL_OPEN.crews : kept;
	const crews = useMemo(() => crewsOf({ agents, cells, links }), [agents, cells, links]);
	const away = useMemo(() => awayIn({ agents, cells, links }, folded), [agents, cells, links, folded]);
	/** What a press there would put away too. */
	const hinted = useMemo((): ReadonlySet<string> => {
		if (hinting === undefined) {
			return NONE;
		}
		const next = awayIn({ agents, cells, links }, [...folded, hinting]);
		return new Set([...next].filter((id) => !away.has(id)));
	}, [hinting, agents, cells, links, folded, away]);
	return { crews, away, hinted };
}

/** Where a card stands that isn't in this sector: over the edge of the grid, where nobody comes. */
const ASIDE = { x: -2 * EDGE, y: 0 };

/**
 * The cards of sector `sector`, and the box of each. `kept`: the one the person writes in, which is drawn on wherever they
 * look, so the caret stays in it; `aside`: its box, where it is in another sector.
 */
export function useShown(
	{ agents, pins, groups, cells, links }: Data,
	sector: string,
	{
		away,
		kept,
		off,
		isPhone,
	}: {
		readonly away: ReadonlySet<string>;
		readonly kept: string | undefined;
		readonly off: Pin | undefined;
		readonly isPhone: boolean;
	},
) {
	const chosen = useCollapses();
	const collapses = isPhone ? ALL_OPEN : chosen;
	/** What has a card of its own: an agent in a cell is a row of the cell's, a note in a group one of that. */
	const cards = useMemo(
		() =>
			[
				...agents.filter((agent) => agent.cell === null),
				...inOrder([...loosePins({ pins, groups }), ...(off === undefined ? [] : [off])]),
			].filter((each) => (each.sector === sector && !away.has(each.id)) || each.id === kept),
		[agents, pins, groups, sector, away, kept, off],
	);
	const cellViews = useMemo(() => {
		const board = { agents, pins, groups, cells, links };
		return cells
			.filter((cell) => (cell.sector === sector && !away.has(cell.id)) || cell.id === kept)
			.map((cell): CellView => ({ cell, members: membersOf(board, cell.id), notes: notesOf(board, cell.id) }));
	}, [agents, pins, groups, cells, links, sector, away, kept]);
	const groupViews = useMemo(
		() =>
			groups
				.filter((group) => group.sector === sector || group.id === kept || group.notes.includes(kept ?? ""))
				.map(
					(group): GroupView => ({
						group,
						notes: group.notes.flatMap((id) => pins.find((pin) => pin.id === id) ?? []),
					}),
				),
		[groups, pins, sector, kept],
	);
	const { drawn, aside } = useMemo(() => {
		const here = ({ sector: at }: { readonly sector: string }) => at === sector;
		const all = [...cards, ...cellViews.map(({ cell }) => cell), ...groupViews.map(({ group }) => group)];
		const other = all.find((each) => !here(each));
		const isHere = ({ id }: Placed) => id !== other?.id;
		const boxes = [
			...cards.map((card) => (card.id === kept ? card : cardBox(card, collapses))),
			...cellViews.map((view) => cellViewBox(view, collapses)),
			...groupViews.map(({ group }) => group),
		];
		const box = boxes.find((each) => !isHere(each));
		return { drawn: boxes.filter(isHere), aside: box === undefined ? undefined : { ...box, ...ASIDE } };
	}, [cards, cellViews, groupViews, collapses, sector, kept]);
	const within = useMemo(
		() =>
			new Map<string, string>([
				...agents.flatMap(({ id, cell }): [string, string][] => (cell === null ? [] : [[id, cell]])),
				...groups.flatMap(({ id, notes }) => notes.map((note): [string, string] => [note, id])),
			]),
		[agents, groups],
	);
	return { cards, cellViews, groupViews, drawn, aside, within };
}

/**
 * Notes in an order that none leaves, whatever becomes of the others: an element that is moved among its neighbours loses
 * the caret.
 */
const inOrder = (pins: readonly Pin[]): readonly Pin[] =>
	pins.toSorted((one, other) => Number(one.id > other.id) - Number(one.id < other.id));

export type Card = Data["agents"][number] | Data["pins"][number];

/** The box of a card: a collapsed one is smaller than it is when open. */
function cardBox(card: Card, collapses: Collapses): Placed {
	const kind = "thing" in card ? "pin" : "agent";
	return isCollapsed({ id: card.id, kind }, collapses) ? { ...card, ...SMALL[kind] } : card;
}

/** The box of a cell: one in which a conversation is read is larger. */
function cellViewBox({ cell, members }: CellView, { reads }: Collapses): Placed {
	const box = { id: cell.id, ...cellBox({ agents: members }, cell) };
	return members.some(({ id }) => id === reads[cell.id])
		? { ...box, w: box.w + READER.w, h: Math.max(box.h, READER.h) }
		: box;
}
