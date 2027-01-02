// Whether a sector's work is in the project's branch, however it came there: by Kurowire, by hand, as one commit. Only what
// git shows is said, so a branch nobody committed on isn't merged, though all of it is there.

import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { git, gitDoes, type Shell, stateOf } from "./git.ts";
import type { GitState } from "./shapes.ts";
import { SECOND } from "./time.ts";

type Merged = NonNullable<GitState["merged"]>;
interface Place {
	readonly root: string;
	readonly folder: string;
	readonly branch: string;
}

/**
 * Where it is written down that a branch was merged as it is now: in git's own settings of the branch, which go when it
 * does. The history doesn't keep it for one that came as a single commit.
 */
const keyOf = (branch: string) => `branch.${branch}.kurowire-merged`;

/** Writes down that `branch`, at its commit `tip`, is in the project's branch. Two at once: the next look writes it again. */
export async function keepMerged(
	shell: Shell,
	{ root, branch, tip, commit, at }: { root: string; branch: string; tip: string } & Merged,
): Promise<void> {
	await gitDoes(shell, root, ["config", keyOf(branch), [tip, commit, at ?? ""].join(" ")]);
}

async function kept(
	shell: Shell,
	root: string,
	branch: string,
): Promise<(Merged & { readonly tip: string }) | undefined> {
	const { code, out } = await git(shell, root, ["config", "--get", keyOf(branch)]);
	const [tip = "", commit = "", at = ""] = out.trim().split(" ");
	return code === 0 && commit !== "" ? { tip, commit, at: at === "" ? null : (Number(at) as EpochMs) } : undefined;
}

/** What `git` answers with these arguments, line by line; none where it fails. */
async function lines(shell: Shell, cwd: string, args: readonly string[]): Promise<readonly string[]> {
	const { code, out } = await git(shell, cwd, args);
	return code === 0 ? out.split("\n").filter((line) => line !== "") : [];
}

const isIn = async (shell: Shell, root: string, commit: string) =>
	(await git(shell, root, ["merge-base", "--is-ancestor", commit, "HEAD"])).code === 0;

/** What the log of a worktree says as a commit is made there. A branch that is only brought up to date has none of it. */
const MADE = /^(?:commit|cherry-pick|revert|am)\b|\((?:pick|reword|edit|squash|fixup|continue)\)/u;

/** The commits made in the sector's folder, the newest first. */
async function madeIn(shell: Shell, folder: string): Promise<readonly string[]> {
	const log = await lines(shell, folder, ["log", "-g", "--format=%H%x09%gs", "HEAD"]);
	return log
		.map((line) => line.split("\t"))
		.flatMap(([hash = "", ...said]) => (MADE.test(said.join("\t")) ? [hash] : []));
}

const WHEN = /(?<=@\{)\d+(?=\})/u;

/** When `commit` came into the project's branch `base`; `null`: its log doesn't reach back that far. */
async function cameAt(shell: Shell, root: string, base: string, commit: string): Promise<EpochMs | null> {
	const [since, log] = await Promise.all([
		lines(shell, root, ["rev-list", "--ancestry-path", `${commit}..HEAD`]),
		lines(shell, root, ["log", "-g", "--date=unix", "--format=%H%x09%gd", `refs/heads/${base}`]),
	]);
	const having = new Set([commit, ...since]);
	const before = log.findIndex((line) => !having.has(line.split("\t")[0] ?? ""));
	const seconds = before > 0 ? WHEN.exec(log[before - 1] ?? "")?.[0] : undefined;
	return seconds === undefined ? null : ((Number(seconds) * SECOND) as EpochMs);
}

/** The work of a branch that has nothing the project's hasn't: merged, if any of it was made here. */
async function byHistory(shell: Shell, { root }: Place, base: string, made: readonly string[]) {
	const missing = new Set(await lines(shell, root, ["rev-list", "--no-walk", ...made, "--not", "HEAD"]));
	const commit = made.find((each) => !missing.has(each));
	return commit !== undefined && (await isIn(shell, root, commit))
		? { commit, at: await cameAt(shell, root, base, commit) }
		: undefined;
}

/** The work of a branch whose commits aren't in the project's: merged as one commit, if to merge it would change nothing. */
async function byContent(shell: Shell, { root }: Place, tip: string) {
	const [[fork], [here], [both]] = await Promise.all([
		lines(shell, root, ["merge-base", "HEAD", tip]),
		lines(shell, root, ["rev-parse", "HEAD^{tree}"]),
		lines(shell, root, ["merge-tree", "--write-tree", "HEAD", tip]),
	]);
	if (fork === undefined || here === undefined || both !== here) {
		return;
	}
	const { out } = await git(shell, root, ["diff", "--name-only", "-z", fork, tip]);
	const paths = out.split("\0").filter((path) => path !== "");
	if (paths.length === 0) {
		return;
	}
	const touching = [
		"log",
		"--format=%H%x09%ct",
		`${fork}..HEAD`,
		"--",
		...paths.map((path) => `:(top,literal)${path}`),
	];
	const [last, ...earlier] = await lines(shell, root, touching);
	const [commit = "HEAD", seconds] = last?.split("\t") ?? [];
	// Of several that changed those files, nothing says which one brought the work.
	const at = seconds === undefined || earlier.length > 0 ? null : ((Number(seconds) * SECOND) as EpochMs);
	return { commit, at };
}

async function mergedOf(shell: Shell, place: Place, state: GitState): Promise<Merged | null> {
	const { root, folder, branch } = place;
	const [[tip], known] = await Promise.all([
		lines(shell, root, ["rev-parse", "--verify", `refs/heads/${branch}`]),
		kept(shell, root, branch),
	]);
	if (tip === undefined || state.dirty > 0) {
		return null;
	}
	if (known?.tip === tip && (await isIn(shell, root, known.commit))) {
		return { commit: known.commit, at: known.at };
	}
	const made = await madeIn(shell, folder);
	if (made.length === 0) {
		return null;
	}
	const found = await (state.ahead === 0 ? byHistory(shell, place, state.base, made) : byContent(shell, place, tip));
	if (found === undefined) {
		return null;
	}
	await keepMerged(shell, { root, branch, tip, ...found });
	return found;
}

/** How a sector's branch stands, and whether its work is in the project's. */
export async function standingOf(shell: Shell, place: Place & { readonly sector: string }): Promise<GitState> {
	const state = await stateOf(shell, place);
	const merged = state.base === "" ? null : await mergedOf(shell, place, state);
	// As one commit it is there though its own commits aren't: there is nothing left to merge.
	return merged === null ? state : { ...state, ahead: 0, added: 0, removed: 0, conflicts: [], merged };
}
