// Kurowire on a session's worker. An agent on a grid is told its place there (`briefing.ts`) and gets the tools to
// assign tasks, message and report; an operator also those to spawn and open sectors, and in scripts everything else a
// person does on the grid (`tools/`). Agents name each other by name: the tools find the ids on the agent's own desk. Any
// other agent can only make an empty grid.

import { agentKind, defineFacet } from "@earendil-works/pi-roam/v1";
import { againWhen, thingHarness, thingTools } from "@earendil-works/pi-roam/v1/worker/harness";
import { briefing } from "./briefing.ts";
import { GridKind } from "./contract.ts";
import { NOTE_LOCK } from "./lock.ts";
import type { Desk } from "./shapes.ts";
import { sure } from "./sure.ts";
import { deskAt, gridAt } from "./tools/on-grid.ts";
import { operatorTools } from "./tools/operator.ts";
import { sharedTools } from "./tools/shared.ts";
import { beginTool, makeTool, renameTool } from "./tools/start.ts";

const SPACE = agentKind(GridKind.name);

/** What of a desk decides which tools its agent has: another word, and they are worked out anew. */
function toolsFor(desk: Desk | null): string {
	if (desk === null) {
		return "off";
	}
	const { me, may } = desk;
	return me.operator ? `operator${may.spawn ? " spawns" : ""}${may.merge ? " merges" : ""}` : "on";
}

export default defineFacet((_host, self) => {
	thingTools(self, GridKind, {
		description:
			"Kurowire grids: agents side by side, arranged as one likes with uplinks, cells, git sectors, notes and daemons.",
		tools: ({ here }) => [makeTool(here), beginTool(), renameTool()],
		hooks: NOTE_LOCK,
	});
	thingHarness(self, GridKind, (things) => {
		const uses = things.map(gridAt).filter((use) => use !== undefined);
		const again = againWhen(
			uses.map((use) => use.desk),
			toolsFor,
		);
		// The nearest grid this session is on.
		const held = things.findLast((each) => deskAt(each) !== null);
		if (held === undefined) {
			return { again };
		}
		const desk = sure(deskAt(held));
		return {
			again,
			tools: [...sharedTools(held), ...(desk.me.operator ? operatorTools(held, desk.may) : [])],
			prompt: [
				{
					key: "kurowire",
					render: () => {
						const now = deskAt(held);
						return now === null ? undefined : briefing(now, SPACE);
					},
				},
			],
		};
	});
});
