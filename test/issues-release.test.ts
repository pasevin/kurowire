// What decides over a release (`.agents/skills/issues`): what counts as small, what came of the full list, and that nothing goes out
// but on the word, green, and from where main is. git is real, in a folder of its own; GitHub, npm and the website are made here.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { cameOf, full } from "../.agents/skills/issues/scripts/full.ts";
import { mendedIn, nextOf, notesOf } from "../.agents/skills/issues/scripts/notes.ts";
import { release, type World } from "../.agents/skills/issues/scripts/release.ts";
import { type Changed, FULL, sizeOf, verdict } from "../.agents/skills/issues/scripts/rules.ts";
import { dueFor } from "../.agents/skills/issues/scripts/what-to-test.ts";
import "./proof.ts";

const PATCH = '---\n"kurowire": patch\n---\n\nBetter.\n';
const changed = (file: string, line = "const a = 1;", lines = 2): Changed => ({
	...{ file, lines, touched: [line] },
	...{ before: "const a = 0;", after: line },
});
const against = (...files: Changed[]) => verdict({ changed: files, changesets: [PATCH] }).against;

describe("what is checked before a release", () => {
	it("is the full list, however small the release", () => {
		const ids = (...files: Changed[]) => verdict({ changed: files, changesets: [PATCH] }).checks.map(({ id }) => id);
		const always = FULL.map(({ id }) => id);
		assert.deepEqual(ids(), always);
		assert.deepEqual(ids(changed("time.ts")), always);
		assert.deepEqual(ids(changed("grid/edges.ts"), changed("tools/crew.ts")), [...always, "speed", "crew"]);
	});

	it("is noted as small only if no rule speaks against it", () => {
		assert.deepEqual(against(changed("time.ts"), changed("docs/grid.md"), changed("test/a.test.ts", "x", 900)), []);
		for (const one of [
			changed("cards/rim.tsx"),
			changed("themes/neon.ts"),
			changed("shapes.ts"),
			changed("git.ts"),
			changed("time.ts", "if (mayMerge) {"),
			changed("time.ts", "box.style.top = 0;"),
			changed("time.ts", 'localStorage.setItem("a", "b");'),
			changed("time.ts", "x", 151),
			changed("sounds/bell.wav"),
		]) {
			assert.equal(against(one).length, 1, one.file);
		}
	});

	it("goes by the words of its changesets, and doubt is not small", () => {
		const sized = (...changesets: string[]) =>
			verdict({ changed: [changed("time.ts")], changesets }).against.length === 0;
		assert.equal(sizeOf("---\n---\n\nNothing"), "none");
		assert.equal(sizeOf("---\n{}\n---\n"), "none");
		assert.equal(sized(PATCH, "---\n---\n"), true);
		assert.equal(sized(PATCH, PATCH.replace("patch", "minor")), false);
		assert.equal(sized("no head"), false);
		assert.equal(sized(), false);
	});

	it("knows the version in package.json from anything else, and another Pi", () => {
		const own = (after: object): Changed => ({
			...changed("package.json"),
			...{ before: JSON.stringify({ version: "1.0.0" }), after: JSON.stringify(after) },
		});
		assert.deepEqual(against(own({ version: "1.0.1" })), []);
		assert.equal(against(own({ version: "1.0.1", files: [] })).length, 1);
		const lock = (pi: string) => `"node_modules/@earendil-works/pi-roam": {\n "version": "${pi}"`;
		const locks = { ...changed("package-lock.json"), before: lock("1.11.0"), after: lock("1.12.0") };
		assert.deepEqual(against(locks), ["the version of Pi changed"]);
	});
});

describe("what a release says of itself", () => {
	it("has its own part of the changelog, its next version, and the issues its commits mend", () => {
		const log = "# Changelog\n\n## [0.2.0]\n\nNew.\n\n- More\n\n## [0.1.0]\n\nOld.\n";
		assert.equal(notesOf(log, "0.2.0"), "New.\n\n- More");
		assert.equal(notesOf(log, "0.1.0"), "Old.");
		assert.equal(notesOf(log, "0.3.0"), "");
		assert.equal(nextOf("0.19.3", [PATCH, PATCH.replace("patch", "minor")]), "0.20.0");
		assert.equal(nextOf("0.19.3", [PATCH]), "0.19.4");
		assert.equal(nextOf("0.19.3", ["---\n---\n"]), undefined);
		assert.deepEqual(mendedIn("Fixes #8\n\ncloses #12, #3 and #4. See #99, prefix #7, fixes nothing"), [3, 4, 8, 12]);
	});
});

