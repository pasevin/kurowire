// Relay's rows on the server: a canvas's board, one row each, and every canvas's handoffs and traffic, which the engine
// reads across canvases. A board is written whole over the revision it was read at (`edit`), so two changes at once
// both hold. Nothing here checks a caller: the canvas's methods do.

import {
	arr,
	bool,
	type Ctx,
	EpochMs,
	eq,
	type FacetHost,
	forbidden,
	int,
	json,
	method,
	nul,
	obj,
	type PiRoamPrincipal,
	queries,
	query,
	str,
	ThingId,
	union,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { Board, emptyBoard } from "./board.ts";
import { Handoff, Traffic } from "./contract.ts";
import { relayPlugin } from "./plugin.ts";

/** How much of a canvas's past its page shows. */
export const TRAFFIC_SHOWN = 200;
export const HANDOFFS_SHOWN = 200;

const BoardRow = obj({ canvas: ThingId, place: WorkspaceId, revision: int(), board: Board });
const HandoffRow = obj({ canvas: ThingId, delivered: bool(), handoff: Handoff });

const Boards = relayPlugin.table("boards", {
	version: 1,
	columns: { canvas: ThingId, place: WorkspaceId, revision: int(), board: json(Board, { version: 1 }) },
	key: ["canvas"],
});

/** `live`: open, or ended with its answer not brought back yet. */
const Handoffs = relayPlugin.table("handoffs", {
	version: 1,
	columns: {
		id: str(),
		canvas: ThingId,
		live: bool(),
		at: EpochMs,
		delivered: bool(),
		handoff: json(Handoff, { version: 1 }),
	},
	key: ["id"],
	indexes: { by_live: ["live", "at"], by_canvas: ["canvas", "at"] },
});

const Traffics = relayPlugin.table("traffic", {
	version: 1,
	columns: { id: str(), canvas: ThingId, at: EpochMs, traffic: json(Traffic, { version: 1 }) },
	key: ["id"],
	indexes: { by_canvas: ["canvas", "at"] },
});

export const RelayStore = relayPlugin.local("store", {
	version: 1,
	params: {},
	members: {
		boards: queries(BoardRow, { one: obj({ canvas: ThingId }), all: obj({}) }),
		handoffs: queries(HandoffRow, { live: obj({}), of: obj({ canvas: ThingId }) }),
		traffic: queries(Traffic, { of: obj({ canvas: ThingId }) }),
		start: method(obj({ canvas: ThingId, place: WorkspaceId, at: EpochMs })),
		read: method(obj({ canvas: ThingId }), union([BoardRow, nul()])),
		/** Writes `board` over revision `revision`; `false`: another change came first. */
		write: method(obj({ canvas: ThingId, revision: int(), board: Board }), bool()),
		putHandoffs: method(obj({ canvas: ThingId, handoffs: arr(Handoff), delivered: bool() })),
		handoff: method(obj({ id: str() }), union([HandoffRow, nul()])),
		note: method(obj({ canvas: ThingId, traffic: Traffic })),
		drop: method(obj({ canvas: ThingId })),
	},
});

export function serveStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(RelayStore, (_params, self) => {
		const boards = self.table(Boards);
		const handoffs = self.table(Handoffs);
		const traffics = self.table(Traffics);
		return {
			boards: self.queries(
				boards,
				{
					map: ({ canvas, place, revision, board }) => ({ canvas, place, revision, board }),
					reads: ["canvas", "place", "revision", "board"],
				},
				{
					one: ({ canvas }: { canvas: ThingId }) => query(Boards).where((row) => eq(row.canvas, canvas)),
					all: (_none: Record<never, never>) => query(Boards).orderBy((row) => row.canvas, "asc"),
				},
			),
			handoffs: self.queries(
				handoffs,
				{
					map: ({ canvas, delivered, handoff }) => ({ canvas, delivered, handoff }),
					reads: ["canvas", "delivered", "handoff"],
				},
				{
					live: (_none: Record<never, never>) =>
						query(Handoffs)
							.where((row) => eq(row.live, true))
							.orderBy((row) => row.at, "asc"),
					of: ({ canvas }: { canvas: ThingId }) =>
						query(Handoffs)
							.where((row) => eq(row.canvas, canvas))
							.orderBy((row) => row.at, "desc"),
				},
			),
			traffic: self.queries(
				traffics,
				{ map: ({ traffic }) => traffic, reads: ["traffic"] },
				{
					of: ({ canvas }: { canvas: ThingId }) =>
						query(Traffics)
							.where((row) => eq(row.canvas, canvas))
							.orderBy((row) => row.at, "desc"),
				},
			),
			start: ({ canvas, place, at }, ctx) =>
				self.tx(async (tx) => {
					tx.put(boards, { canvas, place, revision: 0, board: emptyBoard(at) });
					return null;
				}, ctx),
			read: ({ canvas }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(boards, { canvas });
					return row === undefined
						? null
						: { canvas: row.canvas, place: row.place, revision: row.revision, board: row.board };
				}, ctx),
			write: ({ canvas, revision, board }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(boards, { canvas });
					if (row === undefined || row.revision !== revision) return false;
					tx.update(boards, { canvas }, { revision: revision + 1, board });
					return true;
				}, ctx),
			putHandoffs: ({ canvas, handoffs: rows, delivered }, ctx) =>
				self.tx(async (tx) => {
					for (const handoff of rows)
						tx.put(handoffs, {
							id: handoff.id,
							canvas,
							live: handoff.state === "open" || !delivered,
							at: handoff.at,
							delivered,
							handoff,
						});
					return null;
				}, ctx),
			handoff: ({ id }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(handoffs, { id });
					return row === undefined
						? null
						: { canvas: row.canvas, delivered: row.delivered, handoff: row.handoff };
				}, ctx),
			note: ({ canvas, traffic }, ctx) =>
				self.tx(async (tx) => {
					tx.put(traffics, { id: traffic.id, canvas, at: traffic.at, traffic });
					return null;
				}, ctx),
			drop: ({ canvas }, ctx) =>
				self.tx(async (tx) => {
					tx.delete(boards, { canvas });
					tx.deleteWhere(handoffs, (row) => eq(row.canvas, canvas));
					tx.deleteWhere(traffics, (row) => eq(row.canvas, canvas));
					return null;
				}, ctx),
		};
	});
}

/** Canvas `canvas`'s row now; refused once it is gone. */
export async function boardOf(canvas: ThingId, root: Ctx<PiRoamPrincipal>) {
	const row = await (await root.get(RelayStore, {})).read({ canvas }, root);
	if (row === null) throw forbidden("relay: this canvas is gone");
	return row;
}

/**
 * Changes canvas `canvas`'s board by `change`, run again over the newer board when another change came first; the board
 * as it stands then. The same board answered writes nothing.
 */
export async function edit(
	canvas: ThingId,
	change: (board: Board) => Board,
	root: Ctx<PiRoamPrincipal>,
): Promise<Board> {
	const store = await root.get(RelayStore, {});
	for (;;) {
		const { board, revision } = await boardOf(canvas, root);
		const next = change(board);
		if (next === board || (await store.write({ canvas, revision, board: next }, root))) return next;
	}
}
