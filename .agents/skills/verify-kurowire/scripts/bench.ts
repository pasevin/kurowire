// What the runs share: where proofs go, a browser, and a copy of the repository to run its suites in.
import { execFileSync } from "node:child_process";
import { cpSync, globSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { count } from "./count.ts";

export const SKILL = fileURLToPath(new URL("../", import.meta.url));
export const REPO = join(SKILL, "../../../");
/** Everything a run leaves behind, outside the repository: Pi reads the plugin's folder again at each change in it. */
export const PROOFS = process.env.KUROWIRE_PROOFS ?? join(homedir(), ".cache", "verify-kurowire");
/** What a copy's folder is called, but for its end: `verify clean` finds by it what a stopped run left. */
export const COPY = "verify-kurowire-";

const PI_ROAM = "@earendil-works/pi-roam";
/** Pi Roam in a folder with packages. */
export const PI = join("node_modules", PI_ROAM);
/** What Node gets before the script it runs. */
export const NODE = ["--disable-warning=ExperimentalWarning", "--import", `${PI_ROAM}/v1/testing/register`] as const;

/** Says what is wrong, and ends with it. */
export function fail(words: string): never {
	console.error(words);
	process.exit(1);
}

/** What git says in the repository. */
export const git = (...args: readonly string[]) => execFileSync("git", args, { cwd: REPO, encoding: "utf8" }).trim();

export const version = (folder: string) =>
	(JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as { version: string }).version;

/** The Pi Roams that Pi's app installed on this machine, the newest last. */
export const installed = (): readonly string[] =>
	globSync(join(homedir(), "Library/Application Support/Pi/runtime/*/pi-roam", PI)).toSorted((a, b) =>
		version(a).localeCompare(version(b), "en", { numeric: true }),
	);

/** The browser asked for, or the newest there is. */
export function chromium(): string | undefined {
	if (process.env.CHROMIUM_BIN !== undefined) {
		return process.env.CHROMIUM_BIN;
	}
	return ["Library/Caches", ".cache"]
		.flatMap((caches) =>
			globSync(join(homedir(), caches, "ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell")),
		)
		.toSorted((a, b) => a.localeCompare(b, "en", { numeric: true }))
		.at(-1);
}

/** What a process of the suites gets to see. */
export function environment(more: Record<string, string> = {}): NodeJS.ProcessEnv {
	const { PI_ROAM_BROWSER_TESTS: _tests, KUROWIRE_COUNT: _count, KUROWIRE_PROOF: _proof, ...own } = process.env;
	const browser = chromium();
	return { ...own, ...(browser === undefined ? {} : { CHROMIUM_BIN: browser }), ...more };
}

/** How a run is set up. */
export interface Setup {
	/** The Pi Roam it runs on; left out, the repository's own. */
	readonly pi?: string | undefined;
	/** Where it is counted which of the plugin's functions ran; left out, nothing is counted. */
	readonly counts?: string | undefined;
}
export interface Bench {
	readonly folder: string;
	readonly close: () => void;
}

const LEFT_OUT = /\/(?:node_modules|\.git|site)$/u;

/** A copy of the repository to run its suites in. */
export function bench({ pi, counts }: Setup = {}): Bench {
	const folder = mkdtempSync(join(tmpdir(), COPY));
	cpSync(REPO, folder, { recursive: true, filter: (path) => !LEFT_OUT.test(path) });
	const packages = join(folder, "node_modules");
	if (pi === undefined) {
		symlinkSync(join(REPO, "node_modules"), packages);
	} else {
		linkPackages(packages, pi);
	}
	if (counts !== undefined) {
		count(folder, counts);
	}
	return { folder, close: () => rmSync(folder, { recursive: true, force: true }) };
}

/** The repository's packages in `to`, with Pi Roam from `pi`. Each is a link: what is in it resolves from where it is. */
function linkPackages(to: string, pi: string): void {
	const from = join(REPO, "node_modules");
	const packages = globSync("{*,@*/*}", { cwd: from }).filter((name) => name.includes("/") || !name.startsWith("@"));
	for (const name of packages) {
		mkdirSync(dirname(join(to, name)), { recursive: true });
		symlinkSync(name === PI_ROAM ? pi : join(from, name), join(to, name));
	}
}
