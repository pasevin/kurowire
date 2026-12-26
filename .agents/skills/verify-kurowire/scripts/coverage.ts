// Which of the plugin's functions never ran in all of its suites, and which of those nobody has explained.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { sure } from "../../../../sure.ts";
import { REPO, SKILL } from "./bench.ts";
import { type Fn, tally } from "./count.ts";
import { suites } from "./suites.ts";
import { releases, upgrade } from "./upgrade.ts";

/** A function as `references/unreached.md` names it. */
const named = ({ file, name }: Fn) => `${file} ${name.replace(/\s+/gu, " ").slice(0, 60)}`;

/** Those that can't be reached, by that name; each has its reason there. */
const explained = (): ReadonlySet<string> =>
	new Set(
		[...readFileSync(join(SKILL, "references/unreached.md"), "utf8").matchAll(/^- `(?<name>[^`]+)`: .+$/gmu)].map(
			({ groups }) => sure(sure(groups).name),
		),
	);

/** Runs everything and counts; whether all passed, and nothing is unreached without a reason. */
export function coverage(proof: string, pi: string | undefined): boolean {
	const counts = join(proof, "ran");
	const isProven = suites(undefined, proof, { pi, counts });
	const isRead = upgrade(releases(), { pi, counts });
	const { all, ran } = tally(REPO, counts);
	const known = explained();
	const left = all.filter(({ id }) => !ran.has(id));
	const lines = left.map((fn) => `${known.has(named(fn)) ? "known" : "NEW  "} ${fn.id} ${named(fn)}`);
	writeFileSync(join(proof, "unreached.txt"), `${lines.join("\n")}\n`);
	const fresh = lines.filter((line) => line.startsWith("NEW"));
	const reached = all.length - left.length;
	console.log(`${reached} of ${all.length} functions ran (${((reached / all.length) * 100).toFixed(1)}%).`);
	console.log(
		`${left.length - fresh.length} never ran for a reason that is written down; ${fresh.length} without one:`,
	);
	for (const line of fresh) {
		console.log(line);
	}
	return isProven && isRead && fresh.length === 0;
}
