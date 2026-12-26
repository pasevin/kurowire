// What the agents' tools have in common: each does something on the grid its agent is on, for the desk that agent has then.

import { agentTool, invalid, type JsonValue, obj, type Schema, withTicks } from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import { answered, type HarnessTool, type HeldThing } from "@earendil-works/pi-roam/v1/worker/harness";
import { GridKind } from "../contract.ts";
import type { Root } from "../root.ts";
import type { Desk } from "../shapes.ts";

export type Held = HeldThing<typeof GridKind>;
type Use = NonNullable<ReturnType<typeof gridAt>>;

/** The grid as its agents use it. */
export const gridAt = (held: Held) => withTicks(held.ref, "use");
export const deskAt = (held: Held): Desk | null => gridAt(held)?.desk.value ?? null;

/** What a tool is told as it is called. */
export interface Told {
	readonly use: Use;
	/** What the agent knows of the grid now. */
	readonly desk: Desk;
	readonly ctx: Root;
	/** Which call it is: one that is sent again is done once. */
	readonly call: string;
}

interface GridTool<Args, Answer> {
	readonly name: string;
	readonly description: string;
	readonly parameters: Schema<Args>;
	readonly answers: Schema<Answer>;
	/** Whether the agent has it at hand; else it is there for scripts. */
	readonly direct?: true;
	/** It only looks: asked twice, nothing happens twice. */
	readonly replay?: "safe";
	readonly run: (args: Args, told: Told) => Promise<Answer>;
}

/** Tool `tool` for the agent on `held`; refused once it is on that grid no more. */
export function gridTool<Args extends object, Answer extends JsonValue>(
	held: Held,
	{ answers, direct, run, ...tool }: GridTool<Args, Answer>,
): HarnessTool {
	const made = {
		...tool,
		scope: "main" as const,
		structuredOutputSchema: answers,
		execute: async (args: unknown, api: { readonly taskId: unknown }, context: Parameters<typeof chord>[1]) => {
			const answer = await chord(async (ctx) => {
				const use = gridAt(held);
				const desk = use?.desk.value ?? null;
				if (use === undefined || desk === null) {
					throw invalid("args", "kurowire: you are not on the grid any more");
				}
				// Checked against `parameters` before it gets here.
				return run(args as Args, { use, desk, ctx, call: String(api.taskId) });
			}, context);
			return answered(answer);
		},
	};
	return direct === undefined ? made : { ...made, direct };
}

/** The name of a tool for scripts. */
export const scripted = (verb: string) => ({ name: agentTool(GridKind.name, verb) });

/** What a tool answers that only does something. */
export const NOTHING = obj({});
export async function done(doing: Promise<unknown>): Promise<Record<never, never>> {
	await doing;
	return {};
}
