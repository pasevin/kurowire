// Sectors on a real repository, made for each test in a temporary folder.
import assert from "node:assert/strict";
import { type ExecFileException, execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
	addWorktree,
	branchIn,
	changesIn,
	commitAll,
	conflictsOf,
	freeBranch,
	merge,
	type Repository,
	removeWorktree,
	repositoryOf,
	type Shell,
	stateOf,
} from "../git.ts";
import { sure } from "../sure.ts";
import { sorted } from "./lists.ts";
import "./proof.ts";

/** The code a command ended with; 1 for one that never ran. */
function codeOf(error: ExecFileException | null): number {
	if (error === null) {
		return 0;
	}
	return typeof error.code === "number" ? error.code : 1;
}
const shell: Shell = (argv, cwd) =>
	new Promise((done) =>
		execFile(sure(argv[0]), argv.slice(1), { cwd, maxBuffer: 64 * 1024 * 1024 }, (error, out, err) =>
			done({ code: codeOf(error), out, err }),
		),
	);

let base: string;
let root: string;
let repository: Repository;
const at = (...path: string[]) => join(root, ...path);
const write = async (path: string, text: string) => {
	await mkdir(dirname(path), { recursive: true });
	await writeFile(path, text);
};
const git = async (...args: string[]) => (await shell(["git", ...args], root)).out.trim();
const open = (branch: string, more: { base?: string; carry?: boolean } = {}) =>
	addWorktree(shell, { repository, branch, base: more.base, carry: more.carry ?? false });

beforeEach(async () => {
	base = await realpath(await mkdtemp(join(tmpdir(), "kurowire-git-")));
	root = join(base, "shop");
	await mkdir(root);
	await git("init", "-q", "-b", "main");
	await git("config", "user.name", "Test");
	await git("config", "user.email", "test@example.com");
	await write(at("app", "a.txt"), "one\ntwo\nthree\n");
	await write(at(".gitignore"), "node_modules/\n.env\ndist/\n");
	await write(at("node_modules", "pkg", "index.js"), "module.exports = 1;\n");
	await write(at("dist", "bundle.js"), "built\n");
	await write(at(".env"), "SECRET=1\n");
	await git("add", "-A");
	await git("commit", "-qm", "First");
	repository = sure(await repositoryOf(shell, at("app")));
});
afterEach(() => rm(base, { recursive: true, force: true }));

describe("opening a sector", () => {
	it("gives it a worktree beside the project, ready to run, its builds its own", async () => {
		assert.deepEqual(repository, { root, below: "app" });
		const { folder, workdir, problem } = await open("fix-login");
		assert.equal(folder, join(base, ".kurowire", "shop", "fix-login"));
		assert.equal(workdir, join(folder, "app"));
		assert.equal(problem, "");
		assert.equal(await branchIn(shell, folder), "fix-login");
		assert.equal(await readFile(join(folder, ".env"), "utf8"), "SECRET=1\n");
		assert.ok(existsSync(join(folder, "node_modules", "pkg", "index.js")));
		assert.ok(!existsSync(join(folder, "dist")));
		assert.deepEqual(await changesIn(shell, folder), []);
		assert.equal(await freeBranch(shell, root, "fix-login"), "fix-login-2");
	});
	it("leaves uncommitted work behind, or brings it", async () => {
		await write(at("app", "a.txt"), "changed\n");
		await write(at("app", "new file.txt"), "new\n");
		const without = await open("without");
		assert.equal(await readFile(join(without.workdir, "a.txt"), "utf8"), "one\ntwo\nthree\n");
		const { workdir } = await open("with", { carry: true });
		assert.equal(await readFile(join(workdir, "a.txt"), "utf8"), "changed\n");
		assert.equal(await readFile(join(workdir, "new file.txt"), "utf8"), "new\n");
		assert.equal(await readFile(at("app", "a.txt"), "utf8"), "changed\n");
	});
	it("refuses a base or a name that isn't one", async () => {
		await assert.rejects(open("x", { base: "nowhere" }), /no commit or branch named nowhere/u);
		await assert.rejects(open("bad name"), /no name for a branch/u);
	});
});

