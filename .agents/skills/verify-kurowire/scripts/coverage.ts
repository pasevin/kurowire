// Which of the plugin's functions never ran in all of its suites, and which of those nobody has explained.
import { cpSync, globSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sure } from "../../../../sure.ts";
import { REPO, SKILL } from "./bench.ts";
import { type Fn, tally } from "./count.ts";
import { tests } from "./map.ts";
import { opensPage, suites } from "./suites.ts";
import { releases, upgrade } from "./upgrade.ts";

/** The folder in a proof with what ran. */
export const COUNTS = "ran";

/** A function as `references/unreached.md` names it. */
const named = ({ file, name }: Fn) => `${file} ${name.replace(/\s+/gu, " ").slice(0, 60)}`;

/** Those that can't be reached, by that name; each has its reason there. */
const explained = (): ReadonlySet<string> =>
	new Set(
		[...readFileSync(join(SKILL, "references/unreached.md"), "utf8").matchAll(/^- `(?<name>[^`]+)`: .+$/gmu)].map(
			({ groups }) => sure(sure(groups).name),
		),
	);

/** Says which functions never ran by `counts`, the list going to `proof`; whether each has a reason. */
function unreached(counts: string, proof: string): boolean {
	const { all, ran } = tally(REPO, counts);
	const known = explained();
	const left = all.filter(({ id }) => !ran.has(id));
	const lines = left.map((fn) => `${known.has(named(fn)) ? "known" : "NEW  "} ${fn.id} ${named(fn)}`);
	writeFileSync(join(proof, "unreached.txt"), `${lines.join("\n")}\n`);
	const fresh = lines.filter((line) => line.startsWith("NEW"));
	const count = all.length - left.length;
	console.log(`${count} of ${all.length} functions ran (${((count / all.length) * 100).toFixed(1)}%).`);
	console.log(
		`${left.length - fresh.length} never ran for a reason that is written down; ${fresh.length} without one:`,
	);
	for (const line of fresh) {
		console.log(line);
	}
	return fresh.length === 0;
}

/** Runs everything and counts; whether all passed, and nothing is unreached without a reason. */
export function coverage(proof: string, pi: string | undefined): boolean {
	const counts = join(proof, COUNTS);
	const isProven = suites(undefined, proof, { pi, counts });
	const isRead = upgrade(releases(), { pi, counts }, proof);
	return unreached(counts, proof) && isProven && isRead;
}

/** What opens no page: its tests and each update, counted, for one of several machines; whether all passed. */
export function pageless(proof: string, pi: string | undefined): boolean {
	const names = [...tests()].filter(([, those]) => those.some(({ file }) => !opensPage(file))).map(([name]) => name);
	const counts = join(proof, COUNTS);
	const isProven = suites(names, proof, { pi, counts });
	return upgrade(releases(), { pi, counts }, proof) && isProven;
}

/** The same as `coverage` says of what ran on several machines, each of whose proof is a folder in `from`. */
export function reached(from: string): boolean {
	const counts = mkdtempSync(join(tmpdir(), "verify-ran-"));
	for (const path of globSync(`*/${COUNTS}/ran-*`, { cwd: from })) {
		cpSync(join(from, path), join(counts, `ran-${path.replaceAll("/", "-")}`));
	}
	const isGood = unreached(counts, from);
	rmSync(counts, { recursive: true, force: true });
	return isGood;
}
