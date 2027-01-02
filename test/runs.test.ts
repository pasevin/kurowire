// What agents leave running, seen on the machine itself, whoever says it or not. No page.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Connection, closeTerminal, listTerminals } from "@earendil-works/pi-env";
import { BACKGROUND_CONTEXT as context, type SessionId, until, Workspace, withTicks } from "@earendil-works/pi-roam/v1";
import { person } from "@earendil-works/pi-roam/v1/testing";
import { GridKind } from "../contract.ts";
import { storyOf } from "../rail/story.ts";
import { RunBook, runsOfAgent } from "../runs/book.ts";
import { elapsed, linesOf, seenIn } from "../runs/look.ts";
import { commandOf, nameOf } from "../runs/naming.ts";
import type { Run, RunWords } from "../runs/shape.ts";
import { RunStore } from "../runs/store.ts";
import { sure } from "../sure.ts";
import { call, kurowireServer, script, type World, world } from "./kit.ts";
import "./proof.ts";

const S = "01a2b89b-a2c2-75f4-97d9-362665e8a6e6";

describe("what a run is called", () => {
	it("is its script or its program, never its whole line", () => {
		const names = {
			"nohup bash /tmp/proof/release-proof.sh all > /tmp/x.log 2>&1 &": "release-proof.sh all",
			"cd /a/b && nohup npm run dev >log 2>&1 &": "npm run dev",
			"/opt/homebrew/bin/node --test --import ./x.js test/a.test.ts": "a.test.ts",
			"caffeinate -i ./film.sh": "film.sh",
			"FOO=1 timeout 60 python3 -u train.py --epochs 3": "train.py",
			". /tmp/env.sh; export A=1; make test": "make test",
			"while true; do sleep 60; done": "sleep 60",
			"/Applications/Chrome.app/Contents/MacOS/chrome --headless": "chrome",
			"npx vite --port 3000": "vite",
			"/Users/x/Library/Application Support/Pi/node/bin/node /x/far.js": "far.js",
			"git push origin main": "git push origin",
			"sleep 600": "sleep 600",
		};
		const got = Object.fromEntries(Object.keys(names).map((command) => [command, nameOf(command)]));
		assert.deepEqual(got, names);
	});
	it("leaves out what Kurowire put before it", () => {
		const args = `/bin/bash -c { [ -d ~/.cache/kurowire/runs ] || mkdir -p ~/.cache/kurowire/runs; echo $$ >~/.cache/kurowire/runs/${S}.a1; } 2>/dev/null; (sleep 9; make all) & sleep 1`;
		assert.equal(commandOf(args), "(sleep 9; make all) & sleep 1");
		assert.equal(commandOf("/bin/bash -c echo hi; sleep 9"), "echo hi; sleep 9");
	});
});

