// Relay for real, without a page: sessions on their workers, a git repository, a scripted model.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, until, Workspace, withTicks } from "@earendil-works/pi-roam/v1";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { within } from "@earendil-works/pi-roam/v1/testing";
import { MAIN } from "../contract.ts";
import { call, handOff, relayServer, run, script, type World, world } from "./kit.ts";

let server: Awaited<ReturnType<typeof relayServer>>;
let w: World;
before(async () => {
	server = await relayServer();
});
after(() => server?.close());
beforeEach(async () => {
	w = await world(server.t);
});
afterEach(() => w?.close());

/** Gives agent `id` a person's prompt. */
const prompt = (id: string, text: string) =>
	w.asServer(async (root) =>
		(await root.get(SessionControl, { session: id as never })).send(
			{ text, author: { kind: "person", person: w.owner.person, name: "Ghost" }, requestId: `${Math.random()}` },
			root,
		),
	);
const spoken = async (id: string) => (await w.said(id as never)).map((one) => one.text).join("\n---\n");
const heard = async (id: string, words: RegExp) => {
	for (let tries = 0; tries < 150; tries++) {
		const all = await spoken(id);
		if (words.test(all)) return all;
		await new Promise((next) => setTimeout(next, 100));
	}
	throw new Error(`never heard ${words}: ${await spoken(id)}`);
};
const linkAll = (...pairs: [string, string][]) =>
	w.as(async ({ edit }, ctx) => {
		for (const [a, b] of pairs) await edit.link({ a, b }, ctx);
	});

describe("a handoff", () => {
	it("goes round by itself: through a chain, each answer back to who asked", async () => {
		const lead = await w.add(
			"Lead",
			[
				handOff([{ to: "Builder", title: "Slugify", task: "Write slugify." }]),
				"Handed to Builder.",
				"It is built and reviewed.",
			],
			{ role: "Lead" },
		);
		const builder = await w.add("Builder", [
			handOff([{ to: "Reviewer", title: "Review slugify", task: "Review it." }]),
			"Waiting for the review.",
			"slugify is written; the review found nothing.",
		]);
		const reviewer = await w.add("Reviewer", ["No findings."]);
		await linkAll([lead, builder], [builder, reviewer]);
		await prompt(lead, "Build slugify");
		const done = await w.handoffs((all) => all.length === 2 && all.every((each) => each.state === "done") && all);
		// Builder's first words weren't taken for its answer.
		assert.deepEqual(done.map(({ title, result }) => [title, result]).sort(), [
			["Review slugify", "No findings."],
			["Slugify", "slugify is written; the review found nothing."],
		]);
		await heard(lead, /It is built and reviewed/);
		assert.match(await spoken(lead), /\[Answer to handoff \w+: Slugify\]\n\nslugify is written/);
		assert.doesNotMatch(await spoken(lead), /Waiting for the review/);
	});

	it("gathers several answers into one", async () => {
		const lead = await w.add(
			"Lead",
			[
				handOff(
					[
						{ to: "One", title: "First half", task: "1" },
						{ to: "Two", title: "Second half", task: "2" },
					],
					true,
				),
				"Handed out.",
				"Put together.",
			],
			{ lead: true },
		);
		await w.add("One", ["Answer one."]);
		await w.add("Two", ["Answer two."]);
		await prompt(lead, "Go");
		const all = await heard(lead, /Put together/);
		assert.equal(all.match(/All 2 handoffs of this batch are back/g)?.length, 1);
		assert.match(all, /First half\] from One\n\nAnswer one\.[\s\S]*Second half\] from Two\n\nAnswer two\./);
	});

	it("is refused without a link, and a cut link stops it", async () => {
		const ann = await w.add("Ann", [
			handOff([{ to: "Bob", title: "x", task: "x" }]),
			"I can't reach Bob.",
			script(`return await tools.pi__agent_to_agent__messages__send({ session: "x", message: "Psst" });`),
			"Nor that way.",
		]);
		const bob = await w.add("Bob", ["ok"]);
		await linkAll([ann, bob]);
		await w.as(({ edit }, ctx) => edit.unlink({ a: bob, b: ann }, ctx));
		await prompt(ann, "Ask Bob");
		await heard(ann, /I can't reach Bob/);
		await prompt(ann, "Try harder");
		await heard(ann, /Nor that way/);
		assert.equal(await spoken(bob), "");
		await w.as(async ({ read }) => assert.deepEqual(read.handoffs.value, []));
	});

	it("comes back as failed when its taker leaves the canvas", async () => {
		const lead = await w.add("Lead", [handOff([{ to: "Bob", title: "Job", task: "x" }]), "Asked.", "Bob is gone."], {
			lead: true,
		});
		// Bob asks someone who never answers, so his part stays open.
		const bob = await w.add("Bob", [handOff([{ to: "Cy", title: "Sub", task: "y" }]), "Waiting."], { lead: true });
		const cy = await w.add("Cy", [script("await new Promise(() => {})")]);
		await prompt(lead, "Go");
		await w.handoffs((all) => all.length === 2);
		await w.as(({ edit }, ctx) => edit.remove({ ids: [bob], archive: true }, ctx));
		await heard(lead, /Bob is gone/);
		assert.match(await spoken(lead), /No answer to handoff \w+: Job\]\n\nThe agent is no longer on the canvas/);
		await w.as(({ edit }, ctx) => edit.stop({ ids: [cy] }, ctx));
	});

	it("is held while the canvas is paused", async () => {
		const lead = await w.add("Lead", [handOff([{ to: "Bob", title: "Job", task: "x" }]), "It is paused."], {
			lead: true,
		});
		await w.add("Bob", ["ok"]);
		await w.as(({ edit }, ctx) => edit.setSettings({ paused: true }, ctx));
		await prompt(lead, "Go");
		await heard(lead, /It is paused/);
		await w.as(async ({ read }) => assert.deepEqual(read.handoffs.value, []));
	});
});

