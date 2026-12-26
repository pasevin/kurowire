// Checks an upgrade by hand: a grid at work under the version at a commit, taken over by the one here. Before 0.11 the
// plugin had another name, so its grids come over to new ones (`former.ts`).
//
//   node --import @earendil-works/pi-roam/v1/testing/register test/upgrade.ts <commit>
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	type PiRoamPrincipal,
	type SessionId,
	ThingsList,
	until,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { TEST_MODEL_PROVIDER, type TestServer, testServer, within } from "@earendil-works/pi-roam/v1/testing";
import { GridKind, LibraryKind } from "../contract.ts";
import { saidIn } from "../transcript.ts";
import { assign, call, pluginCopy } from "./kit.ts";

const [commit = "HEAD"] = process.argv.slice(2);
/** Where the history is: a copy of the repository to run in has none. */
const history = { cwd: process.env.KUROWIRE_REPO ?? process.cwd() };
const dir = await mkdtemp(join(tmpdir(), "kurowire-upgrade-"));
execFileSync("sh", ["-c", `git archive ${commit} -- . ':!site' ':!test' | tar x -C "${dir}"`], history);
const was: string = JSON.parse(await readFile(join(dir, "plugin.json"), "utf8")).name;
// That version's own helpers: they hold the grid as it was then.
const helpers = await mkdtemp(join(tmpdir(), "kurowire-helpers-"));
execFileSync("sh", ["-c", `git archive ${commit} -- . ':!site' | tar x -C "${helpers}"`], history);
await symlink(join(process.cwd(), "node_modules"), join(helpers, "node_modules"));
const { world } = (await import(join(helpers, "test", "kit.ts"))) as typeof import("./kit.ts");

type Root = Ctx<PiRoamPrincipal>;
const old = await testServer({ plugins: [dir, TEST_MODEL_PROVIDER], idleMs: 60_000 }, context);
const w = await world(old);
const prompt = (server: TestServer, session: SessionId, text: string) =>
	server.host.root(
		async (root) =>
			(await root.get(SessionControl, { session })).send(
				{ text, author: { kind: "person", person: w.owner.person, name: "Ghost" }, requestId: text },
				root,
			),
		context,
	);
const said = async (server: TestServer, session: SessionId) =>
	(await server.host.root((root) => saidIn(session, "1" as never, () => false, root), context))
		.map(({ text }) => text)
		.join("\n");
const heard = async (server: TestServer, session: SessionId, words: RegExp) => {
	for (let tries = 0; tries < 300; tries++) {
		if (words.test(await said(server, session).catch(() => ""))) {
			return;
		}
		await new Promise((next) => setTimeout(next, 100));
	}
	throw new Error(`never heard ${words}: ${await said(server, session)}`);
};

// A grid at work: one task done, another under way, a cell, a note, and a crew saved from it.
const ann = await w.add("Ann", [
	assign([{ to: "Bob", title: "First", details: "x" }]),
	"Asked.",
	"First is back.",
	assign([{ to: "Bob", title: "Second", details: "x" }]),
	"Asked again.",
	"Second is back.",
]);
const bob = await w.add("Bob", ["Did the first.", call("bash", { command: "sleep 6" }), "Did the second."]);
const cid = await w.add("Cid", ["ok"], { x: 0, y: 900 });
await w.as(async ({ edit }, ctx) => {
	await edit.link({ a: ann, b: bob }, ctx);
	await edit.makeCell({ name: "Old cell", members: [cid] }, ctx);
	const { id: note } = await edit.addNote({ name: "Old note", text: "Kept." }, ctx);
	await edit.link({ a: note, b: ann }, ctx);
	await edit.saveProtocol({ name: "Old crew", description: "", ids: [ann, bob, cid, note] }, ctx);
});
/** Who sees the note: whoever is linked to it, before a note said so itself (0.12), and as it was since. */
const scope = await w.as(async ({ read }, ctx) => {
	const [note] = await until(read.pins, (all) => all.length === 1, within("the note, then", ctx));
	return (note as { scope?: string }).scope ?? "linked";
});
await prompt(old, ann, "One");
await heard(old, ann, /First is back/);
await prompt(old, ann, "Two");
await heard(old, ann, /Asked again/);

const now = await pluginCopy();
const { name: is }: { name: string } = JSON.parse(await readFile(join(now, "plugin.json"), "utf8"));
await rm(dir, { recursive: true });
await cp(now, dir, { recursive: true });
let server = await old.restart(context);