describe("what a machine says", () => {
	const at = 1_800_000_000_000;
	const seen = (
		lines: readonly string[],
		...more: Parameters<typeof seenIn> extends [string, number, ...infer More] ? More : never
	) => seenIn([`T ${at / 1000}`, ...lines].join("\n"), at, ...more);
	it("tells what goes on alone from a command its agent is at", () => {
		const { found, under } = seen([
			`M ${S}.a 100 ${at / 1000 - 60}`,
			`M ${S}.b 200 `,
			"P   101     1   100       01:00 /bin/bash /x/film.sh",
			"P   102   101   100       00:05 ffmpeg -i a",
			"P   200    50   200       00:09 /bin/bash -c npm test",
		]);
		assert.deepEqual(
			found.map(({ id, processes }) => [id, ...processes.map(({ pid }) => pid)]),
			[[`${S}.a`, 101, 102]],
		);
		assert.equal(found[0]?.processes[0].at, at - 60_000);
		assert.deepEqual([...under], [`${S}.b`]);
	});
	it("doesn't take a number that is another's by now for the agent's", () => {
		const { found } = seen([`M ${S}.a 100 ${at / 1000 - 600}`, "P   101     1   100       00:20 /usr/bin/vim"]);
		assert.deepEqual(found, []);
	});
	it("knows what left its group by its environment, and what runs in a terminal", () => {
		const { found } = seen(
			[
				`E 300 ${S}.c`,
				"P   300     1   300       02:00 node server.js",
				"P   401   400   401       00:30 npm run dev",
			],
			[{ id: "t1", session: S as SessionId, pid: 400, name: "dev" }],
		);
		assert.deepEqual(
			found.map(({ id, terminal }) => [id, terminal]),
			[
				[`${S}.c`, ""],
				["t1.401", "dev"],
			],
		);
	});
	it("is over with what it began itself: what that left behind is a run of its own, and Pi's helpers are none", () => {
		const left = [
			`M ${S}.a 100 ${at / 1000 - 60}`,
			`E 120 ${S}.a`,
			`E 130 ${S}.a`,
			"P   110     1   100       00:50 node server.js",
			"P   111   110   100       00:50 node worker.js",
			"P   120     1   120       00:40 /Users/x/Application Support/Pi/node_modules/pi-env-darwin-arm64/pi-env hold /tmp/a b",
			"P   130     1   130       00:30 redis-server",
		];
		const roots = new Map([[`${S}.a`, [101]]]);
		const runs = (lines: readonly string[]) =>
			seen(lines, [], { by: new Map([[`${S}.a`, [110]]]), before: 0, roots }).found.map(({ id, processes }) => [
				id,
				...processes.map(({ pid }) => pid),
			]);
		assert.deepEqual(runs(["P   101     1   100       01:00 /bin/bash full.sh", ...left]), [
			[`${S}.a`, 101, 110, 111, 130],
		]);
		assert.deepEqual(runs(left), [
			[`${S}.a.110`, 110, 111],
			[`${S}.a.130`, 130],
		]);
		assert.deepEqual(runs(left.slice(0, 2).concat(left[5] ?? "")), []);
	});
	it("reads how long, and lines as a terminal shows them", () => {
		assert.deepEqual(["00:05", "01:02:03", "2-01:00:00"].map(elapsed), [5000, 3_723_000, 176_400_000]);
		assert.deepEqual(linesOf("10%\r50%\r99%\n\u001b[32mok\u001b[0m \n\n"), ["99%", "ok"]);
	});
});

it("shows what runs before what ended, and nothing that ended before its agent was asked again", () => {
	const run = (id: string, state: Run["state"], endedAt: number | null, hidden = false) =>
		({ id, session: "a", at: 1, state, endedAt, progress: null, hidden }) as unknown as Run;
	const all = [
		run("over", "ended", 50),
		run("old", "ended", 5),
		run("goes", "running", null),
		run("server", "running", null, true),
	];
	assert.deepEqual(
		runsOfAgent(all, 10, "a").map(({ id }) => id),
		["goes", "over"],
	);
	assert.deepEqual(runsOfAgent(all, 10, "b"), []);
});

it("keeps what it knows of the runs while the grid can't be asked", async () => {
	const book = new RunBook();
	const words: RunWords = { id: "r", name: "x", command: "x", folder: "", log: "", terminal: "", line: "" };
	const refuses = () => Promise.reject(new Error("gone"));
	book.use({ lookAtRuns: () => Promise.resolve([words]), readRun: refuses } as never);
	await book.look();
	book.use({ lookAtRuns: refuses, readRun: refuses } as never);
	await book.look();
	assert.deepEqual([book.of("r"), await book.lastOf("r")], [words, undefined]);
});

