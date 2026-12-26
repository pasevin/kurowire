// `verify`: what the skill runs. See ../SKILL.md.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
	appendFileSync,
	existsSync,
	globSync,
	mkdirSync,
	openSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { connect } from "node:net";
import { join } from "node:path";
import { bench, chromium, environment, installed, NODE, PI, PROOFS, REPO, SKILL, version } from "./bench.ts";
import { tally } from "./count.ts";
import { features, gaps, tests } from "./map.ts";

const LIVE = join(PROOFS, "live");
/** Whether one is open to drive: its process is there, not only what it wrote down. */
const isLive = () => {
	try {
		process.kill(Number(readFileSync(join(LIVE, "pid"), "utf8")), 0);
		return true;
	} catch {
		return false;
	}
};
const git = (...args: string[]) => execFileSync("git", args, { cwd: REPO, encoding: "utf8" }).trim();
const stamp = () => new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const fail = (words: string): never => {
	console.error(words);
	process.exit(1);
};

/** Is what is here worth driving? Changes nothing. */
function doctor(): boolean {
	let good = true;
	const say = (fine: boolean, words: string) => {
		good &&= fine;
		console.log(`${fine ? "ok  " : "BAD "} ${words}`);
	};
	const browser = chromium();
	say(browser !== undefined, `browser: ${browser ?? "none; npx playwright install chromium-headless-shell"}`);
	const modules = existsSync(join(REPO, PI));
	say(modules, modules ? `Pi Roam ${version(join(REPO, PI))} to test on` : "nothing installed: npm ci");
	const app = installed().at(-1);
	console.log(
		app === undefined ? "--   Pi's app isn't here" : `--   Pi's app here runs Pi Roam ${version(app)} (--installed)`,
	);
	console.log(
		`--   Kurowire ${version(REPO)} at ${git("rev-parse", "--short", "HEAD")}${git("status", "--porcelain") === "" ? "" : ", with changes"}`,
	);
	const live = isLive();
	console.log(
		`--   ${live ? "one is open to drive: verify do, verify stop" : "none is open to drive: verify launch"}`,
	);
	const wrong = gaps();
	say(
		wrong.length === 0,
		`feature map: ${wrong.length === 0 ? `all ${tests().size} tests, every command and tool on it` : ""}`,
	);
	for (const each of wrong) {
		console.log(`       ${each}`);
	}
	return good;
}

