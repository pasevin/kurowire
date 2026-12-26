// The Kurowire that is open to drive by hand: started, told what to do, one at a time. `drive.ts` is what runs then.
import { spawn } from "node:child_process";
import { mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { join } from "node:path";
import { text } from "node:stream/consumers";
import { setTimeout as pause } from "node:timers/promises";
import { environment, fail, NODE, PROOFS, REPO, SKILL } from "./bench.ts";

const LIVE = join(PROOFS, "live");

/** Whether one is open: its process is there, not only what it wrote down. */
export function isLive(): boolean {
	try {
		process.kill(Number(readFileSync(join(LIVE, "pid"), "utf8")), 0);
		return true;
	} catch {
		return false;
	}
}

/** Starts one, and comes back once an empty grid is on its page. */
export async function launch(): Promise<void> {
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
	// A minute for it, unless it ends before.
	for (let tries = 0; tries < 600 && child.exitCode === null && child.signalCode === null; tries++) {
		if (isLive()) {
			console.log("Ready: an empty grid. verify do <step>, then verify stop");
			return;
		}
		await pause(100);
	}
	child.kill();
	fail(`It didn't start: ${log}\n${readFileSync(log, "utf8").slice(-2000)}`);
}

/** Tells the open one a step and its words, and prints what it answers. */
export async function tell(said: readonly string[]): Promise<void> {
	const socket = connect(join(LIVE, "socket"));
	socket.on("error", () => fail("None is open to drive: verify launch"));
	socket.write(`${JSON.stringify(said)}\n`);
	const { ok, error } = JSON.parse(await text(socket)) as { ok?: unknown; error?: string };
	if (error !== undefined) {
		fail(error);
	}
	console.log(typeof ok === "string" ? ok : JSON.stringify(ok, null, "\t"));
}
