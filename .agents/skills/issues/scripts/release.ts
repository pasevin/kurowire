// `issues release`: from what is merged to what people have. Alone it changes nothing and says where a release stands. `version`
// writes the version. `go` publishes, and only with the version and the commit named: that is the person's word. Each step
// looks first whether it is done, so a command that broke off is given once more.
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Hands, isStill, Red, resultsOf } from "./full.ts";
import { type Git, gitIn } from "./git.ts";
import { mendedIn, nextOf, notesOf } from "./notes.ts";
import { dueFor, lastRelease } from "./what-to-test.ts";

/** What a release needs besides: pages on the web. */
export interface World extends Hands {
	/** A page's text; `undefined`: it doesn't answer as it should. */
	readonly page: (url: string) => Promise<string | undefined>;
}

const SITE = "https://www.kurowire.com";
const PAGES = ["/", "/docs/", "/docs/phone/", "/llms.txt"];
const NPM = "https://registry.npmjs.org/kurowire";
/** What the website shows and git doesn't have. */
const FILMS = ["site/assets/promo.mp4", "site/assets/promo-small.mp4"];
const PAUSE = 15_000;
const COMMIT = /^[0-9a-f]{7,40}$/u;
const VERSION = /^\d+\.\d+\.\d+$/u;
/** What has to be in the package, outside of what package.json leaves out. */
const SOURCE = /\.(?:tsx?|css)$/u;
const NOT_IN_IT = /^(?:\.|test\/|site\/|scripts\/|docs\/)/u;
/** How often npm is asked for the new version: half an hour. */
const TIMES = 120;

const read = ({ repo }: World, file: string) => readFileSync(join(repo, file), "utf8");
const versionIn = (world: World) => (JSON.parse(read(world, "package.json")) as { version: string }).version;

/** What waits in .changeset. */
function waiting({ repo }: World, git: Git): readonly string[] {
	return git("ls-files", ".changeset")
		.split("\n")
		.filter((file) => file.endsWith(".md") && file !== ".changeset/README.md" && existsSync(join(repo, file)))
		.map((file) => readFileSync(join(repo, file), "utf8"));
}

/** Stops where what is in the project's branch, here or on GitHub, isn't in what goes out. */
function mainIsIn(git: Git, commit: string): void {
	git("fetch", "--quiet", "--tags", "origin", "main");
	for (const main of ["origin/main", "main"]) {
		if (git.maybe("rev-parse", "--verify", "--quiet", main) !== undefined) {
			const more = git("rev-list", "--count", `${commit}..${main}`);
			if (more !== "0") {
				throw new Red(`${main} has moved: it has ${more} commits that aren't in ${commit.slice(0, 10)}`);
			}
		}
	}
}

/** The branches with something that isn't here, and whether they bring a changeset. */
function branches(git: Git): readonly string[] {
	const all = git("for-each-ref", "--format=%(refname:short)", "--no-merged=HEAD", "refs/heads").split("\n");
	return all.filter(Boolean).map((branch) => {
		const ahead = git("rev-list", "--count", `HEAD..${branch}`);
		const added = git("diff", "--name-only", "--diff-filter=A", `HEAD...${branch}`, "--", ".changeset");
		return `${branch}: ${ahead} commits, ${added === "" ? "no changeset" : `${added.split("\n").length} changesets`}`;
	});
}

/** Which checks of the full list aren't green for a commit. */
function notGreen(world: World, commit: string): readonly string[] {
	const results = resultsOf(world, commit.slice(0, 10));
	return dueFor(world.repo, undefined, commit)
		.checks.filter(({ id, by }) => by !== "people" && results[id]?.is !== "green")
		.map(({ id }) => `${id} ${results[id]?.is ?? "not run"}`);
}

/** The version npm gives to whoever asks for none. */
const onNpm = async ({ page }: World): Promise<string | undefined> => {
	const said = await page(NPM);
	return said === undefined
		? undefined
		: (JSON.parse(said) as { "dist-tags": { latest: string } })["dist-tags"].latest;
};

