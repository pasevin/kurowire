// Runs the test suites on a copy of the repository, one file after another, and says what passed.
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { sure } from "../../../../sure.ts";
import { bench, environment, NODE, type Setup } from "./bench.ts";
import { type Tests, tests } from "./map.ts";

/** A test file to run. */
interface Job {
	readonly file: string;
	/** What picks some of its tests, for the runner; empty: all of them run. */
	readonly picks: readonly string[];
	/** Where what is to be seen of them goes. */
	readonly proof: string;
}
/** What came of it: how many tests ran and passed, and what is wrong, a line for each. */
interface Outcome {
	readonly ran: number;
	readonly passed: number;
	readonly failed: readonly string[];
}

const ENDING = /\.test\.ts$/u;
const opensPage = (file: string) => file.includes(".e2e.");
const escaped = (words: string) => words.replace(/[.*+?^${}()|[\]\\/]/gu, "\\$&");

/** The files `names` are in, those that open a page last. */
const filesOf = (names: readonly string[], there: Tests): readonly string[] =>
	[...new Set(names.flatMap((name) => there.get(name) ?? []).map(({ file }) => file))].toSorted(
		(a, b) => Number(opensPage(a)) - Number(opensPage(b)),
	);

/** What picks `names`, tests of `file`. They run by whole groups: one may go on from those before it. */
function picksOf(names: readonly string[], file: string, there: Tests): readonly string[] {
	const groups = names.map((name) => sure(there.get(name)?.find((test) => test.file === file)).group ?? name);
	return [...new Set(groups)].map((group) => `--test-name-pattern=/(^| )${escaped(group)}( |$)/`);
}

/** Runs a file in `folder`; the runner's exit code. */
function runs({ file, picks, proof }: Job, folder: string, counts: string | undefined): number | null {
	const runner = ["--test", "--test-timeout=60000", "--test-force-exit", "--test-reporter=spec", ...picks];
	const { stdout, stderr, status } = spawnSync(process.execPath, [...NODE, ...runner, join("test", file)], {
		cwd: folder,
		encoding: "utf8",
		maxBuffer: 256 * 1024 * 1024,
		env: environment({
			PI_ROAM_SHOTS: `${proof}/`,
			KUROWIRE_PROOF: proof,
			...(opensPage(file) ? { PI_ROAM_BROWSER_TESTS: "1" } : {}),
			...(counts === undefined ? {} : { KUROWIRE_COUNT: counts }),
		}),
	});
	writeFileSync(join(proof, "log.txt"), `${stdout}\n${stderr}`);
	return status;
}

/** Reads what `test/proof.ts` wrote down of each test: "pass" or "FAIL", and its name. `names`: those that had to run. */
function outcomeOf({ file, proof }: Job, names: readonly string[], status: number | null): Outcome {
	const list = join(proof, "tests.txt");
	const ran = existsSync(list) ? readFileSync(list, "utf8").trim().split("\n") : [];
	const seen = new Set(ran.map((line) => line.slice(5)));
	const bad = ran.filter((line) => line.startsWith("FAIL "));
	const failed = [
		...bad.map((line) => `${file}: ${line.slice(5)}`),
		// One asked for that never ran is no pass.
		...names.filter((name) => !seen.has(name)).map((name) => `${file}: didn't run: ${name}`),
		...(status !== 0 && bad.length === 0 ? [`${file}: ended with ${status}: ${join(proof, "log.txt")}`] : []),
	];
	return { ran: ran.length, passed: ran.length - bad.length, failed };
}

/** Runs the tests `names` (all: undefined), what is to be seen of them going to `proof`; whether all passed. */
export function suites(names: readonly string[] | undefined, proof: string, { pi, counts }: Setup = {}): boolean {
	const there = tests();
	const asked = names ?? [...there.keys()];
	const { folder, close } = bench({ pi, counts });
	let passed = 0;
	const failed: string[] = [];
	try {
		for (const file of filesOf(asked, there)) {
			const mine = asked.filter((name) => there.get(name)?.some((test) => test.file === file));
			const picks = names === undefined ? [] : picksOf(mine, file, there);
			const job = { file, picks, proof: join(proof, file.replace(ENDING, "")) };
			mkdirSync(job.proof, { recursive: true });
			const outcome = outcomeOf(job, mine, runs(job, folder, counts));
			console.log(`${file}: ${outcome.passed} of ${outcome.ran} passed`);
			passed += outcome.passed;
			failed.push(...outcome.failed);
		}
	} finally {
		close();
	}
	appendFileSync(join(proof, "result.txt"), [`${passed} passed, ${failed.length} failed`, ...failed, ""].join("\n"));
	for (const each of failed) {
		console.log(`FAILED ${each}`);
	}
	console.log(`${passed} passed, ${failed.length} failed. Proof: ${proof}`);
	return failed.length === 0;
}
