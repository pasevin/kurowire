// Kurowire's rows on the server: a grid's board, one row each, and every grid's tasks and traffic, which the engine
// reads across grids. A board is written whole over the revision it was read at (`edit`), so two changes at once
// both hold. Nothing here checks a caller: the grid's methods do.

import {
	and,
	arr,
	bool,
	EpochMs,
	eq,
	evolveTable,
	forbidden,
	gte,
	int,
	invalid,
	json,
	method,
	nul,
	obj,
	opt,
	queries,
	query,
	SessionId,
	type Static,
	str,
	ThingId,
	union,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { settled } from "./board/changes.ts";
import { wholeGroups } from "./board/groups.ts";
import {
	BoardV1,
	BoardV2,
	BoardV3,
	BoardV4,
	BoardV5,
	BoardV6,
	groupless,
	grown,
	guarded,
	locked,
	scoped,
	sized,
} from "./board/versions.ts";
import { agentOf, Board, BoardV7, BoardV8, BoardV9, BoardV10, BoardV11, emptyBoard } from "./board.ts";
import { kurowirePlugin } from "./plugin.ts";
import type { PluginHost, Root } from "./root.ts";
import { Task, Traffic } from "./shapes.ts";

/** How much of a grid's past its page shows. */
export const TRAFFIC_SHOWN = 200;
/** Of that, how much is seen on its way: more in one moment nobody could follow. */
export const TRAFFIC_GOING = 30;
export const TASKS_SHOWN = 200;

const BoardRow = obj({ grid: ThingId, place: WorkspaceId, revision: int(), board: Board });
const TaskRow = obj({ grid: ThingId, delivered: bool(), task: Task });
/** Who gave a task to whom and when, without its words. */
const GivenRow = obj({ id: str(), from: SessionId, to: SessionId, at: EpochMs, batch: union([str(), nul()]) });
export type Given = Static<typeof GivenRow>;

/** The versions a stored board may be of, by what came with each. */
const WITH = { cards: 3, limits: 4, scopes: 5, locks: 6, arranged: 7, over: 8, counted: 9, plans: 10, groups: 11 };

/** A board as version 4 had it. A row is brought there from whichever version it was written in, in one step. */
function toV4(old: unknown, from: number): Static<typeof BoardV4> {
	if (from === WITH.limits) {
		return old as Static<typeof BoardV4>;
	}
	return guarded(from < WITH.cards ? grown(old as Static<typeof BoardV1>) : (old as Static<typeof BoardV3>));
}
const toV5 = (old: unknown, from: number): Static<typeof BoardV5> =>
	from === WITH.scopes ? (old as Static<typeof BoardV5>) : scoped(toV4(old, from));
const toV6 = (old: unknown, from: number): Static<typeof BoardV6> =>
	from === WITH.locks ? (old as Static<typeof BoardV6>) : locked(toV5(old, from));
const toV7 = (old: unknown, from: number): Static<typeof BoardV7> =>
	from === WITH.arranged ? (old as Static<typeof BoardV7>) : sized(toV6(old, from));

const toV8 = (old: unknown, from: number): Static<typeof BoardV8> =>
	from === WITH.over ? (old as Static<typeof BoardV8>) : toV7(old, from);

const toV9 = (old: unknown, from: number): Static<typeof BoardV9> =>
	from === WITH.counted ? (old as Static<typeof BoardV9>) : toV8(old, from);
const toV10 = (old: unknown, from: number): Static<typeof BoardV10> =>
	from === WITH.plans ? (old as Static<typeof BoardV10>) : toV9(old, from);
const toV11 = (old: unknown, from: number): Static<typeof BoardV11> =>
	from === WITH.groups ? (old as Static<typeof BoardV11>) : groupless(toV10(old, from));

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
	const BoardsV4 = evolveTable(BoardsV3, (t) =>
		t.json("board", json(BoardV4, { version: 4, migrate: (old, from) => toV4(old, from) })),
	);

	/** Version 5: a note says who sees it. */
	const BoardsV5 = evolveTable(BoardsV4, (t) =>
		t.json("board", json(BoardV5, { version: 5, migrate: (old, from) => toV5(old, from) })),
	);

	/** Version 6: a person says whether agents may change a global note. */
	const BoardsV6 = evolveTable(BoardsV5, (t) =>
		t.json("board", json(BoardV6, { version: 6, migrate: (old, from) => toV6(old, from) })),
	);

	/** Version 7: a note nobody sized grows with its text, and what an operator arranged can be taken back. */
	const BoardsV7 = evolveTable(BoardsV6, (t) =>
		t.json("board", json(BoardV7, { version: 7, migrate: (old, from) => toV7(old, from) })),
	);

	/** Version 8: a sector's report can be over. None that was stored before says so. */
	const BoardsV8 = evolveTable(BoardsV7, (t) =>
		t.json("board", json(BoardV8, { version: 8, migrate: (old, from) => toV8(old, from) })),
	);

	/** Version 9: the steps of a sector's work can be counted. None that was stored before are. */
	const BoardsV9 = evolveTable(BoardsV8, (t) =>
		t.json("board", json(BoardV9, { version: 9, migrate: (old, from) => toV8(old, from) })),
	);

	/** Version 10: an agent can say its plan. None that was stored before did. */
	const BoardsV10 = evolveTable(BoardsV9, (t) =>
		t.json("board", json(BoardV10, { version: 10, migrate: (old, from) => toV9(old, from) })),
	);

	/** Version 11: notes can be grouped on one card, and tinted. None that was stored before is. */
	const BoardsV11 = evolveTable(BoardsV10, (t) =>
		t.json("board", json(BoardV11, { version: 11, migrate: (old, from) => groupless(toV10(old, from)) })),
	);

	/** Version 12: a daemon can look first. None that was stored before does. */
	const Boards = evolveTable(BoardsV11, (t) =>
		t.json("board", json(Board, { version: 12, migrate: (old, from) => toV11(old, from) })),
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

/**
 * The notes the agents of every grid see, by their documents. What each is called, and whether it is still there for
 * somebody, Pi says (`Gives`): a row of a document that was deleted says nothing to anyone.
 */
const Globals = kurowirePlugin.table("globals", {
	version: 1,
	columns: { thing: ThingId, at: EpochMs },
	key: ["thing"],
	indexes: { by_at: ["at"] },
});
const GlobalRow = obj({ thing: ThingId });

/** Which grids show document `thing` in a note that grows with it: asked each time an agent anywhere has written in one. */
const Growing = kurowirePlugin.table("growing", {
	version: 1,
	columns: { thing: ThingId, grid: ThingId },
	key: ["thing", "grid"],
	indexes: { by_grid: ["grid"] },
});
const GrowingRow = obj({ grid: ThingId });
const isGrowing = ({ pins }: Board, thing: ThingId) => pins.some((pin) => pin.thing === thing && pin.grows);
/** Says of each document whether it grows on `now`, where that is another than on `before`. */
function followGrowing(before: Board, now: Board, say: (thing: ThingId, grows: boolean) => void): void {
	for (const thing of new Set([...before.pins, ...now.pins].map((pin) => pin.thing))) {
		const grows = isGrowing(now, thing);
		if (grows !== isGrowing(before, thing)) {
			say(thing, grows);
		}
	}
}
const globalsAll = (_none: Record<never, never>) => query(Globals).orderBy((row) => row.at, "asc");
const growingOf = ({ thing }: { thing: ThingId }) => query(Growing).where((row) => eq(row.thing, thing));
/** How many of them there may be: each is a line in what every agent is told. */
export const GLOBALS_MAX = 100;

/** A session that is on a grid, and which. */
const OnGrid = obj({ session: SessionId, grid: ThingId });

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
		globals: queries(GlobalRow, { all: obj({}) }),
		growing: queries(GrowingRow, { of: obj({ thing: ThingId }) }),
		tasks: queries(TaskRow, { live: obj({}), of: obj({ grid: ThingId }) }),
		given: queries(GivenRow, { since: obj({ grid: ThingId, at: EpochMs }) }),
		traffic: queries(Traffic, { of: obj({ grid: ThingId }) }),
		start: method(obj({ grid: ThingId, place: WorkspaceId, at: EpochMs })),
		/** Fills grid `grid`, made for it, with `whole`; one somebody changed since stays as it is. */
		take: method(obj({ grid: ThingId, whole: WholeGrid })),
		read: method(obj({ grid: ThingId }), union([BoardRow, nul()])),
		/**
		 * Writes `board` over revision `revision`; not `written`: another change came first, or somebody new on it is on
		 * another grid already (`elsewhere`). That is looked at here, where one write follows the other: of two that put a
		 * session on two grids at once, one is refused.
		 */
		write: method(
			obj({ grid: ThingId, revision: int(), board: Board }),
			obj({ written: bool(), elsewhere: arr(OnGrid) }),
		),
		/** Which of `sessions` are on a grid, but for grid `but`. */
		whereAre: method(obj({ sessions: arr(SessionId), but: opt(ThingId) }), arr(OnGrid)),
		putTasks: method(obj({ grid: ThingId, tasks: arr(Task), delivered: bool() })),
		/** Writes `task`, which ended, unless it did already: of two who end one at once, one does. Whether it was written. */
		endTask: method(obj({ task: Task }), bool()),
		task: method(obj({ id: str() }), union([TaskRow, nul()])),
		/** The tasks session `session` was given or gave, whichever grid it was on. */
		tasksOf: method(obj({ session: SessionId }), arr(GivenRow)),
		note: method(obj({ grid: ThingId, traffic: Traffic })),
		/** Whether the document `thing` is a global note. */
		isGlobal: method(obj({ thing: ThingId }), bool()),
		setGlobal: method(obj({ thing: ThingId, global: bool(), at: EpochMs })),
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

const TASKS_BY = {
	live: (_none: Record<never, never>) =>
		query(Tasks)
			.where((row) => eq(row.live, true))
			.orderBy((row) => row.at, "asc"),
	of: ({ grid }: { grid: ThingId }) =>
		query(Tasks)
			.where((row) => eq(row.grid, grid))
			.orderBy((row) => row.at, "desc"),
};
const GIVEN_BY = {
	since: ({ grid, at }: { grid: ThingId; at: EpochMs }) =>
		query(Tasks)
			.where((row) => and(eq(row.grid, grid), gte(row.at, at)))
			.orderBy((row) => row.at, "asc"),
};

const TRAFFIC_BY = {
	of: ({ grid }: { grid: ThingId }) =>
		query(Traffics)
			.where((row) => eq(row.grid, grid))
			.orderBy((row) => row.at, "desc"),
};

const EVERY = query(Boards).orderBy((row) => row.grid, "asc");
/** Which of `sessions` are on a grid but `but`, of all in `rows`. */
async function whereIn(
	rows: AsyncIterable<Pick<Static<typeof BoardRow>, "grid" | "board">>,
	sessions: readonly SessionId[],
	but?: ThingId,
) {
	const found: Static<typeof OnGrid>[] = [];
	for await (const { grid, board } of rows) {
		const here = grid === but ? [] : sessions.filter((session) => agentOf(board, session) !== undefined);
		found.push(...here.map((session) => ({ session, grid })));
	}
	return found;
}

const boardRow = ({ grid, place, revision, board }: Static<typeof BoardRow>) => ({ grid, place, revision, board });

/** Those of `rows` that session `session` was given or gave. */
async function tasksIn(rows: AsyncIterable<{ readonly task: Task }>, session: SessionId): Promise<Given[]> {
	const found: Given[] = [];
	for await (const { task } of rows) {
		const { id, from, to, at, batch } = task;
		if (from === session || to === session) {
			found.push({ id, from, to, at, batch });
		}
	}
	return found;
}

export function serveStore(host: PluginHost): void {
	host.serve(KurowireStore, (_params, self) => {
		const boards = self.table(Boards);
		const tasks = self.table(Tasks);
		const traffics = self.table(Traffics);
		const globals = self.table(Globals);
		const growing = self.table(Growing);
		return {
			growing: self.queries(growing, { map: ({ grid }) => ({ grid }), reads: ["grid"] }, { of: growingOf }),
			globals: self.queries(globals, { map: ({ thing }) => ({ thing }), reads: ["thing"] }, { all: globalsAll }),
			boards: self.queries(
				boards,
				{
					map: boardRow,
					reads: ["grid", "place", "revision", "board"],
				},
				{
					one: ({ grid }: { grid: ThingId }) => query(Boards).where((row) => eq(row.grid, grid)),
					all: (_none: Record<never, never>) => EVERY,
				},
			),
			tasks: self.queries(
				tasks,
				{
					map: ({ grid, delivered, task }) => ({ grid, delivered, task }),
					reads: ["grid", "delivered", "task"],
				},
				TASKS_BY,
			),
			given: self.queries(
				tasks,
				{
					map: ({ task: { id, from, to, at, batch } }) => ({ id, from, to, at, batch }),
					reads: ["task"],
				},
				GIVEN_BY,
			),
			traffic: self.queries(traffics, { map: ({ traffic }) => traffic, reads: ["traffic"] }, TRAFFIC_BY),
			start: ({ grid, place, at }, ctx) =>
				self.tx(async (tx) => {
					tx.put(boards, { grid, place, revision: 0, board: emptyBoard(at) });
					return null;
				}, ctx),
			take: ({ grid, whole: all }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(boards, { grid });
					if (row === undefined || row.revision > 0) {
						return null;
					}
					tx.update(boards, { grid }, { revision: all.revision + 1, board: all.board });
					for (const { delivered, task } of all.tasks) {
						tx.put(tasks, taskRow(grid, task, delivered));
					}
					for (const traffic of all.traffic) {
						tx.put(traffics, trafficRow(grid, traffic));
					}
					return null;
				}, ctx),
			read: ({ grid }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(boards, { grid });
					return row === undefined ? null : boardRow(row);
				}, ctx),
			write: ({ grid, revision, board }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(boards, { grid });
					if (row === undefined || row.revision !== revision) {
						return { written: false, elsewhere: [] };
					}
					const came = board.agents.filter(({ id }) => agentOf(row.board, id) === undefined);
					const ids = came.map(({ id }) => id);
					const elsewhere = ids.length === 0 ? [] : await whereIn(tx.rows(boards, EVERY), ids, grid);
					if (elsewhere.length > 0) {
						return { written: false, elsewhere };
					}
					tx.update(boards, { grid }, { revision: revision + 1, board });
					followGrowing(row.board, board, (thing, grows) =>
						grows ? tx.put(growing, { thing, grid }) : tx.delete(growing, { thing, grid }),
					);
					return { written: true, elsewhere };
				}, ctx),
			whereAre: ({ sessions, but }, ctx) => self.tx((tx) => whereIn(tx.rows(boards, EVERY), sessions, but), ctx),
			putTasks: ({ grid, tasks: rows, delivered }, ctx) =>
				self.tx(async (tx) => {
					// Of a grid that is deleted by now nobody would ever end them.
					const isThere = (await tx.get(boards, { grid })) !== undefined;
					for (const task of isThere ? rows : []) {
						tx.put(tasks, taskRow(grid, task, delivered));
					}
					return null;
				}, ctx),
			endTask: ({ task }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(tasks, { id: task.id });
					if (row?.task.state !== "open") {
						return false;
					}
					tx.put(tasks, taskRow(row.grid, task, false));
					return true;
				}, ctx),
			tasksOf: ({ session }, ctx) => self.tx((tx) => tasksIn(tx.rows(tasks, query(Tasks)), session), ctx),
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
			isGlobal: ({ thing }, ctx) => self.tx(async (tx) => (await tx.get(globals, { thing })) !== undefined, ctx),
			setGlobal: ({ thing, global, at }, ctx) =>
				self.tx(async (tx) => {
					if (global) {
						tx.put(globals, { thing, at });
					} else {
						tx.delete(globals, { thing });
					}
					return null;
				}, ctx),
			drop: ({ grid }, ctx) =>
				self.tx(async (tx) => {
					tx.delete(boards, { grid });
					tx.deleteWhere(tasks, (row) => eq(row.grid, grid));
					tx.deleteWhere(traffics, (row) => eq(row.grid, grid));
					tx.deleteWhere(growing, (row) => eq(row.grid, grid));
					return null;
				}, ctx),
		};
	});
}