const listed = async (kind: string, workspace: string, many: number | undefined, root: Root) => {
	const things = await root.get(ThingsList, { workspace: workspace as never, kind: kind as never, from: "" });
	const enough = (rows: readonly unknown[]) => many === undefined || rows.length === many;
	return (await until(things.list, ({ rows }) => enough(rows), within(`${many} of ${kind}`, root))).rows;
};
const grids = (many?: number) => server.host.root((root) => listed(GridKind.name, w.home, many, root), context);
/** The grid as its owner has it, once `done`. */
const grid = async <T>(
	run: (read: NonNullable<ReturnType<typeof readOf>>, edit: NonNullable<ReturnType<typeof editOf>>, ctx: Root) => T,
): Promise<Awaited<T>> => {
	const [row] = await grids(1);
	const person = await server.client(w.owner, context);
	return (await person.root(async (ctx) => {
		const ref = await ctx.get(GridKind.contract, { workspace: w.home, thing: row!.thing as never });
		return run(readOf(ref)!, editOf(ref)!, ctx);
	}, context)) as Awaited<T>;
};
type Ref = Awaited<ReturnType<typeof refAt>>;
const refAt = (ctx: Root) => ctx.get(GridKind.contract, { workspace: w.home, thing: w.grid as never });
const readOf = (ref: Ref) => withTicks(ref, "read");
const editOf = (ref: Ref) => withTicks(ref, "edit");

const [moved] = await grids(1);
assert.equal(moved!.name, "Kurowire", "the grid has another name");
assert.equal(
	moved!.thing === w.grid,
	was === is,
	"a grid has a new id where the plugin has a new name, and only there",
);
if (was !== is) {
	await server.host.root((root) => listed(`${was}.grid`, w.home, 0, root), context);
	// Pi never deletes the one library a kind starts with: it says that nothing is in it.
	const [library] = await server.host.root((root) => listed(`${was}.library`, w.pi, 1, root), context);
	assert.match(library!.name, /before 0\.11 \(empty\)/);
}
await grid(async (read, _edit, ctx) => {
	const agents = await until(read.agents, (all) => all.length === 3, within("the agents", ctx));
	assert.deepEqual(
		agents.map(({ id, name }) => [id, name]),
		[
			[ann, "Ann"],
			[bob, "Bob"],
			[cid, "Cid"],
		],
	);
	const [cell] = await until(read.cells, (all) => all.length === 1, within("the cell", ctx));
	assert.equal(cell!.name, "Old cell");
	assert.equal(agents[2]!.cell, cell!.id);
	assert.equal(read.links.value.length, 2);
	// An update shows it to nobody else.
	const [note] = await until(read.pins, (all) => all.length === 1, within("the note", ctx));
	assert.deepEqual([note!.name, note!.scope], ["Old note", scope]);
	assert.equal(read.sectors.value[0]!.id, "core");
	const tasks = await until(read.tasks, (all) => all.length === 2, within("the tasks", ctx));
	assert.ok(tasks.some(({ title, state }) => title === "First" && state === "done"));
	assert.ok((await until(read.traffic, (all) => all.length > 0, within("the traffic", ctx))).length >= 3);
});
// The task that was under way ends as if nothing had happened, and its answer goes to who asked.
await heard(server, ann, /Did the second.*Second is back/s);

// The crew saved then is put on again: all of it, where there is room.
const names = await server.host.root(async (root) => {
	const [row] = await listed(LibraryKind.name, w.pi, 1, root);
	const library = await root.get(LibraryKind.contract, { workspace: w.pi, thing: row!.thing as never });
	return (
		await until(library.protocols!, (all) => all.some(({ name }) => name === "Old crew"), within("the crew", root))
	).map(({ id, name }) => ({ id, name }));
}, context);
await grid(async (read, edit, ctx) => {
	await edit.applyProtocol({ protocol: names.find(({ name }) => name === "Old crew")!.id }, ctx);
	const agents = await until(read.agents, (all) => all.length === 6, within("the crew put on", ctx));
	assert.ok(agents.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)));
	const notes = await until(read.pins, (all) => all.length === 2, within("the crew's note", ctx));
	assert.deepEqual(
		notes.map(({ name, scope }) => [name, scope]),
		[
			["Old note", scope],
			["Old note", scope],
		],
	);
});

// It comes over once: another start finds it as it was left, and one deleted stays deleted.
server = await server.restart(context);
await grid(async (read, _edit, ctx) => until(read.agents, (all) => all.length === 6, within("all six", ctx)));
await server.host.root(async (root) => (await root.get(Things, {})).remove({ thing: moved!.thing }, root), context);
await grids(0);
server = await server.restart(context);
await new Promise((next) => setTimeout(next, 1500));
await grids(0);

console.log(was === is ? "All of it is there" : `All of it came over from ${was}`);
await server.close(context);
await w.close();
process.exit(0);