describe("a lead", () => {
	it(
		"opens a track, recruits on it, has it report, and may land and close it when allowed",
		{ timeout: 90_000 },
		async () => {
			await w.as(({ edit }, ctx) => edit.setSettings({ leadsLand: true }, ctx));
			const lead = await w.add(
				"Lead",
				[
					call("open_track", { name: "Fix login" }),
					call("recruit_agent", { name: "Fixer", role: "Builder", track: "Fix login" }),
					"The track is open.",
					script(`
				await tools.ghost__relay__canvas__commit({ track: "Fix login", message: "Fix it" });
				const [state] = await tools.ghost__relay__canvas__inspect({ track: "Fix login" });
				const landed = await tools.ghost__relay__canvas__land_track({ track: "Fix login", close: true });
				return { ahead: state.ahead, landed };`),
					"Landed.",
				],
				{ lead: true },
			);
			await prompt(lead, "Open a track");
			await heard(lead, /The track is open/);
			const fixer = await w.agent("Fixer");
			assert.match(fixer.brief, /small steps/);
			const track = await w.as(async ({ read }) => read.tracks.value.find((each) => each.id === fixer.track)!);
			assert.deepEqual([track.name, track.branch, track.state], ["Fix login", "fix-login", "ready"]);
			assert.equal(await readFile(join(track.workdir, ".env"), "utf8"), "KEY=1\n");
			assert.equal(await run(w.folder, "git", "worktree", "list").then((out) => out.split("\n").length), 2);
			await w.scripted(fixer.id, [
				call("bash", { command: "pwd && git branch --show-current && echo fixed > a.txt" }),
				call("report_status", { text: "Login fixed", state: "review", progress: 1 }),
				"Fixed.",
			]);
			await prompt(fixer.id, "Fix it");
			await heard(fixer.id, /Fixed\./);
			// Its session works in the track's worktree: the project's own file is as it was.
			assert.equal(await readFile(join(track.workdir, "a.txt"), "utf8"), "fixed\n");
			assert.equal(await readFile(join(w.folder, "a.txt"), "utf8"), "one\n");
			await w.as(async ({ read }) => {
				const report = read.tracks.value.find((each) => each.id === track.id)!.report!;
				assert.deepEqual(
					[report.text, report.state, report.progress, report.by],
					["Login fixed", "review", 1, "Fixer"],
				);
			});
			await prompt(lead, "Land it");
			await heard(lead, /Landed\./);
			assert.equal(await readFile(join(w.folder, "a.txt"), "utf8"), "fixed\n");
			assert.ok(!existsSync(track.folder));
			await w.as(async ({ read }) => {
				assert.deepEqual(
					read.tracks.value.map((each) => each.id),
					[MAIN],
				);
				assert.deepEqual(
					read.agents.value.map((each) => each.name),
					["Lead"],
				);
			});
			// Its agent was put away, not lost.
			await assert.rejects(w.link.root((ctx) => ctx.get(Workspace, { workspace: fixer.id }), context));
		},
	);

	it("may not land by default, and an agent that isn't one may do nothing of it", async () => {
		const lead = await w.add(
			"Lead",
			[script("return Object.keys(tools).filter((name) => name.includes('land_track'))"), "Looked."],
			{ lead: true },
		);
		await prompt(lead, "Look");
		await heard(lead, /Looked/);
		const plain = await w.add("Plain", ["ok"]);
		await prompt(plain, "Hi");
		await heard(plain, /ok/);
		await w.asServer(async (root) => {
			const place = await root.get(Workspace, { workspace: plain });
			assert.ok(withTicks(place, "present"));
		});
	});

	it("recruits with a task whose answer comes back, linked to it", async () => {
		const lead = await w.add(
			"Lead",
			[
				call("recruit_agent", {
					name: "Scribe",
					role: "Writer",
					brief: "Write docs.",
					task: "Document it.",
					title: "Docs",
				}),
				"Scribe is on it.",
				"The docs are there.",
			],
			{ lead: true },
		);
		await prompt(lead, "Get docs");
		await heard(lead, /Scribe is on it/);
		const scribe = await w.agent("Scribe");
		assert.equal(scribe.recruiter, lead);
		await w.as(async ({ read }) => assert.ok(read.links.value.some((link) => [link.a, link.b].includes(scribe.id))));
		// No model of its own here: its run fails, and the lead hears of it.
		await heard(lead, /No answer to handoff \w+: Docs/);
	});
});