/** Where the release stands. Changes nothing. */
async function stands(world: World): Promise<void> {
	const { say, ask, page } = world;
	const git = gitIn(world.repo);
	git("fetch", "--quiet", "--tags", "origin", "main");
	const [version, head, sets] = [versionIn(world), git("rev-parse", "HEAD"), waiting(world, git)];
	const next = nextOf(version, sets);
	const others = branches(git);
	say(
		`A dry run: nothing is changed.\n\nNot merged here:\n${others.map((each) => `  ${each}`).join("\n") || "  nothing"}`,
	);
	if (next !== undefined) {
		say(`\n${sets.length} changesets: ${version} becomes ${next}. One after the other:
  release version             writes ${next} and the changelog; read it, and commit it
  full                        the full list for that commit
  release go ${next} <commit>  on the person's word: main, GitHub, website, npm, and a look at all of it`);
		return;
	}
	if (sets.length > 0) {
		say(`\n${sets.length} changesets, and none asks for a version. How ${version} stands:`);
	}
	const red = notGreen(world, head);
	const isOnMain = git.maybe("merge-base", "--is-ancestor", head, "origin/main") !== undefined;
	const isReleased = ask("gh", ["release", "view", `v${version}`, "--json", "tagName"]) !== undefined;
	const home = await page(`${SITE}/`);
	const steps: readonly (readonly [boolean, string])[] = [
		[true, `the version is ${version}`],
		[notesOf(read(world, "CHANGELOG.md"), version) !== "", "the changelog has words for it"],
		[red.length === 0, `the full list is green${red.length === 0 ? "" : `: ${red.join(", ")}`}`],
		[isOnMain, "it is on main at GitHub"],
		[isReleased, `v${version} is a release on GitHub`],
		[home?.includes(`"softwareVersion":"${version}"`) === true, "the website has it"],
		[(await onNpm(world)) === version, "npm has it"],
	];
	say(`\n${steps.map(([isDone, what]) => `[${isDone ? "x" : " "}] ${what}`).join("\n")}`);
}

/** Writes the next version and the changelog. Committing it is for who has read it. */
function writes(world: World): void {
	const git = gitIn(world.repo);
	if (git("status", "--porcelain") !== "") {
		throw new Red("Something here isn't committed");
	}
	hasFilms(world.repo);
	mainIsIn(git, git("rev-parse", "HEAD"));
	const before = versionIn(world);
	if (nextOf(before, waiting(world, git)) === undefined) {
		throw new Red(`No changeset asks for a version after ${before}`);
	}
	if (!world.does("npm", ["run", "--silent", "release:version"])) {
		throw new Red("npm run release:version failed. Put back what it began: git status");
	}
	const now = versionIn(world);
	world.say(
		`${before} is ${now}. In the changelog, and on GitHub later:\n\n${notesOf(read(world, "CHANGELOG.md"), now)}\n\nRead it, make it good, and: git commit -am "Kurowire ${now}". Then: full`,
	);
}

/** Stops unless this very version at this very commit may go out. */
function mayGo(world: World, git: Git, version: string, commit: string): string {
	const head = git("rev-parse", "HEAD");
	if (!(COMMIT.test(commit) && isStill(world.repo, commit))) {
		throw new Red(`Here is ${head.slice(0, 10)}, or something isn't committed: ${commit} was to go out`);
	}
	if (versionIn(world) !== version) {
		throw new Red(`${commit} is version ${versionIn(world)}, not ${version}`);
	}
	if (waiting(world, git).length > 0) {
		throw new Red("Changesets are left that aren't in the changelog: release version");
	}
	if (notesOf(read(world, "CHANGELOG.md"), version) === "") {
		throw new Red(`The changelog says nothing of ${version}`);
	}
	const red = notGreen(world, head);
	if (red.length > 0) {
		throw new Red(`The full list isn't green: ${red.join(", ")}`);
	}
	return head;
}

/** Stops in a folder without the website's films: its page couldn't be built for the new version, nor go online. */
function hasFilms(repo: string): void {
	const missing = FILMS.filter((film) => !existsSync(join(repo, film)));
	if (missing.length > 0) {
		throw new Red(`The website needs what isn't in git: ${missing.join(", ")}. Do this in the folder that has them`);
	}
}

