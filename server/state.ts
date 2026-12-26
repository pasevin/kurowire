// What a grid's page and its agents read of it.

import { callerKeyOf, type JsonValue, type ThingId, type Watchable } from "@earendil-works/pi-roam/v1";
import { Gives } from "@earendil-works/pi-roam/v1/server";
import { deskOf, globalsOf, pinsOf } from "../board/desk.ts";
import type { Board } from "../board.ts";
import { OPEN_SETTINGS, type Task, type Traffic } from "../shapes.ts";
import { GLOBALS_MAX, KurowireStore, TASKS_SHOWN, TRAFFIC_SHOWN } from "../store.ts";
import type { Members, Served } from "./calls.ts";

/** The most letters of a task and of its answer that the page gets: the whole of both is in the transcripts. */
const TASK = { details: 600, result: 1200 };

const shortTask = (task: Task): Task => ({
	...task,
	details: task.details.slice(0, TASK.details),
	result: task.result.slice(0, TASK.result),
});

export function gridState({ thing: grid, workspace, caller, self }: Served) {
	const store = self.get(KurowireStore, {});
	const row = self.liveQuery(store.boards.one, { grid }, { first: 1 });
	const globals = self.liveQuery(store.globals.all, {}, { first: GLOBALS_MAX });
	/** What Pi lets the caller open here, with what each is called: a note's name is its document's. */
	const known = self.get(Gives, { workspace, callerKey: callerKeyOf(caller) }).answers;
	const things = (rows: readonly { readonly thing: ThingId }[]) => rows.map(({ thing }) => thing);
	const of = <T extends JsonValue>(pick: (board: Board) => T, none: T): Watchable<T> =>
		self.derive([row], ([{ rows }]) => (rows[0] === undefined ? none : pick(rows[0].board)));
	return {
		agents: () => of((board) => board.agents, []),
		pins: () =>
			self.derive([row, globals, known], ([{ rows }, { rows: all }, answers]) =>
				rows[0] === undefined ? [] : pinsOf(rows[0].board.pins, things(all), answers),
			),
		globals: () => self.derive([globals, known], ([{ rows }, answers]) => globalsOf(things(rows), answers)),
		cells: () => of((board) => board.cells, []),
		sectors: () => of((board) => board.sectors, []),
		links: () => of((board) => board.links, []),
		daemons: () => of((board) => board.daemons, []),
		settings: () => of((board) => board.settings, OPEN_SETTINGS),
		tasks: () => {
			const rows = self.liveQuery(store.tasks.of, { grid }, { first: TASKS_SHOWN });
			return self.derive([rows], ([{ rows: found }]) => found.map(({ task }) => shortTask(task)));
		},
		traffic: () => {
			const rows = self.liveQuery(store.traffic.of, { grid }, { first: TRAFFIC_SHOWN });
			return self.derive([rows], ([{ rows: found }]): Traffic[] => found.toReversed());
		},
		desk: () =>
			self.derive([row, globals, known], ([{ rows }, { rows: all }, answers]) =>
				rows[0] === undefined || caller.kind !== "agent"
					? null
					: deskOf(rows[0].board, caller.session, things(all), answers),
			),
	} satisfies Partial<Members>;
}
