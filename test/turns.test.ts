// What an agent is told and when: each of its tasks in its turn, and the answers it waits for, whatever keeps one of them.
import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import {
	BACKGROUND_CONTEXT as context,
	epochNow,
	type SessionId,
	Workspace,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { newId } from "../deliver.ts";
import type { Task } from "../shapes.ts";
import { KurowireStore } from "../store.ts";
import { sure } from "../sure.ts";
import { assign, call, kurowireServer, script, type World, world } from "./kit.ts";
import "./proof.ts";
import { stepsIn } from "./steps.ts";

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

const { isAtWork, atWork } = stepsIn(() => w);
const sleeps = (seconds: number) => call("bash", { command: `sleep ${seconds}` });
/** A subagent has its agent's script, and may have none of its own: it works for `seconds` instead. */
const spawns = (seconds: number) =>
	script(
		`try { return await tools.pi__subagents__tools__spawn({ name: "side", task: "go" }); } catch { return await tools.bash({ command: "sleep ${seconds}" }); }`,
	);
const task = (to: string, title: string) => ({ to, title, details: "x" });
const operator = { operator: true } as const;
const over = (title: string) => w.tasks((all) => all.find((each) => each.title === title && each.state !== "open"));
const stop = (...ids: SessionId[]) => w.as(({ edit }, ctx) => edit.stop({ ids }, ctx));
/** As a person does in Pi's archive, past Kurowire. */
const archives = (id: SessionId, archived: boolean) =>
	w.link.root(async (ctx) => {
		const place = sure(withTicks(await ctx.get(Workspace, { workspace: w.home }), "move"));
		await place.archiveWorkspace({ workspace: id, archived }, ctx);
	}, context);

describe("an answer on its way back", () => {
	it("is there within a second", async () => {
		const lead = await w.add("Lead", [assign([task("Bob", "Look")]), "Asked.", "Noted."], operator);
		const bob = await w.add("Bob", [sleeps(2), "Looked."]);
		await w.tell(lead, "Go");
		await w.heard(bob, /Looked\./u);
		const since = Date.now();
		await w.heard(lead, /Looked\./u);
		assert.ok(Date.now() - since < 1000, `it took ${Date.now() - since} ms`);
	});

	it("waits for who is in Pi's archive without a word, keeps nobody else's, and is there once that one is back", async () => {
		const errors = server.t.errors.length;
		const [lead, ann] = await Promise.all(
			["Lead", "Ann"].map((name) =>
				w.add(name, [assign([task(`${name}'s Bob`, `For ${name}`)]), "Asked.", "Noted."], operator),
			),
		);
		await w.add("Lead's Bob", [sleeps(3), "Lead's answer."]);
		await w.add("Ann's Bob", [sleeps(5), "Ann's answer."]);
		await w.tell(sure(lead), "Go");
		await w.heard(sure(lead), /Asked\./u);
		await archives(sure(lead), true);
		await over("For Lead");
		await w.tell(sure(ann), "Go");
		await w.heard(sure(ann), /Ann's answer/u);
		await nap(6000);
		assert.equal(server.t.errors.length, errors);
		await archives(sure(lead), false);
		await w.heard(sure(lead), /Lead's answer/u);
	});

	it("arrives with the rest of its batch however long they are, each cut to its share and saying so", async () => {
		const lead = await w.add("Lead", ["Read."], operator);
		const bob = await w.add("Bob", ["ok"]);
		const batch = `batch-${newId()}`;
		const tasks = Array.from(
			{ length: 6 },
			(_, n): Task => ({
				id: newId(),
				from: lead,
				to: bob,
				title: `Part ${n}`,
				details: "x",
				state: "done",
				result: `${n}`.repeat(200_000),
				batch,
				at: epochNow(),
				endedAt: epochNow(),
			}),
		);
		await w.asServer(async (root) =>
			(await root.get(KurowireStore, {})).putTasks({ grid: w.grid, tasks, delivered: false }, root),
		);
		const all = await w.heard(lead, /Read\./u);
		assert.match(all, /All 6 tasks of this batch are back/u);
		assert.equal(all.match(/Cut here by Kurowire: \d+ more letters of 200000/gu)?.length, 6);
	});

	it("stays for an agent a person stopped, which it doesn't wake, until that works again", async () => {
		const boss = await w.add("Boss", [assign([task("Lead", "Whole")]), "Asked.", "Noted."], operator);
		const lead = await w.add(
			"Lead",
			[assign([task("Bob", "Part")]), "Waiting for Bob.", sleeps(60), "Hello again."],
			operator,
		);
		await w.add("Bob", [sleeps(5), "Bob's part."]);
		await w.tell(boss, "Go");
		await w.heard(lead, /Waiting for Bob/u);
		await w.tell(lead, "Look at this meanwhile");
		await atWork(lead);
		await over("Part");
		await nap(500);
		// Bob's part is back and waits to be read. Said before the stop, and so it is.
		const whole = sure((await w.settled("tasks")).find(({ title }) => title === "Whole"));
		assert.deepEqual(await w.as(({ edit }, ctx) => edit.endedByStop({ ids: [lead] }, ctx)), [whole.id]);
		await stop(lead);
		assert.equal((await over("Whole")).result, "The agent was stopped while it worked on it.");
		await nap(6000);
		assert.equal(await isAtWork(lead), false);
		assert.doesNotMatch(await w.spoken(lead), /Bob's part/u);
		await w.tell(lead, "Go on");
		await w.heard(lead, /Bob's part/u);
	});
});

describe("a task", () => {
	it("that waits for its turn keeps no answer from who is at work", async () => {
		const ann = await w.add("Ann", [assign([task("Lead", "Look")]), "Asked.", "Noted."], operator);
		await w.add("Bob", [sleeps(5), "Bob's part."]);
		const lead = await w.add(
			"Lead",
			[assign([task("Bob", "Part")]), "Asked Bob.", sleeps(10), "The long one is done.", "Looked."],
			operator,
		);
		await w.tell(lead, "Ask Bob");
		await w.heard(lead, /Asked Bob\./u);
		await w.tell(lead, "Now the long one");
		await atWork(lead);
		await w.tell(ann, "Go");
		assert.equal((await over("Look")).result, "Looked.");
		assert.match(await w.spoken(lead), /Bob's part\..*The long one is done\..*\] Look/su);
	});

	it("and the answers to an agent reach it while subagents of it are at something else", async () => {
		const ann = await w.add("Ann", [assign([task("Lead", "Look")]), "Asked.", "Noted."], operator);
		await w.add("Bob", [sleeps(3), "Bob's part."]);
		const lead = await w.add(
			"Lead",
			[spawns(60), "Side is at it.", assign([task("Bob", "Part")]), "Asked Bob.", "Looked.", "Noted."],
			operator,
		);
		await w.tell(lead, "Have side do the long one");
		await w.heard(lead, /Side is at it\./u);
		await w.tell(lead, "And ask Bob");
		await w.heard(lead, /Asked Bob\./u);
		await w.tell(ann, "Go");
		assert.equal((await over("Look")).result, "Looked.");
		await w.heard(lead, /Bob's part\./u);
	});

	it("is answered with what its agent says once its subagent has reported", async () => {
		const lead = await w.add(
			"Lead",
			[assign([task("Bob", "First"), task("Bob", "Second")]), "Asked.", "Noted.", "Noted."],
			operator,
		);
		const bob = await w.add("Bob", [spawns(4), "Waiting for my subagent.", "First is 7.", "Second is 42."]);
		await w.tell(lead, "Go");
		assert.equal((await over("First")).result, "First is 7.");
		assert.equal((await over("Second")).result, "Second is 42.");
		assert.match(await w.spoken(bob), /Waiting for my subagent.*First is 7.*\] Second.*Second is 42/su);
	});

	it("waits for the subagent its agent gave a helper's answer on to, before the next one begins", async () => {
		const lead = await w.add("Lead", [assign([task("Bob", "First")]), "Asked.", "Noted."], operator);
		const ann = await w.add("Ann", [assign([task("Bob", "Second")]), "Asked.", "Noted."], operator);
		// Who comes first is Bob; his subagent, with the same script, works a while.
		const asks = `const { exitCode } = await tools.bash({ command: "mkdir bob-was-here" });
			return exitCode === 0
				? await tools.assign_task({ tasks: [{ to: "Cy", title: "Part", details: "x" }] })
				: await tools.bash({ command: "sleep 6" });`;
		const bob = await w.add(
			"Bob",
			[script(asks), "Waiting.", spawns(6), "Waiting for side.", sleeps(10), "First is 7.", "Second is 42."],
			operator,
		);
		await w.add("Cy", ["Cy's part."]);
		await w.tell(lead, "Go");
		await w.heard(bob, /Waiting for side\./u);
		await w.tell(ann, "Go");
		const [first, second] = [(await over("First")).result, (await over("Second")).result];
		assert.deepEqual([first, second], ["First is 7.", "Second is 42."], await w.spoken(bob));
	});

	it("keeps another task's answer back while the subagent its agent gave a helper's answer on to is at work", async () => {
		const lead = await w.add("Lead", [assign([task("Bob", "First")]), "Asked.", "Noted."], operator);
		const ann = await w.add("Ann", [assign([task("Bob", "Second")]), "Asked.", "Noted."], operator);
		const asks = `const { exitCode } = await tools.bash({ command: "mkdir bob-was-here" });
			return exitCode === 0
				? await tools.assign_task({ tasks: [{ to: "Cy", title: "Part", details: "x" }] })
				: await tools.bash({ command: "sleep 10" });`;
		const bob = await w.add(
			"Bob",
			[
				script(asks),
				"Waiting for Cy.",
				assign([task("Di", "Other part")]),
				"Waiting for Di.",
				spawns(10),
				"Waiting for side.",
				"First is 7.",
				"Second is 42.",
			],
			operator,
		);
		await w.add("Cy", [sleeps(5), "Cy's part."]);
		await w.add("Di", [sleeps(8), "Di's part."]);
		await w.tell(lead, "Go");
		await w.heard(bob, /Waiting for Cy\./u);
		await w.tell(ann, "Go");
		const [first, second] = [(await over("First")).result, (await over("Second")).result];
		assert.deepEqual([first, second], ["First is 7.", "Second is 42."], await w.spoken(bob));
	});

	it("isn't answered yet while its agent works on with what its subagent reported", async () => {
		const lead = await w.add("Lead", [assign([task("Bob", "First")]), "Asked.", "Noted."], operator);
		const bob = await w.add("Bob", [spawns(2), "Off it goes.", sleeps(6), "First is 7."]);
		await w.tell(lead, "Go");
		// Said by Bob, and then by the subagent, whose report that is.
		await w.heard(bob, /Off it goes\..*Off it goes\./su);
		const [first] = await w.settled("tasks");
		const ends = await w.as(({ edit }, ctx) => edit.endedByStop({ ids: [bob] }, ctx));
		assert.deepEqual(ends, [sure(first).id], "a stop would end it now");
		assert.equal((await over("First")).result, "First is 7.");
	});

	it("is answered though its agent stopped its subagent itself, which then reports nothing", async () => {
		const lead = await w.add(
			"Lead",
			[assign([task("Bob", "First"), task("Bob", "Second")]), "Asked.", "Noted.", "Noted."],
			operator,
		);
		const stops = `
			try { await tools.pi__subagents__tools__spawn({ name: "side", task: "go" }); } catch { return await tools.bash({ command: "sleep 60" }); }
			await tools.bash({ command: "sleep 2" });
			return await tools.pi__subagents__tools__stop({ name: "side" });`;
		await w.add("Bob", [script(stops), "First is 7.", "Second is 42."]);
		await w.tell(lead, "Go");
		assert.equal((await over("First")).result, "First is 7.");
		assert.equal((await over("Second")).result, "Second is 42.");
	});

	it("that waits for another agent lets its own rest: nothing keeps it awake", async () => {
		const own = await kurowireServer({ idleMs: 2000 });
		const mine = await world(own.t);
		try {
			const lead = await mine.add("Lead", [assign([task("Bob", "Whole")]), "Asked.", "Noted."], operator);
			const bob = await mine.add("Bob", [assign([task("Cy", "Part")]), "Waiting for Cy.", "All of it."], operator);
			await mine.add("Cy", [sleeps(25), "Cy's part."]);
			await mine.tell(lead, "Go");
			await mine.heard(bob, /Waiting for Cy/u);
			// Long enough for several looks at what goes on.
			await nap(15_000);
			assert.equal((await own.t.workers(context))[bob], undefined);
			await mine.heard(lead, /All of it\./u);
		} finally {
			await mine.close();
			await own.close();
		}
	});

	it("that Pi doesn't know any more is over, with a plain reason, and the log says so", async () => {
		const own = await kurowireServer({
			changed: [
				{
					file: "stands.ts",
					from: "submissionByRequest(id, request)",
					to: "submissionByRequest(id, `not $" + "{request}`)",
				},
			],
		});
		const mine = await world(own.t);
		try {
			const lead = await mine.add("Lead", [assign([task("Bob", "Look")]), "Asked.", "Noted."], operator);
			await mine.add("Bob", ["Looked."]);
			await mine.tell(lead, "Go");
			const found = await mine.tasks((all) => all.find(({ state }) => state !== "open"));
			assert.equal(found.state, "failed");
			assert.match(found.result, /can't find it there any more/u);
		} finally {
			await mine.close();
			await own.close();
		}
	});
});
