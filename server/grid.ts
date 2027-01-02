// The grid kind on the server: what is done as one is made and deleted, and what it answers whom.

import { epochNow } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { GridKind } from "../contract.ts";
import { DeletedNotes } from "../deleted-notes.ts";
import { dropCards } from "../dismissed.ts";
import { recall, settleEach } from "../ops/settling.ts";
import { OwnWordsStore } from "../own-words.ts";
import { askCalls } from "../questions/calls.ts";
import type { PluginHost } from "../root.ts";
import { RunStore } from "../runs/store.ts";
import { KurowireStore } from "../store.ts";
import { agentCalls } from "./agents.ts";
import { arrangingCalls } from "./arranging.ts";
import { callsOf } from "./calls.ts";
import { cellCalls } from "./cells.ts";
import { daemonCalls } from "./daemons.ts";
import { groupCalls } from "./groups.ts";
import { protocolCalls } from "./protocols.ts";
import { roleCalls } from "./roles.ts";
import { runCalls } from "./runs.ts";
import { sectorCalls } from "./sectors.ts";
import { gridState, readCalls } from "./state.ts";
import { taskCalls } from "./tasks.ts";
import { wholeCalls } from "./whole.ts";

export function serveGrid(host: PluginHost): void {
	thingServer(host, GridKind, {
		making: async ({ thing, workspace }, ctx) => {
			await (await ctx.get(KurowireStore, {})).start({ grid: thing, place: workspace, at: epochNow() }, ctx);
		},
		deleted: async (thing, ctx) => {
			const store = await ctx.get(KurowireStore, {});
			// Its agents' sessions stay, and are off a grid as any other that left one.
			const row = await store.read({ grid: thing }, ctx);
			const agents = row?.board.agents ?? [];
			if (row !== null) {
				await recall(row, agents, row.board.sectors, ctx).catch(() => undefined);
			}
			await store.drop({ grid: thing }, ctx);
			await (await ctx.get(DeletedNotes, {})).drop({ grid: thing }, ctx);
			await dropCards(thing, ctx);
			await (await ctx.get(RunStore, {})).drop({ grid: thing }, ctx);
			await (await ctx.get(OwnWordsStore, {})).write({ grid: thing, text: "" }, ctx);
			await settleEach(
				agents.map(({ id }) => id),
				ctx,
			);
		},
		implement: (args) => {
			const calls = callsOf(args);
			return {
				...gridState(args),
				...readCalls(calls),
				...agentCalls(calls),
				...cellCalls(calls),
				...groupCalls(calls),
				...sectorCalls(calls),
				...protocolCalls(calls),
				...daemonCalls(calls),
				...taskCalls(calls),
				...askCalls(calls),
				...arrangingCalls(calls),
				...wholeCalls(calls),
				...roleCalls(calls),
				...runCalls(calls),
			};
		},
	});
}
