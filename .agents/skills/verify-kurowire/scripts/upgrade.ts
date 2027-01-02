// The grids of older versions, stored by them and read by this one: what an update finds in a Pi people use.
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { bench, environment, git, NODE, REPO, type Setup } from "./bench.ts";

/** The commits a version was written at, the oldest whose grids are still read (0.7.0's before) first. */
export const releases = (): readonly string[] =>
	git("log", "--reverse", "--format=%h", '-G"version":', "b909905~1..", "--", "package.json").split("\n");

/** What a run says that wanted its model as Pi started anew: Pi ends it then, whatever the plugin does. About one try in a hundred. */
const CUT_BY_PI = /\(model_error\) while it worked on it/u;

/** Whether this version goes on with the grid of the one at each of `commits`. What a failed try said is kept in `proof`. */
export function upgrade(commits: readonly string[], setup: Setup, proof: string): boolean {
	const { folder, close } = bench(setup);
	const tries = (commit: string) => {
		const { status, stdout, stderr } = spawnSync(process.execPath, [...NODE, "test/upgrade.ts", commit], {
			cwd: folder,
			encoding: "utf8",
			env: environment({ KUROWIRE_REPO: REPO }),
		});
		const isGood = status === 0;
		const log = join(proof, `upgrade-from-${commit}.txt`);
		if (!isGood) {
			appendFileSync(log, `${stdout}\n${stderr}\n`);
		}
		console.log(
			isGood
				? `ok   from ${commit}: ${stdout.trim().split("\n").at(-1)}`
				: `BAD  from ${commit}: what it said is in ${log}`,
		);
		return { isGood, isCut: CUT_BY_PI.test(stderr) };
	};
	let good = true;
	for (const commit of commits) {
		const { isGood, isCut } = tries(commit);
		const isOnceMore = !isGood && isCut;
		if (isOnceMore) {
			console.log("     Pi ended a run as it started anew, which is none of ours. Once more:");
		}
		good &&= isOnceMore ? tries(commit).isGood : isGood;
	}
	close();
	return good;
}
