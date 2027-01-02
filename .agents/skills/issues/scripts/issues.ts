// `issues`: what the skill runs. See ../SKILL.md.
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as nap } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { sends } from "../../verify-kurowire/scripts/afar.ts";
import { installed, version } from "../../verify-kurowire/scripts/bench.ts";
import { full, Red, type Where } from "./full.ts";
import { release, type World } from "./release.ts";
import { again, take, unread, watch } from "./watch.ts";
import { dueFor, whatToTest } from "./what-to-test.ts";

const USAGE = `issues watch [--since <date>] [--once] | again
       unread | taken <number>
       what-to-test [from] [to]
       full [github | mac | page]
       release [version | go <version> <commit> | after <version>]`;
const REPO = fileURLToPath(new URL("../../../../", import.meta.url));

const WORLD: World = {
	repo: REPO,
	home: join(homedir(), ".cache/verify-kurowire"),
	ask: (command, args, input) => {
		const words = {
			cwd: REPO,
			encoding: "utf8",
			maxBuffer: 2 ** 28,
			...(input === undefined ? {} : { input }),
		} as const;
		const { status, stdout } = spawnSync(command, args, words);
		return status === 0 ? stdout : undefined;
	},
	does: (command, args, cwd = REPO) => spawnSync(command, args, { cwd, stdio: "inherit" }).status === 0,
	send: sends,
	pi: () => {
		const newest = installed().at(-1);
		if (newest === undefined) {
			throw new Red("Pi's app isn't here, and the full list is for the Pi it has");
		}
		return version(newest);
	},
	rest: nap,
	say: (words) => console.log(words),
	page: async (url) => {
		const answer = await fetch(url, { signal: AbortSignal.timeout(20_000), cache: "no-store" }).catch(
			() => undefined,
		);
		return answer?.ok === true ? await answer.text() : undefined;
	},
};

const WHERE: readonly string[] = ["github", "mac", "all", "page"] satisfies readonly Where[];

/** What has to do with what is new. */
const WATCH: Readonly<Record<string, (words: readonly string[]) => unknown>> = {
	watch: (words) => {
		const at = words.indexOf("--since");
		return watch({ since: at === -1 ? undefined : words[at + 1], isOnce: words.includes("--once") });
	},
	unread,
	taken: ([number]) => take(Number(number)),
	again: () => console.log(again()),
};

async function main([verb, ...words]: readonly string[]): Promise<void> {
	const [first = "all"] = words;
	const watches = WATCH[verb ?? ""];
	if (watches !== undefined && (verb !== "taken" || Number.isInteger(Number(words[0])))) {
		await watches(words);
	} else if (verb === "what-to-test") {
		console.log(whatToTest(REPO, words[0], words[1]));
	} else if (verb === "full" && WHERE.includes(first)) {
		const { page, isGreen } = await full(WORLD, dueFor(REPO), first as Where);
		console.log(`\n${page}`);
		process.exitCode = isGreen ? 0 : 1;
	} else if (verb === "release") {
		await release(WORLD, words);
	} else {
		console.log(USAGE);
		process.exitCode = verb === undefined ? 0 : 1;
	}
}

try {
	await main(process.argv.slice(2));
} catch (error) {
	// What is red is said in a line; anything else is a mistake here, and says where.
	console.error(error instanceof Red ? `RED, stopped: ${error.message}` : error);
	process.exitCode = 1;
}