it("is never nobody at work while something runs", () => {
	const rests = { id: "a", name: "Ann", tone: "idle", words: "Done", task: "", askedAt: 0, answeredAt: 1 } as const;
	const story = (runs: Parameters<typeof storyOf>[3]) => storyOf({ report: null }, [rests], [], runs);
	const film = { name: "film.sh", at: 5 };
	const said = ({ mark, lines }: ReturnType<typeof story>) => [
		mark,
		...lines.map(({ lead, text, since }) => `${lead} ${text} ${since}`.trim()),
	];
	assert.deepEqual(said(story([])), ["", "Nobody at work 0"]);
	assert.deepEqual(said(story([film])), ["running", "film.sh 5"]);
	assert.deepEqual(said(story([film, { name: "b", at: 3 }])), ["running", "2 run: b 3"]);
	const waits = { ...rests, tone: "waiting", words: "Waiting on Bob" } as const;
	assert.deepEqual(said(storyOf({ report: null }, [waits], [], [film])), ["running", "film.sh 5", "Waiting on Bob 0"]);
});

/** Seconds that no other run of these tests has something sleep for: it is looked for on the whole machine. */
const lasts = (seconds: number) => `${seconds}.${process.pid}`;
const alive = (what: string) =>
	new Promise<boolean>((done) => execFile("pgrep", ["-f", what], (error) => done(error === null)));

const PI_ENV = fileURLToPath(new URL("../node_modules/@earendil-works/pi-env/", import.meta.url));
/**
 * Puts `full.sh` in `folder`: it leaves a terminal of Pi's behind, as a test's Pi does, with the helper that keeps it, a
 * program of its own group, and one of the script's.
 */
async function leftover(folder: string) {
	const binary = join(PI_ENV, "bin", `pi-env-${process.platform}-${process.arch}`, "pi-env");
	const connection = new Connection({ command: [binary] });
	const scope = `kurowire-test-${folder}`;
	const far = join(folder, "far.js");
	const files = {
		"keep.mjs": `import { Connection, openTerminal } from ${JSON.stringify(join(PI_ENV, "dist/index.js"))};
const connection = new Connection({ command: [${JSON.stringify(binary)}] });
await openTerminal(connection, { cwd: process.cwd(), cols: 80, rows: 24, keep: { scope: ${JSON.stringify(scope)} }, onData: () => {} });
connection.close();
process.exit(0);`,
		"far.js": "setTimeout(() => {}, 600_000);",
		"start.mjs": `import { spawn } from "node:child_process";
spawn(process.execPath, [${JSON.stringify(far)}], { detached: true, stdio: "ignore" }).unref();`,
		"full.sh": `node keep.mjs\nnode start.mjs\nsleep ${lasts(606)} &\nsleep 6\necho through\n`,
	};
	await Promise.all(Object.entries(files).map(([name, text]) => writeFile(join(folder, name), text)));
	return {
		far,
		/** Whether the helper is there still. */
		helps: async () => (await listTerminals(connection, scope)).some(({ exitCode }) => exitCode === null),
		close: async () => {
			execFile("pkill", ["-f", far]);
			execFile("pkill", ["-f", `sleep ${lasts(606)}`]);
			await Promise.all(
				(await listTerminals(connection, scope)).map(({ id }) => closeTerminal(connection, scope, id)),
			);
			connection.close();
		},
	};
}

