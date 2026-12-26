// The grids of older versions, stored by them and read by this one: what an update finds in a Pi people use.
import { spawnSync } from "node:child_process";
import { bench, environment, git, NODE, REPO, type Setup } from "./bench.ts";

/** The commits a version was written at, the oldest whose grids are still read (0.7.0's before) first. */
export const releases = (): readonly string[] =>
	git("log", "--reverse", "--format=%h", '-G"version":', "b909905~1..", "--", "package.json").split("\n");

/** Whether this version goes on with the grid of the one at each of `commits`. */
export function upgrade(commits: readonly string[], setup: Setup = {}): boolean {
	const { folder, close } = bench(setup);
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
