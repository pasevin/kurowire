// Sectors on git: a worktree of the project's repository on a branch of its own, made ready to run (what git ignores,
// dependencies and local settings, is copied along), committed, merged into the project's branch and taken away again.
// Everything runs through `Shell`, a command on the project's machine, so it works wherever the project does and is
// tested on a repository of the test's own. Nothing here pushes, and nothing is lost without a recovery ref.

import { invalid } from "@earendil-works/pi-roam/v1";
import type { GitState } from "./contract.ts";
import { sure } from "./sure.ts";

/** Runs a command on the project's machine, in `cwd`: never a shell line, always its arguments. */
export type Shell = (
	argv: readonly string[],
	cwd: string,
	options?: { readonly timeoutMs?: number },
) => Promise<{ readonly code: number; readonly out: string; readonly err: string }>;

const SLOW = 10 * 60_000;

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

const refused = (words: string) => invalid("args", `kurowire: ${words}`);

async function git(shell: Shell, cwd: string, args: readonly string[], timeoutMs?: number) {
	return shell(["git", "-c", "core.quotepath=off", ...args], cwd, timeoutMs === undefined ? {} : { timeoutMs });
}

async function must(shell: Shell, cwd: string, args: readonly string[], timeoutMs?: number): Promise<string> {
	const { code, out, err } = await git(shell, cwd, args, timeoutMs);
	if (code !== 0) {
		throw refused(`git ${args[0]} failed: ${firstLines(err || out)}`);
	}
	return out.trim();
}

const firstLines = (text: string) => text.trim().split("\n").slice(0, 4).join(" ").slice(0, 600);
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
	return { root: top.out.trim(), below: below.replace(/\/$/, "") };
}

export const hasCommits = async (shell: Shell, root: string) =>
	(await git(shell, root, ["rev-parse", "--verify", "--quiet", "HEAD^{commit}"])).code === 0;

/** The branch checked out in `folder`; `""`: none (a detached head). */
export const branchIn = async (shell: Shell, folder: string) => {
	const { code, out } = await git(shell, folder, ["symbolic-ref", "--quiet", "--short", "HEAD"]);
	return code === 0 ? out.trim() : "";
};

/** Files changed and not committed in `folder`, each with git's two letters. */
export async function changesIn(shell: Shell, folder: string, untracked = true) {
	const out = await must(shell, folder, [
		"status",
		"--porcelain",
		"-z",
		`--untracked-files=${untracked ? "normal" : "no"}`,
	]);
	const files: { path: string; status: string }[] = [];
	const parts = listed(out.length === 0 ? "" : `${out}\0`);
	for (let index = 0; index < parts.length; index++) {
		const part = sure(parts[index]);
		// `must` trims: the first entry may have lost its leading space.
		const at = part[2] === " " ? 3 : 2;
		const status = part.slice(0, at - 1).trim();
		files.push({ path: part.slice(at), status });
		if (status.startsWith("R") || status.startsWith("C")) {
			index++;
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
		const taken = await git(shell, root, ["rev-parse", "--verify", "--quiet", `refs/heads/${name}`]);
		const folder = await shell(["test", "-e", worktreeFolder(root, name)], root);
		if (taken.code !== 0 && folder.code !== 0) {
			return name;
		}
	}
}

/** Adds a worktree on a new branch and copies what git ignores into it, by clone where the disk can. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
export async function addWorktree(shell: Shell, { repository, branch, base, carry }: NewWorktree): Promise<Worktree> {
	const { root, below } = repository;
	const valid = await git(shell, root, ["check-ref-format", "--branch", branch]);
	if (valid.code !== 0) {
		throw refused(`${branch} is no name for a branch`);
	}
	const folder = worktreeFolder(root, branch);
	const from = base ?? "HEAD";
	if (
		base !== undefined &&
		(await git(shell, root, ["rev-parse", "--verify", "--quiet", `${base}^{commit}`])).code !== 0
	) {
		throw refused(`there is no commit or branch named ${base}`);
	}
	await must(shell, root, ["worktree", "add", "-b", branch, folder, from], SLOW);
	const problems: string[] = [];
	const copy = await copier(shell, root);
	const ignored = listed(
		(await git(shell, root, ["ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--directory"], SLOW))
			.out,
	).filter((path) => !path.split("/").some((part) => BUILT.has(part)));
	for (const path of ignored) {
		if (!(await copy(path, folder))) {
			problems.push(path);
		}
	}
	if (carry) {
		const stash = await must(shell, root, ["stash", "create"]);
		if (stash !== "") {
			const applied = await git(shell, folder, ["stash", "apply", stash], SLOW);
			if (applied.code !== 0) {
				problems.push("your uncommitted changes");
			}
		}
		const fresh = listed((await git(shell, root, ["ls-files", "-z", "--others", "--exclude-standard"], SLOW)).out);
		for (const path of fresh) {
			if (!(await copy(path, folder))) {
				problems.push(path);
			}
		}
	}
	const problem = problems.length === 0 ? "" : `Could not be copied: ${problems.slice(0, 8).join(", ")}`;
	return { folder, workdir: below === "" ? folder : `${folder}/${below}`, problem };
}

/** Copies a path of `root` to the same place in a folder: a clone sharing its storage where the disk can. */
async function copier(shell: Shell, root: string) {
	const mac = (await shell(["uname", "-s"], root)).out.trim() === "Darwin";
	const ways = mac
		? [
				["cp", "-cRp"],
				["cp", "-Rp"],
			]
		: [
				["cp", "-Rp", "--reflink=auto"],
				["cp", "-Rp"],
			];
	return async (path: string, folder: string): Promise<boolean> => {
		const clean = path.replace(/\/$/, "");
		const parent = clean.includes("/") ? `${folder}/${clean.slice(0, clean.lastIndexOf("/"))}` : folder;
		await shell(["mkdir", "-p", parent], root);
		for (const way of ways) {
			const { code } = await shell([...way, `${root}/${clean}`, `${parent}/`], root, { timeoutMs: SLOW });
			if (code === 0) {
				return true;
			}
		}
		return false;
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
		files
			.slice(0, 5)
			.map(({ path }) => path)
			.join(", ") + (files.length > 5 ? ` and ${files.length - 5} more` : "");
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
			`merging would conflict with ${into} in ${named(conflicts.map((path) => ({ path })))}. ` +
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
		throw refused(`git couldn't merge: ${firstLines(merged.err || merged.out)}`);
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
		const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15);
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

/** How the branch in `folder` stands against the one in `root` (`root` itself: only its own changes). */
export async function stateOf(
	shell: Shell,
	{ sector, root, folder, branch }: { sector: string; root: string; folder: string; branch: string },
): Promise<GitState> {
	const none = { sector, repo: true, base: "", ahead: 0, behind: 0, added: 0, removed: 0, conflicts: [], problem: "" };
	const own = branch === "" || folder === root;
	const [files, base] = await Promise.all([changesIn(shell, folder), branchIn(shell, root)]);
	const shown = { dirty: files.length, files: files.slice(0, 200) };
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
	const [behind = 0, ahead = 0] = counts.code === 0 ? counts.out.trim().split(/\s+/).map(Number) : [];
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
