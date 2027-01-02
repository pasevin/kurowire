// Daemons that look first as things change under them: an agent that works elsewhere, a daemon that goes to another one, and
// Pi, Kurowire or the grid ending in the middle of a look. No page.
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import { BACKGROUND_CONTEXT as context, type EpochMs } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { sure } from "../sure.ts";
import { kurowireServer, run, type World, world } from "./kit.ts";
import { FAST, lasts, leaves, looksIn, RULE, sleeps, until } from "./looks.ts";
import { stepsIn } from "./steps.ts";
import "./proof.ts";

let server: Awaited<ReturnType<typeof kurowireServer>>;
let w: World;
before(async () => {
	server = await kurowireServer({ changed: FAST });
});
beforeEach(async () => {
	w = await world(server.t);
});
afterEach(() => w?.close());
after(() => server?.close());
after(() => execFile("pkill", ["-f", `sleep ${String(lasts(0)).slice(0, -1)}`]));

const { asAgent, boss } = stepsIn(() => w);
const { put, starts, stored, due, runsNow, allows } = looksIn(() => w);
const at = (name: string) => join(w.folder, name);

describe("what a person allowed", () => {
	it("is allowed where its agent works, and asked for anew once that works elsewhere", async () => {
		const [by, ann] = [await boss(["ok"]), await w.add("Ann", ["ok"])];
		const side = await w.as(({ edit }, ctx) => edit.openSector({ name: "Side" }, ctx));
		const id = await starts(ann, "pwd > where.txt");
		assert.equal(await runsNow(id), "quiet");
		await asAgent(by, (use, ctx) => use.moveAgents({ ids: [ann], sector: side.id }, ctx));
		const [one] = await w.settled("daemons", ([now]) => now?.look?.allowed === false);
		assert.deepEqual([one?.look?.moved, one?.look?.place.folder], [true, side.workdir]);
		await due();
		await nap(1200);
		await assert.rejects(runsNow(id), /a person has to allow its command first/u);
		assert.equal(existsSync(join(side.workdir, "where.txt")), false);
		await allows();
		assert.equal(await runsNow(id), "quiet");
		assert.equal((await readFile(join(side.workdir, "where.txt"), "utf8")).trim(), side.workdir);
		// In Pi itself a person has her work somewhere else: that is seen as it is to look.
		const other = at("other");
		await mkdir(other);
		await w.workIn(ann, { machine: await w.machine(), folder: other });
		await assert.rejects(runsNow(id), /works somewhere else now/u);
		assert.equal((await stored()).look?.place.folder, other);
		await w.workIn(ann, { machine: await w.machine(), folder: w.folder });
		await assert.rejects(allows(), /changed meanwhile/u);
		await allows();
		assert.equal(await runsNow(id), "quiet");
		await w.workIn(ann, { machine: await w.machine(), folder: other });
		await due();
		await w.settled("daemons", ([now]) => now?.look?.allowed === false);
		assert.equal(existsSync(join(other, "where.txt")), false);
	});
	it("is run there and nowhere else, also where its agent is moved in the very moment", {
		timeout: 90_000,
	}, async () => {
		const pause = {
			file: "ops/daemons.ts",
			from: "return await runFor(",
			to: "await new Promise((done) => setTimeout(done, 3000)); return await runFor(",
		};
		const own = await kurowireServer({ changed: [...FAST, pause] });
		try {
			w = await world(own.t);
			const ann = await w.add("Ann", ["ok"]);
			const side = await w.as(({ edit }, ctx) => edit.openSector({ name: "Side" }, ctx));
			const came = runsNow(await starts(ann, "pwd >> where.txt"));
			await nap(1000);
			await w.as(({ edit }, ctx) => edit.moveAgents({ ids: [ann], sector: side.id }, ctx));
			await came;
			assert.equal(existsSync(join(side.workdir, "where.txt")), false);
			assert.equal((await stored()).look?.allowed, false);
		} finally {
			await own.close();
		}
	});
	it("is asked for where a page that knows nothing of it gives it to another agent", async () => {
		const [ann, bob] = [await w.add("Ann", ["ok"]), await w.add("Bob", ["ok"])];
		const id = await starts(ann, "pwd");
		await w.as(({ edit }, ctx) => edit.putDaemon({ id, name: "Watch", prompt: "x", to: bob, rule: RULE }, ctx));
		assert.equal((await stored()).look?.allowed, false);
	});
});

describe("what a look found and nobody was told yet", () => {
	const news = { at: 1 as EpochMs, text: "│ news" };
	it("goes to whoever has the daemon then, once the command is allowed there", async () => {
		const [by, ann, bob] = [await boss(["ok"]), await w.add("Ann", ["ok"]), await w.add("Bob", ["Seen."])];
		const id = await starts(ann, "echo news");
		await put({ on: false, unsaid: news });
		await asAgent(by, (use, ctx) => use.changeDaemon({ id, to: bob, on: true }, ctx));
		await nap(1200);
		assert.deepEqual([await w.said(ann), await w.said(bob)], [[], []]);
		await allows();
		await w.heard(bob, /│ news\n---\nSeen\./u);
		assert.equal((await stored()).unsaid, undefined);
		assert.deepEqual(await w.said(ann), []);
	});
	it("waits while its daemon is paused, and is told though it looks at nothing any more", async () => {
		const ann = await w.add("Ann", ["Seen."]);
		const id = await starts(ann, "echo news");
		await put({ on: false, unsaid: news });
		await nap(1200);
		assert.deepEqual(await w.said(ann), []);
		const plain = { id, name: "Watch", prompt: "x", to: ann, rule: RULE, look: "" };
		await w.as(({ edit }, ctx) => edit.putDaemon({ ...plain, on: true }, ctx));
		await w.heard(ann, /│ news\n---\nSeen\./u);
	});
});

