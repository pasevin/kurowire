// The tests that open a page, on many machines at once: which files each of them has, what came of them, and the one summary of
// it all. `.github/workflows/check-page.yml` runs it, `verify afar` starts that and waits for it.
import {
	appendFileSync,
	cpSync,
	existsSync,
	globSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { sure } from "../../../../sure.ts";
import { slug } from "../../../../test/proof.ts";
import { bench, REPO, type Setup, SKILL } from "./bench.ts";
import { type Tests, tests } from "./map.ts";
import { ENDING, type Job, opensPage, outcomeOf, picksOf, runs } from "./suites.ts";

/** How long each file takes there, in seconds, as it was measured last. */
const TIMES = join(SKILL, "references/times.json");
/** One nobody has measured yet. */
const UNKNOWN = 60;

/** What came of a file: how long it took, and what failed; `again`: those that passed once they ran by themselves. */
export interface Ran {
	readonly file: string;
	readonly seconds: number;
	readonly ran: number;
	readonly failed: readonly string[];
	readonly again: readonly string[];
}
/** What one machine says: when it began and was through, in ms, and each of its files. */
interface Share {
	readonly machine: number;
	readonly from: number;
	readonly to: number;
	readonly files: readonly Ran[];
}

/** The files for each of `count` machines, the longest first, each to the one that has least to do. */
export function shared(
	files: readonly string[],
	times: Readonly<Record<string, number>>,
	count: number,
): readonly (readonly string[])[] {
	const all = Array.from({ length: count }, () => ({ files: [] as string[], seconds: 0 }));
	const timed = files.map((file) => ({ file, seconds: times[file] ?? UNKNOWN }));
	for (const { file, seconds } of timed.toSorted((a, b) => b.seconds - a.seconds || a.file.localeCompare(b.file))) {
		const least = sure(all.toSorted((a, b) => a.seconds - b.seconds)[0]);
		least.files.push(file);
		least.seconds += seconds;
	}
	return all.map((each) => each.files);
}
const sharesOf = (count: number) =>
	shared(
		globSync("test/*.test.ts", { cwd: REPO })
			.map((path) => basename(path))
			.filter(opensPage),
		JSON.parse(readFileSync(TIMES, "utf8")),
		count,
	);

/** Where a machine runs its files, and where it counts what ran. */
interface Place {
	readonly folder: string;
	readonly counts: string | undefined;
}

const UNRUN = /^didn't run: /u;
/** What `suites` says of a test, without its file and how it failed: its name, or how the file ended. */
const nameOf = (file: string, said: string) => said.slice(file.length + 2).replace(UNRUN, "");

/** Runs `file` on a bench, and what fails once more by itself, with the group it runs in. */
function ranIn({ folder, counts }: Place, file: string, proof: string, there: Tests): Ran {
	const from = Date.now();
	const run = (names: readonly string[], picks: readonly string[], to: string) => {
		const job: Job = { file, picks, proof: join(to, file.replace(ENDING, "")) };
		mkdirSync(job.proof, { recursive: true });
		return outcomeOf(job, names, runs(job, folder, counts));
	};
	const all = [...there].filter(([, those]) => those.some((test) => test.file === file)).map(([name]) => name);
	const first = run(all, [], join(proof, "first"));
	const failed = first.failed.map((each) => nameOf(file, each));
	const isPicked = failed.every((name) => there.has(name));
	const again: string[] = [];
	if (failed.length > 0) {
		// A file that broke off has no name to go by: all of it runs again.
		const picks = isPicked ? picksOf(failed, file, there) : [];
		const wrong = run(isPicked ? failed : all, picks, join(proof, "again")).failed.map((each) => nameOf(file, each));
		again.push(...failed.filter((name) => (isPicked ? !wrong.includes(name) : wrong.length === 0)));
	}
	return { file, seconds: Math.round((Date.now() - from) / 1000), ran: first.ran, failed, again };
}

/** Keeps in `to` what is to be seen of `failed`, both times, and what the runner said of their file. */
function keeps({ file, failed }: Ran, proof: string, to: string): void {
	for (const time of failed.length === 0 ? [] : ["first", "again"]) {
		const folder = join(proof, time, file.replace(ENDING, ""));
		const names = ["log.txt", ...failed.flatMap((name) => [`${slug(name)}.png`, `${slug(name)}.txt`])];
		for (const name of names.filter((each) => existsSync(join(folder, each)))) {
			cpSync(join(folder, name), join(to, file.replace(ENDING, ""), time, name), { recursive: true });
		}
	}
}

/** Runs the files of machine `machine` of `count`, the first being 1, one after the other; what came of them goes to `to`. */
export function share(machine: number, count: number, to: string, setup: Setup = {}): boolean {
	const proof = mkdtempSync(join(tmpdir(), "verify-share-"));
	const { folder, close } = bench(setup);
	const there = tests();
	const from = Date.now();
	const files: Ran[] = [];
	mkdirSync(to, { recursive: true });
	try {
		for (const file of sure(sharesOf(count)[machine - 1])) {
			const ran = ranIn({ folder, counts: setup.counts }, file, proof, there);
			files.push(ran);
			keeps(ran, proof, to);
			console.log(`${file}: ${ran.ran - ran.failed.length} of ${ran.ran} passed, ${ran.seconds} s`);
			for (const name of ran.failed) {
				console.log(`   ${ran.again.includes(name) ? "only by time" : "FAILED"}: ${name}`);
			}
			// After each: a machine that is stopped has said what it knew.
			const said: Share = { machine, from, to: Date.now(), files };
			writeFileSync(join(to, `machine-${machine}.json`), JSON.stringify(said, null, "\t"));
		}
	} finally {
		close();
		rmSync(proof, { recursive: true, force: true });
	}
	return files.every(({ failed, again }) => failed.length === again.length);
}

const minutes = (ms: number) => `${(ms / 60_000).toFixed(1)} min`;

/** What the machines said, in `from`, as one page; whether all that had to run did, and passed. */
export function summed(from: string, count: number): { readonly isGood: boolean; readonly text: string } {
	const shares = globSync("machine-*.json", { cwd: from })
		.map((name) => JSON.parse(readFileSync(join(from, name), "utf8")) as Share)
		.toSorted((a, b) => a.machine - b.machine);
	const files = shares.flatMap((each) => each.files);
	const missing = sharesOf(count)
		.flat()
		.filter((file) => files.every((each) => each.file !== file));
	const of = (those: (ran: Ran) => readonly string[]) =>
		files.flatMap((ran) => those(ran).map((name) => `- \`${ran.file}\`: ${name}`));
	const failed = of((ran) => ran.failed.filter((name) => !ran.again.includes(name)));
	const late = of(({ again }) => again);
	const total = files.reduce((sum, each) => sum + each.ran, 0);
	const took = Math.max(...shares.map(({ to }) => to)) - Math.min(...shares.map((each) => each.from));
	const part = (title: string, lines: readonly string[]) =>
		lines.length === 0 ? [] : [`### ${title}`, "", ...lines, ""];
	const text = [
		`## ${total - failed.length - late.length} of ${total} page tests passed at once, ${failed.length} failed, ${late.length} only by time`,
		"",
		`${files.length} files on ${shares.length} machines, ${shares.length === 0 ? "" : minutes(took)} from the first to the last.`,
		"",
		...part(
			"Never ran",
			missing.map((file) => `- \`${file}\``),
		),
		...part("Failed, both times", failed),
		...part("Only by time: failed, and passed once more by themselves", late),
		"### How long each took",
		"",
		"| File | Seconds | Tests | Failed | Only by time |",
		"| --- | ---: | ---: | ---: | ---: |",
		...files
			.toSorted((a, b) => b.seconds - a.seconds)
			.map(
				(each) =>
					`| ${each.file} | ${each.seconds} | ${each.ran} | ${each.failed.length - each.again.length} | ${each.again.length} |`,
			),
		"",
		`Machines: ${shares.map(({ machine, from: began, to }) => `${machine}: ${minutes(to - began)}`).join(", ")}`,
		"",
	].join("\n");
	return { isGood: failed.length === 0 && missing.length === 0, text };
}

/** Writes the summary where GitHub shows it, and on the screen. */
export function summary(from: string, count: number): boolean {
	const { isGood, text } = summed(from, count);
	console.log(text);
	const page = process.env.GITHUB_STEP_SUMMARY;
	if (page !== undefined) {
		appendFileSync(page, text);
	}
	return isGood;
}