const made: string[] = [];
afterEach(() => {
	for (const folder of made.splice(0)) {
		rmSync(folder, { recursive: true, force: true });
	}
});

const HOME = 'x "softwareVersion":"';
/** A repository at 0.1.0 that is released, with a change on top, and everything around it. */
class Town {
	readonly root = mkdtempSync(join(tmpdir(), "kurowire-world-release-"));
	readonly repo = join(this.root, "repo");
	/** What was done to the world outside, in its order. */
	readonly did: string[] = [];
	readonly said: string[] = [];
	readonly releases = new Set(["v0.1.0"]);
	npm = "0.1.0";
	site = "0.1.0";
	/** What fails, by the beginning of its command. */
	fails = "";
	jobs: Record<string, string> = {};
	/** How often a branch was sent: each time starts two runs. */
	sent = 0;

	constructor() {
		made.push(this.root);
		execFileSync("git", ["init", "--quiet", "--bare", join(this.root, "origin")]);
		execFileSync("git", ["init", "--quiet", "--initial-branch=main", this.repo]);
		this.git("config", "user.name", "Ann");
		this.git("config", "user.email", "ann@example.com");
		this.git("remote", "add", "origin", join(this.root, "origin"));
		this.version("0.1.0");
		this.write(".gitignore", "site/assets/\n");
		this.write("site/assets/promo.mp4", "");
		this.write("site/assets/promo-small.mp4", "");
		this.write("time.ts", "1");
		this.commit("First");
		this.git("tag", "v0.1.0");
		this.git("push", "--quiet", "origin", "main", "v0.1.0");
		this.write("time.ts", "2");
		this.version("0.1.1");
		this.commit("Kurowire 0.1.1\n\nFixes #8");
	}
	git(...args: readonly string[]): string {
		return execFileSync("git", args, {
			cwd: this.repo,
			encoding: "utf8",
			stdio: ["ignore", "pipe", "ignore"],
		}).trim();
	}
	write(file: string, text: string): void {
		mkdirSync(dirname(join(this.repo, file)), { recursive: true });
		writeFileSync(join(this.repo, file), text);
	}
	version(version: string): void {
		this.write("package.json", JSON.stringify({ name: "kurowire", version }));
		this.write("CHANGELOG.md", `# Changelog\n\n## [${version}]\n\nWords.\n`);
		this.write("site/index.html", `${HOME}${version}"`);
	}
	commit(words: string): void {
		this.git("add", "--all");
		this.git("commit", "--quiet", "--no-verify", "-m", words);
	}
	get head(): string {
		return this.git("rev-parse", "HEAD");
	}
	get main(): string {
		return this.git("ls-remote", "origin", "refs/heads/main").split("\t")[0] ?? "";
	}
	/** Everything a machine can check is green for what is here. */
	green(...red: readonly string[]): void {
		const came = FULL.filter(({ by }) => by !== "people").map(({ id }) => [
			id,
			{ is: red.includes(id) ? "red" : "green", see: "" },
		]);
		const folder = join(this.root, `full-${this.head.slice(0, 10)}`);
		mkdirSync(folder, { recursive: true });
		writeFileSync(join(folder, "results.json"), JSON.stringify(Object.fromEntries(came)));
	}