it("is started by an agent only where it may make sessions itself", async () => {
	const { makeWorkspace, Things } = await import("@earendil-works/pi-roam/v1/server");
	const { SessionWorkspace } = await import("@earendil-works/pi-roam/v1/sessions");
	const outside = await w.asServer(async (ctx) =>
		makeWorkspace(
			await ctx.get(Things, {}),
			SessionWorkspace,
			{ workspace: w.home, name: "Asker", input: {}, by: { kind: "person", person: w.owner.person } },
			ctx,
		),
	);
	const asker = outside.workspace as string as Parameters<World["scripted"]>[0];
	const begin = script(
		`return await tools.ghost__relay__canvas__begin({ canvas: "${w.canvas}", blueprint: "relay:build-review", task: "Build it" });`,
	);
	await w.scripted(asker, [begin, "Refused.", begin, "Started."]);
	await prompt(asker, "Start a team");
	await heard(asker, /Refused\./);
	assert.deepEqual(await w.agents(), []);
	await w.link.root(async (ctx) => {
		const share = withTicks(await ctx.get(Workspace, { workspace: w.home }), "share")!;
		await share.setRole({ party: { kind: "agent", session: asker }, role: "editor" }, ctx);
	}, context);
	await prompt(asker, "Again");
	await heard(asker, /Started\./);
	const lead = await w.agent("Lead");
	assert.deepEqual(lead.sponsor, { kind: "agent", session: asker });
	await heard(lead.id, /Build it/);
});