describe("what runs as something ends", () => {
	it("ends with a grid that is deleted, tried or not, and what left its group too", async () => {
		const ann = await w.add("Ann", ["ok"]);
		const command = `${leaves(11)}; sleep ${lasts(12)}`;
		const tried = w.as(({ edit }, ctx) => edit.tryLook({ to: ann, command }, ctx)).then(() => "said", String);
		await until(async () => (await sleeps(11)) && (await sleeps(12)), "both run");
		await w.asServer(async (root) => (await root.get(Things, {})).remove({ thing: w.grid }, root));
		await until(async () => !((await sleeps(11)) || (await sleeps(12))), "both end");
		assert.notEqual(await tried, "said");
	});
	it("ends with Pi, what left its group too, and it looks again after that", { timeout: 90_000 }, async () => {
		const own = await kurowireServer({ changed: FAST });
		w = await world(own.t);
		const ann = await w.add("Ann", ["Seen."]);
		await starts(ann, `[ -f again ] && echo news && exit; ${leaves(13)}; sleep ${lasts(14)}`);
		const trying = `${leaves(15)}; sleep ${lasts(16)}`;
		void w.as(({ edit }, ctx) => edit.tryLook({ to: ann, command: trying }, ctx)).catch(String);
		await put({ next: Date.now() as EpochMs });
		const go = () => Promise.all([13, 14, 15, 16].map(sleeps));
		await until(async () => (await go()).every(Boolean), "all run");
		await writeFile(at("again"), "");
		const again = await own.t.restart(context);
		try {
			assert.deepEqual(await go(), [false, false, false, false]);
			const { stored: kept } = looksIn(() => w);
			await until(async () => (await kept(again)).outcome === "sent", "it looks again");
		} finally {
			await again.close(context);
			await own.close().catch(() => undefined);
		}
	});
	it("ends where Kurowire is loaded anew, and it looks again by itself", { timeout: 110_000 }, async () => {
		const own = await kurowireServer({ changed: FAST });
		w = await world(own.t);
		try {
			const ann = await w.add("Ann", ["Seen."]);
			await starts(ann, `[ -f again ] && echo news && exit; ${leaves(17)}; sleep ${lasts(18)}`);
			await put({ next: Date.now() as EpochMs });
			await until(async () => (await sleeps(17)) && (await sleeps(18)), "both run");
			await writeFile(at("again"), "");
			type Anew = typeof globalThis & { kurowireAnew?: number };
			await appendFile(
				join(own.plugin, "ops/daemons.ts"),
				"\n(globalThis as { kurowireAnew?: number }).kurowireAnew = Date.now();\n",
			);
			await until(async () => {
				await own.t.apply(context);
				return (globalThis as Anew).kurowireAnew !== undefined;
			}, "it is loaded anew");
			await until(async () => !((await sleeps(17)) || (await sleeps(18))), "both end");
			await w.heard(ann, /│ news\n---\nSeen\./u);
		} finally {
			await own.close();
		}
	});
	it("is found after Pi broke down in the middle of it, by the daemon it is of", async () => {
		const ann = await w.add("Ann", ["ok"]);
		const id = await starts(ann, "true");
		// As it is left where nothing could be ended any more.
		const env = { ...process.env, KUROWIRE_LOOK: `${id}.` };
		const script = `require("child_process").spawn("sleep", ["${lasts(19)}"], { stdio: "ignore" }); setTimeout(() => {}, 1e6)`;
		spawn(process.execPath, ["-e", script], { env, detached: true, stdio: "ignore" }).unref();
		await until(() => sleeps(19), "it runs");
		await put({ look: { since: 1 as EpochMs } });
		await w.settled("daemons", ([one]) => one?.look?.since === null);
		assert.equal(await sleeps(19), false);
		// Where it can't be looked for any more, the daemon is at rest all the same.
		await w.workIn(ann, null);
		await put({ look: { since: 1 as EpochMs } });
		await w.settled("daemons", ([one]) => one?.look?.since === null);
	});
});

describe("the commands of the documentation", () => {
	const page = async () => {
		const text = await readFile(new URL("../docs/daemons.md", import.meta.url), "utf8");
		return [...text.matchAll(/```sh\n(?<command>.*?)\n```/gsu)].map(({ groups }) => sure(groups?.command));
	};
	it("tell of each build that ended, also of two that say the same, and a try takes nothing away", async () => {
		const ann = await w.add("Ann", ["Seen.", "Seen again."]);
		const [build] = await page();
		const id = await starts(ann, sure(build));
		const tries = () => w.as(({ edit }, ctx) => edit.tryLook({ to: ann, command: sure(build) }, ctx));
		assert.deepEqual(await tries(), { said: "", more: 0, error: "" });
		assert.equal(await runsNow(id), "quiet");
		await writeFile(at("build.result"), "failed\n");
		assert.match((await tries()).said, /\d\d:\d\d:\d\d.*\nfailed$/u);
		assert.deepEqual([await runsNow(id), await runsNow(id)], ["sent", "same"]);
		await nap(1100);
		await writeFile(at("build.result"), "failed\n");
		assert.equal(await runsNow(id), "sent");
	});
	it("see the disk one's files are on", async () => {
		const [, disk] = await page();
		const full = Number((await run(homedir(), "sh", "-c", `df -P . | awk 'NR == 2 { print $5 + 0 }'`)) || "0");
		const at90 = sure(disk);
		const by = (least: number) => run("/", "sh", "-c", at90.replace(">= 90", `>= ${least}`));
		assert.ok(at90.includes(">= 90") && full > 0);
		assert.match(await by(full), /^The disk is more than/u);
		assert.equal(await by(full + 2), "");
	});
});
