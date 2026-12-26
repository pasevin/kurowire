// What stands in a global note holds in every project, so changing one is a person's, unless they let a grid's agents do
// that too (`agentsEditGlobals`). This stands before each tool of every agent in this Pi, on a grid or not, and asks the
// server about those that would change something. Pi's roles can't say it: whoever works in a project may write in what
// comes down to it from above.

import { type JsonValue, toolOfAgent, Workspace } from "@earendil-works/pi-roam/v1";
import { chord, hook, ToolTask } from "@earendil-works/pi-roam/v1/worker";
import { NoteLock } from "./contract.ts";
import { SHOWN_KINDS } from "./shapes.ts";

/** The tools for a thing of any kind that change one. */
const CHANGES = new Set(["rename", "move", "remove"]);

/** What a call of tool `tool` would change, by its id; `undefined`: nothing that can be a note. */
export function changedBy(tool: string, args: Readonly<Record<string, JsonValue>>): string | undefined {
	const { name, verb } = toolOfAgent(tool) ?? { name: "", verb: "" };
	const looks = SHOWN_KINDS[name];
	if (looks === undefined ? name !== Workspace.name || !CHANGES.has(verb) : looks.includes(verb)) {
		return undefined;
	}
	const thing = args.document ?? args.board ?? args.widget ?? args.thing;
	return typeof thing === "string" ? thing : undefined;
}

/** Made once: each session has it from its first step. */
export const NOTE_LOCK = [
	hook(ToolTask, {
		beforeTool: async (call, _api, context) => {
			const thing = changedBy(call.name, call.arguments as Readonly<Record<string, JsonValue>>);
			if (thing === undefined) {
				return;
			}
			const why = await chord(async (ctx) => (await ctx.get(NoteLock, {})).why({ thing }, ctx), context);
			return why === "" ? undefined : { block: why };
		},
	}),
];
