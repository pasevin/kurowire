// Kurowire's rows on the server: a grid's board, one row each, and every grid's tasks and traffic, which the engine
// reads across grids. A board is written whole over the revision it was read at (`edit`), so two changes at once
// both hold. Nothing here checks a caller: the grid's methods do.

import {
	arr,
	bool,
	type Ctx,
	EpochMs,
	eq,
	evolveTable,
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
	type Static,
	str,
	ThingId,
	union,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { Board, BoardV1, BoardV2, BoardV3, emptyBoard, grown, guarded, settled } from "./board.ts";
import { Task, Traffic } from "./contract.ts";
import { kurowirePlugin } from "./plugin.ts";

/** How much of a grid's past its page shows. */
export const TRAFFIC_SHOWN = 200;
export const TASKS_SHOWN = 200;

const BoardRow = obj({ grid: ThingId, place: WorkspaceId, revision: int(), board: Board });
const TaskRow = obj({ grid: ThingId, delivered: bool(), task: Task });

/** The tables under the name of plugin `by`: this one's, or the one's it was before (`former.ts`). */
export function tablesOf(by: Pick<typeof kurowirePlugin, "table">) {
	/** Boards as they were stored first. A change of anything a board holds is another version, this one left as it is. */
	const BoardsV1 = by.table("boards", {
		version: 1,
		columns: { grid: ThingId, place: WorkspaceId, revision: int(), board: json(BoardV1, { version: 1 }) },
		key: ["grid"],
	});

	/** Version 2: a cell nobody is in has a place. */
	const BoardsV2 = evolveTable(BoardsV1, (t) =>
		t.json(
			"board",
			json(BoardV2, {
				version: 2,
				migrate: (old) => {
					const board = old as unknown as Static<typeof BoardV1>;
					return { ...board, cells: board.cells.map((cell) => ({ ...cell, x: 0, y: 0 })) };
				},
			}),
		),
	);

	/** Version 3: a cell is a card of its own, with what it is for and who made it. */
	const BoardsV3 = evolveTable(BoardsV2, (t) =>
		t.json("board", json(BoardV3, { version: 3, migrate: (old) => grown(old as unknown as Static<typeof BoardV1>) })),
	);

	/** Version 4: a person says whether operators add agents, how many there may be, and whether agents push. */
	const Boards = evolveTable(BoardsV3, (t) =>
		t.json(
			"board",
			json(Board, {
				version: 4,
				// A row is brought here from whichever version it was written in, in one step.
				migrate: (old, from) =>
					guarded(
						from < 3
							? grown(old as unknown as Static<typeof BoardV1>)
							: (old as unknown as Static<typeof BoardV3>),
					),
			}),
		),
	);

	/** `live`: open, or ended with its answer not brought back yet. */
	const Tasks = by.table("tasks", {
		version: 1,
		columns: {
			id: str(),
			grid: ThingId,
			live: bool(),
			at: EpochMs,
			delivered: bool(),
			task: json(Task, { version: 1 }),
		},
		key: ["id"],
		indexes: { by_live: ["live", "at"], by_grid: ["grid", "at"] },
	});

	const Traffics = by.table("traffic", {
		version: 1,
		columns: { id: str(), grid: ThingId, at: EpochMs, traffic: json(Traffic, { version: 1 }) },
		key: ["id"],
		indexes: { by_grid: ["grid", "at"] },
	});
	return { Boards, Tasks, Traffics };
}
const { Boards, Tasks, Traffics } = tablesOf(kurowirePlugin);

/** A task and whether its answer was brought back, and all there is of a grid, as both go to a new one (`former.ts`). */
export const GivenTask = obj({ delivered: bool(), task: Task });
export const WholeGrid = obj({
	place: WorkspaceId,
	revision: int(),
	board: Board,
	tasks: arr(GivenTask),
	traffic: arr(Traffic),
});

export const KurowireStore = kurowirePlugin.local("store", {
	version: 1,
	params: {},
	members: {
		boards: queries(BoardRow, { one: obj({ grid: ThingId }), all: obj({}) }),
		tasks: queries(TaskRow, { live: obj({}), of: obj({ grid: ThingId }) }),
		traffic: queries(Traffic, { of: obj({ grid: ThingId }) }),
		start: method(obj({ grid: ThingId, place: WorkspaceId, at: EpochMs })),
		/** Fills grid `grid`, made for it, with `whole`; one somebody changed since stays as it is. */
		take: method(obj({ grid: ThingId, whole: WholeGrid })),
		read: method(obj({ grid: ThingId }), union([BoardRow, nul()])),
		/** Writes `board` over revision `revision`; `false`: another change came first. */
		write: method(obj({ grid: ThingId, revision: int(), board: Board }), bool()),
		putTasks: method(obj({ grid: ThingId, tasks: arr(Task), delivered: bool() })),
		task: method(obj({ id: str() }), union([TaskRow, nul()])),
		note: method(obj({ grid: ThingId, traffic: Traffic })),
		drop: method(obj({ grid: ThingId })),
	},
});

const taskRow = (grid: ThingId, task: Task, delivered: boolean) => ({
	id: task.id,
	grid,
	live: task.state === "open" || !delivered,
	at: task.at,
	delivered,
	task,
});
const trafficRow = (grid: ThingId, traffic: Traffic) => ({ id: traffic.id, grid, at: traffic.at, traffic });

export function serveStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(KurowireStore, (_params, self) => {
		const boards = self.table(Boards);
		const tasks = self.table(Tasks);
		const traffics = self.table(Traffics);
		return {
			boards: self.queries(
				boards,
				{
					map: ({ grid, place, revision, board }) => ({ grid, place, revision, board }),
					reads: ["grid", "place", "revision", "board"],
				},
				{
					one: ({ grid }: { grid: ThingId }) => query(Boards).where((row) => eq(row.grid, grid)),
					all: (_none: Record<never, never>) => query(Boards).orderBy((row) => row.grid, "asc"),
				},
			),
			tasks: self.queries(
				tasks,
				{
					map: ({ grid, delivered, task }) => ({ grid, delivered, task }),
					reads: ["grid", "delivered", "task"],
				},
				{
					live: (_none: Record<never, never>) =>
						query(Tasks)
							.where((row) => eq(row.live, true))
							.orderBy((row) => row.at, "asc"),
					of: ({ grid }: { grid: ThingId }) =>
						query(Tasks)
							.where((row) => eq(row.grid, grid))
							.orderBy((row) => row.at, "desc"),
				},
			),
			traffic: self.queries(
				traffics,
				{ map: ({ traffic }) => traffic, reads: ["traffic"] },
				{
					of: ({ grid }: { grid: ThingId }) =>
						query(Traffics)
							.where((row) => eq(row.grid, grid))
							.orderBy((row) => row.at, "desc"),
				},
			),
			start: ({ grid, place, at }, ctx) =>
				self.tx(async (tx) => {
					tx.put(boards, { grid, place, revision: 0, board: emptyBoard(at) });
					return null;
				}, ctx),
			take: ({ grid, whole }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(boards, { grid });
					if (row === undefined || row.revision > 0) return null;
					tx.update(boards, { grid }, { revision: whole.revision + 1, board: whole.board });
					for (const { delivered, task } of whole.tasks) tx.put(tasks, taskRow(grid, task, delivered));
					for (const traffic of whole.traffic) tx.put(traffics, trafficRow(grid, traffic));
					return null;
				}, ctx),
			read: ({ grid }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(boards, { grid });
					return row === undefined
						? null
						: { grid: row.grid, place: row.place, revision: row.revision, board: row.board };
				}, ctx),
			write: ({ grid, revision, board }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(boards, { grid });
					if (row === undefined || row.revision !== revision) return false;
					tx.update(boards, { grid }, { revision: revision + 1, board });
					return true;
				}, ctx),
			putTasks: ({ grid, tasks: rows, delivered }, ctx) =>
				self.tx(async (tx) => {
					for (const task of rows) tx.put(tasks, taskRow(grid, task, delivered));
					return null;
				}, ctx),
			task: ({ id }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(tasks, { id });
					return row === undefined ? null : { grid: row.grid, delivered: row.delivered, task: row.task };
				}, ctx),
			note: ({ grid, traffic }, ctx) =>
				self.tx(async (tx) => {
					tx.put(traffics, trafficRow(grid, traffic));
					return null;
				}, ctx),
			drop: ({ grid }, ctx) =>
				self.tx(async (tx) => {
					tx.delete(boards, { grid });
					tx.deleteWhere(tasks, (row) => eq(row.grid, grid));
					tx.deleteWhere(traffics, (row) => eq(row.grid, grid));
					return null;
				}, ctx),
		};
	});
}

/** Grid `grid`'s row now; refused once it is gone. */
export async function boardOf(grid: ThingId, root: Ctx<PiRoamPrincipal>) {
	const row = await (await root.get(KurowireStore, {})).read({ grid }, root);
	if (row === null) throw forbidden("kurowire: this grid is gone");
	return row;
}

/**
 * Changes grid `grid`'s board by `change`, run again over the newer board when another change came first; the board
 * as it stands then. The same board answered writes nothing.
 */
export async function edit(grid: ThingId, change: (board: Board) => Board, root: Ctx<PiRoamPrincipal>): Promise<Board> {
	const store = await root.get(KurowireStore, {});
	for (;;) {
		const { board, revision } = await boardOf(grid, root);
		const next = settled(board, change(board));
		if (next === board || (await store.write({ grid, revision, board: next }, root))) return next;
	}
}