describe("what goes on behind an agent", () => {
	let server: Awaited<ReturnType<typeof kurowireServer>>;
	let w: World;
	before(async () => {
		server = await kurowireServer();
	});
	beforeEach(async () => {
		w = await world(server.t);
	});
	afterEach(() => w?.close());
	after(() => server?.close());

	const words = () => w.as(({ read }, ctx) => read.lookAtRuns({}, ctx));
	const marksOf = async (id: string) =>
		(await readdir(join(homedir(), ".cache/kurowire/runs"))).filter((name) => name.startsWith(id));

	it("is on the grid by itself, with its name, its folder and its last line, and is over once it is", async () => {
		const id = await w.add("Ann", [
			call("bash", { command: "nohup /bin/bash -c 'echo hello; sleep 16; echo bye' >run.log 2>&1 &" }),
			"Done.",
		]);
		await w.tell(id, "Go");
		await w.heard(id, /Done\./u);
		const [run] = await w.settled("runs", (all) => all.length > 0);
		assert.deepEqual([run?.session, run?.state, run?.endedAt], [id, "running", null]);
		const [said] = await words();
		assert.equal(said?.command, "echo hello; sleep 16; echo bye");
		assert.deepEqual([said?.folder, said?.log], [w.folder, join(w.folder, "run.log")]);
		await nap(2500);
		assert.equal((await words())[0]?.line, "hello");
		const [over] = await w.settled("runs", ([one]) => one?.state !== "running");
		assert.equal(over?.state, "ended");
		assert.ok((over?.endedAt ?? 0) - (over?.at ?? 0) >= 6000);
		assert.deepEqual(await marksOf(id), []);
		// What its agent wrote stays as it wrote it.
		assert.doesNotMatch(await w.entriesIn(id), /kurowire\/runs/u);
	});

	it("is seen from a script too, and from what left its group; a command that is over leaves nothing", async () => {
		const id = await w.add("Ann", [
			call("bash", { command: "echo short" }),
			script(
				`return await tools.bash({ command: "node -e 'require(\\"child_process\\").spawn(\\"node\\",[\\"-e\\",\\"setTimeout(()=>{},9000)//far\\"],{detached:true,stdio:\\"ignore\\"}).unref()'" })`,
			),
			"Done.",
		]);
		await w.tell(id, "Go");
		await w.heard(id, /Done\./u);
		const all = await w.settled("runs", (runs) => runs.length > 0);
		assert.equal(all.length, 1);
		assert.match((await words())[0]?.command ?? "", /far/u);
	});

	it("is seen in one of Pi's terminals too, and not once only its shell waits there", async () => {
		const id = await w.add("Ann", [
			script(`return (await tools.pi__terminals__tools__open({ name: "dev", command: "sleep 7.5" })).running`),
			"Done.",
		]);
		await w.tell(id, "Go");
		await w.heard(id, /Done\./u);
		await nap(2000);
		await words();
		await w.settled("runs", (all) => all.length > 0);
		const [said] = await words();
		assert.deepEqual([said?.name, said?.terminal], ["sleep 7.5", "dev"]);
		await w.settled("runs", ([one]) => one?.state === "ended");
		assert.equal((await words()).length, 1);
	});

	it("is stopped by a person with all it started, and nobody else's is", async () => {
		const id = await w.add("Ann", [
			call("bash", { command: `nohup /bin/bash -c 'sleep ${lasts(61)}; true' >/dev/null 2>&1 &` }),
			call("bash", { command: `nohup /bin/bash -c 'sleep ${lasts(62)}; true' >/dev/null 2>&1 &` }),
			"Done.",
		]);
		await w.tell(id, "Go");
		const runs = await w.settled("runs", (all) => all.length === 2);
		const named = await words();
		const one = sure(named.find(({ command }) => command.includes(`${lasts(61)}`)));
		await w.as(({ edit }, ctx) => edit.stopRuns({ ids: [one.id] }, ctx));
		assert.equal((await w.settled("runs")).find((each) => each.id === one.id)?.state, "stopped");
		assert.deepEqual([await alive(`sleep ${lasts(61)}`), await alive(`sleep ${lasts(62)}`)], [false, true]);
		await w.as(({ edit }, ctx) =>
			edit.hideRun({ id: sure(runs.find((each) => each.id !== one.id)).id, hidden: true }, ctx),
		);
		assert.equal((await w.settled("runs", (all) => all.some(({ hidden }) => hidden))).length, 2);
		await w.as(({ edit }, ctx) => edit.stopRuns({ ids: runs.map((each) => each.id) }, ctx));
		assert.equal(await alive(`sleep ${lasts(62)}`), false);
	});

	it("has a better name from its agent, who is told when it ends", async () => {
		const id = await w.add("Ann", [
			call("bash", { command: "nohup /bin/bash -c 'sleep 6; echo all good' >run.log 2>&1 &" }),
			script(
				`return await tools.pasevin__kurowire__grid__background({ name: "The proof", progress: 0.5, wake: true })`,
			),
			"Waiting.",
			"It is over.",
		]);
		await w.tell(id, "Go");
		const [run] = await w.settled("runs", ([one]) => one?.progress === 0.5);
		assert.equal((await words())[0]?.name, "The proof");
		const said = await w.heard(id, /It is over\./u);
		assert.match(said, /\[Over: The proof\] What you left running ended after \d+s/u);
		assert.match(said, /Its last line: all good/u);
		assert.equal(run?.session, id);
	});

	it("is the one that runs where an earlier one was called the same, and the earlier one once its agent says how it ended", async () => {
		const starts = (sleeps: number) =>
			call("bash", { command: `nohup /bin/bash -c 'sleep ${sleeps}; echo proof' >/dev/null 2>&1 &` });
		const tells = (more: string) =>
			script(`return await tools.pasevin__kurowire__grid__background({ run: "echo proof", ${more} })`);
		const id = await w.add("Ann", [
			starts(24),
			starts(5),
			call("bash", { command: "sleep 9" }),
			tells(`name: "The long one", wake: true`),
			"Asked for.",
			"Woken.",
			tells(`name: "Both over", state: "failed"`),
			"Said.",
		]);
		await w.tell(id, "Go");
		// The other one was over already as it asked to be woken.
		const said = /\[Over: The long one\] What you left running ended after (?<seconds>\d+)s/u.exec(
			await w.heard(id, /Woken\./u),
		);
		const seconds = said?.groups?.seconds;
		assert.ok(Number(seconds) >= 20, `after ${seconds} seconds`);
		await w.tell(id, "And now?");
		await w.heard(id, /Said\./u);
		const runs = await w.settled("runs", (all) => all.some(({ state }) => state === "failed"));
		assert.equal(runs.length, 2);
		assert.ok((await words()).some(({ name }) => name === "Both over"));
	});

	it("ends and wakes its agent though Pi's own helper stays behind; a server it left goes on as a run of its own", async () => {
		const left = await leftover(w.folder);
		try {
			const id = await w.add("Ann", [
				call("bash", { command: "nohup bash full.sh >full.log 2>&1 &" }),
				script(`return await tools.pasevin__kurowire__grid__background({ name: "All of it", wake: true })`),
				"Waiting.",
				"It is over.",
			]);
			await w.tell(id, "Go");
			await w.settled("runs", (all) => all.length > 0);
			assert.match(await w.heard(id, /It is over\./u), /\[Over: All of it\][\s\S]*Its last line: through/u);
			assert.ok(await left.helps());
			const runs = await w.settled("runs", (all) => all.length === 3);
			assert.equal(runs.filter(({ state }) => state === "running").length, 2);
			const named = await words();
			assert.deepEqual(named.map(({ name }) => name).sort(), ["All of it", "far.js", `sleep ${lasts(606)}`]);
			// One of them is stopped, and the other isn't, nor what is Pi's.
			const one = sure(named.find(({ name }) => name === `sleep ${lasts(606)}`));
			await w.as(({ edit }, ctx) => edit.stopRuns({ ids: [one.id] }, ctx));
			assert.deepEqual(
				[await alive(`sleep ${lasts(606)}`), await alive(left.far), await left.helps()],
				[false, true, true],
			);
			await w.as(({ edit }, ctx) => edit.stopRuns({ ids: runs.map((each) => each.id) }, ctx));
			assert.equal(await alive(left.far), false);
		} finally {
			await left.close();
		}
	});

	it("says no more than that something runs to whom Pi doesn't show the agent", async () => {
		const id = await w.add("Ann", [call("bash", { command: `nohup sleep ${lasts(63)} >/dev/null 2>&1 &` }), "Done."]);
		await w.link.root(async (ctx) => {
			const place = sure(withTicks(await ctx.get(Workspace, { workspace: id as never }), "share"));
			await place.setPrivate({ private: true }, ctx);
		}, context);
		await w.tell(id, "Go");
		const [run] = await w.settled("runs", (all) => all.length > 0);
		assert.equal((await words())[0]?.name, `sleep ${lasts(63)}`);
		const mo = await person(server.t, { name: "Mo" }, context);
		await w.share({ kind: "person", person: mo.person }, "viewer");
		const theirs = await server.t.client(mo, context);
		const seen = await theirs.root(async (ctx) => {
			const ref = await ctx.get(GridKind.contract, { workspace: w.home, thing: w.grid as never });
			const read = sure(withTicks(ref, "read"));
			const runs = await until(read.runs, (all) => all.length > 0, ctx);
			return {
				runs,
				words: await read.lookAtRuns({}, ctx),
				last: await read.readRun({ id: runs[0]?.id ?? "" }, ctx).catch(String),
			};
		}, context);
		assert.deepEqual([seen.runs[0]?.id, seen.words], [run?.id, []]);
		assert.match(String(seen.last), /may not read/u);
		await w.as(({ edit }, ctx) => edit.stopRuns({ ids: [sure(run).id] }, ctx));
	});
});

