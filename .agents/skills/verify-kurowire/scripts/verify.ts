// `verify`: what the skill runs. See ../SKILL.md.
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, globSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afar } from "./afar.ts";
import { COPY, environment, fail, git, installed, isInUse, NODE, PI, PROOFS, REPO, SKILL, version } from "./bench.ts";
import { COUNTS, coverage, pageless, reached } from "./coverage.ts";
import { doctor } from "./doctor.ts";
import { launch, tell } from "./live.ts";
import { features, tests } from "./map.ts";
import { share, summary } from "./shares.ts";
import { suites } from "./suites.ts";
import { releases, upgrade } from "./upgrade.ts";

const USAGE = `verify doctor | features | prove <feature | test | all> [--installed] | afar [commit] | coverage [--installed] | webkit | themes [desk | phone] [id…]
       storm [rounds] [seed] | upgrade [commit…] | launch [phone] [dark] [viewer]
       speed [agents…] [desktop | phone | webkit | webkit-phone …] [times | wire | drag | spending] [of <commit>]
       do <step> [words…] | stop | clean`;

/** Ends with what came of it: a pass is 0. */
const ends = (good: boolean): never => process.exit(good ? 0 : 1);

/** Makes a folder for the proof of `verb`, which says what ran on which Pi Roam. */
function proofOf(verb: string, pi: string | undefined): string {
	const when = new Date().toISOString().replace(/[:.]/gu, "-").slice(0, 19);
	const proof = join(PROOFS, `${when}-${verb}`);
	mkdirSync(proof, { recursive: true });
	const on = version(pi ?? join(REPO, PI));
	appendFileSync(
		join(proof, "result.txt"),
		`Kurowire ${version(REPO)} at ${git("rev-parse", "--short", "HEAD")}, on Pi Roam ${on}\n${git("status", "--porcelain")}\n`,
	);
	console.log(`On Pi Roam ${on}`);
	return proof;
}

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

/** Runs features and tests, by their names; whether all passed. */
function prove(names: readonly string[], pi: string | undefined): boolean {
	if (names.length === 0) {
		fail("verify prove <feature | test | all> [--installed]");
	}
	const proof = proofOf("prove", pi);
	return suites(asked(names), proof, { pi });
}

/** Runs a script that takes pictures of the page, into `proof`; whether all went well. */
function pictures(script: "webkit" | "themes" | "themes-phone", proof: string, words: readonly string[] = []): boolean {
	const { status } = spawnSync(process.execPath, [...NODE, join(SKILL, `scripts/${script}.ts`), proof, ...words], {
		cwd: REPO,
		stdio: ["ignore", "inherit", "ignore"],
		env: environment({ PI_ROAM_BROWSER_TESTS: "1" }),
	});
	console.log(`Look at the pictures: ${proof}`);
	return status === 0;
}

/** The themes on a desk and on a phone, or on that of the two which is among `words`; the others are the themes to draw. */
function themes(proof: string, words: readonly string[]): boolean {
	const ids = words.filter((word) => word !== "desk" && word !== "phone");
	const drawn = [
		words.includes("phone") || pictures("themes", proof, ids),
		words.includes("desk") || pictures("themes-phone", proof, ids),
	];
	return drawn.every(Boolean);
}

/** Sends tasks by the dozen round between agents, `rounds` times; whether each came back right. */
function storm(words: readonly string[]): boolean {
	const { status } = spawnSync(process.execPath, [...NODE, join(SKILL, "scripts/storm.ts"), ...words], {
		cwd: REPO,
		stdio: "inherit",
		env: environment({}),
	});
	return status === 0;
}

/** Measures large grids, into `proof`. Where it is to say who spends the time, Pi builds its page with every name. */
function speed(proof: string, words: readonly string[]): boolean {
	const names = pathToFileURL(join(SKILL, "scripts/speed/names.ts")).href;
	const { status } = spawnSync(process.execPath, [...NODE, join(SKILL, "scripts/speed.ts"), proof, ...words], {
		cwd: REPO,
		stdio: "inherit",
		env: environment(words.includes("spending") ? { NODE_OPTIONS: `--import ${names}` } : {}),
	});
	console.log(`The numbers: ${proof}`);
	return status === 0;
}

function list(): void {
	for (const { id, title, tests: of } of features()) {
		console.log(`${id}: ${title} (${of.length})`);
	}
}

/** What runs leave in the temporary folder when they are killed: their copy, and what each test made (`test/kit.ts`). */
const LEFT = `{${COPY},kurowire-{world,plugin,model,machine}-}*`;

/** Removes what stopped runs left in the temporary folder, and only that: proofs stay, and so does what may be in use. */
function clean(): void {
	const left = globSync(LEFT, { cwd: tmpdir() }).map((name) => join(tmpdir(), name));
	const over = left.filter((folder) => !isInUse(folder));
	for (const folder of over) {
		rmSync(folder, { recursive: true, force: true });
	}
	const kept = existsSync(PROOFS) ? readdirSync(PROOFS).length : 0;
	console.log(
		`${over.length} folders removed, ${left.length - over.length} left alone: they may be in use. Proofs, kept: ${PROOFS} (${kept})`,
	);
}

/** What a verb does with the words after it, on the Pi Roam `pi`: the repository's own where that is `undefined`. */
type Verb = (words: readonly string[], pi: string | undefined) => unknown;
const VERBS: Readonly<Record<string, Verb>> = {
	doctor: () => ends(doctor()),
	features: list,
	prove: (words, pi) => ends(prove(words, pi)),
	coverage: (_, pi) => ends(coverage(proofOf("coverage", pi), pi)),
	webkit: (_, pi) => ends(pictures("webkit", proofOf("webkit", pi))),
	themes: (words, pi) => ends(themes(proofOf("themes", pi), words)),
	speed: (words, pi) => ends(speed(proofOf("speed", pi), words)),
	storm: (words) => ends(storm(words)),
	upgrade: (words, pi) => ends(upgrade(words.length === 0 ? releases() : words, { pi }, proofOf("upgrade", pi))),
	afar: async ([commit]) => ends(await afar(commit)),
	share: ([machine, count, to, counted], pi) => {
		const proof = to ?? fail("verify share <machine> <of> <folder> [counted]");
		const counts = counted === undefined ? undefined : join(proof, COUNTS);
		ends(share(Number(machine), Number(count), proof, { pi, counts }));
	},
	pageless: ([to], pi) => ends(pageless(to ?? fail("verify pageless <folder>"), pi)),
	reached: ([from]) => ends(reached(from ?? fail("verify reached <folder>"))),
	summary: ([from, count]) => ends(summary(from ?? fail("verify summary <folder> <of>"), Number(count))),
	launch,
	do: tell,
	stop: () => tell(["stop"]),
	clean,
};
const help: Verb = () => console.log(USAGE);

async function main([verb = "help", ...rest]: readonly string[]): Promise<void> {
	// What `do` is told goes on as it is, with its dashes.
	const words = verb === "do" ? rest : rest.filter((each) => !each.startsWith("--"));
	const isInstalled = verb !== "do" && rest.includes("--installed");
	const pi = isInstalled ? (installed().at(-1) ?? fail("Pi's app isn't here")) : undefined;
	await (VERBS[verb] ?? help)(words, pi);
}

await main(process.argv.slice(2));
