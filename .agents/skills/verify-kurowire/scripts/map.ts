// The feature map, held against the plugin: each test it names is there, and everything there is, a test, a command,
// a tool of the agents', is on it. So a feature nobody mapped is found by `verify doctor`, not by a person.
import { globSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { TOOLS } from "../../../../briefing.ts";
import { REPO, SKILL } from "./bench.ts";

export type Feature = { readonly id: string; readonly title: string; readonly tests: readonly string[] };

const SECTIONS = ["Sub-features", "How to get to it (user POV)", "Driving it with verify", "Gotchas"];
const read = (...path: string[]) => readFileSync(join(...path), "utf8");
const all = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((found) => found[1]!);

export const features = (): readonly Feature[] =>
	globSync(join(SKILL, "features/*.md"))
		.filter((file) => basename(file) !== "README.md")
		.toSorted()
		.map((file) => {
			const text = read(file);
			return {
				id: basename(file, ".md"),
				title: /^# (.+)$/m.exec(text)?.[1] ?? "",
				tests: all(text, /`verify prove "([^`]+)"`/g),
			};
		});

/** Every test there is, by its name, with its file. */
export const tests = (): ReadonlyMap<string, readonly string[]> => {
	const found = new Map<string, string[]>();
	for (const file of globSync(join(REPO, "test/*.test.ts")).toSorted())
		for (const name of all(read(file), /\b(?:it|test)\(\s*"([^"]+)"/g))
			found.set(name, [...(found.get(name) ?? []), basename(file)]);
	return found;
};
/** The last test of each group: nothing went wrong on the page, or on the server's log, all the while. */
export const ALWAYS = "wrote no error to the page";

/** What is wrong with the map; empty when all there is is on it. */
export function gaps(): readonly string[] {
	const wrong: string[] = [];
	const there = tests();
	const mapped = features();
	const named = new Set(mapped.flatMap((feature) => feature.tests));
	for (const { id, tests: of } of mapped) {
		if (of.length === 0) wrong.push(`${id}: proves nothing`);
		for (const name of of) if (!there.has(name)) wrong.push(`${id}: no such test: ${name}`);
		const headings = all(read(SKILL, "features", `${id}.md`), /^## (.+)$/gm);
		if (headings.join() !== SECTIONS.join()) wrong.push(`${id}: its sections are ${headings.join(", ")}`);
		if (!read(SKILL, "features/README.md").includes(`(./${id}.md)`)) wrong.push(`${id}: not in features/README.md`);
	}
	for (const name of there.keys()) if (name !== ALWAYS && !named.has(name)) wrong.push(`on no feature: test: ${name}`);
	const words = mapped.map(({ id }) => read(SKILL, "features", `${id}.md`)).join("\n");
	for (const name of all(read(REPO, "commands.ts"), /command\("([^"]+)"/g))
		if (!words.includes(`\`${name}\``)) wrong.push(`on no feature: command: ${name}`);
	for (const name of [
		...Object.values(TOOLS),
		...all(read(REPO, "worker.ts"), /\.\.\.scripted\("([a-z_]+)"/g),
		"make",
		"begin",
		"rename",
	])
		if (!words.includes(`\`${name}\``)) wrong.push(`on no feature: agents' tool: ${name}`);
	return wrong;
}
