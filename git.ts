// Sectors on git: a worktree of the project's repository on a branch of its own, made ready to run (what git ignores,
// dependencies and local settings, is copied along), committed, merged into the project's branch and taken away again.
// Everything runs through `Shell`, a command on the project's machine, so it works wherever the project does and is
// tested on a repository of the test's own. Nothing here pushes, and nothing is lost without a recovery ref.

import { invalid } from "@earendil-works/pi-roam/v1";
import { firstOf, inTurn } from "./lists.ts";
import type { GitState } from "./shapes.ts";
import { MINUTE } from "./time.ts";

/** Runs a command on the project's machine, in `cwd`: never a shell line, always its arguments. */
export type Shell = (
	argv: readonly string[],
	cwd: string,
	options?: { readonly timeoutMs?: number },
) => Promise<{ readonly code: number; readonly out: string; readonly err: string }>;

/** How long git may take where it writes many files, or a hook of the project's runs. */
const SLOW = 10 * MINUTE;

/** What a project's own tools write anew: a sector builds its own, so two dev servers never share a cache. */
const BUILT = new Set([
	".next",
	".nuxt",
	".turbo",
	".cache",
	".parcel-cache",
	".vite",
	".svelte-kit",
	".gradle",
	"dist",
	"build",
	"out",
	"target",
	"coverage",
	"DerivedData",
	"__pycache__",
]);

const LAST_SLASH = /\/$/u;

const refused = (words: string) => invalid("args", `kurowire: ${words}`);

const git = (shell: Shell, cwd: string, args: readonly string[], timeoutMs?: number) =>
	shell(["git", "-c", "core.quotepath=off", ...args], cwd, timeoutMs === undefined ? {} : { timeoutMs });

/** What git answers, to the letter; refused with its words when it fails. */
async function answered(shell: Shell, cwd: string, args: readonly string[], timeoutMs?: number): Promise<string> {
	const { code, out, err } = await git(shell, cwd, args, timeoutMs);
	if (code !== 0) {
		throw refused(`git ${args[0]} failed: ${inShort(err || out)}`);
	}
	return out;
}

const must = async (...asked: Parameters<typeof answered>) => (await answered(...asked)).trim();

/** As much of what git says as a refusal repeats. */
const SAID = { lines: 4, letters: 600 };
const inShort = (text: string) => text.trim().split("\n").slice(0, SAID.lines).join(" ").slice(0, SAID.letters);
const listed = (text: string) => text.split("\0").filter((each) => each !== "");

/** Where a project's folder is in its repository: the repository's root, and the folder below it (`""`: the root). */
export interface Repository {
	readonly root: string;
	readonly below: string;
}

export async function repositoryOf(shell: Shell, folder: string): Promise<Repository | undefined> {
	const top = await git(shell, folder, ["rev-parse", "--show-toplevel"]);
	if (top.code !== 0) {
		return undefined;
	}
	const below = await must(shell, folder, ["rev-parse", "--show-prefix"]);
	return { root: top.out.trim(), below: below.replace(LAST_SLASH, "") };
}

export const hasCommits = async (shell: Shell, root: string) =>
	(await git(shell, root, ["rev-parse", "--verify", "--quiet", "HEAD^{commit}"])).code === 0;

/** How much is repeated of what a first commit failed with: who one is, most of the time. */
const HOOK_SAID = 300;

/** Gives a repository without a commit an empty first one. */
export async function commitEmpty(shell: Shell, root: string): Promise<void> {
	const { code, err } = await shell(["git", "commit", "--allow-empty", "-m", "Initial commit"], root);
	if (code !== 0) {
		throw refused(`git couldn't make a first commit: ${err.trim().slice(0, HOOK_SAID)}`);
	}
}

/** The branch checked out in `folder`; `""`: none (a detached head). */
export const branchIn = async (shell: Shell, folder: string) => {
	const { code, out } = await git(shell, folder, ["symbolic-ref", "--quiet", "--short", "HEAD"]);
	return code === 0 ? out.trim() : "";
};

/** How many letters say what became of a file. */
const STATUS = 2;

