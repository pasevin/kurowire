// Kurowire for real, without a page: sessions on their workers, a git repository, a scripted model.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	type KindName,
	type PiRoamPrincipal,
	type ThingId,
	ThingPlace,
	until,
	Workspace,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { callsAnswer, person, within } from "@earendil-works/pi-roam/v1/testing";
import { CORE, GridKind, type NoteScope } from "../contract.ts";
import { PROTOCOLS } from "../library.ts";
import { modelOf } from "../models.ts";
import { assign, call, type GridRef, kurowireServer, run, script, type World, world } from "./kit.ts";
import "./proof.ts";

let server: Awaited<ReturnType<typeof kurowireServer>>;
let w: World;
before(async () => {
	server = await kurowireServer();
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
		if (words.test(all)) {
			return all;
		}
		await new Promise((next) => setTimeout(next, 100));
	}
	throw new Error(`never heard ${words}: ${await spoken(id)}`);
};
/** Who wrote to agent `id`, as its conversation names them. */
const authorsIn = (id: string) =>
	w.asServer(async (root) => {
		const { AgentConversation } = await import("@earendil-works/pi-roam/v1/sessions");
		const feed = withTicks(
			await root.get(AgentConversation, { session: id as never, conversation: "1" as never }),
			"read",
		)!;
		return JSON.stringify((await feed.entries({ order: "ascending", limit: 5 }, root)).items);
	});
const linkAll = (...pairs: [string, string][]) =>
	w.as(async ({ edit }, ctx) => {
		for (const [a, b] of pairs) {
			await edit.link({ a, b }, ctx);
		}
	});

describe("a task", () => {
	it("goes round by itself: through a chain, each answer back to who asked", async () => {
		const operator = await w.add(
			"Operator",
			[
				assign([{ to: "Builder", title: "Slugify", details: "Write slugify." }]),
				"Handed to Builder.",
				"It is built and reviewed.",
			],
			{ role: "Operator" },
		);
		const builder = await w.add("Builder", [
			assign([{ to: "Reviewer", title: "Review slugify", details: "Review it." }]),
			"Waiting for the review.",
			"slugify is written; the review found nothing.",
		]);
		const reviewer = await w.add("Reviewer", ["No findings."]);
		await linkAll([operator, builder], [builder, reviewer]);
		await prompt(operator, "Build slugify");
		const done = await w.tasks((all) => all.length === 2 && all.every((each) => each.state === "done") && all);
		// Builder's first words weren't taken for its answer.
		assert.deepEqual(done.map(({ title, result }) => [title, result]).sort(), [
			["Review slugify", "No findings."],
			["Slugify", "slugify is written; the review found nothing."],
		]);
		await heard(operator, /It is built and reviewed/);
		assert.match(await spoken(operator), /\[Answer to task \w+: Slugify\]\n\nslugify is written/);
		assert.doesNotMatch(await spoken(operator), /Waiting for the review/);
	});

	it("is never answered with what its taker said while it waited, however many go round at once", async () => {
		const rounds = Array.from({ length: 10 }, (_, n) => n);
		const chains = await Promise.all(
			rounds.map(async (n) => {
				const asks = assign([{ to: `Builder ${n}`, title: `Build ${n}`, details: "Build it." }]);
				const operator = await w.add(`Operator ${n}`, [asks, "Handed out.", "Built and reviewed."]);
				const builder = await w.add(`Builder ${n}`, [
					assign([{ to: `Reviewer ${n}`, title: `Review ${n}`, details: "Review it." }]),
					"Waiting for the review.",
					`Built ${n}; the review found nothing.`,
				]);
				const reviewer = await w.add(`Reviewer ${n}`, ["No findings."]);
				return { operator, builder, reviewer };
			}),
		);
		await linkAll(
			...chains.flatMap(({ operator, builder, reviewer }) => [
				[operator, builder] as [string, string],
				[builder, reviewer] as [string, string],
			]),
		);
		await Promise.all(chains.map(({ operator }) => prompt(operator, "Build it")));
		const done = await w.tasks((all) => all.length === 20 && all.every(({ state }) => state !== "open") && all);
		assert.deepEqual(
			done
				.filter(({ title }) => title.startsWith("Build "))
				.map(({ title, result }) => [title, result])
				.sort(),
			rounds.map((n) => [`Build ${n}`, `Built ${n}; the review found nothing.`]),
		);
	});

	it("comes back as failed when its taker fails on what it was waiting for", async () => {
		const operator = await w.add("Operator", [
			assign([{ to: "Builder", title: "Build", details: "Build it." }]),
			"Handed out.",
			"Noted.",
		]);
		const builder = await w.add("Builder", [
			assign([{ to: "Reviewer", title: "Review", details: "Review it." }]),
			"Waiting for the review.",
			// No model says this: its run ends there.
			call("assign_task", {}).slice(0, -1),
		]);
		const reviewer = await w.add("Reviewer", ["No findings."]);
		await linkAll([operator, builder], [builder, reviewer]);
		await prompt(operator, "Build it");
		const built = await w.tasks((all) => all.find(({ title, state }) => title === "Build" && state !== "open"));
		assert.equal(built.state, "failed");
		assert.match(built.result, /^The agent's run failed/);
		await heard(operator, /No answer to task \w+: Build/);
	});

	it("gathers several answers into one", async () => {
		const operator = await w.add(
			"Operator",
			[
				assign(
					[
						{ to: "One", title: "First half", details: "1" },
						{ to: "Two", title: "Second half", details: "2" },
					],
					true,
				),
				"Handed out.",
				"Put together.",
			],
			{ operator: true },
		);
		await w.add("One", ["Answer one."]);
		await w.add("Two", ["Answer two."]);
		await prompt(operator, "Go");
		const all = await heard(operator, /Put together/);
		assert.equal(all.match(/All 2 tasks of this batch are back/g)?.length, 1, all);
		assert.match(all, /First half\] from One\n\nAnswer one\.[\s\S]*Second half\] from Two\n\nAnswer two\./);
	});

	it("is refused without a link, and a cut link stops it", async () => {
		const ann = await w.add("Ann", [
			assign([{ to: "Bob", title: "x", details: "x" }]),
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
		await w.as(async ({ read }) => assert.deepEqual(read.tasks.value, []));
	});

	it("comes back as failed when its taker leaves the grid", async () => {
		const operator = await w.add(
			"Operator",
			[assign([{ to: "Bob", title: "Job", details: "x" }]), "Asked.", "Bob is gone."],
			{
				operator: true,
			},
		);
		// Bob asks someone who never answers, so his part stays open.
		const bob = await w.add("Bob", [assign([{ to: "Cy", title: "Sub", details: "y" }]), "Waiting."], {
			operator: true,
		});
		const cy = await w.add("Cy", [script("await new Promise(() => undefined)")]);
		await prompt(operator, "Go");
		await w.tasks((all) => all.length === 2);
		await w.as(({ edit }, ctx) => edit.remove({ ids: [bob], archive: true }, ctx));
		await heard(operator, /Bob is gone/);
		assert.match(await spoken(operator), /No answer to task \w+: Job\]\n\nThe agent is no longer on the grid/);
		await w.as(({ edit }, ctx) => edit.stop({ ids: [cy] }, ctx));
	});

	it("is held while the grid is frozen", async () => {
		const operator = await w.add("Operator", [assign([{ to: "Bob", title: "Job", details: "x" }]), "It is frozen."], {
			operator: true,
		});
		await w.add("Bob", ["ok"]);
		await w.as(({ edit }, ctx) => edit.setSettings({ frozen: true }, ctx));
		await prompt(operator, "Go");
		await heard(operator, /It is frozen/);
		await w.as(async ({ read }) => assert.deepEqual(read.tasks.value, []));
	});

	it("has its answer held when the grid is frozen meanwhile, and told once it goes on", async () => {
		const lead = await w.add("Lead", [assign([{ to: "Bob", title: "Job", details: "x" }]), "Asked.", "Thanks."], {
			operator: true,
		});
		const bob = await w.add("Bob", [call("bash", { command: "sleep 2" }), "It is 42."]);
		await prompt(lead, "Go");
		await heard(lead, /Asked\./);
		await w.as(({ edit }, ctx) => edit.setSettings({ frozen: true }, ctx));
		await heard(bob, /It is 42/);
		await new Promise((next) => setTimeout(next, 1500));
		assert.doesNotMatch((await w.said(lead)).map(({ text }) => text).join(), /It is 42/, "it went out while frozen");
		await w.as(({ read }) => Promise.resolve(assert.equal(read.settings.value.frozen, true)));
		await w.as(({ edit }, ctx) => edit.setSettings({ frozen: false }, ctx));
		await heard(lead, /It is 42.*Thanks/s);
	});
});

