// The roles and protocols Kurowire comes with. What people save is added to these in the library, never over them.

import type { Protocol, Role } from "./contract.ts";

const role = (id: string, name: string, brief: string, operator = false): Role => ({
	id: `kurowire:${id}`,
	name,
	brief,
	operator,
});

export const ROLES: readonly Role[] = [
	role(
		"operator",
		"Operator",
		"Turn what the person asks into tasks, assign each to the agent it suits, and bring the answers together into one result. Ask the person when a decision is theirs. Check what comes back against what was asked before you report it. Leave the work itself to the others unless it is quicker done than assigned.",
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

export const roleNamed = (name: string) => ROLES.find((each) => each.name.toLowerCase() === name.trim().toLowerCase());

const CARD = { w: 420, h: 520 };
type AgentPart = Protocol["agents"][number];
const part = (
	key: string,
	name: string,
	of: string,
	x: number,
	y: number,
	more: Partial<AgentPart> = {},
): AgentPart => {
	const from = roleNamed(of)!;
	return {
		key,
		name,
		role: from.name,
		brief: from.brief,
		operator: from.operator,
		cell: null,
		x,
		y,
		...CARD,
		...more,
	};
};
const links = (...pairs: readonly (readonly [string, string])[]) => pairs.map(([a, b]) => ({ a, b }));

export const PROTOCOLS: readonly Protocol[] = [
	{
		id: "kurowire:build-review",
		name: "Build and review",
		description: "An operator who plans, a builder and a reviewer. The place to start.",
		agents: [
			part("operator", "Operator", "Operator", 0, 280),
			part("builder", "Builder", "Builder", 560, 0),
			part("reviewer", "Reviewer", "Reviewer", 560, 580),
		],
		cells: [],
		notes: [],
		links: links(["operator", "builder"], ["operator", "reviewer"], ["builder", "reviewer"]),
	},
	{
		id: "kurowire:parallel",
		name: "Parallel sectors",
		description:
			"An operator who opens a sector per feature, each with a builder on its own branch, and a reviewer for all.",
		agents: [
			part("operator", "Operator", "Operator", 0, 0, {
				brief: "Split the person's request into features that don't touch the same files. For each, open a sector and spawn a builder in it with its task. When a builder is done, have Reviewer look at that sector's branch, then tell the person which sectors are ready to merge.",
			}),
			part("reviewer", "Reviewer", "Reviewer", 560, 0),
		],
		cells: [],
		notes: [],
		links: links(["operator", "reviewer"]),
	},
	{
		id: "kurowire:research",
		name: "Research desk",
		description: "Three researchers who compare notes as a cell, and a writer who turns it into one report.",
		agents: [
			part("operator", "Editor", "Operator", 0, 0, {
				brief: "Split the question into three angles that don't overlap and assign one to each researcher, gathering their answers. Settle contradictions between them, then hand the writer what is established, what is disputed and who the report is for.",
			}),
			part("one", "Researcher 1", "Researcher", 620, 120, { cell: "desk" }),
			part("two", "Researcher 2", "Researcher", 620, 120, { cell: "desk" }),
			part("three", "Researcher 3", "Researcher", 620, 120, { cell: "desk" }),
			part("writer", "Writer", "Writer", 0, 580),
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
		id: "kurowire:bug",
		name: "Bug hunt",
		description: "One agent finds the cause, one tries to break the fix, with a shared note of what is known.",
		agents: [part("debugger", "Debugger", "Debugger", 0, 0), part("tester", "Tester", "Tester", 560, 0)],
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
];