/** Files changed and not committed in `folder`, each with git's two letters. */
export async function changesIn(shell: Shell, folder: string, untracked = true) {
	const out = await answered(shell, folder, [
		"status",
		"--porcelain",
		"-z",
		`--untracked-files=${untracked ? "normal" : "no"}`,
	]);
	const files: { path: string; status: string }[] = [];
	const parts = listed(out).values();
	for (const part of parts) {
		const status = part.slice(0, STATUS).trim();
		files.push({ path: part.slice(STATUS + 1), status });
		if (status.startsWith("R") || status.startsWith("C")) {
			// Where it was before.
			parts.next();
		}
	}
	return files;
}

export interface NewWorktree {
	readonly repository: Repository;
	readonly branch: string;
	/** What the branch starts from. */
	readonly base: string | undefined;
	/** Whether the project's uncommitted changes come along. */
	readonly carry: boolean;
}

/** A worktree as made: its folder, where in it the project's folder is, and what couldn't be brought along. */
export interface Worktree {
	readonly folder: string;
	readonly workdir: string;
	readonly problem: string;
}

/** Where a repository's worktrees go: beside it, so no tool walking the project meets them. */
export function worktreeFolder(root: string, branch: string): string {
	const cut = root.lastIndexOf("/");
	return `${root.slice(0, cut)}/.kurowire/${root.slice(cut + 1)}/${branch.replaceAll("/", "-")}`;
}

/** `branch`, or the first of `branch-2`, `branch-3`… that names neither a branch nor a folder there. */
export async function freeBranch(shell: Shell, root: string, branch: string): Promise<string> {
	for (let n = 1; ; n++) {
		const name = n === 1 ? branch : `${branch}-${n}`;
		// biome-ignore lint/performance/noAwaitInLoops: the first is free nearly always.
		const [taken, folder] = await Promise.all([
			git(shell, root, ["rev-parse", "--verify", "--quiet", `refs/heads/${name}`]),
			shell(["test", "-e", worktreeFolder(root, name)], root),
		]);
		if (taken.code !== 0 && folder.code !== 0) {
			return name;
		}
	}
}

/** How many of what couldn't be copied are named. */
const LOST = 8;

/** Adds a worktree on a new branch and copies what git ignores into it, by clone where the disk can. */
export async function addWorktree(shell: Shell, { repository, branch, base, carry }: NewWorktree): Promise<Worktree> {
	const { root, below } = repository;
	await checkNew(shell, root, branch, base);
	const folder = worktreeFolder(root, branch);
	await must(shell, root, ["worktree", "add", "-b", branch, folder, base ?? "HEAD"], SLOW);
	const bring = await bringer(shell, root, folder);
	const ignored = await others(shell, root, ["--ignored", "--directory"]);
	const lost = await bring(ignored.filter((path) => !path.split("/").some((part) => BUILT.has(part))));
	if (carry) {
		lost.push(...(await stashed(shell, root, folder)), ...(await bring(await others(shell, root, []))));
	}
	return {
		folder,
		workdir: below === "" ? folder : `${folder}/${below}`,
		problem: lost.length === 0 ? "" : `Could not be copied: ${lost.slice(0, LOST).join(", ")}`,
	};
}

/** Refuses a new branch by a name git takes for none, or from what isn't there. */
async function checkNew(shell: Shell, root: string, branch: string, base: string | undefined): Promise<void> {
	if ((await git(shell, root, ["check-ref-format", "--branch", branch])).code !== 0) {
		throw refused(`${branch} is no name for a branch`);
	}
	const from = `${base ?? "HEAD"}^{commit}`;
	if (base !== undefined && (await git(shell, root, ["rev-parse", "--verify", "--quiet", from])).code !== 0) {
		throw refused(`there is no commit or branch named ${base}`);
	}
}

/** The files of `root` git doesn't know, or with `--ignored` those it leaves alone. */
const others = async (shell: Shell, root: string, which: readonly string[]) =>
	listed((await git(shell, root, ["ls-files", "-z", "--others", "--exclude-standard", ...which], SLOW)).out);

/** Puts the uncommitted changes of `root` in `folder` too; what couldn't be. */
async function stashed(shell: Shell, root: string, folder: string): Promise<readonly string[]> {
	const stash = await must(shell, root, ["stash", "create"]);
	const applied = stash === "" || (await git(shell, folder, ["stash", "apply", stash], SLOW)).code === 0;
	return applied ? [] : ["your uncommitted changes"];
}

