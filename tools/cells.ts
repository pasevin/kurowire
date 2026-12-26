// What an operator does with cells and notes.

import { arr, described, obj, opt, str } from "@earendil-works/pi-roam/v1";
import type { HarnessTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { Goal, Hue, Name } from "../shapes.ts";
import { AgentName, CellName, cellIn, endNamed, noteOf, peerNamed, Scope, SectorName, sectorNamed } from "./names.ts";
import { done, gridTool, type Held, NOTHING, scripted } from "./on-grid.ts";

/** All of it in scripts. */
export const cellTools = (held: Held): HarnessTool[] => [
	gridTool(held, {
		...scripted("make_cell"),
		description:
			"Makes a cell: agents of one sector who all reach each other by themselves, and you them. A task assigned to its name is answered by " +
			"one of them for all. `goal` is told to all of it; `notes`, names of notes on the grid, are given to it to read and edit. Leave " +
			"`members` out to spawn agents into it with `cell`. Operators can't be in one.",
		parameters: obj({
			name: Name,
			members: opt(arr(AgentName, { max: 100 })),
			goal: opt(described(Goal, "What it is for, in a sentence or two.")),
			notes: opt(arr(described(Name, "A note's name."), { max: 100 })),
			sector: opt(SectorName),
			hue: opt(Hue),
		}),
		answers: NOTHING,
		run: ({ name, members, goal, notes, sector, hue }, { use, desk, ctx }) =>
			done(
				use.makeCell(
					{
						name,
						members: (members ?? []).map((each) => peerNamed(desk, each)),
						...(goal === undefined ? {} : { goal }),
						...(notes === undefined ? {} : { notes: notes.map((each) => endNamed(desk, each)) }),
						...(sector === undefined ? {} : { sector: sectorNamed(desk, sector) }),
						...(hue === undefined ? {} : { hue }),
					},
					ctx,
				),
			),
	}),
	gridTool(held, {
		...scripted("change_cell"),
		description: "Changes a cell's name or goal: only what you give. Its agents are told from their next step.",
		parameters: obj({ cell: CellName, name: opt(Name), goal: opt(Goal) }),
		answers: NOTHING,
		run: ({ cell, ...change }, { use, desk, ctx }) =>
			done(use.updateCell({ id: cellIn(desk, cell), ...change }, ctx)),
	}),
	gridTool(held, {
		...scripted("add_note"),
		description:
			"Makes a note, a Markdown document on the grid with an uplink to you: shared memory for what the project should remember, such as context, a roadmap, tasks or ideas. " +
			"Answers its `document` id, for the document tools.",
		parameters: obj({
			name: Name,
			text: opt(str({ max: 200_000 })),
			scope: opt(Scope),
			sector: opt(SectorName),
		}),
		answers: obj({ document: str() }),
		run: async ({ name, text, scope, sector }, { use, desk, ctx }) => {
			const { thing } = await use.addNote(
				{
					name,
					...(text === undefined ? {} : { text }),
					...(scope === undefined ? {} : { scope }),
					...(sector === undefined ? {} : { sector: sectorNamed(desk, sector) }),
				},
				ctx,
			);
			return { document: thing as string };
		},
	}),
	gridTool(held, {
		...scripted("change_note"),
		description: "Says which agents see a note, from their next step.",
		parameters: obj({ note: described(Name, "The note's name."), scope: Scope }),
		answers: NOTHING,
		run: ({ note, scope }, { use, desk, ctx }) => done(use.setScope({ id: noteOf(desk, note), scope }, ctx)),
	}),
];
