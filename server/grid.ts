// The grid kind on the server: what is done as one is made and deleted, and what it answers whom.

import { epochNow } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { GridKind } from "../contract.ts";
import type { PluginHost } from "../root.ts";
import { KurowireStore } from "../store.ts";
import { agentCalls } from "./agents.ts";
import { callsOf } from "./calls.ts";
import { cellCalls } from "./cells.ts";
import { protocolCalls } from "./protocols.ts";
import { sectorCalls } from "./sectors.ts";
import { gridState } from "./state.ts";
import { taskCalls } from "./tasks.ts";

export function serveGrid(host: PluginHost): void {
	thingServer(host, GridKind, {
		making: async ({ thing, workspace }, ctx) => {
			await (await ctx.get(KurowireStore, {})).start({ grid: thing, place: workspace, at: epochNow() }, ctx);
		},
		deleted: async (thing, ctx) => {
			await (await ctx.get(KurowireStore, {})).drop({ grid: thing }, ctx);
		},
		implement: (args) => {
			const calls = callsOf(args);
			return {
				...gridState(args),
				...agentCalls(calls),
				...cellCalls(calls),
				...sectorCalls(calls),
				...protocolCalls(calls),
				...taskCalls(calls),
			};
		},
	});
}