/** Copies paths of `root` to the same places in `folder`, by clones that share their storage where the disk can. Which failed. */
async function bringer(shell: Shell, root: string, folder: string) {
	const mac = (await shell(["uname", "-s"], root)).out.trim() === "Darwin";
	const clone = mac ? ["cp", "-cRp"] : ["cp", "-Rp", "--reflink=auto"];
	const copy = async (path: string): Promise<boolean> => {
		const clean = path.replace(LAST_SLASH, "");
		const parent = clean.includes("/") ? `${folder}/${clean.slice(0, clean.lastIndexOf("/"))}` : folder;
		await shell(["mkdir", "-p", parent], root);
		const by = async (way: readonly string[]) =>
			(await shell([...way, `${root}/${clean}`, `${parent}/`], root, { timeoutMs: SLOW })).code === 0;
		return (await by(clone)) || (await by(["cp", "-Rp"]));
	};
	return async (paths: readonly string[]): Promise<string[]> => {
		const lost: string[] = [];
		await inTurn(paths, async (path) => {
			if (!(await copy(path))) {
				lost.push(path);
			}
		});
		return lost;
	};
}

export async function commitAll(shell: Shell, folder: string, message: string): Promise<string> {
	await must(shell, folder, ["add", "--all"], SLOW);
	if ((await git(shell, folder, ["diff", "--cached", "--quiet"])).code === 0) {
		throw refused("there is nothing to commit in this sector");
	}
	await must(shell, folder, ["commit", "-m", message], SLOW);
	return must(shell, folder, ["rev-parse", "--short", "HEAD"]);
}

/** The files a merge of `branch` into `root`'s branch would conflict in; none: it merges. */
export async function conflictsOf(shell: Shell, root: string, branch: string): Promise<string[]> {
	const { code, out } = await git(shell, root, [
		"merge-tree",
		"--write-tree",
		"--name-only",
		"--no-messages",
		"-z",
		"HEAD",
		branch,
	]);
	// The tree first, then the files.
	return code === 1 ? [...new Set(listed(out).slice(1))] : [];
}

/** How many files a refusal names. */
const NAMED = 5;

/**
 * Merges `branch` into the branch checked out in `root`. Refused, changing nothing, with uncommitted work on either
 * side or a conflict; the files are named.
 */
export async function merge(
	shell: Shell,
	{
		root,
		folder,
		branch,
		message,
		squash,
	}: { root: string; folder: string; branch: string; message: string; squash: boolean },
): Promise<{ readonly commit: string; readonly into: string }> {
	const into = await branchIn(shell, root);
	if (into === "") {
		throw refused("the project has no branch checked out to merge in");
	}
	const named = (files: readonly { path: string }[]) =>
		firstOf(
			files.map(({ path }) => path),
			NAMED,
		);
	const here = await changesIn(shell, folder);
	if (here.length > 0) {
		throw refused(`the sector has uncommitted changes (${named(here)}); commit them first`);
	}
	const there = await changesIn(shell, root, false);
	if (there.length > 0) {
		throw refused(`the project has uncommitted changes on ${into} (${named(there)}); commit or stash them first`);
	}
	const ahead = await must(shell, root, ["rev-list", "--count", `HEAD..${branch}`]);
	if (ahead === "0") {
		throw refused(`${into} has everything on ${branch} already; there is nothing to merge`);
	}
	const conflicts = await conflictsOf(shell, root, branch);
	if (conflicts.length > 0) {
		throw refused(
			`merging would conflict with ${into} in ${firstOf(conflicts, NAMED)}. ` +
				`Merge ${into} into ${branch} in the sector, resolve it there, commit, then merge again`,
		);
	}
	const merged = squash
		? await git(shell, root, ["merge", "--squash", branch], SLOW)
		: await git(shell, root, ["merge", "--no-ff", "-m", message, branch], SLOW);
	if (merged.code !== 0) {
		// An untracked file in the way, a hook: back to where it was.
		if (squash) {
			await git(shell, root, ["reset", "--merge"]);
		} else {
			await git(shell, root, ["merge", "--abort"]);
		}
		throw refused(`git couldn't merge: ${inShort(merged.err || merged.out)}`);
	}
	if (squash) {
		await must(shell, root, ["commit", "-m", message], SLOW);
	}
	return { commit: await must(shell, root, ["rev-parse", "--short", "HEAD"]), into };
}

