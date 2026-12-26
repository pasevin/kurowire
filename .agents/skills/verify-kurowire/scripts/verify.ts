// `verify`: what the skill runs. See ../SKILL.md.
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, globSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { COPY, environment, fail, git, installed, NODE, PI, PROOFS, REPO, SKILL, version } from "./bench.ts";
import { coverage } from "./coverage.ts";
import { doctor } from "./doctor.ts";
import { launch, tell } from "./live.ts";
import { features, tests } from "./map.ts";
import { suites } from "./suites.ts";
import { releases, upgrade } from "./upgrade.ts";

const USAGE = `verify doctor | features | prove <feature | test | all> [--installed] | coverage [--installed] | webkit
       upgrade [commit…] | launch | do <step> [words…] | stop | clean`;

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

/** Does the main things in WebKit; whether all of them went well. */
function webkit(proof: string): boolean {
	const { status } = spawnSync(process.execPath, [...NODE, join(SKILL, "scripts/webkit.ts"), proof], {
		cwd: REPO,
		stdio: ["ignore", "inherit", "ignore"],
		env: environment({ PI_ROAM_BROWSER_TESTS: "1" }),
	});
	console.log(`Look at the pictures: ${proof}`);
	return status === 0;
}

function list(): void {
	for (const { id, title, tests: of } of features()) {
		console.log(`${id}: ${title} (${of.length})`);
	}
}

/** Removes what stopped runs left in the temporary folder, and only that: proofs stay. */
function clean(): void {
	const copies = globSync(`${COPY}*`, { cwd: tmpdir() });
	for (const copy of copies) {
		rmSync(join(tmpdir(), copy), { recursive: true, force: true });
	}
	const kept = existsSync(PROOFS) ? readdirSync(PROOFS).length : 0;
	console.log(`${copies.length} copies removed. Proofs, kept: ${PROOFS} (${kept})`);
}

/** What a verb does with the words after it, on the Pi Roam `pi`: the repository's own where that is `undefined`. */
type Verb = (words: readonly string[], pi: string | undefined) => unknown;
const VERBS: Readonly<Record<string, Verb>> = {
	doctor: () => ends(doctor()),
	features: list,
	prove: (words, pi) => ends(prove(words, pi)),
	coverage: (_, pi) => ends(coverage(proofOf("coverage", pi), pi)),
	webkit: (_, pi) => ends(webkit(proofOf("webkit", pi))),
	upgrade: (words, pi) => ends(upgrade(words.length === 0 ? releases() : words, { pi })),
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
