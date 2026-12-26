// The roles and protocols Kurowire comes with: places to start from, not the way to work. A role's brief says how an agent
// goes about things, and nothing else in Kurowire does. "Operator" is no such role: it is the ability to spawn agents and
// arrange the grid, without a word on what to do with it. What people save is added to these in the library, never over
// them.

import { folded } from "./board/names.ts";
import { CARD } from "./board/spots.ts";
import type { Protocol, Role } from "./shapes.ts";
import { sure } from "./sure.ts";

const role = (id: string, name: string, brief: string, operator = false): Role => ({
	id: `kurowire:${id}`,
	name,
	brief,
	operator,
});

export const ROLES: readonly Role[] = [
	role("operator", "Operator", "", true),
	role(
		"lead",
		"Lead",
		"Turn what the person asks into tasks, assign each to the agent it suits, and bring the answers together. Ask the person when a decision is theirs. Check what comes back against what was asked before you pass it on. Leave the work itself to the others unless it is quicker done than assigned.",
		true,
	),
	role(
		"builder",
		"Builder",
		"Implement the task you are given in small steps that each work. Read the code around a change first and follow its conventions. Run the project's checks before you say it is done, and say what you changed, what you ran and what you left open.",
	),
	role(
		"reviewer",
		"Reviewer",
		"Review changes for correctness first, then edge cases, security and clarity. Read the actual diff and the code it touches. Answer with findings, the most serious first, each with the file and line and what would fix it; say plainly when there are none. Don't edit files.",
	),
	role(
		"tester",
		"Tester",
		"Try to break what you are given. Write and run tests for the behaviour that matters, the unhappy paths included. Report what fails with the exact steps and output, and what you did not cover.",
	),
	role(
		"researcher",
		"Researcher",
		"Find out what is asked, from the code, the docs and the web. Give the answer first, then the evidence with its sources, and say how sure you are and what you could not find.",
	),
	role(
		"writer",
		"Writer",
		"Write for the reader named in the task: plain words, the point first, nothing they don't need. Check every claim against its source before you write it down.",
	),
	role(
		"designer",
		"Designer",
		"Shape how it looks and works for the person using it. Fit the product's existing patterns, cover the empty, loading and error states, and give concrete values rather than adjectives.",
	),
	role(
		"debugger",
		"Debugger",
		"Find the cause before you fix anything. Reproduce the problem, narrow it down with evidence, and explain the chain from cause to symptom. Then make the smallest change that removes the cause, and show it is gone.",
	),
];

/** The roles that bring a brief along, by name. */
export const BRIEFED = ROLES.filter(({ brief }) => brief !== "")
	.map(({ name }) => name)
	.join(", ");

export const roleNamed = (name: string) => ROLES.find((each) => folded(each.name) === folded(name));

type AgentPart = Protocol["agents"][number];
/** Agent `name` of a protocol, as role `of` makes it, where `more` puts it and with what it says otherwise. */
const part = (
	key: string,
	name: string,
	of: string,
	more: Partial<AgentPart> & Pick<AgentPart, "x" | "y">,
): AgentPart => {
	const as = sure(roleNamed(of));
	return { key, name, role: as.name, brief: as.brief, operator: as.operator, cell: null, ...CARD, ...more };
};
const links = (...pairs: readonly (readonly [string, string])[]) => pairs.map(([a, b]) => ({ a, b }));

/** Those whose operator opens sectors for others to work in: they start in Core, not in a new sector. */
export const OPENS_SECTORS: ReadonlySet<string> = new Set(["kurowire:parallel", "kurowire:attempts"]);

