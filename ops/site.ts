// Who changes a grid, and where: what everything in `ops/` is told. All of it runs as the server, once `server.ts` knows
// that whoever asks may.

import { type Caller, invalid, type ThingId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import type { MachineKeep } from "@earendil-works/pi-roam/v1/server/environments";
import { type Board, sectorOf } from "../board.ts";
import type { Root } from "../root.ts";
import type { Agent, Sector, Sponsor } from "../shapes.ts";

/** Who asks: the caller, whom it is made for, and whether it is an operator (and which). */
export interface Actor {
	readonly caller: Caller;
	readonly sponsor: Sponsor;
	readonly operator: Agent | null;
	/** Where the caller is let in: a person at the project, an agent at its session. */
	readonly from: WorkspaceId;
}

/** The grid a change is made on, the project it is in, and what the server does it with. */
export interface Site {
	readonly grid: ThingId;
	readonly place: WorkspaceId;
	readonly keep: MachineKeep;
	readonly root: Root;
}

export const actorKind = (actor: Actor) => (actor.operator === null ? "person" : "operator");

/** Sector `id`, if agents can work in it now; else why not. */
export const readySector = (board: Board, id: string): Sector => {
	const sector = sectorOf(board, id);
	if (sector === undefined) {
		throw invalid("args", "kurowire: that sector is closed");
	}
	if (sector.state === "preparing") {
		throw invalid("args", `kurowire: ${sector.name} is still being prepared`);
	}
	if (sector.state !== "ready") {
		throw invalid("args", `kurowire: ${sector.name} can't be used: ${sector.problem || sector.state}`);
	}
	return sector;
};

/** Pi's own place, which every project's agents reach. */
export const placeOfPi = async (root: Root): Promise<WorkspaceId> => (await root.get(Things, {})).pi({}, root);
