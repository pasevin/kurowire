// Git where it takes long: what changes something is left to finish, and left tidy where it never would. No page.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chmod, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import { git, LATE, type Shell, unmergedIn } from "../git.ts";
import { kurowireServer, run, type World, world } from "./kit.ts";
import "./proof.ts";

type Server = Awaited<ReturnType<typeof kurowireServer>>;
let server: Server | undefined;
let w: World;
/** A world whose minute, and the time git has to change something, are so many milliseconds. */
const start = async (minute: number, change: number) => {
	server = await kurowireServer({
		changed: [
			{ file: "time.ts", from: "MINUTE = 60_000", to: `MINUTE = ${minute}` },
			{ file: "git.ts", from: "timeoutMs: HOUR / 2", to: `timeoutMs: ${change}` },
		],
	});
	w = await world(server.t);
};
/** Has git run `script` as hook `name` of the project's. */
const hook = async (name: string, script: string) => {
	const path = join(w.folder, ".git/hooks", name);
	await writeFile(path, `#!/bin/sh\n${script}\n`);
	await chmod(path, 0o755);
};
const lines = async (...args: string[]) => (await run(w.folder, "git", ...args)).split("\n");
/** Opens a sector with a commit in it. */
const sector = async () => {
	const made = await w.as(({ edit }, ctx) => edit.openSector({ name: "Side" }, ctx));
	await writeFile(join(made.workdir, "b.txt"), "b\n");
	await w.as(({ edit }, ctx) => edit.commitSector({ id: made.id, message: "Add b" }, ctx));
	return made;
};

describe("git that takes long", () => {
	beforeEach(() => {
		server = undefined;
	});
	afterEach(async () => {
		await w?.close();
		await server?.close();
	});

	it("merges for longer than a look may take", async () => {
		await start(6000, 60_000);
		const { id } = await sector();
		await hook("pre-merge-commit", "sleep 9");
		const { into } = await w.as(({ edit }, ctx) => edit.mergeSector({ id }, ctx));
		assert.equal(into, "main");
		assert.ok(existsSync(join(w.folder, "b.txt")));
	});
	it("leaves the project as it was where a merge or a commit never ends, and nothing of it running", async () => {
		await start(60_000, 6000);
		const made = await sector();
		await hook("pre-merge-commit", "sleep 4711");
		await hook("pre-commit", "sleep 4711");
		for (const squash of [false, true]) {
			await assert.rejects(
				w.as(({ edit }, ctx) => edit.mergeSector({ id: made.id, squash }, ctx)),
				/couldn't merge: it took longer than/u,
			);
			assert.deepEqual(await lines("status", "--porcelain"), [""]);
			assert.equal(existsSync(join(w.folder, ".git/MERGE_HEAD")), false);
		}
		// While git reads a file to add it, it holds its lock.
		await run(w.folder, "git", "config", "filter.slow.clean", "sleep 4711");
		await writeFile(join(made.workdir, ".gitattributes"), "*.slow filter=slow\n");
		await writeFile(join(made.workdir, "c.slow"), "c\n");
		await assert.rejects(
			w.as(({ edit }, ctx) => edit.commitSector({ id: made.id, message: "Add c" }, ctx)),
			/it took longer than/u,
		);
		const lock = await run(made.workdir, "git", "rev-parse", "--git-path", "index.lock");
		assert.equal(existsSync(lock), false, "git would do nothing there any more");
		await assert.rejects(run(w.folder, "pgrep", "-f", "sleep 4711"), "one of them goes on");
	});
	it("leaves no worktree and no branch where one never gets ready", async () => {
		await start(60_000, 6000);
		await hook("post-checkout", "sleep 4712");
		await assert.rejects(
			w.as(({ edit }, ctx) => edit.openSector({ name: "Side" }, ctx)),
			/git worktree was broken off: it took longer than/u,
		);
		assert.deepEqual(await lines("branch", "--format=%(refname:short)"), ["main"]);
		assert.equal((await lines("worktree", "list")).length, 1);
		assert.equal((await w.settled("sectors")).length, 1);
	});
});

it("takes what git couldn't say in time for no answer: work that is there would seem not to be", async () => {
	const slow: Shell = async () => ({ code: LATE, out: "", err: "it took longer than 1 minute, so it was ended" });
	await assert.rejects(git(slow, "/", ["status"]), /git status gave no answer: it took longer than 1 minute/u);
	await assert.rejects(unmergedIn(slow, { root: "/", folder: "/x", branch: "b" }), /gave no answer/u);
});

describe("work that is there while a hook refuses a merge", () => {
	beforeEach(async () => {
		server = await kurowireServer();
		w = await world(server.t);
	});
	afterEach(async () => {
		await w?.close();
		await server?.close();
	});
	const merges = async (squash: boolean, meanwhile: () => Promise<unknown>) => {
		const { id, workdir } = await sector();
		await writeFile(join(workdir, "a.txt"), "theirs\n");
		await w.as(({ edit }, ctx) => edit.commitSector({ id, message: "Change a" }, ctx));
		await hook(squash ? "pre-commit" : "pre-merge-commit", "touch .git/began; sleep 3; exit 1");
		const merging = w.as(({ edit }, ctx) => edit.mergeSector({ id, squash }, ctx)).then(() => "merged", String);
		for (let n = 0; n < 200 && !existsSync(join(w.folder, ".git/began")); n++) {
			await nap(50);
		}
		await meanwhile();
		return merging;
	};
	const own = (path: string) => join(w.folder, path);
	const stages = async () => {
		await writeFile(own("mine.txt"), "an afternoon\n");
		await run(w.folder, "git", "add", "mine.txt");
	};
	const keepsStaged = async (squash: boolean) => {
		assert.match(await merges(squash, stages), /couldn't merge/u);
		assert.equal(await readFile(own("mine.txt"), "utf8"), "an afternoon\n");
		// What the merge had begun is gone, and nothing else.
		assert.deepEqual(await lines("status", "--porcelain"), ["A  mine.txt"]);
		assert.equal(await readFile(own("a.txt"), "utf8"), "one\n");
		assert.deepEqual([existsSync(own(".git/MERGE_HEAD")), existsSync(own(".git/SQUASH_MSG"))], [false, false]);
	};
	it("keeps what somebody staged meanwhile", () => keepsStaged(false));
	it("keeps it where it is merged as one commit", () => keepsStaged(true));
	it("keeps what somebody wrote in a file of the merge, and says that it is half there", async () => {
		const said = await merges(false, () => writeFile(own("a.txt"), "mine, meanwhile\n"));
		assert.match(said, /couldn't merge.*may still be staged/u);
		assert.equal(await readFile(own("a.txt"), "utf8"), "mine, meanwhile\n");
	});
});
