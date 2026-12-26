// What the plugin was called before 0.11, `ghost.kurowire`, and what was made under that name: grids with their tasks and
// messages, and saved roles and protocols. Pi keeps a thing under its kind's name, so a grid doesn't follow its plugin to
// another one. Each is made anew under this name with all that was on it, and then the former one goes. The agents, their
// sessions, the notes and the sectors stay where they are: a grid only names them.
//
// A grid's new id comes from its former one, so a move that was cut short goes on at the next start.
import {
	admin,
	arr,
	contribute,
	eq,
	int,
	method,
	nul,
	obj,
	plugin,
	queries,
	query,
	reportError,
	sleep,
	ThingId,
	ThingsList,
	union,
	until,
	WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { makeThing, OneThing, ServerRuntime, Things, thingServer } from "@earendil-works/pi-roam/v1/server";
import { runAsServer } from "./as-server.ts";
import { Board } from "./board.ts";
import { GridKind, LibraryKind } from "./contract.ts";
import { inTurn } from "./lists.ts";
import { messages } from "./messages.ts";
import { kurowirePlugin } from "./plugin.ts";
import type { PluginHost, Root } from "./root.ts";
import { Protocol, Role, Traffic } from "./shapes.ts";
import { GivenTask, KurowireStore, tablesOf, whole } from "./store.ts";
import { sure } from "./sure.ts";
import { MINUTE } from "./time.ts";

const former = plugin("ghost.kurowire");
/** Whom its own words are from in the conversations of that time: answers it brought back, daemons. */
export const FORMER_NAME = former.name;

const { Boards, Tasks, Traffics } = tablesOf(former);
const Given = obj({ grid: ThingId });

const FormerStore = former.local("store", {
	version: 1,
	params: {},
	members: {
		grids: queries(Given, { all: obj({}) }),
		tasks: queries(GivenTask, { of: Given }),
		traffic: queries(Traffic, { of: Given }),
		board: method(Given, union([obj({ place: WorkspaceId, revision: int(), board: Board }), nul()])),
		drop: method(Given),
	},
});

/**
 * The former kinds, there only so that the server can read what is in their things: nobody makes one, and none has a
 * page. Pi deletes a grid, but never the one library a kind starts with. That one stays, empty, where only an owner finds
 * it: in the settings of Pi itself.
 */
const OWNERS = { for: "people", atLeast: admin } as const;
const EMPTIED = "Kurowire library, before 0.11 (empty)";
const FormerGrid = former.thing("grid", {
	version: 1,
	state: {},
	methods: {},
	ticks: { read: { label: messages.message("tickRead"), gives: [], ...OWNERS } },
});
const Saved = obj({ roles: arr(Role), protocols: arr(Protocol) });
const FormerLibrary = former.thing("library", {
	version: 1,
	state: { saved: Saved },
	methods: { clear: method(obj({})) },
	ticks: { edit: { label: messages.message("tickLibraryEdit"), gives: ["saved", "clear"], ...OWNERS } },
});
const FormerSaved = former.thingValue(FormerLibrary, "saved", {
	version: 4,
	schema: Saved,
	empty: { roles: [], protocols: [] },
	migrate: (old) => old as { roles: Role[]; protocols: Protocol[] },
});

/** How soon it looks again while something is left, such as a grid in an archived project. */
const AGAIN_MS = MINUTE;
/** How much of a former grid is read at a time. */
const PAGE = 500;

export function serveFormer(host: PluginHost): void {
	host.serve(FormerStore, (_params, self) => {
		const boards = self.table(Boards);
		const tasks = self.table(Tasks);
		const traffics = self.table(Traffics);
		return {
			grids: self.queries(
				boards,
				{ map: ({ grid }) => ({ grid }), reads: ["grid"] },
				{ all: (_none: Record<never, never>) => query(Boards).orderBy((row) => row.grid, "asc") },
			),
			tasks: self.queries(
				tasks,
				{ map: ({ delivered, task }) => ({ delivered, task }), reads: ["delivered", "task"] },
				{
					of: ({ grid }: { grid: ThingId }) =>
						query(Tasks)
							.where((row) => eq(row.grid, grid))
							.orderBy((row) => row.at, "asc"),
				},
			),
			traffic: self.queries(
				traffics,
				{ map: ({ traffic }) => traffic, reads: ["traffic"] },
				{
					of: ({ grid }: { grid: ThingId }) =>
						query(Traffics)
							.where((row) => eq(row.grid, grid))
							.orderBy((row) => row.at, "asc"),
				},
			),
			board: ({ grid }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(boards, { grid });
					return row === undefined ? null : { place: row.place, revision: row.revision, board: row.board };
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
	thingServer(host, FormerGrid, {
		deleted: async (thing, ctx) => {
			await (await ctx.get(FormerStore, {})).drop({ grid: thing }, ctx);
		},
		implement: () => ({}),
	});
	thingServer(host, FormerLibrary, {
		values: [FormerSaved],
		implement: ({ thing, self }) => {
			const saved = FormerSaved.at(self, thing);
			return {
				saved: () => saved.value,
				clear: (_none, ctx) => saved.update(() => ({ roles: [], protocols: [] }), ctx),
			};
		},
	});
	contribute(host, kurowirePlugin.id("former"), (self) => {
		const runtime = self.registry(ServerRuntime);
		self.onLive(async (ctx) => {
			const stopped = () => ctx.abortSignal?.aborted === true;
			try {
				while (true) {
					// biome-ignore lint/performance/noAwaitInLoops: it tries again until nothing is left.
					const left = await runAsServer(runtime.value.host, bringOver, ctx).catch((error) => {
						if (!stopped()) {
							reportError("kurowire: bringing grids over from ghost.kurowire", error, ctx);
						}
						return 1;
					});
					if (left === 0) {
						return;
					}
					await sleep(AGAIN_MS, ctx);
				}
			} catch (error) {
				if (!stopped()) {
					throw error;
				}
			}
		});
	});
}

/** Brings over what it can; how much is left. */
async function bringOver(root: Root): Promise<number> {
	const things = await root.get(Things, {});
	const from = await root.get(FormerStore, {});
	const to = await root.get(KurowireStore, {});
	await bringLibrary(root);
	let left = 0;
	const grids = await whole((at) => from.grids.all.page({}, PAGE, root, at));
	await inTurn(grids, async ({ grid }) => {
		const row = await from.board({ grid }, root);
		const name = await things.nameOf({ thing: grid }, root);
		if (row === null) {
			return;
		}
		if (name === null) {
			// Deleted while no plugin of that name ran.
			await from.drop({ grid }, root);
			return;
		}
		try {
			const { thing } = await makeThing(
				things,
				GridKind,
				{
					workspace: row.place,
					name,
					input: {},
					by: { kind: "plugin", plugin: kurowirePlugin.name },
					key: `former:${grid}`,
				},
				root,
			);
			const tasks = await whole((at) => from.tasks.of.page({ grid }, PAGE, root, at));
			const traffic = await whole((at) => from.traffic.of.page({ grid }, PAGE, root, at));
			await to.take({ grid: thing, whole: { ...row, tasks, traffic } }, root);
			await things.remove({ thing: grid }, root);
		} catch (error) {
			left += 1;
			// An archived project takes nothing: its grids come over once it is back.
			const [place] = await things.archivedOf({ workspaces: [row.place] }, root);
			if (place?.archived !== true) {
				reportError(`kurowire: bringing over the grid ${name}`, error, root);
			}
		}
	});
	return left;
}

/** Puts the roles and protocols saved there into this library. There they are cleared: what goes later stays gone. */
async function bringLibrary(root: Root): Promise<void> {
	const things = await root.get(Things, {});
	const pi = await things.pi({}, root);
	const { list } = await root.get(ThingsList, { workspace: pi, kind: FormerLibrary.name, from: "" });
	const [was] = (await until(list, () => true, root)).rows;
	if (was === undefined || was.name === EMPTIED) {
		return;
	}
	const from = sure(
		withTicks(await root.get(FormerLibrary.contract, { workspace: pi, thing: was.thing as never }), "edit"),
	);
	const { roles, protocols } = await until(from.saved, () => true, root);
	const now = await until((await root.get(OneThing, { kind: LibraryKind.name })).thing, (id) => id !== "", root);
	const to = sure(withTicks(await root.get(LibraryKind.contract, { workspace: pi, thing: now as never }), "edit"));
	await inTurn(roles, (role) => to.putRole(role, root));
	await inTurn(protocols, (protocol) => to.putProtocol(protocol, root));
	await from.clear({}, root);
	await things.rename({ thing: was.thing, name: EMPTIED }, root);
}
