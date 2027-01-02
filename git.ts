// Sectors on git: a worktree of the project's repository on a branch of its own, made ready to run (what git ignores,
// dependencies and local settings, is copied along), committed, merged into the project's branch and taken away again.
// Everything runs through `Shell`, a command on the project's machine, so it works wherever the project does and is
// tested on a repository of the test's own. Nothing here pushes, and nothing is lost without a recovery ref.

import { invalid } from "@earendil-works/pi-roam/v1";
import { firstOf, inTurn } from "./lists.ts";
import type { GitState } from "./shapes.ts";
import { HOUR } from "./time.ts";

/** Runs a command on the project's machine, in `cwd`: never a shell line, always its arguments. */
export type Shell = (
	argv: readonly string[],
	cwd: string,
	options?: ShellOptions,
) => Promise<{ readonly code: number; readonly out: string; readonly err: string }>;
interface ShellOptions {
	/** How long it may take: a minute, where that isn't said. */
	readonly timeoutMs?: number;
	/** Whether it is asked to end once it took that long, and has a moment to leave all as it found it. */
	readonly gently?: boolean;
}

/** The code of a command that took too long, as `timeout` has it. */
export const LATE = 124;
/**
 * For what changes something, or is a part of that: git may write many files, and a hook of the project's may run.
 * Nobody waits that long in earnest, and broken off halfway it would be worse than slow.
 */
const CHANGES: ShellOptions = { timeoutMs: HOUR / 2, gently: true };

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

/** Asks git. What it couldn't answer in time is refused: taken for an answer, work that is there would seem not to be. */
export async function git(shell: Shell, cwd: string, args: readonly string[]) {
	const said = await shell(["git", "-c", "core.quotepath=off", ...args], cwd);
	if (said.code === LATE) {
		throw refused(`git ${args[0]} gave no answer: ${said.err}. Nothing was changed; try it again`);
	}
	return said;
}
/** Has git change something. */
export const gitDoes = (shell: Shell, cwd: string, args: readonly string[]) =>
	shell(["git", "-c", "core.quotepath=off", ...args], cwd, CHANGES);

/** What git answers, to the letter; refused with its words when it fails. */
async function answered(shell: Shell, cwd: string, args: readonly string[], by = git): Promise<string> {
	const { code, out, err } = await by(shell, cwd, args);
	if (code !== 0) {
		throw refused(`git ${args[0]} failed: ${inShort(err || out)}`);
	}
	return out;
}

