// The tools every agent on a grid has at hand.

import { arr, bool, described, num, obj, opt, str } from "@earendil-works/pi-roam/v1";
import type { HarnessTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { TOOLS } from "../briefing.ts";
import { Name, ReportState, Words } from "../shapes.ts";
import { Target, targetNamed } from "./names.ts";
import { done, gridTool, type Held, NOTHING } from "./on-grid.ts";

/** What an agent does with those it reaches, and for the person who looks at its sector. */
export const sharedTools = (held: Held): HarnessTool[] => [
	gridTool(held, {
		name: TOOLS.assign,
		direct: true,
		description:
			"Assigns work to one or more agents you reach. Answers at once; each agent's final answer comes back to you by itself " +
			"as a later input, so end your turn after it. They know nothing of your conversation: put in all they need. With " +
			"several tasks, `gather: true` brings the answers back together once all are there, else each comes as it is done.",
		parameters: obj({
			tasks: arr(
				obj({
					to: Target,
					title: described(str({ min: 1, max: 200 }), "The task in a few words, shown to the person."),
					details: described(Words, "What to do, what is known already, and what the answer should hold."),
				}),
				{ min: 1, max: 50 },
			),
			gather: opt(bool()),
		}),
		answers: obj({ tasks: arr(str()) }),
		run: ({ tasks, gather }, { use, desk, ctx, call }) =>
			use.assign(
				{
					tasks: tasks.map(({ to, title, details }) => ({ to: targetNamed(desk, to), title, details })),
					gather: gather ?? false,
					call,
				},
				ctx,
			),
	}),
	gridTool(held, {
		name: TOOLS.message,
		direct: true,
		description:
			"Tells an agent you reach, or everyone in a cell, something to know now. It is read at the next step. Nothing comes back: to get an " +
			`answer, use ${TOOLS.assign}.`,
		parameters: obj({ to: described(Name, "An agent's name, or a cell's: then all in it."), message: Words }),
		answers: obj({ sentTo: str() }),
		run: async ({ to, message }, { use, desk, ctx, call }) => {
			await use.message({ to: targetNamed(desk, to), text: message, call }, ctx);
			return { sentTo: to };
		},
	}),
	gridTool(held, {
		name: TOOLS.report,
		direct: true,
		description:
			"Says where the work in your sector stands, in one short line the person reads at a glance. `blocked` when you need " +
			"the person, `review` when it is ready to look at, `done` when nothing is left.",
		parameters: obj({
			text: str({ min: 1, max: 160 }),
			state: ReportState,
			progress: opt(described(num({ min: 0, max: 1 }), "How far it is, 0 to 1, where that means something.")),
		}),
		answers: NOTHING,
		run: (args, { use, ctx }) => done(use.report(args, ctx)),
	}),
];
