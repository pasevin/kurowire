// `verify doctor`: is what is here worth driving? Changes nothing.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { chromium, git, installed, PI, REPO, version } from "./bench.ts";
import { isLive } from "./live.ts";
import { gaps, tests } from "./map.ts";

/** Prints how a thing is; whether it is fine. */
function check(isFine: boolean, words: string): boolean {
	console.log(`${isFine ? "ok  " : "BAD "} ${words}`);
	return isFine;
}
const note = (words: string) => console.log(`--   ${words}`);

export function doctor(): boolean {
	const browser = chromium();
	const hasBrowser = check(
		browser !== undefined,
		`browser: ${browser ?? "none; npx playwright install chromium-headless-shell"}`,
	);
	const isInstalled = existsSync(join(REPO, PI));
	check(isInstalled, isInstalled ? `Pi Roam ${version(join(REPO, PI))} to test on` : "nothing installed: npm ci");
	const app = installed().at(-1);
	note(app === undefined ? "Pi's app isn't here" : `Pi's app here runs Pi Roam ${version(app)} (--installed)`);
	const changes = git("status", "--porcelain") === "" ? "" : ", with changes";
	note(`Kurowire ${version(REPO)} at ${git("rev-parse", "--short", "HEAD")}${changes}`);
	note(isLive() ? "one is open to drive: verify do, verify stop" : "none is open to drive: verify launch");
	const wrong = gaps();
	const isMapped = check(
		wrong.length === 0,
		`feature map: ${wrong.length === 0 ? `all ${tests().size} tests, every command and tool on it` : ""}`,
	);
	for (const each of wrong) {
		console.log(`       ${each}`);
	}
	return hasBrowser && isInstalled && isMapped;
}
