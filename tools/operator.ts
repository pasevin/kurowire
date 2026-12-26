// An operator's own tools: two at hand, the rest in scripts.

import type { HarnessTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { TOOLS } from "../briefing.ts";
import type { Desk } from "../shapes.ts";
import { cellTools } from "./cells.ts";
import { crewTools, spawnTool } from "./crew.ts";
import { type Held, scripted } from "./on-grid.ts";
import { protocolTools } from "./protocols.ts";
import { mergeTool, openSectorTool, sectorTools } from "./sectors.ts";

/** Those that put agents on the grid: not there where a person keeps that to themselves. */
const SPAWNING: ReadonlySet<string> = new Set([TOOLS.spawn, scripted("protocols").name, scripted("run_protocol").name]);

export function operatorTools(held: Held, may: Desk["may"]): HarnessTool[] {
	const all = [
		spawnTool(held),
		openSectorTool(held),
		...crewTools(held),
		...cellTools(held),
		...sectorTools(held),
		...(may.merge ? [mergeTool(held)] : []),
		...protocolTools(held),
	];
	return may.spawn ? all : all.filter(({ name }) => !SPAWNING.has(name));
}