const must = async (...asked: Parameters<typeof answered>) => (await answered(...asked)).trim();
/** The same of what changes something. */
const mustDo = (shell: Shell, cwd: string, args: readonly string[]) => must(shell, cwd, args, gitDoes);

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
	const { code, err } = await gitDoes(shell, root, ["commit", "--allow-empty", "-m", "Initial commit"]);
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
	const { code, err } = await gitDoes(shell, root, ["worktree", "add", "-b", branch, folder, base ?? "HEAD"]);
	if (code !== 0 && code !== LATE) {
		throw refused(`git worktree failed: ${inShort(err)}`);
	}
	const lost: string[] = [];
	try {
		if (code === LATE) {
			throw refused(`git worktree was broken off: ${err}`);
		}
		const bring = await bringer(shell, root, folder);
		const ignored = await others(shell, root, ["--ignored", "--directory"]);
		lost.push(...(await bring(ignored.filter((path) => !path.split("/").some((part) => BUILT.has(part))))));
		if (carry) {
			lost.push(...(await stashed(shell, root, folder)), ...(await bring(await others(shell, root, []))));
		}
	} catch (error) {
		// Both are new, and nobody was in there yet.
		await gitDoes(shell, root, ["worktree", "remove", "--force", folder]);
		await gitDoes(shell, root, ["worktree", "prune"]);
		await gitDoes(shell, root, ["branch", "-D", branch]);
		throw error;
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
	listed(await answered(shell, root, ["ls-files", "-z", "--others", "--exclude-standard", ...which], gitDoes));

/** Puts the uncommitted changes of `root` in `folder` too; what couldn't be. */
async function stashed(shell: Shell, root: string, folder: string): Promise<readonly string[]> {
	const stash = await mustDo(shell, root, ["stash", "create"]);
	const applied = stash === "" || (await gitDoes(shell, folder, ["stash", "apply", stash])).code === 0;
	return applied ? [] : ["your uncommitted changes"];
}

/** Copies paths of `root` to the same places in `folder`, by clones that share their storage where the disk can. Which failed. */
async function bringer(shell: Shell, root: string, folder: string) {
	const mac = (await shell(["uname", "-s"], root)).out.trim() === "Darwin";
	const clone = mac ? ["cp", "-cRp"] : ["cp", "-Rp", "--reflink=auto"];
	const copy = async (path: string): Promise<boolean> => {
		const clean = path.replace(LAST_SLASH, "");
		const parent = clean.includes("/") ? `${folder}/${clean.slice(0, clean.lastIndexOf("/"))}` : folder;
		await shell(["mkdir", "-p", parent], root, CHANGES);
		const by = async (way: readonly string[]) =>
			(await shell([...way, `${root}/${clean}`, `${parent}/`], root, CHANGES)).code;
		const cloned = await by(clone);
		const code = cloned === 0 || cloned === LATE ? cloned : await by(["cp", "-Rp"]);
		if (code === LATE) {
			// Half of it would pass for all of it.
			await shell(["rm", "-rf", `${folder}/${clean}`], root, CHANGES);
		}
		return code === 0;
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
	await mustDo(shell, folder, ["add", "--all"]);
	if ((await git(shell, folder, ["diff", "--cached", "--quiet"])).code === 0) {
		throw refused("there is nothing to commit in this sector");
	}
	await mustDo(shell, folder, ["commit", "-m", message]);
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

const LEFT_THERE =
	"What it had begun may still be staged in the project, as somebody staged or changed something there meanwhile. Look at git status";

/**
 * Takes back what a merge of `tip` that was refused left staged: an untracked file in the way, or a hook. As git goes from
 * one commit to another: what somebody staged or changed since stays, and where that are the same files all of it does.
 * Whether it was taken back.
 */
async function undone(shell: Shell, root: string, tip: string): Promise<boolean> {
	const [merged = ""] = (await git(shell, root, ["merge-tree", "--write-tree", "HEAD", tip])).out.split("\n");
	const isStaged = (await git(shell, root, ["diff", "--cached", "--quiet"])).code !== 0;
	const isBack = !isStaged || (await gitDoes(shell, root, ["read-tree", "-m", "-u", merged, "HEAD"])).code === 0;
	if (isBack) {
		await gitDoes(shell, root, ["merge", "--quit"]);
		// Git would have it as the words of the next commit.
		await shell(["rm", "-f", await must(shell, root, ["rev-parse", "--git-path", "SQUASH_MSG"])], root, CHANGES);
	}
	return isBack;
}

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
): Promise<{ readonly commit: string; readonly into: string; readonly tip: string }> {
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
	const tip = await must(shell, root, ["rev-parse", branch]);
	const ahead = await must(shell, root, ["rev-list", "--count", `HEAD..${tip}`]);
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
		? await gitDoes(shell, root, ["merge", "--squash", tip])
		: await gitDoes(shell, root, ["merge", "--no-ff", "-m", message, tip]);
	const done = squash && merged.code === 0 ? await gitDoes(shell, root, ["commit", "-m", message]) : merged;
	if (done.code !== 0) {
		const why = `git couldn't merge: ${inShort(done.err || done.out)}`;
		throw refused((await undone(shell, root, tip)) ? why : `${why}. ${LEFT_THERE}`);
	}
	return { commit: await must(shell, root, ["rev-parse", "--short", "HEAD"]), into, tip };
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
			await mustDo(shell, folder, ["add", "--all"]);
			await mustDo(shell, folder, [
				"-c",
				"user.name=Kurowire",
				"-c",
				"user.email=kurowire@localhost",
				"commit",
				"--no-verify",
				"-m",
				"Uncommitted work when the sector closed",
			]);
		}
		const stamp = new Date().toISOString().replace(/[-:]/gu, "").slice(0, STAMP);
		recovery = `refs/kurowire/closed/${branch}-${stamp}`;
		await mustDo(shell, root, ["update-ref", recovery, branch]);
	}
	if (there) {
		await mustDo(shell, root, ["worktree", "remove", "--force", folder]);
	}
	await gitDoes(shell, root, ["worktree", "prune"]);
	await gitDoes(shell, root, ["branch", "-D", branch]);
	return recovery;
}

/** How many changed files are listed by name. */
const LISTED = 200;

/** How the branch in `folder` stands against the one in `root` (`root` itself: only its own changes). */
export async function stateOf(
	shell: Shell,
	{ sector, root, folder, branch }: { sector: string; root: string; folder: string; branch: string },
): Promise<GitState> {
	const none = {
		sector,
		repo: true,
		base: "",
		ahead: 0,
		behind: 0,
		added: 0,
		removed: 0,
		conflicts: [],
		merged: null,
		problem: "",
	};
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