/** What closing a worktree would lose: commits no other branch has, and uncommitted files. */
export async function unmergedIn(
	shell: Shell,
	{ root, folder, branch }: { root: string; folder: string; branch: string },
) {
	const there = (await shell(["test", "-d", folder], root)).code === 0;
	const [commits, files] = await Promise.all([
		git(shell, root, ["rev-list", "--count", branch, "--not", "HEAD"]),
		there ? changesIn(shell, folder) : [],
	]);
	return { there, commits: commits.code === 0 ? Number(commits.out.trim()) : 0, files };
}

/** As much of a time as the name of a recovery ref has. */
const STAMP = "20261231T235959".length;

/**
 * Takes a worktree and its branch away. Work that isn't merged is kept under a ref of Kurowire's own, uncommitted files in
 * a commit of their own: its name, `""` when there was none.
 */
export async function removeWorktree(
	shell: Shell,
	{ root, folder, branch, squashed }: { root: string; folder: string; branch: string; squashed: boolean },
): Promise<string> {
	const { there, commits, files } = await unmergedIn(shell, { root, folder, branch });
	let recovery = "";
	if (files.length > 0 || (commits > 0 && !squashed)) {
		if (files.length > 0) {
			await must(shell, folder, ["add", "--all"], SLOW);
			await must(
				shell,
				folder,
				[
					"-c",
					"user.name=Kurowire",
					"-c",
					"user.email=kurowire@localhost",
					"commit",
					"--no-verify",
					"-m",
					"Uncommitted work when the sector closed",
				],
				SLOW,
			);
		}
		const stamp = new Date().toISOString().replace(/[-:]/gu, "").slice(0, STAMP);
		recovery = `refs/kurowire/closed/${branch}-${stamp}`;
		await must(shell, root, ["update-ref", recovery, branch]);
	}
	if (there) {
		await must(shell, root, ["worktree", "remove", "--force", folder], SLOW);
	}
	await git(shell, root, ["worktree", "prune"]);
	await git(shell, root, ["branch", "-D", branch]);
	return recovery;
}

/** How many changed files are listed by name. */
const LISTED = 200;

/** How the branch in `folder` stands against the one in `root` (`root` itself: only its own changes). */
export async function stateOf(
	shell: Shell,
	{ sector, root, folder, branch }: { sector: string; root: string; folder: string; branch: string },
): Promise<GitState> {
	const none = { sector, repo: true, base: "", ahead: 0, behind: 0, added: 0, removed: 0, conflicts: [], problem: "" };
	const own = branch === "" || folder === root;
	const [files, base] = await Promise.all([changesIn(shell, folder), branchIn(shell, root)]);
	const shown = { dirty: files.length, files: files.slice(0, LISTED) };
	if (own) {
		return { ...none, ...shown, branch: base };
	}
	if (!(await hasCommits(shell, root))) {
		return { ...none, ...shown, branch };
	}
	const [counts, fork] = await Promise.all([
		git(shell, root, ["rev-list", "--left-right", "--count", `HEAD...${branch}`]),
		git(shell, root, ["merge-base", "HEAD", branch]),
	]);
	const [behind = 0, ahead = 0] = counts.code === 0 ? counts.out.trim().split("\t").map(Number) : [];
	const [numbers, conflicts] = await Promise.all([
		fork.code === 0 ? git(shell, folder, ["diff", "--numstat", fork.out.trim()]) : undefined,
		ahead > 0 ? conflictsOf(shell, root, branch) : [],
	]);
	let [added, removed] = [0, 0];
	for (const line of numbers?.out.split("\n") ?? []) {
		const [plus, minus] = line.split("\t");
		added += Number(plus) || 0;
		removed += Number(minus) || 0;
	}
	return { ...none, ...shown, branch, base, ahead, behind, added, removed, conflicts };
}