describe("an operator", () => {
	it(
		"opens a sector, spawns on it, has it report, and may merge and close it when allowed",
		{ timeout: 90_000 },
		async () => {
			await w.as(({ edit }, ctx) => edit.setSettings({ operatorsMerge: true }, ctx));
			const operator = await w.add(
				"Operator",
				[
					call("open_sector", { name: "Fix login" }),
					call("spawn_agent", { name: "Fixer", role: "Builder", sector: "Fix login" }),
					"The sector is open.",
					script(`
				await tools.pasevin__kurowire__grid__commit({ sector: "Fix login", message: "Fix it" });
				const [state] = await tools.pasevin__kurowire__grid__inspect({ sector: "Fix login" });
				const merged = await tools.pasevin__kurowire__grid__merge_sector({ sector: "Fix login", close: true });
				return { ahead: state.ahead, merged };`),
					"Merged.",
				],
				{ operator: true },
			);
			await prompt(operator, "Open a sector");
			await heard(operator, /The sector is open/);
			const fixer = await w.agent("Fixer");
			assert.match(fixer.brief, /small steps/);
			const sector = await w.as(async ({ read }) => read.sectors.value.find((each) => each.id === fixer.sector)!);
			assert.deepEqual([sector.name, sector.branch, sector.state], ["Fix login", "fix-login", "ready"]);
			assert.equal(await readFile(join(sector.workdir, ".env"), "utf8"), "KEY=1\n");
			assert.equal(await run(w.folder, "git", "worktree", "list").then((out) => out.split("\n").length), 2);
			await w.scripted(fixer.id, [
				call("bash", { command: "pwd && git branch --show-current && echo fixed > a.txt" }),
				call("report_status", { text: "Login fixed", state: "review", progress: 1 }),
				"Fixed.",
			]);
			await prompt(fixer.id, "Fix it");
			await heard(fixer.id, /Fixed\./);
			// Its session works in the sector's worktree: the project's own file is as it was.
			assert.equal(await readFile(join(sector.workdir, "a.txt"), "utf8"), "fixed\n");
			assert.equal(await readFile(join(w.folder, "a.txt"), "utf8"), "one\n");
			await w.as(async ({ read }) => {
				const report = read.sectors.value.find((each) => each.id === sector.id)!.report!;
				assert.deepEqual(
					[report.text, report.state, report.progress, report.by],
					["Login fixed", "review", 1, "Fixer"],
				);
			});
			await prompt(operator, "Merge it");
			await heard(operator, /Merged\./);
			assert.equal(await readFile(join(w.folder, "a.txt"), "utf8"), "fixed\n");
			assert.ok(!existsSync(sector.folder));
			await w.as(async ({ read }) => {
				assert.deepEqual(
					read.sectors.value.map((each) => each.id),
					[CORE],
				);
				assert.deepEqual(
					read.agents.value.map((each) => each.name),
					["Operator"],
				);
			});
			// Its agent was put away, not lost.
			await assert.rejects(w.link.root((ctx) => ctx.get(Workspace, { workspace: fixer.id }), context));
		},
	);

	/** A script of an agent's that leaves what it returns in the project's `out.json`. */
	const noted = (body: string) =>
		script(`
			const out = await (async () => { ${body} })();
			await tools.bash({ command: "cat > out.json <<'END'\\n" + JSON.stringify(out) + "\\nEND" });`);
	const out = () => readFile(join(w.folder, "out.json"), "utf8");

	it("adds no more agents than a person set, however many it asks for at once, and none once told not to", async () => {
		await w.as(({ edit }, ctx) => edit.setSettings({ maxAgents: 3 }, ctx));
		const names = `return Object.keys(tools).filter((name) => /run_protocol|save_protocol/.test(name)).join(" ");`;
		const operator = await w.add(
			"Operator",
			[
				callsAnswer(
					["Ada", "Bea", "Cid", "Dov"].map((name) => ({ tool: "spawn_agent", args: { name, role: "Builder" } })),
				),
				noted(names),
				"The grid is full.",
				noted(names),
				call("spawn_agent", { name: "Fay", role: "Builder" }),
				"I can't add any now.",
			],
			{ operator: true },
		);
		await prompt(operator, "Build the crew");
		await heard(operator, /The grid is full/);
		assert.equal((await w.agents()).length, 3);
		assert.match(await out(), /run_protocol/);
		// The person still may, and what they take back the operator doesn't have.
		await w.add("Eve", ["ok"]);
		await w.as(({ edit }, ctx) => edit.setSettings({ operatorsSpawn: false, maxAgents: 0 }, ctx));
		await prompt(operator, "Add one more");
		await heard(operator, /I can't add any now/);
		assert.equal((await w.agents()).length, 4);
		assert.match(await out(), /save_protocol/);
		assert.doesNotMatch(await out(), /run_protocol/);
	});

	it("keeps a crew as a protocol when asked, once by each name", async () => {
		const operator = await w.add(
			"Operator",
			[
				noted(`
				const crew = { name: "Login crew", description: "For sign-in work." };
				const saved = await tools.pasevin__kurowire__grid__save_protocol(crew);
				const again = await tools.pasevin__kurowire__grid__save_protocol(crew).then(() => "twice", (error) => String(error));
				return { saved, again };`),
				"Saved.",
			],
			{ operator: true, role: "Operator" },
		);
		await w.add("Bob", ["ok"], { role: "Builder", brief: "Build it." });
		await prompt(operator, "Save this crew");
		await heard(operator, /Saved\./);
		const said = JSON.parse(await out()) as { saved: { id: string }; again: string };
		assert.match(said.again, /already; pick another name/);
		await w.as(({ edit }, ctx) => edit.remove({ ids: [operator], archive: true }, ctx));
		const { agents } = await w.as(({ edit }, ctx) => edit.applyProtocol({ protocol: said.saved.id }, ctx));
		const roles = (await w.agents())
			.filter(({ id }) => agents.some((each) => each.id === id))
			.map(({ role }) => role);
		assert.deepEqual(roles.sort(), ["Builder", "Operator"]);
	});

	it("chooses the model and the effort of who it spawns, and changes them", async () => {
		const operator = await w.add(
			"Operator",
			[
				call("spawn_agent", { name: "Small", role: "Writer", model: "faux thinking", effort: "low" }),
				"Small is here.",
				script(`
				const grid = "pasevin__kurowire__grid__";
				const before = await tools[grid + "check"]({ agent: "Small" });
				await tools[grid + "change_agent"]({ agent: "Small", effort: "high" });
				const after = await tools[grid + "check"]({ agent: "Small" });
				const refused = await tools[grid + "change_agent"]({ agent: "Small", model: "gpt-0" }).catch((error) => String(error));
				const vague = await tools[grid + "change_agent"]({ agent: "Small", model: "faux" }).catch((error) => String(error));
				return [before.model, before.effort, after.effort, refused, vague].join(" | ");`),
				"Changed.",
			],
			{ operator: true },
		);
		await prompt(operator, "Spawn a small one");
		await heard(operator, /Small is here/);
		await prompt(operator, "Make it think");
		await heard(operator, /Changed\./);
		const small = await w.agent("Small");
		assert.deepEqual(
			await w.asServer((root) => modelOf(small.id, root)).then((model) => [model?.model, model?.thinking]),
			["faux-thinking", "high"],
		);
	});

	it("may not merge by default, and an agent that isn't one may do nothing of it", async () => {
		const operator = await w.add(
			"Operator",
			[script("return Object.keys(tools).filter((name) => name.includes('merge_sector'))"), "Looked."],
			{ operator: true },
		);
		await prompt(operator, "Look");
		await heard(operator, /Looked/);
		const plain = await w.add("Plain", ["ok"]);
		await prompt(plain, "Hi");
		await heard(plain, /ok/);
		await w.asServer(async (root) => {
			const place = await root.get(Workspace, { workspace: plain });
			assert.ok(withTicks(place, "present"));
		});
	});

	it("spawns with a task whose answer comes back, linked to it", async () => {
		const operator = await w.add(
			"Operator",
			[
				call("spawn_agent", {
					name: "Scribe",
					role: "Writer",
					brief: "Write docs.",
					task: "Document it.",
					title: "Docs",
				}),
				"Scribe is on it.",
				"The docs are there.",
			],
			{ operator: true },
		);
		await prompt(operator, "Get docs");
		await heard(operator, /Scribe is on it/);
		const scribe = await w.agent("Scribe");
		assert.equal(scribe.spawner, operator);
		await w.as(async ({ read }) => assert.ok(read.links.value.some((link) => [link.a, link.b].includes(scribe.id))));
		// No model of its own here: its run fails, and the operator hears of it.
		await heard(operator, /No answer to task \w+: Docs/);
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
		`return await tools.pasevin__kurowire__grid__begin({ grid: "${w.grid}", protocol: "kurowire:build-review", task: "Build it" });`,
	);
	const rename = script(
		`await tools.pasevin__kurowire__grid__rename({ grid: "${w.grid}", agents: [{ agent: "iris", name: "Sol", role: "Critic" }] });`,
	);
	await w.scripted(asker, [begin, "Refused.", begin, "Started.", rename, "Renamed."]);
	await prompt(asker, "Start a cell");
	await heard(asker, /Refused\./);
	assert.deepEqual(await w.agents(), []);
	await w.link.root(async (ctx) => {
		const share = withTicks(await ctx.get(Workspace, { workspace: w.home }), "share")!;
		await share.setRole({ party: { kind: "agent", session: asker }, role: "editor" }, ctx);
	}, context);
	await prompt(asker, "Again");
	await heard(asker, /Started\./);
	const operator = await w.agent("Nova");
	assert.deepEqual(operator.sponsor, { kind: "agent", session: asker });
	await heard(operator.id, /Build it/);
	// Who asked is named, as in any session.
	assert.match(await authorsIn(operator.id), /Asker/);
	// It may name them anew: the session goes along, and the briefs that say the old name.
	await w.as(({ edit }, ctx) => edit.updateAgent({ id: operator.id, brief: "Have Iris look; not Irises." }, ctx));
	const { id: iris } = await w.agent("Iris");
	await prompt(asker, "Rename Iris");
	await heard(asker, /Renamed\./);
	const sol = await w.agent("Sol");
	assert.deepEqual([sol.id, sol.role, (await w.agent("Nova")).brief], [iris, "Critic", "Have Sol look; not Irises."]);
	const session = await w.link.root(async (ctx) => {
		const place = await ctx.get(Workspace, { workspace: iris });
		return (await until(place.info, () => true, ctx)).name;
	}, context);
	assert.equal(session, "Sol");
});

it("is started by an agent with a crew it describes, each on the model it says", async () => {
	const { SessionWorkspace } = await import("@earendil-works/pi-roam/v1/sessions");
	const { makeWorkspace, Things } = await import("@earendil-works/pi-roam/v1/server");
	const made = await w.asServer(async (ctx) =>
		makeWorkspace(
			await ctx.get(Things, {}),
			SessionWorkspace,
			{ workspace: w.home, name: "Asker", input: {}, by: { kind: "person", person: w.owner.person } },
			ctx,
		),
	);
	const asker = made.workspace as string as Parameters<World["scripted"]>[0];
	const crew = {
		agents: [
			{ name: "Chief", role: "Operator" },
			{ name: "Left", role: "Writer", cell: "Desk", model: "faux-thinking", effort: "low" },
			{ name: "Right", role: "Writer", cell: "Desk", model: "faux-1" },
		],
		notes: [{ name: "Plan", text: "# Plan" }],
		uplinks: [
			["Chief", "Desk"],
			["Plan", "Desk"],
		],
	};
	await w.scripted(asker, [
		script(
			`return await tools.pasevin__kurowire__grid__begin({ grid: "${w.grid}", crew: ${JSON.stringify(crew)} });`,
		),
		"Started.",
	]);
	await w.link.root(async (ctx) => {
		const share = withTicks(await ctx.get(Workspace, { workspace: w.home }), "share")!;
		await share.setRole({ party: { kind: "agent", session: asker }, role: "editor" }, ctx);
	}, context);
	await prompt(asker, "Start it");
	await heard(asker, /Started\./);
	const names = (await w.agents()).map(({ name }) => name).sort();
	assert.deepEqual(names, ["Chief", "Left", "Right"], await spoken(asker));
	const [left, right] = [await w.agent("Left"), await w.agent("Right")];
	assert.ok(left.cell !== null && left.cell === right.cell);
	const runs = async (id: typeof left.id) => {
		const model = await w.asServer((root) => modelOf(id, root));
		return [model?.model, model?.thinking];
	};
	assert.deepEqual(
		[await runs(left.id), await runs(right.id)],
		[
			["faux-thinking", "low"],
			["faux-1", "off"],
		],
	);
	// Saved as a protocol and put on again, each goes on what it did.
	const again = await w.as(async ({ read, edit }, ctx) => {
		await until(read.links, (links) => links.length === 2, within("the uplinks", ctx));
		const { id } = await edit.saveProtocol(
			{ name: "Desk crew", description: "", ids: read.agents.value.map((each) => each.id) },
			ctx,
		);
		return edit.applyProtocol({ protocol: id }, ctx);
	});
	assert.deepEqual(await runs(again.agents.find(({ name }) => name === "Left 2")!.id), ["faux-thinking", "low"]);
});

describe("a person", () => {
	it("moves an agent to another sector, and its work with it", async () => {
		const ann = await w.add("Ann", [call("bash", { command: "echo here > where.txt" }), "Done."]);
		const sector = await w.as(({ edit }, ctx) => edit.openSector({ name: "Side" }, ctx));
		await w.as(({ edit }, ctx) => edit.moveAgents({ ids: [ann], sector: sector.id }, ctx));
		await prompt(ann, "Go");
		await heard(ann, /Done\./);
		assert.ok(existsSync(join(sector.workdir, "where.txt")) && !existsSync(join(w.folder, "where.txt")));
		await assert.rejects(
			w.as(({ edit }, ctx) => edit.closeSector({ id: sector.id }, ctx)),
			/isn't merged \(1 uncommitted file\)/,
		);
		const { recovery } = await w.as(({ edit }, ctx) => edit.closeSector({ id: sector.id, discard: true }, ctx));
		assert.equal(await run(w.folder, "git", "show", `${recovery}:where.txt`), "here");
	});

	it("moves agents where others stand already, each to a spot of its own", async () => {
		const sector = await w.as(({ edit }, ctx) => edit.openSector({ name: "Side" }, ctx));
		const [ann, bob] = [await w.add("Ann", ["ok"], { x: 0, y: 0 }), await w.add("Bob", ["ok"], { x: 0, y: 600 })];
		await w.add("Cy", ["ok"], { x: 0, y: 0, sector: sector.id });
		await w.as(({ edit }, ctx) => edit.moveAgents({ ids: [ann, bob], sector: sector.id }, ctx));
		const agents = await w.agents();
		assert.ok(agents.every((each) => each.sector === sector.id));
		assert.equal(new Set(agents.map(({ x, y }) => `${x} ${y}`)).size, 3);
	});

	it("puts a protocol on, saves the grid as one, and undoes a removal", async () => {
		const { agents } = await w.as(({ edit }, ctx) => edit.applyProtocol({ protocol: "kurowire:bug" }, ctx));
		assert.deepEqual(
			agents.map(({ name }) => name),
			["Vex", "Dex"],
		);
		const [before, saved] = await w.as(async ({ read, edit }, ctx) => {
			await until(read.links, (links) => links.length === 3, within("the links", ctx));
			assert.equal(read.pins.value[0]!.name, "What we know");
			const all = [...read.agents.value.map(({ id }) => id as string), ...read.pins.value.map(({ id }) => id)];
			const { id } = await edit.saveProtocol({ name: "Mine", description: "", ids: all }, ctx);
			return [{ agents: read.agents.value, pins: read.pins.value, links: read.links.value }, id];
		});
		const again = await w.as(({ edit }, ctx) => edit.applyProtocol({ protocol: saved }, ctx));
		// Those names are taken: each has another of its own.
		const names = [...agents, ...again.agents].map(({ name }) => name);
		assert.equal(new Set(names).size, 4);
		assert.ok(names.every((name) => !/\d/.test(name)));
		const gone = before.agents.map(({ id }) => id);
		await w.as(({ edit }, ctx) => edit.remove({ ids: gone, archive: true }, ctx));
		await w.as(({ edit }, ctx) => edit.putBack({ ...before, pins: [] }, ctx));
		await w.as(async ({ read }) => {
			assert.equal(read.agents.value.length, 4);
			for (const link of before.links) {
				assert.ok(read.links.value.some(({ a, b }) => a === link.a && b === link.b));
			}
		});
	});

	it(
		"puts every protocol it comes with on one grid, whole, with names nobody has twice",
		{ timeout: 60_000 },
		async () => {
			for (const { id, name, agents } of PROTOCOLS) {
				const made = await w.as(({ edit }, ctx) => edit.applyProtocol({ protocol: id }, ctx));
				assert.equal(made.agents.length, agents.length, name);
			}
			const sum = (of: "agents" | "cells" | "notes" | "links") =>
				PROTOCOLS.reduce((all, plan) => all + plan[of].length, 0);
			await w.as(async ({ read }, ctx) => {
				await until(read.links, (links) => links.length === sum("links"), within("the links", ctx));
				const { agents, cells, pins } = {
					agents: read.agents.value,
					cells: read.cells.value,
					pins: read.pins.value,
				};
				assert.deepEqual([agents.length, cells.length, pins.length], [sum("agents"), sum("cells"), sum("notes")]);
				assert.equal(new Set(agents.map(({ name }) => name)).size, agents.length);
				// Whoever may spawn has a role that says what for.
				for (const { operator, role, brief } of agents) {
					assert.ok(!operator || (role !== "Operator" && brief !== ""));
				}
			});
		},
	);

	it("sends by a daemon, asked for now or by the clock", async () => {
		const ann = await w.add("Ann", ["First.", "Second."]);
		const { id } = await w.as(({ edit }, ctx) =>
			edit.putDaemon({ name: "Digest", prompt: "Summarize.", to: ann, rule: { kind: "every", minutes: 60 } }, ctx),
		);
		await w.as(({ edit }, ctx) => edit.runDaemon({ id }, ctx));
		await heard(ann, /First\./);
		assert.match(await spoken(ann), /Daemon: Digest|Summarize\./);
		await w.as(({ edit }, ctx) =>
			edit.putDaemon(
				{ name: "Soon", prompt: "Now.", to: ann, rule: { kind: "once", at: (Date.now() + 1500) as never } },
				ctx,
			),
		);
		await heard(ann, /Second\./);
		await w.as(async ({ read }, ctx) => {
			await until(
				read.daemons,
				(all) => all.some((each) => each.name === "Soon" && !each.on && each.outcome === "sent"),
				within("it off", ctx),
			);
		});
	});

	it("puts a session that is there already on the grid, and takes it off as it was", async () => {
		const ann = await w.add("Ann", ["ok"]);
		await w.as(({ edit }, ctx) => edit.remove({ ids: [ann], archive: false }, ctx));
		await w.as(({ edit }, ctx) => edit.adopt({ session: ann, name: "Ann" }, ctx));
		assert.equal((await w.agent("Ann")).id, ann);
	});
});

describe("a note", () => {
	const doc = "pi.markdown-documents.document" as KindName;
	const SPOT = { sector: CORE, x: 0, y: 900, w: 340, h: 300 };
	const pinsOf = (of: World) => of.as(({ read }, ctx) => until(read.pins, () => true, ctx));
	/** Where document `thing` lives, as the owner sees it. */
	const homeOf = (thing: ThingId) =>
		w.link.root(async (ctx) => until((await ctx.get(ThingPlace, { thing })).workspace, () => true, ctx), context);
	const reads = (thing: string) =>
		script(`return (await tools.pi__markdown_documents__document__read({ document: "${thing}" })).markdown;`);

	it("made global is read by agents of other projects, and written where a person lets them, until it is one grid's again", async () => {
		const other = await world(server.t, { name: "Blog" });
		try {
			const { id, thing } = await w.as(({ edit }, ctx) =>
				edit.addNote({ name: "House style", text: "Say it short.\n" }, ctx),
			);
			assert.deepEqual([(await pinsOf(w))[0]!.scope, await homeOf(thing)], ["grid", w.home]);
			const bob = await other.add("Bob", [
				reads(thing),
				"Refused.",
				reads(thing),
				script(
					`await tools.pi__markdown_documents__document__edit({ document: "${thing}", edits: [{ old: "short", new: "in few words" }] });`,
				),
				"Written.",
				reads(thing),
				"Refused again.",
			]);
			// Of another project: not Bob's to open.
			await prompt(bob, "Read it");
			await heard(bob, /Refused\./);
			assert.doesNotMatch(await spoken(bob), /Say it short/);

			assert.deepEqual(await w.as(({ edit }, ctx) => edit.setScope({ id, scope: "global" }, ctx)), { others: 0 });
			assert.deepEqual([(await pinsOf(w))[0]!.scope, await homeOf(thing)], ["global", w.pi]);
			await other.as(({ edit }, ctx) => edit.setSettings({ agentsEditGlobals: true }, ctx));
			await prompt(bob, "And now?");
			await heard(bob, /Written\./);
			const text = await w.link.root(async (ctx) => {
				const document = await ctx.get(DocumentKind.contract, { workspace: w.home, thing: thing as never });
				return (await withTicks(document, "read")!.readText({}, ctx)).markdown;
			}, context);
			assert.equal(text, "Say it in few words.\n");

			// Every grid lists it, and may show it.
			const listed = () => other.as(({ read }, ctx) => until(read.globals, () => true, ctx));
			assert.deepEqual(await listed(), [{ thing, kind: doc, name: "House style" }]);
			await other.as(({ edit }, ctx) => edit.pin({ thing, kind: doc, name: "House style", ...SPOT }, ctx));
			assert.equal((await pinsOf(other))[0]!.scope, "global");
			// Renamed in Pi, it has the new name on every grid.
			await w.asServer(async (root) => (await root.get(Things, {})).rename({ thing, name: "Voice" }, root));
			assert.deepEqual([(await pinsOf(other))[0]!.name, (await listed())[0]!.name], ["Voice", "Voice"]);

			// Hidden in a project, it is none to anybody there.
			const hide = (shown: boolean) =>
				w.link.root(async (ctx) => {
					const place = withTicks(await ctx.get(Workspace, { workspace: other.home }), "hide")!;
					await place.hideThing({ thing, shown }, ctx);
				}, context);
			await hide(false);
			assert.deepEqual(
				[await listed(), (await w.as(({ read }, ctx) => until(read.globals, () => true, ctx))).length],
				[[], 1],
			);
			await hide(true);
			assert.equal((await listed()).length, 1);

			// Another project's grid would lose it: said first, and done once that is wanted.
			const back = (leave: boolean) => w.as(({ edit }, ctx) => edit.setScope({ id, scope: "linked", leave }, ctx));
			assert.deepEqual(await back(false), { others: 1 });
			assert.deepEqual([(await pinsOf(other)).length, await homeOf(thing)], [1, w.pi]);
			assert.deepEqual(await back(true), { others: 0 });
			assert.deepEqual([await pinsOf(other), await listed()], [[], []]);
			assert.deepEqual([(await pinsOf(w))[0]!.scope, await homeOf(thing)], ["linked", w.home]);
			await prompt(bob, "Once more");
			await heard(bob, /Refused again\./);
		} finally {
			await other.close();
		}
	});
	it("is made global by who may put things in Global, and by nobody else", async () => {
		const mo = await person(server.t, { name: "Mo" }, context);
		await w.link.root(async (ctx) => {
			const share = withTicks(await ctx.get(Workspace, { workspace: w.home }), "share")!;
			await share.setRole({ party: { kind: "person", person: mo.person }, role: "editor" }, ctx);
		}, context);
		const theirs = await server.t.client(mo, context);
		const asMo = <T>(fn: (edit: GridRef["edit"], ctx: Ctx<PiRoamPrincipal>) => Promise<T>) =>
			theirs.root(async (ctx) => {
				const grid = await ctx.get(GridKind.contract, { workspace: w.home, thing: w.grid });
				return fn(withTicks(grid, "edit")!, ctx);
			}, context);
		const { id } = await asMo((edit, ctx) => edit.addNote({ name: "Mine" }, ctx));
		await assert.rejects(
			asMo((edit, ctx) => edit.setScope({ id, scope: "global" }, ctx)),
			/An owner of this Pi may/,
		);
		await assert.rejects(
			asMo((edit, ctx) => edit.addNote({ name: "Ours", scope: "global" }, ctx)),
			/An owner of this Pi may/,
		);
		assert.deepEqual(
			(await pinsOf(w)).map(({ name, scope }) => [name, scope]),
			[["Mine", "grid"]],
		);
		await asMo((edit, ctx) => edit.setScope({ id, scope: "linked" }, ctx));
		assert.equal((await pinsOf(w))[0]!.scope, "linked");
	});
	it("goes into a protocol with who sees it, a global one as the one it is", async () => {
		const { id: ann } = await w.as(({ edit }, ctx) => edit.addAgent({ name: "Ann" }, ctx));
		const add = (name: string, scope: NoteScope) =>
			w.as(({ edit }, ctx) => edit.addNote({ name, text: `# ${name}`, scope }, ctx));
		const [all, one, style] = [await add("Plan", "grid"), await add("Aside", "linked"), await add("Voice", "global")];
		await w.as(({ edit }, ctx) => edit.link({ a: one.id, b: ann }, ctx));
		const ids = [ann, all.id, one.id, style.id];
		const { id } = await w.as(({ edit }, ctx) => edit.saveProtocol({ name: "Three", description: "", ids }, ctx));
		const { id: side } = await w.as(({ edit }, ctx) => edit.openSector({ name: "Side", kind: "shared" }, ctx));
		await w.as(({ edit }, ctx) => edit.applyProtocol({ protocol: id, sector: side }, ctx));
		const put = (await pinsOf(w)).filter(({ sector }) => sector === side);
		assert.deepEqual(
			put.map(({ name, scope, thing }) => [name, scope, thing === style.thing]),
			[
				["Plan", "grid", false],
				["Aside", "linked", false],
				["Voice", "global", true],
			],
		);
		// No longer global, it comes as a copy the grid has for itself.
		await w.as(({ edit }, ctx) => edit.setScope({ id: style.id, scope: "grid" }, ctx));
		await w.as(({ edit }, ctx) => edit.remove({ ids: put.map((pin) => pin.id), archive: false }, ctx));
		await w.as(({ edit }, ctx) => edit.applyProtocol({ protocol: id, sector: side }, ctx));
		const copy = (await pinsOf(w)).find(({ sector, name }) => sector === side && name === "Voice")!;
		assert.deepEqual([copy.scope, copy.thing === style.thing], ["grid", false]);
	});
});

it("may be deleted while something on it is still being read, and Pi goes on", async () => {
	await w.as(({ edit }, ctx) => edit.openSector({ name: "Side" }, ctx));
	// From here on git takes a second to say what changed, as it does in a large project.
	const slow = join(w.folder, ".git/slow");
	await writeFile(slow, "#!/bin/sh\nsleep 1\nexit 1\n", { mode: 0o755 });
	await run(w.folder, "git", "config", "core.fsmonitor", slow);
	const thrown: unknown[] = [];
	const note = (error: unknown) => thrown.push(error);
	process.on("uncaughtException", note);
	try {
		const reading = w
			.as(({ read }, ctx) => read.inspect({}, ctx))
			.then(
				() => "read",
				() => "ended",
			);
		await new Promise((next) => setTimeout(next, 300));
		await w.link.root(async (ctx) => {
			const place = withTicks(await ctx.get(Workspace, { workspace: w.home }), "move")!;
			await place.removeThing({ thing: w.grid }, ctx);
		}, context);
		assert.equal(await reading, "ended");
		await new Promise((next) => setTimeout(next, 50));
	} finally {
		process.off("uncaughtException", note);
	}
	assert.deepEqual(thrown.map(String), []);
});

it("goes on with an open task after a restart", { timeout: 90_000 }, async () => {
	// Its own server: this one stops it.
	const own = await kurowireServer();
	const mine = await world(own.t);
	const operator = await mine.add(
		"Operator",
		[assign([{ to: "Bob", title: "Job", details: "x" }]), "Asked.", "Heard back."],
		{
			operator: true,
		},
	);
	await mine.add("Bob", [call("bash", { command: "sleep 4" }), "Bob is done."]);
	await mine.asServer(async (root) =>
		(await root.get(SessionControl, { session: operator })).send(
			{ text: "Go", author: { kind: "person", person: mine.owner.person, name: "Ghost" }, requestId: "go" },
			root,
		),
	);
	await mine.tasks((all) => all.length === 1);
	const again = await own.t.restart(context);
	try {
		for (let tries = 0; ; tries++) {
			const { saidIn } = await import("../transcript.ts");
			const said = await again.host.root((root) => saidIn(operator, "1" as never, () => false, root), context);
			if (said.some(({ text }) => text.includes("Heard back"))) {
				break;
			}
			assert.ok(tries < 300, JSON.stringify(said));
			await new Promise((next) => setTimeout(next, 100));
		}
	} finally {
		await again.close(context);
		await mine.close();
	}
});

describe("a cell", () => {
	const cells = () => w.as(async ({ read }, ctx) => until(read.cells, () => true, ctx));
	const cellOf = async (id: string) => (await cells()).find((each) => each.id === id);

	it("stays with nobody in it, takes new agents, and lets each go to a place of its own", async () => {
		const { id: cell } = await w.as(({ edit }, ctx) =>
			edit.makeCell({ name: "Waiting", members: [], x: 4000, y: 4000, goal: "Wait for it" }, ctx),
		);
		assert.deepEqual(
			[(await cellOf(cell))?.sector, (await cellOf(cell))?.x, (await cellOf(cell))?.goal],
			["core", 4000, "Wait for it"],
		);
		const { id: one } = await w.as(({ edit }, ctx) => edit.addAgent({ name: "First in", cell }, ctx));
		assert.equal((await w.agent("First in")).cell, cell);
		await assert.rejects(
			w.as(({ edit }, ctx) => edit.updateAgent({ id: one, operator: true }, ctx)),
			/nobody in one spawns/,
		);
		await assert.rejects(
			w.as(({ edit }, ctx) => edit.addAgent({ name: "Boss in", cell, operator: true }, ctx)),
			/nobody in one spawns/,
		);
		await w.as(({ edit }, ctx) => edit.updateAgent({ id: one, cell: null }, ctx));
		const out = await w.agent("First in");
		assert.ok(out.cell === null && out.x > 4300, JSON.stringify(out));
		await w.as(({ edit }, ctx) => edit.updateAgent({ id: one, cell }, ctx));
		await w.as(({ edit }, ctx) => edit.updateAgent({ id: one, cell: null, x: 40, y: 7000 }, ctx));
		assert.deepEqual([(await w.agent("First in")).x, (await w.agent("First in")).y], [40, 7000]);
		await w.as(({ edit }, ctx) => edit.remove({ ids: [one], archive: true }, ctx));
		await w.as(({ edit }, ctx) => edit.dissolveCell({ id: cell }, ctx));
		assert.equal(await cellOf(cell), undefined);
	});

	it("is dissolved and put back as it was, and goes with its sector", async () => {
		const { id: two } = await w.as(({ edit }, ctx) => edit.addAgent({ name: "Two" }, ctx));
		const old = await w.as(({ edit }, ctx) => edit.makeCell({ name: "Old", members: [two] }, ctx));
		const now = await w.as(({ edit }, ctx) => edit.makeCell({ name: "New", members: [two] }, ctx));
		assert.equal(await cellOf(old.id), undefined, "everyone grouped anew: no empty one is left");
		const cell = (await cellOf(now.id))!;
		await w.as(({ edit }, ctx) => edit.dissolveCell({ id: cell.id }, ctx));
		await w.as(({ edit }, ctx) =>
			edit.putBack({ agents: [], pins: [], links: [], cells: [{ cell, members: [two] }] }, ctx),
		);
		assert.deepEqual(await cellOf(cell.id), cell);
		assert.equal((await w.agent("Two")).cell, cell.id);
		const side = await w.as(({ edit }, ctx) => edit.openSector({ name: "Side", kind: "shared" }, ctx));
		await w.as(({ edit }, ctx) => edit.moveAgents({ ids: [two], sector: side.id }, ctx));
		assert.equal((await cellOf(cell.id))?.sector, side.id, "a cell that moves whole stays one");
		await w.as(({ edit }, ctx) => edit.closeSector({ id: side.id }, ctx));
		assert.equal(await cellOf(cell.id), undefined);
	});

	it("is made by an operator with a goal and a note, takes a task as one, and answers for all", async () => {
		const make = script(
			`await tools.pasevin__kurowire__grid__add_note({ name: "Style guide", text: "Short words." });
			await tools.pasevin__kurowire__grid__make_cell({ name: "Desk", goal: "Tonight's paper", notes: ["Style guide"] });`,
		);
		const spawn = (name: string) => call("spawn_agent", { name, role: "Writer", cell: "Desk" });
		const boss = await w.add(
			"Chief",
			[
				make,
				spawn("Left"),
				spawn("Right"),
				"Ready.",
				assign([{ to: "desk", title: "Write the front page", details: "About the strike." }]),
				"Given.",
				"All of it is in.",
			],
			{ operator: true },
		);
		await prompt(boss, "Make a desk");
		await heard(boss, /Ready\./);
		const desk = (await cells()).find((each) => each.name === "Desk")!;
		assert.deepEqual([desk.goal, desk.spawner], ["Tonight's paper", boss]);
		const [left, right] = [await w.agent("Left"), await w.agent("Right")];
		assert.deepEqual([left.cell, right.cell, left.operator], [desk.id, desk.id, false]);
		await w.scripted(left.id, [
			assign([{ to: "Right", title: "Find the numbers", details: "How many machines?" }]),
			"Asked.",
			"The front page, with 40 machines.",
		]);
		await w.scripted(right.id, ["40 machines."]);
		await prompt(boss, "Go on");
		await heard(boss, /All of it is in\./);
		assert.match(await spoken(left.id), /\[For the whole cell Desk\] You answer for all of it \(you and Right\)/);
		assert.match(await spoken(boss), /The front page, with 40 machines\./);
		await w.as(({ edit }, ctx) => edit.remove({ ids: [boss, left.id, right.id], archive: true }, ctx));
	});
});