/** Everything a named query answers: `page` reads one page of it, from `at` on. */
export async function whole<T>(
	page: (at: { readonly after?: string }) => Promise<{ readonly items: readonly T[]; readonly next?: string }>,
): Promise<T[]> {
	const all: T[] = [];
	let after: string | undefined;
	do {
		// biome-ignore lint/performance/noAwaitInLoops: where a page starts is known from the one before it.
		const { items, next } = await page(after === undefined ? {} : { after });
		all.push(...items);
		after = next;
	} while (after !== undefined);
	return all;
}

/** How many boards are read at a time: each is a whole grid. */
const BOARDS = 100;

/** Every grid of this Pi. */
export async function everyBoard(root: Root) {
	const { boards } = await root.get(KurowireStore, {});
	return whole((at) => boards.all.page({}, BOARDS, root, at));
}

/** Grid `grid`'s row now; refused once it is gone. */
export async function boardOf(grid: ThingId, root: Root) {
	const row = await (await root.get(KurowireStore, {})).read({ grid }, root);
	if (row === null) {
		throw forbidden("kurowire: this grid is gone");
	}
	return row;
}

/**
 * Changes grid `grid`'s board by `change`, run again over the newer board when another change came first; the board
 * as it stands then. The same board answered writes nothing.
 */
