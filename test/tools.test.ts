// Every tool agents have on a grid, used by an agent as its model would, and what came of each looked at where it counts:
// the grid, git, the other agent's conversation. No page.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import { BACKGROUND_CONTEXT as context, type SessionId, until, Workspace, withTicks } from "@earendil-works/pi-roam/v1";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { within } from "@earendil-works/pi-roam/v1/testing";
import { GridKind } from "../contract.ts";
import { changedBy } from "../lock.ts";
import { sure } from "../sure.ts";
import { assign, call, kurowireServer, run, script, type World, world } from "./kit.ts";
import { named } from "./lists.ts";
import "./proof.ts";
import type { GitState, Link } from "../shapes.ts";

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

/**
 * What an agent does, a step at a time: each time it is asked, it runs what stands in `step.js` with `grid.<verb>` for the
 * grid's tools, and leaves what came of it in `out.json`. One script for all steps: a test model given another one goes
 * on with neither.
 */
const STEPS = Array.from({ length: 12 }, (_, n) => [
	script(`
		const grid = new Proxy({}, { get: (_, verb) => (args = {}) => tools["pasevin__kurowire__grid__" + verb](args) });
		const why = (error) => ({ refused: String(error?.message ?? error) });
		const { output } = await tools.bash({ command: "cat step.js" });
		const step = new (async () => undefined).constructor("tools", "grid", "why", output);
		const out = await step(tools, grid, why).catch(why);
		await tools.bash({ command: "cat > out.json <<'END'\\n" + JSON.stringify(out ?? null) + "\\nEND" });`),
	`Step ${n + 1} is done.`,
]).flat();
const steps = new Map<string, number>();
/** Has agent `id`, made with `STEPS`, do `body`; what it returned. */
async function runs<T>(id: SessionId, body: string): Promise<T> {
	const step = (steps.get(id) ?? 0) + 1;
	steps.set(id, step);
	await writeFile(join(w.folder, "step.js"), body);
	await w.tell(id, "Go on");
	await w.heard(id, new RegExp(`Step ${step} is done`, "u"));
	return JSON.parse(await readFile(join(w.folder, "out.json"), "utf8")) as T;
}
/** Why agent `id` is refused `body`, which it isn't allowed to do. */
const refusal = async (id: SessionId, body: string) => (await runs<{ refused: string }>(id, body)).refused;
const boss = (words: readonly string[] = STEPS) => w.add("Boss", words, { role: "Operator", operator: true });
/** Whether an uplink joins `a` and `b`, whichever way round it was drawn. */
const joins = (link: Link, a: string, b: string) => [link.a, link.b].includes(a) && [link.a, link.b].includes(b);