/** Stops where the website couldn't go online later, and builds the documentation it carries. */
function readySite({ repo, ask, does }: World, version: string): void {
	hasFilms(repo);
	if (!readFileSync(join(repo, "site/index.html"), "utf8").includes(`"softwareVersion":"${version}"`)) {
		throw new Red(`The website doesn't say ${version} yet: node build.ts in site, and commit it`);
	}
	if (ask("fly", ["auth", "whoami"]) === undefined) {
		throw new Red("fly isn't signed in: fly auth login");
	}
	const docs = join(repo, "site/docs");
	if (!(does("npm", ["ci", "--ignore-scripts"], docs) && does("npm", ["run", "build"], docs))) {
		throw new Red("The documentation can't be built");
	}
}

/** Pushes the project's branch, never by force: it goes on from what is there, or it stops. */
function pushes({ say, does }: World, git: Git, head: string): void {
	git("fetch", "--quiet", "--tags", "origin", "main");
	if (git.maybe("merge-base", "--is-ancestor", head, "origin/main") !== undefined) {
		say("main: there already");
		return;
	}
	mainIsIn(git, head);
	if (!does("git", ["push", "--quiet", "--no-verify", "origin", `${head}:refs/heads/main`])) {
		throw new Red("main couldn't be pushed");
	}
	say("main: pushed");
}

function releases(world: World, git: Git, version: string, head: string): void {
	const [tag, { ask, say }] = [`v${version}`, world];
	if (ask("gh", ["release", "view", tag, "--json", "tagName"]) === undefined) {
		const notes = notesOf(read(world, "CHANGELOG.md"), version);
		const words = ["release", "create", tag, "--title", `Kurowire ${version}`, "--notes-file", "-", "--target", head];
		if (ask("gh", words, notes) === undefined) {
			throw new Red(`GitHub made no release ${tag}`);
		}
	}
	git("fetch", "--quiet", "--tags", "origin");
	if (git.maybe("rev-parse", `${tag}^{commit}`) !== head) {
		throw new Red(`${tag} is another commit than ${head.slice(0, 10)}`);
	}
	say(`GitHub: ${tag} is released`);
}

async function online(world: World, version: string): Promise<void> {
	const isThere = async () => (await world.page(`${SITE}/`))?.includes(`"softwareVersion":"${version}"`) === true;
	if (!((await isThere()) || world.does("fly", ["deploy", "--remote-only"], join(world.repo, "site")))) {
		throw new Red("The website didn't go online");
	}
	world.say("website: deployed");
}

/** Waits until npm has it. Where the workflow that puts it there failed, it stops at once. */
async function published(world: World, version: string): Promise<void> {
	const words = ["run", "list", "--workflow", "publish.yml", "--branch", `v${version}`, "--limit", "1"];
	for (let times = 0; times < TIMES; times++) {
		if ((await onNpm(world)) === version) {
			world.say(`npm: ${version}`);
			return;
		}
		const said = world.ask("gh", [...words, "--json", "status,conclusion,url"]) ?? "[]";
		const [run] = JSON.parse(said) as readonly { status: string; conclusion: string; url: string }[];
		if (run?.status === "completed" && run.conclusion !== "success") {
			throw new Red(`It wasn't put on npm: ${run.url}`);
		}
		await world.rest(PAUSE);
	}
	throw new Red(`npm still hasn't ${version}`);
}