/** Eight examples. Each puts the same few parts together in another way: with an operator or without, in sectors, in a cell. */
export const PROTOCOLS: readonly Protocol[] = [
	{
		id: "kurowire:build-review",
		name: "Build and review",
		description: "One leads, one builds, one looks for what is wrong with it. For a feature or a fix.",
		agents: [
			part("operator", "Nova", "Lead", { x: 0, y: 280 }),
			part("builder", "Kaito", "Builder", { x: 560, y: 0 }),
			part("reviewer", "Iris", "Reviewer", { x: 560, y: 580 }),
		],
		cells: [],
		notes: [],
		links: links(["operator", "builder"], ["operator", "reviewer"], ["builder", "reviewer"]),
	},
	{
		id: "kurowire:research",
		name: "Research desk",
		description:
			"Three dig into a question and compare what they find, one writes it up. For a report or a decision.",
		agents: [
			part("operator", "Juno", "Lead", {
				x: 0,
				y: 0,
				role: "Editor",
				brief: "Split the question into three angles that don't overlap and assign one to each researcher, gathering their answers. Settle contradictions between them, then hand the writer what is established, what is disputed and who the report is for.",
			}),
			part("one", "Mika", "Researcher", { x: 620, y: 120, cell: "desk" }),
			part("two", "Orin", "Researcher", { x: 620, y: 120, cell: "desk" }),
			part("three", "Wren", "Researcher", { x: 620, y: 120, cell: "desk" }),
			part("writer", "Quill", "Writer", { x: 0, y: 580 }),
		],
		cells: [
			{
				key: "desk",
				name: "Researchers",
				hue: "violet",
				goal: "Find out what is true, compare notes, and settle contradictions before they reach the editor.",
				x: 620,
				y: 120,
			},
		],
		notes: [],
		links: links(["operator", "desk"], ["operator", "writer"]),
	},
	{
		id: "kurowire:attempts",
		name: "Two attempts",
		description:
			"The same task done twice, in two git worktrees, by two who don't know of each other. Keep the one you like.",
		agents: [
			part("operator", "Rook", "Operator", {
				x: 0,
				y: 290,
				role: "Judge",
				brief: "You have the same task done twice. Open two sectors and move one builder into each. Give both the task in the same words, and tell neither of the other. When both are done, show the person side by side what each does better, and what it costs. Which one to keep is theirs to say.",
			}),
			part("one", "Kaito", "Builder", { x: 560, y: 0 }),
			part("two", "Mika", "Builder", { x: 560, y: 580 }),
		],
		cells: [],
		notes: [],
		links: links(["operator", "one"], ["operator", "two"]),
	},
	{
		id: "kurowire:room",
		name: "Writers' room",
		description:
			"A writer, an editor and a fact checker in one cell, around one draft. For a text that has to be right.",
		agents: [
			part("writer", "Quill", "Writer", { x: 0, y: 0, cell: "room" }),
			part("editor", "Lyra", "Writer", {
				x: 0,
				y: 0,
				cell: "room",
				role: "Editor",
				brief: "Make the draft shorter and clearer without changing what it says. Cut what the reader doesn't need, put the point first, and ask the writer where you don't understand something.",
			}),
			part("checker", "Wren", "Researcher", {
				x: 0,
				y: 0,
				cell: "room",
				role: "Fact checker",
				brief: "Take every claim in the draft and look for its source. Say which hold, which don't and which nobody can prove. Change none of the words yourself: tell the writer.",
			}),
		],
		cells: [
			{
				key: "room",
				name: "Writers",
				hue: "amber",
				goal: "One text, in the shared draft: written, cut and checked.",
				x: 0,
				y: 0,
			},
		],
		notes: [{ key: "draft", name: "Draft", text: "# Draft\n", x: 620, y: 0, w: 420, h: 420 }],
		links: links(["room", "draft"]),
	},
	{
		id: "kurowire:parallel",
		name: "Parallel sectors",
		description: "Several features at the same time, each on a branch of its own, and one reviewer for all of them.",
		agents: [
			part("operator", "Rook", "Lead", {
				x: 0,
				y: 0,
				brief: "Split the person's request into features that don't touch the same files. For each, open a sector and spawn a builder in it with its task. When a builder is done, have the reviewer look at that sector's branch, then tell the person which sectors are ready to merge.",
			}),
			part("reviewer", "Sable", "Reviewer", { x: 560, y: 0 }),
		],
		cells: [],
		notes: [],
		links: links(["operator", "reviewer"]),
	},
	{
		id: "kurowire:opinions",
		name: "Second opinions",
		description:
			"Three answer one question on their own, a fourth shows where they differ. Give each another model, if you like.",
		agents: [
			part("host", "Echo", "Researcher", {
				x: 480,
				y: 0,
				role: "Moderator",
				brief: "Give the question to all three advisers in the same words, and gather their answers. Then show the person where they agree, where they differ, and what the difference hangs on. Don't settle it by majority, and don't answer it yourself.",
			}),
			...(
				[
					{ key: "one", name: "Haru", x: 0 },
					{ key: "two", name: "Zuri", x: 480 },
					{ key: "three", name: "Onyx", x: 960 },
				] as const
			).map(({ key, name, x }) =>
				part(key, name, "Researcher", {
					x,
					y: 620,
					role: "Adviser",
					brief: "Answer from your own judgement: your answer first, then your reasons, and how sure you are. Others are asked the same, and none of you sees what the others say.",
				}),
			),
		],
		cells: [],
		notes: [],
		links: links(["host", "one"], ["host", "two"], ["host", "three"]),
	},
	{
		id: "kurowire:bug",
		name: "Bug hunt",
		description: "One finds the cause, one tries to break the fix. They share a note of what is known.",
		agents: [part("debugger", "Vex", "Debugger", { x: 0, y: 0 }), part("tester", "Dex", "Tester", { x: 560, y: 0 })],
		cells: [],
		notes: [
			{
				key: "facts",
				name: "What we know",
				text: "# What we know\n\n## Steps to reproduce\n\n## Ruled out\n\n## Likely cause\n",
				x: 0,
				y: 580,
				w: 980,
				h: 300,
			},
		],
		links: links(["debugger", "tester"], ["facts", "debugger"], ["facts", "tester"]),
	},
	{
		id: "kurowire:watch",
		name: "Night watch",
		description: "One agent wakes itself up by a daemon, looks after something, and writes down what changed.",
		agents: [
			part("watch", "Sable", "Operator", {
				x: 0,
				y: 0,
				role: "Watch",
				brief: "Ask the person what to look after and when, then start a daemon that wakes you at that time. Each time, look, and write in the log only what changed or needs somebody. If nothing did, leave the log as it is. If something broke, say so first, and offer to spawn an agent for it.",
			}),
		],
		cells: [],
		notes: [{ key: "log", name: "Log", text: "# Log\n", x: 560, y: 0, w: 420, h: 420 }],
		links: links(["watch", "log"]),
	},
];

/** Whether a role or a protocol came with Kurowire: such a one stays as it is. */
export const isBuiltIn = (id: string): boolean => id.startsWith("kurowire:");

/** `all`, what a person saved before what comes with Kurowire, the newest first. */
export const ownFirst = <T extends { readonly id: string }>(all: readonly T[]): T[] => [
	...all.filter(({ id }) => !isBuiltIn(id)).toReversed(),
	...all.filter(({ id }) => isBuiltIn(id)),
];