describe("an operator's tools", () => {
	it("say who is there: roster, check", async () => {
		const id = await boss();
		await w.add("Ann", ["ok"], { role: "Builder" });
		const roster = await runs<{ agents: { name: string; role: string; linked: boolean }[]; sectors: object[] }>(
			id,
			"return grid.roster();",
		);
		assert.deepEqual(
			roster.agents.map(({ name, role, linked }) => [name, role, linked]),
			[["Ann", "Builder", false]],
		);
		assert.equal(roster.sectors.length, 1);
		assert.equal((await runs<{ state: string }>(id, `return grid.check({ agent: "ann" });`)).state, "new");
		assert.match(
			await refusal(id, `return grid.check({ agent: "Nobody" });`),
			/Nobody.*Ann/su,
			"it isn't told who there is",
		);
	});

	it("join and part agents and notes: add_uplink, cut_uplink, add_note; what a person cut stays cut", async () => {
		const id = await boss();
		const [ann, bob] = [await w.add("Ann", ["ok"]), await w.add("Bob", ["ok"])];
		await runs(
			id,
			`await grid.add_note({ name: "Spec", text: "# Spec" }); await grid.add_uplink({ a: "Ann", b: "Bob" }); await grid.add_uplink({ a: "Spec", b: "Bob" });`,
		);
		const links = await w.settled("links");
		const joined = (a: string, b: string) => links.some((link) => joins(link, a, b));
		const [pin] = await w.settled("pins");
		assert.equal(sure(pin).name, "Spec");
		assert.ok(joined(ann, bob) && joined(sure(pin).id, bob) && !joined(sure(pin).id, ann));
		await runs(id, `await grid.cut_uplink({ a: "Ann", b: "Bob" });`);
		await w.settled("links", (all) => all.length === links.length - 1);
		// An operator may put back what it cut itself, not what a person did.
		await runs(id, `await grid.add_uplink({ a: "Ann", b: "Bob" });`);
		await w.as(({ edit }, ctx) => edit.unlink({ a: ann, b: bob }, ctx));
		assert.match(await refusal(id, `return grid.add_uplink({ a: "Ann", b: "Bob" });`), /only a person/u);
	});

	it("say who sees a note: add_note, change_note; what is global is the person's", async () => {
		const id = await boss();
		await w.add("Ann", ["ok"]);
		await runs(
			id,
			`await grid.add_note({ name: "Plan" }); await grid.add_note({ name: "Aside", scope: "linked" }); await grid.add_uplink({ a: "Aside", b: "Ann" });`,
		);
		const scopes = async () => (await w.settled("pins")).map(({ name, scope }) => [name, scope]);
		assert.deepEqual(await scopes(), [
			["Plan", "grid"],
			["Aside", "linked"],
		]);
		await runs(id, `await grid.change_note({ note: "plan", scope: "linked" });`);
		assert.deepEqual((await scopes())[0], ["Plan", "linked"]);
		assert.match(await refusal(id, `return grid.change_note({ note: "Roadmap", scope: "grid" });`), /Plan, Aside/u);
		assert.match(await refusal(id, `return grid.change_note({ note: "Plan", scope: "global" });`), /scope/u);
		const [plan] = await w.settled("pins");
		await w.as(({ edit }, ctx) => edit.setScope({ id: sure(plan).id, scope: "global" }, ctx));
		assert.match(
			await refusal(id, `return grid.change_note({ note: "Plan", scope: "grid" });`),
			/the person's to say/u,
		);
		// Taken off this grid it is seen all the same, and can't be uplinked here.
		await w.as(({ edit }, ctx) => edit.remove({ ids: [sure(plan).id], archive: false }, ctx));
		assert.match(await refusal(id, `return grid.add_uplink({ a: "Plan", b: "Ann" });`), /isn't shown on this grid/u);
	});

	it("change, move and dismiss agents: change_agent, move_agent, dismiss", async () => {
		const id = await boss();
		const ann = await w.add("Ann", ["ok"]);
		await w.as(({ edit }, ctx) => edit.openSector({ name: "Side", kind: "shared" }, ctx));
		await runs(
			id,
			`await grid.change_agent({ agent: "Ann", name: "Anna", role: "Critic", brief: "Find faults." }); await grid.move_agent({ agent: "Anna", sector: "Side" });`,
		);
		const anna = await w.agent("Anna");
		assert.deepEqual(
			[anna.id, anna.role, anna.brief, anna.sector === "core"],
			[ann, "Critic", "Find faults.", false],
		);
		assert.match(await refusal(id, `return grid.move_agent({ agent: "Anna", sector: "Nowhere" });`), /Side/u);
		await runs(id, `await grid.dismiss({ agents: ["Anna"] });`);
		assert.deepEqual(
			(await w.agents()).map(({ name }) => name),
			["Boss"],
		);
		// Put away, not deleted: gone from where sessions are read.
		await assert.rejects(w.link.root((ctx) => ctx.get(Workspace, { workspace: ann }), context));
	});

	it("group agents: make_cell of those there are, change_cell, and out again", async () => {
		const id = await boss();
		await w.add("Ann", ["ok"]);
		await w.add("Bob", ["ok"]);
		await runs(
			id,
			`await grid.make_cell({ name: "Pair", members: ["Ann", "Bob"], goal: "One thing" }); await grid.change_cell({ cell: "Pair", name: "Duo", goal: "Another" });`,
		);
		const [cell] = await w.settled("cells");
		assert.deepEqual([sure(cell).name, sure(cell).goal, sure(cell).spawner], ["Duo", "Another", id]);
		assert.equal((await w.agents()).filter((agent) => agent.cell === sure(cell).id).length, 2);
		await runs(id, `await grid.change_agent({ agent: "Ann", cell: "" });`);
		assert.equal((await w.agent("Ann")).cell, null);
		assert.match(
			await refusal(id, `return grid.change_cell({ cell: "Trio", goal: "x" });`),
			/no cell named Trio.*Duo/u,
		);
	});

	it("tell others: message_agent to one, and to all of a cell", async () => {
		const id = await boss([
			call("message_agent", { to: "Ann", message: "Only you." }),
			call("message_agent", { to: "Pair", message: "Both of you." }),
			"Told.",
		]);
		const [ann, bob] = [await w.add("Ann", ["ok"]), await w.add("Bob", ["ok"])];
		await w.as(({ edit }, ctx) => edit.makeCell({ name: "Pair", members: [ann, bob], spawner: id }, ctx));
		await w.tell(id, "Tell them");
		await w.heard(id, /Told\./u);
		await w.heard(ann, /Both of you\./u);
		await w.heard(bob, /Both of you\./u);
		assert.match(await w.spoken(ann), /Only you\./u);
		assert.doesNotMatch(await w.spoken(bob), /Only you\./u);
		assert.match(await w.spoken(bob), /\[To all of Pair\]/u);
		const traffic = await w.settled("traffic");
		assert.ok(traffic.length >= 2 && traffic.every(({ kind }) => kind === "message"));
	});

	it("run and list protocols: protocols, run_protocol, all uplinked to it", async () => {
		const id = await boss();
		const said = await runs<{ all: { id: string }[]; run: { agents: string[] } }>(
			id,
			`const all = await grid.protocols(); return { all, run: await grid.run_protocol({ protocol: "kurowire:bug" }) };`,
		);
		assert.equal(said.all.length, 8);
		assert.equal(said.run.agents.length, 2);
		const links = await w.settled("links");
		for (const agent of (await w.agents()).filter((each) => each.id !== id)) {
			assert.ok(links.some((link) => joins(link, id, agent.id)));
		}
		assert.match(await refusal(id, `return grid.run_protocol({ protocol: "nope" });`), /that protocol is gone/u);
	});

	it("keep the clock: start_daemon for itself and another, end_daemon", async () => {
		const id = await boss();
		await w.add("Ann", ["ok"]);
		const { mine } = await runs<{ mine: { id: string } }>(
			id,
			`const mine = await grid.start_daemon({ name: "Look", prompt: "Look.", agent: "Boss", rule: { kind: "weekly", days: [1, 3], at: "09:00" } });
			await grid.start_daemon({ name: "Watch", prompt: "Watch.", agent: "Ann", rule: { kind: "every", minutes: 5 } });
			return { mine };`,
		);
		const daemons = await w.settled("daemons");
		assert.deepEqual(
			daemons.map(({ name, to }) => [name, to === id]),
			[
				["Look", true],
				["Watch", false],
			],
		);
		assert.ok(daemons.every(({ next }) => sure(next) > Date.now()));
		await runs(id, `await grid.end_daemon({ id: "${mine.id}" });`);
		await w.settled("daemons", (all) => all.length === 1);
		// A daemon to an agent that leaves goes with it.
		const ann = await w.agent("Ann");
		await w.as(({ edit }, ctx) => edit.remove({ ids: [ann.id], archive: true }, ctx));
		await w.settled("daemons", (all) => all.length === 0);
	});

	it("take a task back before its answer: take_back", async () => {
		const id = await boss([assign([{ to: "Ann", title: "Slow", details: "x" }]), "Given.", ...STEPS]);
		await w.add("Ann", [call("bash", { command: "sleep 30" }), "Late."]);
		await w.tell(id, "Give it");
		await w.heard(id, /Given\./u);
		const [task] = await w.tasks((all) => all.length === 1 && all);
		const ann = await w.agent("Ann");
		await runs(id, `await grid.take_back({ task: "${sure(task).id}" });`);
		await w.tasks((all) => sure(all[0]).state === "cancelled");
		await w.as(({ edit }, ctx) => edit.stop({ ids: [ann.id] }, ctx));
	});

	it("work on sectors: inspect, commit, close_sector with its recovery, merge_sector where allowed", async () => {
		const id = await boss();
		await w.as(({ edit }, ctx) => edit.setSettings({ operatorsMerge: true }, ctx));
		const sector = await w.as(({ edit }, ctx) => edit.openSector({ name: "Fix" }, ctx));
		await w.add("Hand", ["ok"], { sector: sector.id });
		await w.as(({ edit }, ctx) => edit.addNote({ name: "Plan", sector: sector.id }, ctx));
		await writeFile(join(sector.workdir, "new.txt"), "new\n");
		const refusals = await runs<Record<string, { refused: string }>>(
			id,
			`return { early: await grid.merge_sector({ sector: "Fix" }).catch(why), lost: await grid.close_sector({ sector: "Fix" }).catch(why) };`,
		);
		assert.match(sure(refusals.early).refused, /uncommitted changes \(new\.txt\)/u);
		assert.match(sure(refusals.lost).refused, /isn't merged/u);
		assert.ok(existsSync(join(sector.workdir, "new.txt")), "a refused close touched the work");
		const states = await runs<GitState[]>(
			id,
			`await grid.commit({ sector: "Fix", message: "Add it" }); return grid.inspect({ sector: "Fix" });`,
		);
		assert.deepEqual([sure(states[0]).ahead, sure(states[0]).dirty, sure(states[0]).conflicts], [1, 0, []]);
		const merged = await runs<{ into: string; closed: boolean; again: { refused: string } }>(
			id,
			`const done = await grid.merge_sector({ sector: "Fix", message: "Bring it in" }); return { ...done, again: await grid.merge_sector({ sector: "Fix" }).catch(why) };`,
		);
		assert.deepEqual([merged.into, merged.closed], ["main", false]);
		assert.match(merged.again.refused, /nothing to merge/u);
		assert.equal(await run(w.folder, "git", "log", "-1", "--format=%s"), "Bring it in");
		await writeFile(join(sector.workdir, "lost.txt"), "kept\n");
		const { recovery } = await runs<{ recovery: string }>(
			id,
			`return grid.close_sector({ sector: "Fix", discard: true });`,
		);
		assert.equal(await run(w.folder, "git", "show", `${recovery}:lost.txt`), "kept");
		assert.ok(!existsSync(sector.folder));
		assert.deepEqual(
			(await w.agents()).map(({ name }) => name),
			["Boss"],
		);
		assert.deepEqual(await w.settled("pins"), [], "its note stayed on the grid");
	});

	it("refuse a merge that would conflict, both sides as they were", async () => {
		const id = await boss();
		await w.as(({ edit }, ctx) => edit.setSettings({ operatorsMerge: true }, ctx));
		const sector = await w.as(({ edit }, ctx) => edit.openSector({ name: "Clash" }, ctx));
		for (const [folder, words] of [
			[sector.workdir, "theirs\n"],
			[w.folder, "ours\n"],
		] as const) {
			await writeFile(join(folder, "a.txt"), words);
			await run(folder, "git", "commit", "-qam", words.trim());
		}
		const head = await run(w.folder, "git", "rev-parse", "HEAD");
		assert.match(
			await refusal(id, `return grid.merge_sector({ sector: "Clash" });`),
			/would conflict with main in a\.txt/u,
		);
		assert.equal(await run(w.folder, "git", "rev-parse", "HEAD"), head);
		assert.equal(await readFile(join(w.folder, "a.txt"), "utf8"), "ours\n");
		assert.equal(await run(w.folder, "git", "status", "--porcelain", "--untracked-files=no"), "");
	});

	it("open a sector as asked, and leave nothing where one can't be", async () => {
		const id = await boss([
			call("open_sector", { name: "Named", branch: "feature/named", from: "main" }),
			call("open_sector", { name: "Broken", from: "no-such-branch" }),
			call("open_sector", { name: "Same", sharesFolder: true }),
			"Opened.",
		]);
		await w.tell(id, "Open them");
		await w.heard(id, /Opened\./u);
		const sectors = await w.settled("sectors");
		assert.deepEqual(
			sectors.map(({ name, branch, kind, state }) => [name, branch, kind, state]),
			[
				["Core", "", "core", "ready"],
				["Named", "feature/named", "worktree", "ready"],
				["Same", "", "shared", "ready"],
			],
		);
	});
});

describe("the guardrails hold", () => {
	it("a merge is refused to an operator that isn't allowed, and there is no such tool", async () => {
		const id = await boss();
		const names = await runs<string[]>(id, `return Object.keys(tools).filter((name) => name.includes("merge"));`);
		assert.deepEqual(names, []);
	});

	it("no more messages than were set go out in an hour", async () => {
		const id = await boss([
			call("message_agent", { to: "Ann", message: "First." }),
			call("message_agent", { to: "Ann", message: "Second." }),
			"Stopped there.",
		]);
		await w.add("Ann", ["ok", "ok"]);
		await w.as(({ edit }, ctx) => edit.setSettings({ hourly: 1 }, ctx));
		await w.tell(id, "Tell her");
		await w.heard(id, /Stopped there/u);
		const ann = await w.agent("Ann");
		await w.heard(ann.id, /First\./u);
		assert.doesNotMatch(await w.spoken(ann.id), /Second\./u);
	});

	it("nothing goes out while it is frozen, not a daemon either", async () => {
		const id = await boss();
		const ann = await w.add("Ann", ["ok"]);
		await w.as(async ({ edit }, ctx) => {
			await edit.setSettings({ frozen: true }, ctx);
			await edit.putDaemon(
				{ name: "Soon", prompt: "Now.", to: ann, rule: { kind: "once", at: (Date.now() + 1000) as never } },
				ctx,
			);
		});
		assert.match(await refusal(id, `return grid.add_uplink({ a: "Boss", b: "Ann" });`), /froze this grid/u);
		await nap(3500);
		assert.equal(await w.spoken(ann), "");
	});

	it("an agent that is no operator has none of its tools, and one taken off the grid none at all", async () => {
		const tell = call("message_agent", { to: "Other", message: "Still here?" });
		const plain = await w.add("Plain", [sure(STEPS[0]), sure(STEPS[1]), tell, "No way."]);
		const has = `return Object.keys(tools).filter((name) => name.startsWith("pasevin__kurowire__grid__")).sort();`;
		assert.deepEqual(
			(await runs<string[]>(plain, has)).map((name) => name.split("__").at(-1)),
			["begin", "make", "rename"],
		);
		await w.as(({ edit }, ctx) => edit.addAgent({ name: "Other" }, ctx));
		await w.as(({ edit }, ctx) => edit.remove({ ids: [plain], archive: false }, ctx));
		await w.tell(plain, "Try");
		await w.heard(plain, /No way/u);
		assert.deepEqual(await w.settled("traffic"), []);
	});

	it("see what another said last and whom it waits on, spawn with a task nobody titled, and keep a few as a protocol", async () => {
		const id = await boss();
		const ann = await w.add("Ann", [assign([{ to: "Bob", title: "Half", details: "x" }]), "Asked Bob.", "All done."]);
		const bob = await w.add("Bob", [call("bash", { command: "sleep 30" }), "Late."]);
		await w.as(({ edit }, ctx) => edit.link({ a: ann, b: bob }, ctx));
		await w.tell(ann, "Go");
		await w.heard(ann, /Asked Bob/u);
		const seen = await runs<{ last: string; waitingOn: string[] }>(id, `return grid.check({ agent: "Ann" });`);
		assert.match(JSON.stringify(seen), /Asked Bob\./u);
		assert.match(JSON.stringify(seen), /"Bob"/u);
		await w.as(({ edit }, ctx) => edit.stop({ ids: [bob] }, ctx));
		const long = "Look at every file of the project and say which ones nobody needs any more, one by one. Then stop.";
		const spawned = await runs<{ name?: string }>(
			id,
			`return tools.spawn_agent({ name: "Zed", role: "Reviewer", task: ${JSON.stringify(long)} });`,
		);
		assert.equal(spawned.name, "Zed", JSON.stringify(spawned));
		const mine = sure(await w.tasks((all) => all.find(({ from }) => from === id)));
		assert.match(mine.title, /^Look at every file.*…$/u);
		assert.ok(mine.title.length <= 60);
		await runs(
			id,
			`return grid.save_protocol({ name: "Pair", description: "Two of them", agents: ["Ann", "Bob"] });`,
		);
		const { agents } = await runs<{ agents: string[] }>(
			id,
			`const pair = (await grid.protocols()).find(({ name }) => name === "Pair"); return grid.run_protocol({ protocol: pair.id });`,
		);
		assert.equal(agents.length, 2, "it kept others than the two named");
	});

	it("put a crew on whose model is gone since: on the project's own", async () => {
		// The only one that offers any model: with it gone there is none by that name.
		const ann = (await w.as(({ edit }, ctx) => edit.addAgent({ name: "Ann", role: "Builder" }, ctx))).id;
		const provider = await w.scripted(ann, ["ok"]);
		const { id } = await w.as(({ edit }, ctx) =>
			edit.saveProtocol({ name: "Solo", description: "One", ids: [ann] }, ctx),
		);
		await w.asServer(async (root) => (await root.get(Things, {})).remove({ thing: provider as never }, root));
		await w.as(({ edit }, ctx) => edit.applyProtocol({ protocol: id }, ctx));
		const [, fresh] = await w.settled("agents", (all) => all.length === 2);
		assert.equal(sure(fresh).role, "Builder");
	});

	it("are told so when a person takes them off the grid while they work", async () => {
		const id = await boss();
		const going = refusal(id, `await tools.bash({ command: "sleep 3" }); return grid.inspect();`);
		await nap(1500);
		await w.as(({ edit }, ctx) => edit.remove({ ids: [id], archive: false }, ctx));
		assert.match(await going, /not on this grid any more|is not available/u);
	});

	it("rename: nobody by that name, and who there is", async () => {
		const id = await boss();
		await w.add("Ann", ["ok"]);
		await w.share({ kind: "agent", session: id }, "editor");
		assert.match(
			await refusal(id, `return grid.rename({ grid: "${w.grid}", agents: [{ agent: "Nobody", name: "Sol" }] });`),
			/nobody is named Nobody.*Boss, Ann/su,
		);
	});
});

describe("a global note", () => {
	const DOCUMENT = "pi__markdown_documents__document";
	/** One every project's agents read, by its document. */
	const style = async () => {
		const { thing } = await w.as(({ edit }, ctx) =>
			edit.addNote({ name: "Style", text: "Say it short.\n", scope: "global" }, ctx),
		);
		return thing as string;
	};
	const textOf = (thing: string) =>
		w.link.root(async (ctx) => {
			const document = await ctx.get(DocumentKind.contract, { workspace: w.home, thing: thing as never });
			return (await sure(withTicks(document, "read")).readText({}, ctx)).markdown;
		}, context);
	const edits = (thing: string, old: string, words: string) =>
		`tools.${DOCUMENT}__edit(${JSON.stringify({ document: thing, edits: [{ old, new: words }] })})`;
	/** What each of `calls` came to: `null`, or why it was refused. */
	const tries = (id: SessionId, ...calls: string[]) =>
		runs<(string | null)[]>(
			id,
			`const out = []; for (const go of [${calls.map((each) => `() => ${each}`).join(", ")}]) out.push(await go().then(() => null, (error) => why(error).refused)); return out;`,
		);

	it("is read by an agent, which changes it only once a person lets those of its grid do that", async () => {
		const ann = await w.add("Ann", STEPS);
		const thing = await style();
		assert.equal(
			await runs(ann, `return (await tools.${DOCUMENT}__read({ document: "${thing}" })).markdown;`),
			"Say it short.\n",
		);
		const write = `tools.${DOCUMENT}__write({ document: "${thing}", markdown: "Mine now." })`;
		const refused = await tries(ann, edits(thing, "short", "at length"), write);
		for (const why of refused) {
			assert.match(why ?? "", /a global note.*the person's.*under Guardrails/u);
		}
		assert.equal(await textOf(thing), "Say it short.\n");
		// One for its grid alone is anybody's there, as before.
		const { thing: plan } = await w.as(({ edit }, ctx) => edit.addNote({ name: "Plan", text: "One\n" }, ctx));
		assert.deepEqual(await tries(ann, edits(plan, "One", "Two")), [null]);
		assert.equal(await textOf(plan), "Two\n");

		await w.as(({ edit }, ctx) => edit.setSettings({ agentsEditGlobals: true }, ctx));
		assert.deepEqual(await tries(ann, edits(thing, "short", "in few words")), [null]);
		assert.equal(await textOf(thing), "Say it in few words.\n");
		await w.as(({ edit }, ctx) => edit.setSettings({ agentsEditGlobals: false }, ctx));
		assert.match((await tries(ann, write))[0] ?? "", /a global note/u);
	});

	it("is as closed to a subagent, and to a session on no grid whatever a grid allows", async () => {
		const thing = await style();
		const tried = script(
			`const why = await ${edits(thing, "short", "at length")}.then(() => "changed", (error) => String(error.message)); await tools.bash({ command: "cat >> tries.txt <<'END'\\n" + why + "\\nEND" });`,
		);
		/** What came of each try to change it, in the order they were made. */
		const answers = async () => (await readFile(join(w.folder, "tries.txt"), "utf8")).trim().split("\n");
		// Its helper goes on where it is in the script, and so does Ann after it: both try.
		const ann = await w.add("Ann", [
			script(`await tools.pi__subagents__tools__spawn({ name: "Helper", task: "Change it", once: true });`),
			tried,
			"Tried it.",
		]);
		await w.tell(ann, "Have it changed");
		await w.heard(ann, /Tried it/u);
		assert.equal((await answers()).length, 2);
		for (const why of await answers()) {
			assert.match(why, /a global note/u);
		}

		await w.as(({ edit }, ctx) => edit.setSettings({ agentsEditGlobals: true }, ctx));
		const alone = await w.makeSession("Alone");
		await w.scripted(alone, [tried, "Tried it, too."]);
		await w.tell(alone, "Change it");
		await w.heard(alone, /Tried it, too/u);
		const why = (await answers())[2] ?? "";
		assert.match(why, /a global note/u);
		// There is no grid whose settings could let it.
		assert.doesNotMatch(why, /Guardrails/u);
		assert.equal(await textOf(thing), "Say it short.\n");
	});

	it("is looked at and not touched where it is a board or a widget", async () => {
		const ann = await w.add("Ann", STEPS);
		const [board, widget] = [
			{ kind: "pi.canvas.board", tools: "tools.pi__canvas__board__" },
			{ kind: "pi.html-widgets.widget", tools: "tools.pi__html_widgets__widget__" },
		] as const;
		const made = await runs<{ board: string; widget: string }>(
			ann,
			`const { board } = await ${board.tools}make({ name: "Map" }); const { widget } = await ${widget.tools}make({ name: "Dice", html: "<p>6</p>" }); return { board, widget };`,
		);
		const ids: string[] = [];
		for (const [thing, kind] of [
			[made.board, board.kind],
			[made.widget, widget.kind],
		] as const) {
			const SPOT = { sector: "core", x: 0, y: 900 + ids.length * 400, w: 340, h: 300 };
			await w.as(({ edit }, ctx) =>
				edit.pin({ thing: thing as never, kind: kind as never, name: kind, ...SPOT }, ctx),
			);
			ids.push(sure((await w.settled("pins")).find((pin) => pin.thing === thing)).id);
		}
		const draw = `${board.tools}draw({ board: "${made.board}", items: [{ kind: "rect", x: 0, y: 0, w: 9, h: 9 }] })`;
		const looks = [
			`${board.tools}read({ board: "${made.board}" })`,
			`${widget.tools}read({ widget: "${made.widget}" })`,
			`${widget.tools}state({ widget: "${made.widget}" })`,
		];
		const changes = [
			draw,
			`${widget.tools}write({ widget: "${made.widget}", html: "<p>1</p>" })`,
			`${widget.tools}change_state({ widget: "${made.widget}", ops: [["s", ["a"], 1]] })`,
		];
		assert.deepEqual(await tries(ann, draw), [null]);
		for (const id of ids) {
			await w.as(({ edit }, ctx) => edit.setScope({ id, scope: "global" }, ctx));
		}
		assert.deepEqual(await tries(ann, ...looks), [null, null, null]);
		for (const why of await tries(ann, ...changes)) {
			assert.match(why ?? "", /a global note/u);
		}
		await w.as(({ edit }, ctx) => edit.setSettings({ agentsEditGlobals: true }, ctx));
		assert.deepEqual(await tries(ann, ...changes), [null, null, null]);
	});

	it("is asked about by its id whatever an agent does to it, and nothing else is", () => {
		const thing = "01a2a8db-44e2-71e9-8ac6-64d6eb815ebb";
		assert.equal(changedBy(`${DOCUMENT}__edit`, { document: thing, edits: [] }), thing);
		assert.equal(changedBy(`${DOCUMENT}__append`, { document: thing }), thing, "a tool Pi adds one day");
		for (const verb of ["rename", "move", "remove"]) {
			assert.equal(changedBy(`pi__things__workspace__${verb}`, { thing }), thing);
		}
		for (const [tool, args] of [
			[`${DOCUMENT}__read`, { document: thing }],
			[`${DOCUMENT}__make`, { name: "New" }],
			["pi__things__workspace__open", { thing }],
			["pi__things__workspace__remove", { workspace: thing }],
			["pasevin__kurowire__grid__change_note", { note: "Style" }],
			["bash", { command: "ls" }],
		] as const) {
			assert.equal(changedBy(tool, args as never), undefined, tool);
		}
	});
});

describe("what goes wrong", () => {
	it("a sector git won't let go of stays, says why, and closes once it can", async () => {
		const sector = await w.as(({ edit }, ctx) => edit.openSector({ name: "Stuck" }, ctx));
		await run(w.folder, "git", "worktree", "lock", sector.workdir);
		await assert.rejects(w.as(({ edit }, ctx) => edit.closeSector({ id: sector.id, discard: true }, ctx)));
		const stuck = named(await w.settled("sectors"), "Stuck");
		assert.equal(stuck.state, "ready");
		assert.match(stuck.problem, /couldn't be closed.*lock/su);
		await run(w.folder, "git", "worktree", "unlock", sector.workdir);
		await w.as(({ edit }, ctx) => edit.closeSector({ id: sector.id, discard: true }, ctx));
		await w.settled("sectors", (all) => all.length === 1);
		assert.ok(!existsSync(sector.workdir));
	});

	it("a project that is under git no more says so for each sector", async () => {
		await rm(join(w.folder, ".git"), { recursive: true });
		const states = await w.as(({ read }, ctx) => read.inspect({}, ctx));
		assert.deepEqual(
			states.map(({ repo, problem }) => [repo, problem]),
			[[false, ""]],
		);
	});

	it("a thing put on the grid twice is there once", async () => {
		await w.as(({ edit }, ctx) => edit.addNote({ name: "Plan", text: "x" }, ctx));
		const [pin] = await w.settled("pins", (all) => all.length === 1);
		const { thing, kind, name, sector } = sure(pin);
		await w.as(({ edit }, ctx) => edit.pin({ thing, kind, name, sector, x: 0, y: 0, w: 300, h: 300 }, ctx));
		assert.equal((await w.settled("pins")).length, 1);
	});

	it("a task given long ago in a long conversation still finds its answer", async () => {
		// Its conversation is longer before the task than what is read at once, and after it too.
		const id = await boss([assign([{ to: "Bob", title: "Long", details: "x" }]), "Asked.", "Good.", ...STEPS]);
		const work = Array.from({ length: 55 }, () => call("bash", { command: "true" }));
		const bob = await w.add("Bob", [...work, "Not this: 41.", ...work, "After all that: 42."]);
		await w.tell(bob, "Warm up");
		await w.heard(bob, /41/u);
		await w.tell(id, "Go");
		await w.heard(id, /Good\./u);
		const told = await w.spoken(id);
		assert.match(told, /After all that: 42/u);
		assert.doesNotMatch(told, /Not this/u);
		const seen = await runs<{ answer: string }>(id, `return grid.check({ agent: "Bob" });`);
		assert.match(seen.answer, /42/u);
	});
});

it("makes a grid of its own and starts a crew it describes: make, begin", async () => {
	const asker = await w.add("Asker", STEPS);
	await w.share({ kind: "agent", session: asker }, "editor");
	const said = await runs<{
		made: { grid: string };
		begun: { agents: { name: string }[]; told: string };
		twice: { refused: string };
		stray: { refused: string };
		again: { refused: string };
	}>(
		asker,
		`const made = await grid.make({ workspace: "${w.home}", name: "Second" });
		const crew = {
			agents: [
				{ name: "Lead", role: "Operator" },
				{ name: "Ada", role: "Builder", cell: "Team" }, { name: "Bea", role: "Tester", cell: "Team" },
				{ name: "Cid", role: "Writer", model: "faux thinking", effort: "low" }, { name: "Dov", role: "Reviewer" }, { name: "Eve", role: "Poet", brief: "Rhyme." },
			],
			cells: [{ name: "Team", goal: "Build it" }],
			notes: [{ name: "Brief", text: "# Brief" }],
		};
		const twice = await grid.begin({ grid: made.grid, crew: { ...crew, agents: [...crew.agents, { name: "ada", role: "Builder" }] } }).catch(why);
		const stray = await grid.begin({ grid: made.grid, crew: { ...crew, uplinks: [["Lead", "Zoe"]] } }).catch(why);
		const begun = await grid.begin({ grid: made.grid, crew });
		const again = await grid.begin({ grid: made.grid, protocol: "kurowire:bug" }).catch(why);
		return { made, twice, stray, begun, again };`,
	);
	assert.match(said.twice.refused, /two of the crew are named/iu);
	assert.match(said.stray.refused, /nobody and nothing named Zoe/u);
	assert.match(said.again.refused, /has agents already/u);
	assert.equal(said.begun.agents.length, 6);
	await w.link.root(async (ctx) => {
		const grid = await ctx.get(GridKind.contract, { workspace: w.home, thing: said.made.grid as never });
		const agents = await until(sure(grid.agents), (all) => all.length === 6, within("the crew", ctx));
		const [cell] = await until(sure(grid.cells), (all) => all.length === 1, within("the cell", ctx));
		const links = await until(sure(grid.links), (all) => all.length > 0, within("the uplinks", ctx));
		assert.equal(agents.filter((agent) => agent.cell === sure(cell).id).length, 2);
		assert.equal(sure(agents.find(({ name }) => name === "Eve")).brief, "Rhyme.");
		// Left out, the uplinks go from the operator to everyone, the cell as one.
		const lead = sure(agents.find(({ operator }) => operator)).id as string;
		assert.equal(links.filter(({ a, b }) => a === lead || b === lead).length, 4);
	}, context);
});