it("runs on through a restart of Pi, and is known by its name after it", { timeout: 90_000 }, async () => {
	const own = await kurowireServer();
	const at = await world(own.t);
	const id = await at.add("Ann", [call("bash", { command: `nohup sleep ${lasts(64)} >/dev/null 2>&1 &` }), "Done."]);
	await at.tell(id, "Go");
	const [run] = await at.settled("runs", (all) => all.length > 0);
	const again = await own.t.restart(context);
	try {
		const kept = await again.host.root(async (ctx) => {
			const { runs } = await ctx.get(RunStore, {});
			await nap(6000);
			return (await runs.of.page({ grid: at.grid }, 10, ctx)).items;
		}, context);
		assert.deepEqual(
			kept.map(({ kept: { run: now, words } }) => [now.id, now.state, now.at, words.name]),
			[[run?.id, "running", run?.at, `sleep ${lasts(64)}`]],
		);
	} finally {
		execFile("pkill", ["-f", `sleep ${lasts(64)}`]);
		await again.close(context);
		await at.close();
	}
});

it("is over after a restart of Pi too, and what it left behind goes on, by itself and once", {
	timeout: 90_000,
}, async () => {
	const own = await kurowireServer();
	const at = await world(own.t);
	const left = await leftover(at.folder);
	const id = await at.add("Ann", [call("bash", { command: "nohup bash full.sh >full.log 2>&1 &" }), "Done."]);
	await at.tell(id, "Go");
	const [run] = await at.settled("runs", (all) => all.length > 0);
	const again = await own.t.restart(context);
	try {
		const kept = async () =>
			again.host.root(async (ctx) => {
				const { runs } = await ctx.get(RunStore, {});
				const { items } = await runs.of.page({ grid: at.grid }, 10, ctx);
				return items.map(({ kept: { run: now, words } }) => `${words.name} ${now.state}`).sort();
			}, context);
		const seen = ["far.js running", "full.sh ended", `sleep ${lasts(606)} running`];
		// It looks by itself a while after Pi is there again; on a busy machine that is later.
		let there = await kept();
		for (let tries = 0; tries < 45 && there.length < seen.length; tries++) {
			await nap(1000);
			there = await kept();
		}
		assert.deepEqual(there, seen);
		assert.ok(await left.helps());
		await nap(6000);
		assert.deepEqual(await kept(), seen);
		assert.ok(run);
	} finally {
		await left.close();
		await again.close(context);
		await at.close();
	}
});