describe("merging a sector", () => {
	const merged = (branch: string, folder: string, squash = false) =>
		merge(shell, { root, folder, branch, message: `Merge ${branch}`, squash });
	it("merges it into the project's branch", async () => {
		const { folder, workdir } = await open("feature");
		await writeFile(join(workdir, "b.txt"), "b\n");
		await commitAll(shell, folder, "Add b");
		const state = await stateOf(shell, { sector: "t", root, folder, branch: "feature" });
		assert.deepEqual([state.ahead, state.behind, state.added, state.removed, state.base], [1, 0, 1, 0, "main"]);
		assert.equal((await merged("feature", folder)).into, "main");
		assert.equal(await readFile(at("app", "b.txt"), "utf8"), "b\n");
		assert.equal(await git("log", "-1", "--format=%s"), "Merge feature");
		assert.equal(await removeWorktree(shell, { root, folder, branch: "feature", squashed: false }), "");
		assert.ok(!existsSync(folder));
		assert.equal(await git("branch", "--list", "feature"), "");
	});
	it("squashes to one commit when asked", async () => {
		const { folder, workdir } = await open("many");
		for (const name of ["b", "c"]) {
			await writeFile(join(workdir, name), name);
			await commitAll(shell, folder, name);
		}
		await merged("many", folder, true);
		assert.equal(await git("rev-list", "--count", "HEAD"), "2");
		assert.ok(existsSync(at("app", "c")));
	});
	it("refuses uncommitted work on either side, and changes nothing", async () => {
		const { folder, workdir } = await open("feature");
		await writeFile(join(workdir, "b.txt"), "b\n");
		await assert.rejects(merged("feature", folder), /sector has uncommitted changes \(app\/b\.txt\)/u);
		await commitAll(shell, folder, "Add b");
		await write(at("app", "a.txt"), "mine\n");
		const before = await git("rev-parse", "HEAD");
		await assert.rejects(merged("feature", folder), /project has uncommitted changes on main \(app\/a\.txt\)/u);
		assert.equal(await git("rev-parse", "HEAD"), before);
		assert.equal(await readFile(at("app", "a.txt"), "utf8"), "mine\n");
	});
	it("refuses a conflict, naming the file, and changes nothing", async () => {
		const { folder, workdir } = await open("feature");
		await writeFile(join(workdir, "a.txt"), "theirs\n");
		await commitAll(shell, folder, "Theirs");
		await write(at("app", "a.txt"), "ours\n");
		await git("commit", "-qam", "Ours");
		assert.deepEqual(await conflictsOf(shell, root, "feature"), ["app/a.txt"]);
		const before = await git("rev-parse", "HEAD");
		await assert.rejects(merged("feature", folder), /conflict with main in app\/a\.txt/u);
		assert.equal(await git("rev-parse", "HEAD"), before);
		assert.deepEqual(await changesIn(shell, root), []);
		assert.deepEqual((await stateOf(shell, { sector: "t", root, folder, branch: "feature" })).conflicts, [
			"app/a.txt",
		]);
	});
	it("says so when there is nothing to merge", async () => {
		const { folder } = await open("idle");
		await assert.rejects(merged("idle", folder), /nothing to merge/u);
	});
	it("backs out of a merge an untracked file is in the way of", async () => {
		const { folder, workdir } = await open("feature");
		await writeFile(join(workdir, "b.txt"), "b\n");
		await commitAll(shell, folder, "Add b");
		await write(at("app", "b.txt"), "untracked, mine\n");
		await assert.rejects(merged("feature", folder), /couldn't merge/u);
		assert.equal(await readFile(at("app", "b.txt"), "utf8"), "untracked, mine\n");
	});
});

it("keeps what wasn't merged under a recovery ref, uncommitted files too", async () => {
	const { folder, workdir } = await open("lost");
	await writeFile(join(workdir, "b.txt"), "committed\n");
	await commitAll(shell, folder, "Add b");
	await writeFile(join(workdir, "c.txt"), "not committed\n");
	const recovery = await removeWorktree(shell, { root, folder, branch: "lost", squashed: false });
	assert.match(recovery, /^refs\/kurowire\/closed\/lost-/u);
	assert.equal(await git("show", `${recovery}:app/b.txt`), "committed");
	assert.equal(await git("show", `${recovery}:app/c.txt`), "not committed");
	await assert.rejects(readFile(join(folder, ".git"), "utf8"));
});

it("reads the names of changed files as they are", async () => {
	await write(at("app", "a.txt"), "changed\n");
	await write(at("app", "über uns.txt"), "x\n");
	await git("mv", "app/a.txt", "app/z.txt");
	const files = await changesIn(shell, root);
	assert.deepEqual(sorted(files.map(({ path }) => path)), ["app/z.txt", "app/über uns.txt"]);
	const plain = await mkdtemp(join(tmpdir(), "kurowire-plain-"));
	assert.equal(await repositoryOf(shell, plain), undefined);
	await rm(plain, { recursive: true });
});
