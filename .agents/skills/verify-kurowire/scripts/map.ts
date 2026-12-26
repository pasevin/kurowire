// The feature map, held against the plugin: each test it names is there, and everything there is, a test, a command,
// a tool of the agents', is on it. So a feature nobody mapped is found by `verify doctor`, not by a person.
import { globSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { TOOLS } from "../../../../briefing.ts";
import { sure } from "../../../../sure.ts";
import { REPO, SKILL } from "./bench.ts";
import { sources } from "./count.ts";

export interface Feature {
	readonly id: string;
	readonly title: string;
	readonly tests: readonly string[];
}
/** A test: its file, and the group it runs in; `undefined`: it stands by itself. */
export interface Test {
	readonly file: string;
	readonly group: string | undefined;
}
/** Every test there is, by its name. */
export type Tests = ReadonlyMap<string, readonly Test[]>;

const SECTIONS = ["Sub-features", "How to get to it (user POV)", "Driving it with verify", "Gotchas"];
/** The last test of each group: nothing went wrong on the page, or on the server's log, all the while. */
const ALWAYS = "wrote no error to the page";

const read = (...path: string[]) => readFileSync(join(...path), "utf8");
/** The name in `pattern`, each time it is in `text`. */
const namesIn = (text: string, pattern: RegExp) =>
	[...text.matchAll(pattern)].map(({ groups }) => sure(sure(groups).name));

export const features = (): readonly Feature[] =>
	globSync(join(SKILL, "features/*.md"))
		.filter((file) => basename(file) !== "README.md")
		.toSorted()
		.map((file) => {
			const text = read(file);
			return {
				id: basename(file, ".md"),
				title: namesIn(text, /^# (?<name>.+)$/gmu)[0] ?? "",
				tests: namesIn(text, /`verify prove "(?<name>[^`]+)"`/gu),
			};
		});

/** Every test there is. Some of a group go on from what those before them did: a group runs whole. */
export function tests(): Tests {
	const found = new Map<string, Test[]>();
	for (const path of globSync(join(REPO, "test/*.test.ts")).toSorted()) {
		/** The groups around a line, the outermost first. */
		let groups: readonly { readonly depth: number; readonly name: string }[] = [];
		for (const { groups: line } of read(path).matchAll(/^(?<tabs>\t*)(?<kind>describe|it)\(\s*"(?<name>[^"]+)"/gmu)) {
			const { tabs, kind, name } = line as { tabs: string; kind: string; name: string };
			groups = groups.filter(({ depth }) => depth < tabs.length);
			if (kind === "describe") {
				groups = [...groups, { depth: tabs.length, name }];
			} else {
				found.set(name, [...(found.get(name) ?? []), { file: basename(path), group: groups.at(-1)?.name }]);
			}
		}
	}
	return found;
}

/** What is wrong with a feature's page. */
function wrongOn({ id, tests: named }: Feature, there: Tests): readonly string[] {
	const headings = namesIn(read(SKILL, "features", `${id}.md`), /^## (?<name>.+)$/gmu);
	const isLinked = read(SKILL, "features/README.md").includes(`(./${id}.md)`);
	return [
		...(named.length === 0 ? [`${id}: proves nothing`] : []),
		...named.filter((name) => !there.has(name)).map((name) => `${id}: no such test: ${name}`),
		...(headings.join() === SECTIONS.join() ? [] : [`${id}: its sections are ${headings.join(", ")}`]),
		...(isLinked ? [] : [`${id}: not in features/README.md`]),
	];
}

/** What is wrong with the map; empty when all there is is on it. */
export function gaps(): readonly string[] {
	const there = tests();
	const mapped = features();
	const proven = new Set([ALWAYS, ...mapped.flatMap((feature) => feature.tests)]);
	const pages = mapped.map(({ id }) => read(SKILL, "features", `${id}.md`)).join("\n");
	const plugin = sources(REPO)
		.map((file) => read(REPO, file))
		.join("\n");
	const commands = namesIn(plugin, /\bcommand\("(?<name>[^"]+)"/gu);
	const tools = [
		...Object.values(TOOLS),
		...namesIn(plugin, /\.\.\.scripted\("(?<name>[a-z_]+)"/gu),
		"make",
		"begin",
		"rename",
	];
	const unsaid = (kind: string, names: readonly string[]) =>
		names.filter((name) => !pages.includes(`\`${name}\``)).map((name) => `on no feature: ${kind}: ${name}`);
	return [
		...mapped.flatMap((feature) => wrongOn(feature, there)),
		...[...there.keys()].filter((name) => !proven.has(name)).map((name) => `on no feature: test: ${name}`),
		...unsaid("command", commands),
		...unsaid("agents' tool", tools),
	];
}