interface Options {
	readonly pi?: string | undefined;
	readonly counts?: string;
	readonly proof: string;
}
/** Runs the tests `names` (all: undefined) where they are, one file after another; whether all passed. */
function suites(names: readonly string[] | undefined, { pi, counts, proof }: Options): boolean {
	const there = tests();
	const files = [
		...new Set(
			(names === undefined ? [...there.values()].flat() : names.flatMap((name) => there.get(name) ?? [])).map(
				({ file }) => file,
			),
		),
	].toSorted((a, b) => Number(a.includes("e2e")) - Number(b.includes("e2e")));
	const { folder, close } = bench({
		...(counts === undefined ? {} : { counts }),
		...(pi === undefined ? {} : { pi }),
	});
	let passed = 0;
	const failed: string[] = [];
	try {
		for (const file of files) {
			const page = file.includes(".e2e.");
			const mine = names?.filter((name) => there.get(name)?.some((test) => test.file === file));
			// By whole groups: a test may go on from the ones before it.
			const groups = new Set(
				mine?.map((name) => there.get(name)!.find((test) => test.file === file)!.group ?? name),
			);
			const only = [...groups].map((name) => `--test-name-pattern=/(^| )${escaped(name)}( |$)/`);
			const to = join(proof, file.replace(/\.test\.ts$/, ""));
			mkdirSync(to, { recursive: true });
			const { stdout, stderr, status } = spawnSync(
				process.execPath,
				[
					...NODE,
					"--test",
					"--test-timeout=60000",
					"--test-force-exit",
					"--test-reporter=spec",
					...only,
					join("test", file),
				],
				{
					cwd: folder,
					encoding: "utf8",
					maxBuffer: 1 << 28,
					env: environment({
						PI_ROAM_SHOTS: `${to}/`,
						KUROWIRE_PROOF: to,
						...(page ? { PI_ROAM_BROWSER_TESTS: "1" } : {}),
						...(counts === undefined ? {} : { KUROWIRE_COUNT: counts }),
					}),
				},
			);
			writeFileSync(join(to, "log.txt"), `${stdout}\n${stderr}`);
			const ran = existsSync(join(to, "tests.txt"))
				? readFileSync(join(to, "tests.txt"), "utf8").trim().split("\n")
				: [];
			const bad = ran.filter((line) => line.startsWith("FAIL "));
			passed += ran.length - bad.length;
			failed.push(...bad.map((line) => `${file}: ${line.slice(5)}`));
			// One asked for that never ran is no pass.
			for (const name of mine ??
				[...there].flatMap(([name, all]) => (all.some((test) => test.file === file) ? [name] : []))) {
				if (!ran.some((line) => line.slice(5) === name)) {
					failed.push(`${file}: didn't run: ${name}`);
				}
			}
			if (status !== 0 && bad.length === 0) {
				failed.push(`${file}: ended with ${status}: ${join(to, "log.txt")}`);
			}
			console.log(`${file}: ${ran.length - bad.length} of ${ran.length} passed`);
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
const escaped = (words: string) => words.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

/** What `prove` was asked for: features by their file's name, tests by theirs; `all`: every one. */
function asked(names: readonly string[]): readonly string[] | undefined {
	if (names.includes("all")) {
		return undefined;
	}
	const mapped = features();
	return names.flatMap((name) => {
		const feature = mapped.find(({ id }) => id === name);
		if (feature !== undefined) {
			return feature.tests;
		}
		if (tests().has(name)) {
			return [name];
		}
		return fail(`Neither a feature nor a test: ${name}\nFeatures: ${mapped.map(({ id }) => id).join(", ")}, all`);
	});
}

function coverage(proof: string, pi: string | undefined): boolean {
	const counts = join(proof, "ran");
	const good = [suites(undefined, { counts, proof, pi }), upgrade(RELEASES(), { counts, pi })].every(Boolean);
	const { all, ran } = tally(REPO, counts);
	const known = new Map(
		[...readFileSync(join(SKILL, "references/unreached.md"), "utf8").matchAll(/^- `([^`]+)`: (.+)$/gm)].map(
			(line) => [line[1]!, line[2]!],
		),
	);
	const left = all.filter(({ id }) => !ran.has(id));
	const named = (file: string, name: string) => `${file} ${name.replace(/\s+/g, " ").slice(0, 60)}`;
	const lines = left.map(
		({ id, file, name }) => `${known.has(named(file, name)) ? "known" : "NEW  "} ${id} ${named(file, name)}`,
	);
	writeFileSync(join(proof, "unreached.txt"), `${lines.join("\n")}\n`);
	const fresh = lines.filter((line) => line.startsWith("NEW"));
	const share = ((all.length - left.length) / all.length) * 100;
	console.log(`${all.length - left.length} of ${all.length} functions ran (${share.toFixed(1)}%).`);
	console.log(
		`${left.length - fresh.length} never ran for a reason that is written down; ${fresh.length} without one:`,
	);
	for (const line of fresh) {
		console.log(line);
	}
	return good && fresh.length === 0;
}

const tell = (said: readonly string[]) =>
	new Promise<void>((done) => {
		const to = connect(join(LIVE, "socket"));
		let answer = "";
		to.setEncoding("utf8");
		to.on("error", () => fail("None is open to drive: verify launch"));
		to.on("connect", () => to.write(`${JSON.stringify(said)}\n`));
		to.on("data", (part) => {
			answer += part;
		});
		to.on("end", () => {
			const { ok, error } = JSON.parse(answer) as { ok?: unknown; error?: string };
			if (error !== undefined) {
				fail(error);
			}
			console.log(typeof ok === "string" ? ok : JSON.stringify(ok, null, "\t"));
			done();
		});
	});

async function launch(): Promise<void> {
	if (isLive()) {
		fail("One is open already: verify stop first");
	}
	for (const left of ["socket", "pid"]) {
		rmSync(join(LIVE, left), { force: true });
	}
	mkdirSync(LIVE, { recursive: true });
	const log = join(LIVE, "log.txt");
	writeFileSync(log, "");
	const out = openSync(log, "a");
	const child = spawn(process.execPath, [...NODE, join(SKILL, "scripts/drive.ts"), LIVE], {
		cwd: REPO,
		detached: true,
		stdio: ["ignore", out, out],
		env: environment({ PI_ROAM_BROWSER_TESTS: "1" }),
	});
	child.unref();
	let over = false;
	child.on("exit", () => {
		over = true;
	});
	for (let tries = 0; tries < 600; tries++) {
		if (isLive()) {
			console.log("Ready: an empty grid. verify do <step>, then verify stop");
			return;
		}
		if (over) {
			break;
		}
		await new Promise((next) => setTimeout(next, 100));
	}
	if (!over) {
		child.kill();
	}
	fail(`It didn't start: ${log}\n${readFileSync(log, "utf8").slice(-2000)}`);
}

/** The stored grids of older versions, read by this one, on Pi Roam `pi`. */
function upgrade(commits: readonly string[], { pi, counts }: { pi: string | undefined; counts?: string }): boolean {
	const { folder, close } = bench({
		...(counts === undefined ? {} : { counts }),
		...(pi === undefined ? {} : { pi }),
	});
	let good = true;
	for (const commit of commits) {
		const { status, stdout } = spawnSync(process.execPath, [...NODE, "test/upgrade.ts", commit], {
			cwd: folder,
			encoding: "utf8",
			env: environment({ KUROWIRE_REPO: REPO }),
		});
		good &&= status === 0;
		console.log(`${status === 0 ? "ok  " : "BAD "} from ${commit}: ${stdout.trim().split("\n").at(-1)}`);
	}
	close();
	return good;
}

const [verb = "help", ...rest] = process.argv.slice(2);
const flags = rest.filter((each) => verb !== "do" && each.startsWith("--"));
const words = verb === "do" ? rest : rest.filter((each) => !each.startsWith("--"));
const pi = flags.includes("--installed") ? (installed().at(-1) ?? fail("Pi's app isn't here")) : undefined;
const proof = join(PROOFS, `${stamp()}-${verb}`);
const begin = () => {
	mkdirSync(proof, { recursive: true });
	const on = version(pi ?? join(REPO, PI));
	appendFileSync(
		join(proof, "result.txt"),
		`Kurowire ${version(REPO)} at ${git("rev-parse", "--short", "HEAD")}, on Pi Roam ${on}\n${git("status", "--porcelain")}\n`,
	);
	console.log(`On Pi Roam ${on}`);
};
const ends = (good: boolean) => process.exit(good ? 0 : 1);
/** The commits a version was written at, the oldest whose grids are still read (0.7.0's before) first. */
const RELEASES = () =>
	git("log", "--reverse", "--format=%h", '-G"version":', "b909905~1..", "--", "package.json").split("\n");

if (verb === "doctor") {
	ends(doctor());
} else if (verb === "features") {
	for (const { id, title, tests: of } of features()) {
		console.log(`${id}: ${title} (${of.length})`);
	}
} else if (verb === "prove") {
	if (words.length === 0) {
		fail("verify prove <feature | test | all> [--installed]");
	}
	begin();
	ends(suites(asked(words), { pi, proof }));
} else if (verb === "coverage") {
	begin();
	ends(coverage(proof, pi));
} else if (verb === "webkit") {
	begin();
	const { status } = spawnSync(process.execPath, [...NODE, join(SKILL, "scripts/webkit.ts"), proof], {
		cwd: REPO,
		stdio: ["ignore", "inherit", "ignore"],
		env: environment({ PI_ROAM_BROWSER_TESTS: "1" }),
	});
	console.log(`Look at the pictures: ${proof}`);
	ends(status === 0);
} else if (verb === "upgrade") {
	ends(upgrade(words.length === 0 ? RELEASES() : words, { pi }));
} else if (verb === "launch") {
	await launch();
} else if (verb === "do") {
	await tell(words);
} else if (verb === "stop") {
	await tell(["stop"]);
} else if (verb === "clean") {
	// Only what a stopped run left in the temporary folder; proofs stay.
	const left = globSync("verify-kurowire-*", { cwd: process.env.TMPDIR ?? "/tmp" });
	for (const each of left) {
		rmSync(join(process.env.TMPDIR ?? "/tmp", each), { recursive: true, force: true });
	}
	console.log(
		`${left.length} copies removed. Proofs, kept: ${PROOFS} (${existsSync(PROOFS) ? readdirSync(PROOFS).length : 0})`,
	);
} else {
	console.log(`verify doctor | features | prove <feature | test | all> [--installed] | coverage [--installed] | webkit
       upgrade [commit…] | launch | do <step> [words…] | stop | clean`);
}
