// What the runs share: where proofs go, a browser, and a copy of the repository to run its suites in.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, globSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { count } from "./count.ts";

export const SKILL = fileURLToPath(new URL("../", import.meta.url));
export const REPO = join(SKILL, "../../../");
/** Everything a run leaves behind, outside the repository: Pi reads the plugin's folder again at each change in it. */
export const PROOFS = process.env.KUROWIRE_PROOFS ?? join(homedir(), ".cache", "verify-kurowire");

export const version = (folder: string): string =>
	JSON.parse(readFileSync(join(folder, "package.json"), "utf8")).version;
export const PI = "node_modules/@earendil-works/pi-roam";

/** The Pi Roams that Pi's app installed on this machine, the newest last. */
export const installed = (): readonly string[] =>
	globSync(join(homedir(), "Library/Application Support/Pi/runtime/*/pi-roam", PI)).toSorted((a, b) =>
		version(a).localeCompare(version(b), "en", { numeric: true }),
	);

export function chromium(): string | undefined {
	if (process.env.CHROMIUM_BIN !== undefined) {
		return process.env.CHROMIUM_BIN;
	}
	return [
		...globSync(join(homedir(), "Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell")),
		...globSync(join(homedir(), ".cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell")),
	]
		.toSorted((a, b) => a.localeCompare(b, "en", { numeric: true }))
		.at(-1);
}

export interface Bench {
	readonly folder: string;
	readonly close: () => void;
}

/** A copy of the repository; `counts`: its functions counted into that folder; `pi`: on that Pi Roam, not its own. */
export function bench({ counts, pi }: { readonly counts?: string; readonly pi?: string } = {}): Bench {
	const folder = mkdtempSync(join(tmpdir(), "verify-kurowire-"));
	cpSync(REPO, folder, { recursive: true, filter: (path) => !/\/(node_modules|\.git|site)$/.test(path) });
	const modules = join(REPO, "node_modules");
	if (pi === undefined) {
		symlinkSync(modules, join(folder, "node_modules"));
	} else {
		// Its own node_modules, all linked but Pi Roam. Copied as links: what is inside resolves from where it really is.
		execFileSync("mkdir", ["-p", join(folder, "node_modules/@earendil-works")]);
		for (const each of globSync("{*,@*/*}", { cwd: modules })) {
			const to = join(folder, "node_modules", each);
			if (each === "@earendil-works/pi-roam" || (each.startsWith("@") && !each.includes("/"))) {
				continue;
			}
			if (each.includes("/")) {
				execFileSync("mkdir", ["-p", join(to, "..")]);
			}
			if (!existsSync(to)) {
				symlinkSync(join(modules, each), to);
			}
		}
		symlinkSync(pi, join(folder, PI));
	}
	if (counts !== undefined) {
		count(folder, counts);
	}
	return { folder, close: () => rmSync(folder, { recursive: true, force: true }) };
}

/** What a process of the suites gets to see. */
export function environment(more: Record<string, string> = {}): NodeJS.ProcessEnv {
	const { PI_ROAM_BROWSER_TESTS: _, KUROWIRE_COUNT: __, KUROWIRE_PROOF: ___, ...own } = process.env;
	const browser = chromium();
	return { ...own, ...(browser === undefined ? {} : { CHROMIUM_BIN: browser }), ...more };
}
export const NODE = [
	"--disable-warning=ExperimentalWarning",
	"--import",
	"@earendil-works/pi-roam/v1/testing/register",
] as const;