export async function edit(grid: ThingId, change: (board: Board) => Board, root: Root): Promise<Board> {
	const store = await root.get(KurowireStore, {});
	while (true) {
		// biome-ignore lint/performance/noAwaitInLoops: the first time does nearly always.
		const { board, revision } = await boardOf(grid, root);
		const next = wholeGroups(settled(board, change(board)));
		if (next === board) {
			return next;
		}
		const { written, elsewhere } = await store.write({ grid, revision, board: next }, root);
		if (written) {
			return next;
		}
		if (elsewhere[0] !== undefined) {
			throw invalid("args", `kurowire: ${agentOf(next, elsewhere[0].session)?.name} is on another grid already`);
		}
	}
}

/** The most open tasks of all grids that are read at once. */
const OPEN_MAX = 1000;

/** Task `id` of grid `grid`, whole. */
export async function taskOn(grid: ThingId, id: string, root: Root): Promise<Task> {
	const found = await (await root.get(KurowireStore, {})).task({ id }, root);
	if (found?.grid !== grid) {
		throw invalid("args", `kurowire: there is no task ${id} on this grid`);
	}
	return found.task;
}

/** The tasks of every grid that are open, or over with their answer still on its way back. */
export async function liveTasks(root: Root): Promise<Task[]> {
	const { items } = await (await root.get(KurowireStore, {})).tasks.live.page({}, OPEN_MAX, root);
	return items.map(({ task }) => task);
}
export const openTasks = async (root: Root): Promise<Task[]> =>
	(await liveTasks(root)).filter(({ state }) => state === "open");