	#github(words: readonly string[], input?: string): string | undefined {
		const [what, verb, name = ""] = words;
		if (what === "release" && verb === "view") {
			return this.releases.has(name) ? "{}" : undefined;
		}
		if (what === "release" && verb === "create") {
			this.did.push(`release ${name}: ${input}`);
			this.releases.add(name);
			// GitHub makes the tag, and its workflow puts it on npm.
			execFileSync("git", ["tag", name, words.at(-1) ?? ""], { cwd: join(this.root, "origin") });
			this.npm = name.slice(1);
			return "";
		}
		if (what === "issue") {
			return "OPEN, A title\n";
		}
		if (what === "run" && verb === "list") {
			const runs = Array.from({ length: this.sent }, (_, n) => [
				{ databaseId: 2 * n + 1, workflowName: "The full list", status: "completed", url: "" },
				{ databaseId: 2 * n + 2, workflowName: "The page", status: "completed", url: "" },
			]);
			// The newest first, as GitHub has them.
			return JSON.stringify(runs.toReversed().flat());
		}
		if (what === "run" && verb === "view") {
			const jobs = Object.entries(this.jobs).filter(([id]) => (id === "page") === (Number(name) % 2 === 0));
			return JSON.stringify({
				status: "completed",
				jobs: jobs.map(([id, conclusion]) => ({ name: id, status: "completed", conclusion, url: `of ${id}` })),
			});
		}
		return "";
	}
	/** The package as npm would give it: what git has at the tag, packed. */
	#pack(words: readonly string[]): string {
		const folder = words.at(-1) ?? "";
		mkdirSync(join(folder, "package"));
		for (const file of ["package.json", "time.ts"]) {
			const text = this.fails === "package" ? "other" : this.git("show", `v${this.npm}:${file}`);
			writeFileSync(join(folder, "package", file), text);
		}
		execFileSync("tar", ["czf", join(folder, `kurowire-${this.npm}.tgz`), "-C", folder, "package"]);
		return "";
	}

	get world(): World {
		const isBad = (command: string, args: readonly string[]) =>
			this.fails !== "" && `${command} ${args.join(" ")}`.startsWith(this.fails);
		return {
			...{ repo: this.repo, home: this.root, pi: () => "9.9.9", rest: () => Promise.resolve() },
			say: (words) => this.said.push(words),
			send: (commit) => {
				this.sent += 1;
				this.did.push(`send ${commit === this.head.slice(0, 10) ? "head" : commit}`);
			},
			ask: (command, args, input) => {
				if (isBad(command, args)) {
					return;
				}
				if (command === "gh") {
					return this.#github(args, input);
				}
				if (command === "npm") {
					return this.#pack(args);
				}
				return command === "fly" || command === "git" ? "" : execFileSync(command, args, { encoding: "utf8" });
			},
			does: (command, args) => {
				if (isBad(command, args)) {
					return false;
				}
				if (command === "git") {
					this.git(...args);
				}
				if (command === "fly") {
					this.site = (JSON.parse(this.git("show", "HEAD:package.json")) as { version: string }).version;
				}
				if (command !== "gh") {
					this.did.push(`${command} ${args[0]}`);
				}
				return true;
			},
			page: (url) =>
				Promise.resolve(
					url.startsWith("https://registry")
						? JSON.stringify({ "dist-tags": { latest: this.npm } })
						: `${HOME}${this.site}"`,
				),
		};
	}
}

const ALL = ["npm ci", "npm run", "git push", "release v0.1.1: Words.", "fly deploy"];

