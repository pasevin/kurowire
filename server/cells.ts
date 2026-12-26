// Cells and notes on a grid.

import { invalid, type SessionId } from "@earendil-works/pi-roam/v1";
import { ledBy, withCell, withoutCells } from "../board/changes.ts";
import { freeSpot } from "../board/spots.ts";
import { agentOf, type Board, sectorOf } from "../board.ts";
import { newId } from "../deliver.ts";
import { addNote, setScope } from "../ops/notes.ts";
import { actorKind } from "../ops/site.ts";
import { CORE, type Pin } from "../shapes.ts";
import { edit } from "../store.ts";
import { sure } from "../sure.ts";
import { type Calls, type Members, spotOf } from "./calls.ts";

export const cellCalls = ({ grid, asked, changed }: Calls) =>
	({
		makeCell: ({ name, hue, members, goal, spawner, notes, sector, ...at }, ctx) =>
			asked(ctx, async ({ root }, actor) => {
				const { operator } = actor;
				const id = `cell-${newId()}`;
				const cell = {
					id,
					name,
					hue: hue ?? "violet",
					goal: goal?.trim() ?? "",
					// Who makes it leads it: they reach each other both ways.
					spawner: spawner ?? operator?.id ?? null,
					members,
					notes: notes ?? [],
					at: spotOf(at),
				};
				const otherwise = sector ?? operator?.sector ?? CORE;
				await edit(
					grid,
					(board) => withCell(board, { ...cell, sector: sectorFor(board, members, otherwise) }, actorKind(actor)),
					root,
				);
				return { id };
			}),
		updateCell: ({ id, spawner, ...change }, ctx) =>
			changed(ctx, (board, by) => {
				const cells = board.cells.map((cell) => (cell.id === id ? { ...cell, ...change } : cell));
				const now = { ...board, cells };
				return spawner === undefined ? now : ledBy(now, id, spawner, by);
			}),
		dissolveCell: ({ id }, ctx) => changed(ctx, (board) => withoutCells(board, [id])),
		addNote: (args, ctx) =>
			asked(ctx, async (site, actor) => {
				const { id, thing } = await addNote(site, actor, {
					name: args.name,
					text: args.text ?? "",
					sector: args.sector ?? actor.operator?.sector ?? CORE,
					scope: args.scope ?? "grid",
					at: spotOf(args),
				});
				return { id, thing };
			}),
		setScope: ({ id, scope, leave }, ctx) =>
			asked(ctx, async (site, actor) => ({
				others: await setScope(site, actor, { id, scope, leave: leave ?? false }, ctx),
			})),
		pin: ({ scope, x, y, ...args }, ctx) =>
			asked(ctx, async ({ root }) => {
				const id = `pin-${newId()}`;
				const isIt = (pin: Pin) => pin.thing === args.thing && pin.sector === args.sector;
				const { pins } = await edit(
					grid,
					(board) => {
						if (board.pins.some(isIt)) {
							return board;
						}
						const spot = spotOf({ x, y }) ?? freeSpot(board, args.sector, args);
						return { ...board, pins: [...board.pins, { ...args, ...spot, scope: scope ?? "grid", id }] };
					},
					root,
				);
				return { id: sure(pins.find(isIt)).id };
			}),
	}) satisfies Partial<Members>;

/** The sector a new cell goes in: that of who joins it, else `otherwise`. */
function sectorFor(board: Board, members: readonly SessionId[], otherwise: string): string {
	const first = members.map((id) => agentOf(board, id)).find((agent) => agent !== undefined);
	if (members.length > 0 && first === undefined) {
		throw invalid("args", "kurowire: those agents are not on the grid any more");
	}
	const sector = first?.sector ?? otherwise;
	if (sectorOf(board, sector) === undefined) {
		throw invalid("args", "kurowire: that sector is closed");
	}
	return sector;
}
