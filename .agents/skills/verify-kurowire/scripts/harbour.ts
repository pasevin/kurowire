// A small harbour's grid with one of each there is to see: somebody who leads, works by a plan, asks, failed, is done with code
// to read, and left something running; a cell, notes, one of them tinted, six on one card, and a sector where nobody is yet.
// The notes and the longest answers are this repository's own pages: with a few short words of our own a card looks well that is
// a wall of text for whoever has real ones on it.

import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { say } from "../../../../deliver.ts";
import { inTurn } from "../../../../lists.ts";
import { call, run, type World } from "../../../../test/kit.ts";

const says = (args: object) => call("report_status", args as never);
const sh = (command: string) => call("bash", { command });
/** Not to be read as a call: its run fails. */
const BROKEN = call("bash", {}).slice(0, -1);

const STEPS = [
	"Find where the day changes",
	"Work it out in one place",
	"Have every page ask that place",
	"Run all tests",
	"Say what changed",
];
const ASKS = call("ask_person", {
	about: "How a late boat looks",
	questions: [
		{
			question: "How should a late boat look?",
			because: "The list of departures and the large clock both show it.",
			choices: ["Amber, with the minutes", "Red, the old time struck through", "Only the new time"],
			suggested: ["Amber, with the minutes"],
		},
		{
			question: "What goes on the front page?",
			choices: ["The clock", "The tides", "The next three boats"],
			suggested: ["The clock"],
			several: true,
		},
	],
} as never);
const CODE =
	"// As the harbour's own clock says it.\nexport function today(harbour: Harbour): Day {\n\treturn dayIn(harbour.timeZone, Date.now());\n}\n";
const ABOVE = /^---\n.*?\n---\n+/su;
const PICTURES = /!\[[^\]]*\]\([^)]*\)\n*/gu;
/** A page of this repository, as somebody would have it in a note: without what the documentation needs above it, and its pictures. */
const page = (file: string): string =>
	readFileSync(new URL(`../../../../${file}`, import.meta.url), "utf8")
		.replace(ABOVE, "")
		.replaceAll(PICTURES, "");
const WRITTEN = [
	"The help page is written. It says how to read the board, and **what the colours mean**.",
	page("docs/cards.md"),
	"- the list of departures\n- the large clock",
	"The day is worked out in `today.ts` now:",
	`\`\`\`ts\n${CODE}\`\`\``,
	"See [the plan](https://example.com) for the rest.",
].join("\n\n");

/** Whom it is made of: where each stands, what it is, what it answers, and what it is asked. */
const AGENTS = [
	["Mira", "Lead", 0, 0, ["I wait for the others."], undefined],
	[
		"Tomas",
		"Backend engineer",
		520,
		0,
		[says({ steps: STEPS }), says({ done: 3 }), sh("sleep 3600")],
		"Mend the times",
	],
	["Okoro", "Tester", 1040, 0, [sh("sleep 3600")], "Test the live times on a slow network"],
	["Lune", "Designer", 0, 600, [ASKS, "I asked."], "Draw how a late boat looks"],
	["Pia", "Writer", 520, 600, [WRITTEN], "Write the help page"],
	["Rafa", "Researcher", 1040, 600, [BROKEN], "Which harbours give out live times?"],
	[
		"Vesper",
		"Researcher",
		1560,
		0,
		[sh("nohup sleep 3000 >/dev/null 2>&1 &"), `The feed is read every minute.\n\n${page("docs/daemons.md")}`],
		"Read the feed of pier 3",
	],
] as const;
const BEGINS = /\n(?=- \*\*)/u;
/** What came last, as a list of tasks: each a few lines long, the first of them done. */
const TASKS = page("CHANGELOG.md")
	.split(BEGINS)
	.slice(1, 9)
	.map((each, at) => `- [${at < 2 ? "x" : " "}] ${each.slice(2).split("\n\n")[0]}`);
const ROADMAP = `# Roadmap\n\nWhat comes next, and in which order. What isn't here can **wait**.\n\n## Now\n\n${TASKS.join("\n")}`;
const NOTES = [
	["How to help", page("CONTRIBUTING.md"), 2100, 0],
	["The constitution", page("CONSTITUTION.md"), 2100, 720],
	["Roadmap", ROADMAP, 2760, 720],
] as const;
/** On one card. */
const TOGETHER = [
	["Why a grid", page("docs/why.md")],
	["What the crew says about the signs at the northern pier", page("docs/notes.md")],
	["Questions people ask", page("docs/faq.md")],
	["Cells", page("docs/cells.md")],
	["Protocols", page("docs/protocols.md")],
	["Nothing yet", ""],
] as const;

/** What one agent says to another, as long as they are. */
const SAID = `The feed of pier 3 is read every minute, and **it says nothing at night**.\n\n${page("docs/daemons.md")}`;

/** Makes all of it on the grid of `w`. */
export async function harbour(w: World): Promise<void> {
	await writeFile(join(w.folder, "today.ts"), CODE);
	const ids = new Map<string, Awaited<ReturnType<World["add"]>>>();
	await inTurn(AGENTS, async ([name, role, x, y, answers]) => {
		ids.set(name, await w.add(name, answers, { x, y, role, operator: name === "Mira" }));
	});
	const of = (name: string) => ids.get(name) as string & Awaited<ReturnType<World["add"]>>;
	const notes = new Map<string, string>();
	await w.as(async ({ edit }, ctx) => {
		const goal = "The timetable after midnight, tried on every pier";
		const { id: cell } = await edit.makeCell({ name: "Night watch", goal, members: [], x: 1560, y: 600 }, ctx);
		await edit.addAgent({ name: "Sol", role: "Builder", cell }, ctx);
		await edit.addAgent({ name: "Wren", role: "Tester", cell }, ctx);
		await edit.link({ a: of("Mira"), b: of("Tomas") }, ctx);
		await edit.link({ a: of("Tomas"), b: of("Okoro") }, ctx);
		await inTurn(NOTES, async ([name, text, x, y]) => {
			notes.set(name, (await edit.addNote({ name, text, x, y }, ctx)).id);
		});
		const those: string[] = [];
		await inTurn(TOGETHER, async ([name, text]) => {
			those.push((await edit.addNote({ name, text, x: 2760, y: those.length }, ctx)).id);
		});
		await edit.groupNotes({ notes: those, name: "Research" }, ctx);
		await edit.tint({ of: [{ id: notes.get("Roadmap") ?? "", tint: "teal" }] }, ctx);
		await edit.openSector({ name: "Harbour lights", kind: "shared" }, ctx);
	});
	const { folder } = await w.as(({ edit }, ctx) => edit.openSector({ name: "Night boats" }, ctx));
	await writeFile(join(folder, "night.ts"), "export const boats = 3;\n");
	await run(folder, "git", "add", "-A");
	await run(folder, "git", "commit", "-qm", "Night boats");
	await inTurn(AGENTS, async ([name, , , , , asked]) => {
		if (asked !== undefined) {
			await w.tell(of(name), asked);
		}
	});
	const author = { kind: "agent", session: of("Vesper"), name: "Vesper" } as const;
	await w.asServer((ctx) =>
		say({ to: of("Mira"), text: SAID.slice(0, 1400), author, requestId: "harbour:said", whenBusy: "steer" }, ctx),
	);
}