/** Holds each file of the package against git, and the other way round. */
function compared(world: World, git: Git, version: string): void {
	const folder = mkdtempSync(join(tmpdir(), "kurowire-package-"));
	try {
		const words = ["pack", `kurowire@${version}`, "--prefer-online", "--silent", "--pack-destination", folder];
		const tar = join(folder, `kurowire-${version}.tgz`);
		if (world.ask("npm", words) === undefined || world.ask("tar", ["xzf", tar, "-C", folder]) === undefined) {
			throw new Red("The package can't be fetched from npm");
		}
		// As git has it: the hash of each file, and its name.
		const inGit = new Map(
			git("ls-tree", "-r", `v${version}`)
				.split("\n")
				.map((line) => {
					const [head = "", file = ""] = line.split("\t");
					return [file, head.split(" ")[2] ?? ""] as const;
				}),
		);
		const files = (world.ask("find", [join(folder, "package"), "-type", "f"]) ?? "")
			.split("\n")
			.filter(Boolean)
			.toSorted();
		const from = join(folder, "package/").length;
		const hashes = git("hash-object", "--no-filters", ...files).split("\n");
		const differ = files.map((file) => file.slice(from)).filter((file, n) => inGit.get(file) !== hashes[n]);
		const there = new Set(files.map((file) => file.slice(from)));
		const missing = [...inGit.keys()].filter(
			(file) => SOURCE.test(file) && !NOT_IN_IT.test(file) && !there.has(file),
		);
		if (files.length === 0 || differ.length > 0 || missing.length > 0) {
			throw new Red(`The package isn't what git has. Other: ${differ.join(", ")}. Missing: ${missing.join(", ")}`);
		}
		world.say(`package: ${files.length} files, all as in git`);
	} finally {
		rmSync(folder, { recursive: true, force: true });
	}
}

/** Looks at the website, a few times where it isn't all there: a machine that has just begun, or a line that broke off. */
async function answer(world: World, version: string, tries = 5): Promise<void> {
	const { page, rest, say } = world;
	const said = await Promise.all(PAGES.map((path) => page(`${SITE}${path}`)));
	const silent = PAGES.filter((_, n) => said[n] === undefined);
	if (silent.length > 0 || said[0]?.includes(`"softwareVersion":"${version}"`) !== true) {
		if (tries > 1) {
			await rest(PAUSE);
			await answer(world, version, tries - 1);
			return;
		}
		throw new Red(
			`The website: ${silent.length > 0 ? `no answer from ${silent.join(", ")}` : `it doesn't say ${version}`}`,
		);
	}
	say(`pages: ${PAGES.join(" ")} answer`);
}

/** The issues that are mended in a release, for who tells the people who reported them. */
function mended({ ask, say }: World, git: Git, version: string): void {
	const before = lastRelease(git, `v${version}^`);
	const numbers = mendedIn(git("log", "--format=%B", `${before}..v${version}`));
	const lines = numbers.map((number) => {
		const words = ["issue", "view", String(number), "--json", "title,state", "--jq", '.state + ", " + .title'];
		return `  #${number} ${ask("gh", words)?.trim() ?? "(GitHub doesn't say)"}`;
	});
	say(
		lines.length === 0
			? `No commit since ${before} says it mends an issue.`
			: `Mended in ${version}:\n${lines.join("\n")}`,
	);
}

/** What is looked at once it is out. Changes nothing. */
async function after(world: World, git: Git, version: string): Promise<void> {
	git("fetch", "--quiet", "--tags", "origin");
	await published(world, version);
	compared(world, git, version);
	await answer(world, version);
	mended(world, git, version);
}

/** `issues release [version | go <version> <commit> | after <version>]` */
export async function release(
	world: World,
	[step, version = "", commit = "", ...more]: readonly string[],
): Promise<void> {
	const git = gitIn(world.repo);
	const isNamed = VERSION.test(version) && more.length === 0;
	if (step === undefined) {
		await stands(world);
	} else if (step === "version" && version === "") {
		writes(world);
	} else if (step === "go" && isNamed && commit !== "") {
		const head = mayGo(world, git, version, commit);
		if (git.maybe("merge-base", "--is-ancestor", head, "origin/main") === undefined) {
			mainIsIn(git, head);
		}
		readySite(world, version);
		// Building took its time, and may have left something.
		mayGo(world, git, version, commit);
		pushes(world, git, head);
		releases(world, git, version, head);
		await online(world, version);
		await after(world, git, version);
	} else if (step === "after" && isNamed && commit === "") {
		await after(world, git, version);
	} else {
		throw new Red("release | release version | release go <version> <commit> | release after <version>");
	}
}