describe("a release", () => {
	it("goes out step by step on the word, and says which issues it mends", async () => {
		const town = new Town();
		town.green();
		await release(town.world, ["go", "0.1.1", town.head.slice(0, 10)]);
		assert.deepEqual(town.did, ALL);
		assert.equal(town.main, town.head);
		assert.match(town.said.at(-1) ?? "", /Mended in 0\.1\.1:\n {2}#8 OPEN, A title/u);
	});

	it("changes nothing without a word, whatever is ready", async () => {
		const town = new Town();
		town.green();
		const before = town.main;
		await release(town.world, []);
		assert.deepEqual(town.did, []);
		assert.equal(town.main, before);
		assert.match(town.said.join("\n"), /\[x\] the full list is green\n\[ \] it is on main/u);
	});

	it("stops before anything went out where the word is for something else, or something is red or moved", async () => {
		const cases: readonly (readonly [(town: Town) => void, RegExp, string?])[] = [
			[() => undefined, /full list isn't green: checks not run/u],
			[(town) => town.green("webkit"), /webkit red/u],
			[(town) => town.green(), /is version 0\.1\.1, not 0\.1\.2/u, "0.1.2"],
			[
				(town) => {
					town.green();
					town.write("time.ts", "3");
				},
				/isn't committed/u,
			],
			[
				(town) => {
					town.green();
					// Somebody else pushed meanwhile.
					const other = town.git("commit-tree", "HEAD^{tree}", "-p", "v0.1.0", "-m", "Other");
					town.git("push", "--quiet", "origin", `${other}:refs/heads/main`);
				},
				/origin\/main has moved/u,
			],
			[
				(town) => {
					// The release is made on a branch, and main here has gone on.
					town.git("switch", "--quiet", "--create", "next");
					town.git(
						"branch",
						"--force",
						"main",
						town.git("commit-tree", "HEAD^{tree}", "-p", "HEAD", "-m", "More"),
					);
					town.green();
				},
				/main has moved/u,
			],
			[
				(town) => {
					town.write(".changeset/late.md", PATCH);
					town.commit("Late");
					town.green();
				},
				/Changesets are left/u,
			],
			[
				(town) => {
					town.green();
					town.fails = "fly auth";
				},
				/fly isn't signed in/u,
			],
		];
		for (const [sets, why, version = "0.1.1"] of cases) {
			const town = new Town();
			sets(town);
			const before = town.main;
			await assert.rejects(release(town.world, ["go", version, town.head.slice(0, 10)]), why);
			assert.equal(town.main, before);
			assert.deepEqual(town.releases, new Set(["v0.1.0"]));
		}
		const last = new Town();
		last.green();
		await assert.rejects(release(last.world, ["go", "0.1.1", "0000000"]), /was to go out/u);
		await assert.rejects(release(last.world, ["go", "0.1.1"]), /release go <version> <commit>/u);
	});

	it("writes no version where there is none to write, or the website couldn't have it", async () => {
		const town = new Town();
		await assert.rejects(release(town.world, ["version"]), /No changeset asks/u);
		town.write(".changeset/new.md", PATCH);
		await assert.rejects(release(town.world, ["version"]), /isn't committed/u);
		town.commit("New");
		rmSync(join(town.repo, "site/assets"), { recursive: true });
		await assert.rejects(release(town.world, ["version"]), /promo\.mp4/u);
		assert.deepEqual(town.did, []);
	});

	it("stops where something fails, and goes on from there when it is asked again", async () => {
		const town = new Town();
		town.green();
		town.fails = "fly deploy";
		const word = ["go", "0.1.1", town.head.slice(0, 10)];
		await assert.rejects(release(town.world, word), /website didn't go online/u);
		town.fails = "";
		town.did.length = 0;
		await release(town.world, word);
		assert.deepEqual(town.did, ["npm ci", "npm run", "fly deploy"]);
	});

	it("finds a package that isn't what git has", async () => {
		const town = new Town();
		town.green();
		town.fails = "package";
		await assert.rejects(
			release(town.world, ["go", "0.1.1", town.head.slice(0, 10)]),
			/Other: package\.json, time\.ts/u,
		);
	});
});

describe("the full list", () => {
	const passes = () => Object.fromEntries(FULL.filter(({ by }) => by === "github").map(({ id }) => [id, "success"]));

	it("ends with one page, and what is green isn't done twice", async () => {
		const town = new Town();
		town.jobs = passes();
		const { page, isGreen } = await full(town.world, dueFor(town.repo), "all");
		assert.equal(isGreen, true);
		assert.match(page, /: 8 green, 0 red, 0 not run/u);
		assert.match(page, /## Left for somebody[^#]*\*\*look\*\*/u);
		await full(town.world, dueFor(town.repo), "all");
		assert.deepEqual(town.did, ["send head"]);
	});

	it("says what is red and what nobody ran, and what was red before it was green", async () => {
		const town = new Town();
		const { storm: _storm, ...most } = passes();
		town.jobs = { ...most, webkit: "failure" };
		const first = await full(town.world, dueFor(town.repo), "all");
		assert.equal(first.isGreen, false);
		assert.match(first.page, /## Red\n\n- \*\*webkit\*\*.* of webkit\n\n## Not run\n\n- \*\*storm\*\*/u);
		town.jobs = passes();
		const second = await full(town.world, dueFor(town.repo), "all");
		assert.equal(second.isGreen, true);
		assert.match(second.page, /\*\*webkit\*\*.*RED THE TIME BEFORE/u);
		assert.deepEqual(town.did, ["send head", "send head"]);
	});

	it("stops where the files aren't the commit any more", async () => {
		const town = new Town();
		town.write("time.ts", "3");
		await assert.rejects(full(town.world, dueFor(town.repo), "all"), /isn't committed/u);
		assert.deepEqual(town.did, []);
	});

	it("takes a check for green only when all of its machines are", () => {
		const job = (name: string, conclusion: string, status = "completed") => ({ name, conclusion, status, url: "" });
		const of = (...jobs: ReturnType<typeof job>[]) => cameOf(FULL, jobs, []).installed?.is;
		assert.equal(of(job("installed 1", "success"), job("installed 2", "success")), "green");
		assert.equal(of(job("installed 1", "cancelled"), job("installed 2", "failure")), "red");
		// GitHub had no machine for it: that is no fault of what it checks, and not green either.
		assert.equal(of(job("installed 1", "success"), job("installed 2", "cancelled")), "broken off");
		assert.equal(of(job("installed 1", "success"), job("installed 2", "", "in_progress")), undefined);
		assert.equal(of(), undefined);
		const { checks } = cameOf(FULL, [job("checks / check", "success"), job("checks / changeset", "skipped")], []);
		assert.equal(checks?.is, "green");
	});
});