describe("a person", () => {
	it("moves an agent to another track, and its work with it", async () => {
		const ann = await w.add("Ann", [call("bash", { command: "echo here > where.txt" }), "Done."]);
		const track = await w.as(({ edit }, ctx) => edit.openTrack({ name: "Side" }, ctx));
		await w.as(({ edit }, ctx) => edit.moveAgents({ ids: [ann], track: track.id }, ctx));
		await prompt(ann, "Go");
		await heard(ann, /Done\./);
		assert.ok(existsSync(join(track.workdir, "where.txt")) && !existsSync(join(w.folder, "where.txt")));
		await assert.rejects(
			w.as(({ edit }, ctx) => edit.closeTrack({ id: track.id }, ctx)),
			/isn't landed \(1 uncommitted file\)/,
		);
		const { recovery } = await w.as(({ edit }, ctx) => edit.closeTrack({ id: track.id, discard: true }, ctx));
		assert.equal(await run(w.folder, "git", "show", `${recovery}:where.txt`), "here");
	});

	it("puts a blueprint on, saves the canvas as one, and undoes a removal", async () => {
		const { agents } = await w.as(({ edit }, ctx) => edit.applyBlueprint({ blueprint: "relay:bug" }, ctx));
		assert.deepEqual(
			agents.map(({ name }) => name),
			["Debugger", "Tester"],
		);
		const [before, saved] = await w.as(async ({ read, edit }, ctx) => {
			await until(read.links, (links) => links.length === 3, within("the links", ctx));
			assert.equal(read.pins.value[0]!.name, "What we know");
			const all = [...read.agents.value.map(({ id }) => id as string), ...read.pins.value.map(({ id }) => id)];
			const { id } = await edit.saveBlueprint({ name: "Mine", description: "", ids: all }, ctx);
			return [{ agents: read.agents.value, pins: read.pins.value, links: read.links.value }, id];
		});
		const again = await w.as(({ edit }, ctx) => edit.applyBlueprint({ blueprint: saved }, ctx));
		assert.deepEqual(
			again.agents.map(({ name }) => name),
			["Debugger 2", "Tester 2"],
		);
		const gone = before.agents.map(({ id }) => id);
		await w.as(({ edit }, ctx) => edit.remove({ ids: gone, archive: true }, ctx));
		await w.as(({ edit }, ctx) => edit.putBack({ ...before, pins: [] }, ctx));
		await w.as(async ({ read }) => {
			assert.equal(read.agents.value.length, 4);
			for (const link of before.links) assert.ok(read.links.value.some(({ a, b }) => a === link.a && b === link.b));
		});
	});

	it("sends by a schedule, asked for now or by the clock", async () => {
		const ann = await w.add("Ann", ["First.", "Second."]);
		const { id } = await w.as(({ edit }, ctx) =>
			edit.putSchedule({ name: "Digest", prompt: "Summarize.", to: ann, rule: { kind: "every", minutes: 60 } }, ctx),
		);
		await w.as(({ edit }, ctx) => edit.runSchedule({ id }, ctx));
		await heard(ann, /First\./);
		assert.match(await spoken(ann), /Schedule: Digest|Summarize\./);
		await w.as(({ edit }, ctx) =>
			edit.putSchedule(
				{ name: "Soon", prompt: "Now.", to: ann, rule: { kind: "once", at: (Date.now() + 1_500) as never } },
				ctx,
			),
		);
		await heard(ann, /Second\./);
		await w.as(async ({ read }, ctx) => {
			await until(
				read.schedules,
				(all) => all.some((each) => each.name === "Soon" && !each.on && each.outcome === "sent"),
				within("it off", ctx),
			);
		});
	});

	it("puts a session that is there already on the canvas, and takes it off as it was", async () => {
		const ann = await w.add("Ann", ["ok"]);
		await w.as(({ edit }, ctx) => edit.remove({ ids: [ann], archive: false }, ctx));
		await w.as(({ edit }, ctx) => edit.adopt({ session: ann, name: "Ann" }, ctx));
		assert.equal((await w.agent("Ann")).id, ann);
	});
});

it("goes on with an open handoff after a restart", { timeout: 90_000 }, async () => {
	// Its own server: this one stops it.
	const own = await relayServer();
	const mine = await world(own.t);
	const lead = await mine.add("Lead", [handOff([{ to: "Bob", title: "Job", task: "x" }]), "Asked.", "Heard back."], {
		lead: true,
	});
	await mine.add("Bob", [call("bash", { command: "sleep 4" }), "Bob is done."]);
	await mine.asServer(async (root) =>
		(await root.get(SessionControl, { session: lead })).send(
			{ text: "Go", author: { kind: "person", person: mine.owner.person, name: "Ghost" }, requestId: "go" },
			root,
		),
	);
	await mine.handoffs((all) => all.length === 1);
	const again = await own.t.restart(context);
	try {
		for (let tries = 0; ; tries++) {
			const { saidIn } = await import("../transcript.ts");
			const said = await again.host.root((root) => saidIn(lead, "1" as never, () => false, root), context);
			if (said.some(({ text }) => text.includes("Heard back"))) break;
			assert.ok(tries < 300, JSON.stringify(said));
			await new Promise((next) => setTimeout(next, 100));
		}
	} finally {
		await again.close(context);
		await mine.close();
	}
});
