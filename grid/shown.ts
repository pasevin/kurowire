// What of the grid is drawn: the cards of the sector shown, but for the crews folded away, each as large as this person
// has it.

import { useMemo, useSyncExternalStore } from "react";
import { awayIn, crewsOf } from "../board/crews.ts";
import { cellBox } from "../board/spots.ts";
import { membersOf, notesOf } from "../board.ts";
import type { CellView } from "../cells/cell-card.tsx";
import { type Collapses, foldedCrews, isCollapsed, onCollapse, SMALL, useCollapses } from "../collapsed.ts";
import type { Placed } from "../geometry.ts";
import type { Data } from "../kurowire.ts";
import { NONE } from "./scene.ts";

/** What the conversation of an agent opened in its cell takes beside the rows. */
const READER = { w: 440, h: 560 };

/** Who leads whom, and who is folded away; `hinting`: the operator whose fold button is pointed at. */
export function useCrews({ agents, cells, links }: Data, hinting: string | undefined) {
	const folded = useSyncExternalStore(onCollapse, foldedCrews);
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

/** The cards of sector `sector`, and the box of each. */
export function useShown({ agents, pins, cells, links }: Data, sector: string, away: ReadonlySet<string>) {
	const collapses = useCollapses();
	/** What has a card of its own: an agent in a cell is a row of the cell's. */
	const cards = useMemo(
		() =>
			[...agents.filter((agent) => agent.cell === null), ...pins].filter(
				(each) => each.sector === sector && !away.has(each.id),
			),
		[agents, pins, sector, away],
	);
	const cellViews = useMemo(() => {
		const board = { agents, pins, cells, links };
		return cells
			.filter((cell) => cell.sector === sector && !away.has(cell.id))
			.map((cell): CellView => ({ cell, members: membersOf(board, cell.id), notes: notesOf(board, cell.id) }));
	}, [agents, pins, cells, links, sector, away]);
	const drawn = useMemo(
		(): readonly Placed[] => [
			...cards.map((card) => cardBox(card, collapses)),
			...cellViews.map((view) => cellViewBox(view, collapses)),
		],
		[cards, cellViews, collapses],
	);
	return { cards, cellViews, drawn };
}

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
