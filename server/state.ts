// What a grid's page and its agents read of it.

import { callerKeyOf, type JsonValue, type ThingId, type Watchable } from "@earendil-works/pi-roam/v1";
import { Gives } from "@earendil-works/pi-roam/v1/server";
import { deskOf, globalsOf, pinsOf } from "../board/desk.ts";
import type { Board } from "../board.ts";
import { DELETED_SHOWN, DeletedNotes } from "../deleted-notes.ts";
import { GuestStore } from "../guests.ts";
import { OwnWordsStore } from "../own-words.ts";
import type { Asked } from "../questions/kept.ts";
import { ASKED_MAX, AskedStore } from "../questions/store.ts";
import { counting } from "../roles/here.ts";
import { RUNS_SHOWN, RunStore } from "../runs/store.ts";
import type { DeletedNote } from "../seen.ts";
import { type Daemon, type Desk, OPEN_SETTINGS, type Task, type TaskLine, type Traffic } from "../shapes.ts";
import { GLOBALS_MAX, KurowireStore, TASKS_SHOWN, TRAFFIC_GOING, TRAFFIC_SHOWN, taskOn } from "../store.ts";
import type { Calls, Members, Served } from "./calls.ts";
import { Eyes } from "./eyes.ts";
import { rolesLive } from "./roles.ts";

/** The most agents whose former folder the page is told. */
const HOMES_MAX = 1000;

const lines = new WeakMap<Task, TaskLine>();
/** `task` without its words: the same object each time, so that what didn't change isn't compared. */
function lineOf(task: Task): TaskLine {
	const known = lines.get(task);
	if (known !== undefined) {
		return known;
	}
	const { details: _details, result: _result, ...line } = task;
	lines.set(task, line);
	return line;
}

/** A daemon as everybody here may see it: what its command said is its agent's to read. */
const shownOf = (daemon: Daemon): Daemon => ({
	...daemon,
	...(daemon.look === undefined ? {} : { look: { ...daemon.look, heard: "" } }),
	...(daemon.unsaid === undefined ? {} : { unsaid: { ...daemon.unsaid, text: "" } }),
});

/** What of what an agent asked is open, as it is told. */
const openOf = (asked: readonly Asked[]): Desk["asks"] =>
	asked.flatMap(({ about, all, left }) => (left.length === 0 ? [] : [{ about, all, left: left.length }]));

export function gridState({ thing: grid, workspace, caller, self }: Served) {
	const store = self.get(KurowireStore, {});
	const row = self.liveQuery(store.boards.one, { grid }, { first: 1 });
	const globals = self.liveQuery(store.globals.all, {}, { first: GLOBALS_MAX });
	const texts = self.liveQuery(self.get(OwnWordsStore, {}).texts.of, { grid }, { first: 1 });
	/** What Pi lets the caller open here, with what each is called: a note's name is its document's. */
	const known = self.get(Gives, { workspace, callerKey: callerKeyOf(caller) }).answers;
	const things = (rows: readonly { readonly thing: ThingId }[]) => rows.map(({ thing }) => thing);
	const of = <T extends JsonValue>(pick: (board: Board) => T, none: T): Watchable<T> =>
		self.derive([row], ([{ rows }]) => (rows[0] === undefined ? none : pick(rows[0].board)));
	/** The last `first` that went between the agents, the oldest of them first. */
	const went = (first: number): Watchable<Traffic[]> => {
		const rows = self.liveQuery(store.traffic.of, { grid }, { first });
		return self.derive([rows], ([{ rows: found }]) => found.toReversed());
	};
	return {
		agents: () => of((board) => board.agents, []),
		pins: () =>
			self.derive([row, globals, known], ([{ rows }, { rows: all }, answers]) =>
				rows[0] === undefined ? [] : pinsOf(rows[0].board.pins, things(all), answers),
			),
		groups: () => of((board) => board.groups, []),
		globals: () => self.derive([globals, known], ([{ rows }, answers]) => globalsOf(things(rows), answers)),
		cells: () => of((board) => board.cells, []),
		sectors: () => of((board) => board.sectors, []),
		links: () => of((board) => board.links, []),
		daemons: () => of((board) => board.daemons.map(shownOf), []),
		arranged: () => of((board) => board.arranged, []),
		asked: () => self.get(Eyes, { grid }).asked,
		ownWords: () => self.derive([texts], ([{ rows }]) => rows[0]?.text ?? ""),
		settings: () => of((board) => board.settings, OPEN_SETTINGS),
		tasks: () => {
			const rows = self.liveQuery(store.tasks.of, { grid }, { first: TASKS_SHOWN });
			return self.derive([rows], ([{ rows: found }]) => found.map(({ task }) => lineOf(task)));
		},
		traffic: () => went(TRAFFIC_GOING),
		past: () => went(TRAFFIC_SHOWN),
		runs: () => {
			const rows = self.liveQuery(self.get(RunStore, {}).runs.of, { grid }, { first: RUNS_SHOWN });
			return self.derive([rows], ([{ rows: found }]) => found.map(({ kept }) => kept.run));
		},
		questions: () => {
			const rows = self.liveQuery(self.get(AskedStore, {}).asked.on, { grid, live: true }, { first: ASKED_MAX });
			return self.derive([rows], ([{ rows: found }]) =>
				found.flatMap(({ id, session, at, about, left, waits, closed }) =>
					left.length === 0 && closed?.seen !== false
						? []
						: [{ id, session, at, about, waits: waits && closed === null, closed: closed !== null }],
				),
			);
		},
		deletedNotes: () => {
			const rows = self.liveQuery(self.get(DeletedNotes, {}).notes.of, { grid }, { first: DELETED_SHOWN });
			return self.derive([rows], ([{ rows: found }]): DeletedNote[] => [...found]);
		},
		homes: () => {
			const rows = self.liveQuery(self.get(GuestStore, {}).guests.on, { grid }, { first: HOMES_MAX });
			return self.derive([rows], ([{ rows: found }]) =>
				found.flatMap(({ session, stay: { home } }) =>
					home === null ? [] : [{ id: session, folder: home.folder as string }],
				),
			);
		},
		desk: () => {
			// Asked from its session, which is right in the project.
			const roles = self.derive([rolesLive({ self, caller, workspace })], ([{ roles: there }]) =>
				counting(there).map(({ name, at }) => ({ name, at })),
			);
			const asked =
				caller.kind === "agent"
					? self.liveQuery(
							self.get(AskedStore, {}).asked.of,
							{ session: caller.session, live: true },
							{ first: ASKED_MAX },
						)
					: undefined;
			const open =
				asked === undefined ? self.derive([row], () => []) : self.derive([asked], ([{ rows }]) => openOf(rows));
			return self.derive(
				[row, globals, known, roles, texts, open],
				([{ rows }, { rows: all }, answers, named, { rows: said }, asks]) => {
					if (rows[0] === undefined || caller.kind !== "agent") {
						return null;
					}
					const desk = deskOf(rows[0].board, caller.session, things(all), answers);
					return (
						desk && {
							...desk,
							roles: desk.me.operator === true ? named : [],
							ownWords: said[0]?.text ?? "",
							asks,
						}
					);
				},
			);
		},
	} satisfies Partial<Members>;
}

/** What of it is read only as somebody looks at that. */
export const readCalls = ({ grid, onGrid }: Calls) =>
	({
		readTask: ({ id }, ctx) =>
			onGrid(ctx, async ({ root }) => {
				const { details, result } = await taskOn(grid, id, root);
				return { details, result };
			}),
	}) satisfies Partial<Members>;
