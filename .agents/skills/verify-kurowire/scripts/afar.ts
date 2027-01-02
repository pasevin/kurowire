// `verify afar`: the tests that open a page, on GitHub's machines instead of this one. What is committed goes there as one commit
// on what is public already, on a branch of its own that is gone again once all is through.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, globSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { setTimeout as nap } from "node:timers/promises";
import { fail, git, PROOFS, REPO } from "./bench.ts";
import { summary } from "./shares.ts";

const WORKFLOW = "check-page.yml";
/** How many machines there are: `MACHINES` in the workflow. */
const COUNT = /^\s+MACHINES: (?<count>\d+)$/mu;
/** What nobody else should read, a pattern on each line. The list stays on this machine: it would say it itself. */
const UNSAID = join(homedir(), ".cache/verify-kurowire/unsaid.txt");
/** Keys, by what they begin with. */
const KEYS = /\b(?:gh[opsu]_|github_pat_|sk-|npm_|AKIA|xox[bp]-)\w{8}|-----BEGIN [A-Z ]*PRIVATE KEY/u;
const PAUSE = 15_000;
/** How long a run may take to be there once its branch is, and to be through, in ms. */
const [BEGINS, LASTS] = [120_000, 45 * 60_000];

interface Run {
	readonly databaseId: number;
	readonly status: string;
	readonly url: string;
}
interface Machine {
	readonly name: string;
	readonly status: string;
	readonly conclusion: string;
}

const gh = (...args: readonly string[]) => execFileSync("gh", args, { cwd: REPO, encoding: "utf8" });
const runOn = (branch: string): Run | undefined =>
	(
		JSON.parse(
			gh(
				"run",
				"list",
				"--workflow",
				WORKFLOW,
				"--branch",
				branch,
				"--limit",
				"1",
				"--json",
				"databaseId,status,url",
			),
		) as readonly Run[]
	)[0];

/** The lines that would be public for the first time and shouldn't be. */
function unsaid(from: string, to: string): readonly string[] {
	const words = existsSync(UNSAID) ? readFileSync(UNSAID, "utf8").split("\n").filter(Boolean) : [];
	const patterns = [KEYS, ...words.map((word) => new RegExp(word, "u"))];
	const added = execFileSync("git", ["diff", "--unified=0", from, to], {
		cwd: REPO,
		encoding: "utf8",
		maxBuffer: 2 ** 28,
	});
	return added
		.split("\n")
		.filter(
			(line) => line.startsWith("+") && (line.includes(homedir()) || patterns.some((pattern) => pattern.test(line))),
		);
}

/** Sends what is at `commit` to a branch called `branch`. */
export function sends(commit: string, branch: string): void {
	git("fetch", "--quiet", "origin", "main");
	const base = git("merge-base", "origin/main", commit);
	// One commit: what one tried on the way there is nobody's business.
	const one = git("commit-tree", `${commit}^{tree}`, "-p", base, "-m", "Try the page tests");
	const wrong = unsaid(base, one);
	if (wrong.length > 0) {
		fail(`Nothing was sent: this would be public.\n${wrong.map((line) => line.slice(0, 200)).join("\n")}`);
	}
	// Its hook asks for a changeset, which a try needs none of.
	git("push", "--quiet", "--no-verify", "origin", `${one}:refs/heads/${branch}`);
}

/** The run on `branch`, as soon as GitHub has it. */
async function begun(branch: string): Promise<Run> {
	for (const until = Date.now() + BEGINS; Date.now() < until; await nap(PAUSE / 3)) {
		const run = runOn(branch);
		if (run !== undefined) {
			return run;
		}
	}
	return fail(`GitHub began nothing on ${branch}`);
}

/** Waits until run `id` is through, and says so of each machine. */
async function through(id: number): Promise<void> {
	const said = new Set<string>();
	for (const until = Date.now() + LASTS; Date.now() < until; await nap(PAUSE)) {
		// A line that breaks off is no reason to give up.
		const { stdout, status } = spawnSync("gh", ["run", "view", String(id), "--json", "status,jobs"], {
			cwd: REPO,
			encoding: "utf8",
		});
		const run = status === 0 ? (JSON.parse(stdout) as { status: string; jobs: readonly Machine[] }) : undefined;
		for (const { name, status: at, conclusion } of run?.jobs ?? []) {
			if (at === "completed" && !said.has(name)) {
				said.add(name);
				console.log(`${name}: ${conclusion}`);
			}
		}
		if (run?.status === "completed") {
			return;
		}
	}
	fail(`It isn't through after ${LASTS / 60_000} minutes`);
}

/** Puts what the machines of run `id` kept into `proof`. */
function brought(id: number, proof: string): void {
	const from = mkdtempSync(join(tmpdir(), "verify-afar-"));
	gh("run", "download", String(id), "--dir", from);
	// Each machine's is in a folder of its own.
	for (const path of globSync("machine-*/*", { cwd: from })) {
		cpSync(join(from, path), join(proof, basename(path)), { recursive: true });
	}
	rmSync(from, { recursive: true, force: true });
}

/**
 * Runs the page tests of `asked`, a commit or a branch, on GitHub's machines; whether all passed. Asked for the same commit once
 * more it waits for the run there is, or says again what came of it.
 */
export async function afar(asked = "HEAD"): Promise<boolean> {
	const commit = git("rev-parse", "--short=10", `${asked}^{commit}`);
	const workflow = spawnSync("git", ["show", `${commit}:.github/workflows/${WORKFLOW}`], {
		cwd: REPO,
		encoding: "utf8",
	});
	const count =
		COUNT.exec(workflow.stdout)?.groups?.count ?? fail(`${asked} has no ${WORKFLOW} yet: merge main into it`);
	if (asked === "HEAD" && git("status", "--porcelain") !== "") {
		console.log("What isn't committed stays here.");
	}
	const branch = `try/${commit}`;
	let run = runOn(branch);
	if (run === undefined) {
		sends(commit, branch);
		run = await begun(branch);
	}
	console.log(`${commit} on GitHub's machines, about 11 minutes: ${run.url}`);
	await through(run.databaseId);
	if (git("ls-remote", "origin", `refs/heads/${branch}`) !== "") {
		git("push", "--quiet", "--no-verify", "origin", "--delete", branch);
	}
	const proof = join(PROOFS, `${run.databaseId}-afar-${commit}`);
	mkdirSync(dirname(proof), { recursive: true });
	brought(run.databaseId, proof);
	const isGood = summary(proof, Number(count));
	console.log(`The pictures and logs of what failed: ${proof}`);
	return isGood;
}
