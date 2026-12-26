// Sectors of a grid: opened, changed, looked at, committed, merged and closed.

import { forbidden } from "@earendil-works/pi-roam/v1";
import { agentOf } from "../board.ts";
import { closeSector, commitSector, inspect, mergeSector, openSector } from "../ops/sectors.ts";
import { asThemselves, notHere } from "./callers.ts";
import type { Calls, Members } from "./calls.ts";

export const sectorCalls = ({ caller, workspace, asked, changed, onGrid }: Calls) =>
	({
		openSector: (args, ctx) =>
			asked(ctx, (site, actor) =>
				openSector(site, actor, {
					name: args.name,
					kind: args.kind ?? "worktree",
					branch: args.branch,
					base: args.base,
					carry: args.carry ?? false,
					seed: args.seed ?? false,
				}),
			),
		updateSector: ({ id, ...change }, ctx) =>
			changed(ctx, (board) => ({
				...board,
				sectors: board.sectors.map((sector) => (sector.id === id ? { ...sector, ...change } : sector)),
			})),
		closeSector: ({ id, discard }, ctx) =>
			asked(ctx, async (site, actor) => {
				if (actor.operator?.sector === id) {
					throw forbidden("kurowire: you work in that sector yourself; close it from another");
				}
				return { recovery: await closeSector(site, actor, id, { discard: discard ?? false }) };
			}),
		mergeSector: ({ id, message, squash, close }, ctx) =>
			asked(ctx, (site, actor, board) => {
				if (actor.operator !== null && !board.settings.operatorsMerge) {
					throw forbidden(
						"kurowire: merging is the person's here. Report the sector as ready for review; they merge it",
					);
				}
				if (actor.operator?.sector === id && close === true) {
					throw forbidden("kurowire: you work in that sector yourself; merge it without closing it");
				}
				return mergeSector(site, actor, { id, message, squash: squash ?? false, close: close ?? false });
			}),
		commitSector: ({ id, message }, ctx) =>
			asked(ctx, async (site, actor) => ({ commit: await commitSector(site, actor, id, message) })),
		inspect: ({ sectors }, ctx) =>
			onGrid(ctx, (site, board) => {
				if (caller.kind === "agent" && agentOf(board, caller.session) === undefined) {
					throw notHere();
				}
				// A look: any agent of the grid, any reader.
				return inspect(site, asThemselves(caller, workspace), sectors);
			}),
	}) satisfies Partial<Members>;
