// Checks an upgrade by hand: a grid at work under the version at a commit, taken over by the one here. Before 0.11 the
// plugin had another name, so its grids come over to new ones (`former.ts`).
//
//   node --import @earendil-works/pi-roam/v1/testing/register test/upgrade.ts <commit>
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as nap } from "node:timers/promises";
import {
	BACKGROUND_CONTEXT as context,
	ThingsList,
	until,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { TEST_MODEL_PROVIDER, type TestServer, testServer, within } from "@earendil-works/pi-roam/v1/testing";
import { GridKind, LibraryKind } from "../contract.ts";
import type { Root } from "../root.ts";
import { sure } from "../sure.ts";
import { assign, call, type GridRef, gridAs, pluginCopy, talksOn, type World } from "./kit.ts";
import { named } from "./lists.ts";

const [commit = "HEAD"] = process.argv.slice(2);
/** Where the history is: a copy of the repository to run in has none. */
const history = { cwd: process.env.KUROWIRE_REPO ?? process.cwd() };
/** The repository as it was at the commit, but for the folders `without`, in a folder of its own. */
async function unpacked(name: string, ...without: readonly string[]): Promise<string> {
	const to = await mkdtemp(join(tmpdir(), `kurowire-${name}-`));
	const paths = [".", ...without.map((folder) => `':!${folder}'`)].join(" ");
	execFileSync("sh", ["-c", `git archive ${commit} -- ${paths} | tar x -C "${to}"`], history);
	return to;
}
/** What the plugin in `folder` is called. */
const nameOf = async (folder: string) =>
	(JSON.parse(await readFile(join(folder, "plugin.json"), "utf8")) as { name: string }).name;

const plugin = await unpacked("upgrade", "site", "test");
const was = await nameOf(plugin);
// That version's own helpers: they hold the grid as it was then. This much of them there always was.
const helpers = await unpacked("helpers", "site");
await symlink(join(process.cwd(), "node_modules"), join(helpers, "node_modules"));
const { world } = (await import(join(helpers, "test", "kit.ts"))) as {
	world: (t: TestServer) => Promise<Pick<World, "add" | "as" | "close" | "grid" | "home" | "owner" | "pi">>;
};

const { LibraryKind: LibraryThen } = (await import(join(helpers, "contract.ts"))) as {
	LibraryKind: typeof LibraryKind;
};

const old = await testServer({ plugins: [plugin, TEST_MODEL_PROVIDER], idleMs: 60_000 }, context);
const w = await world(old);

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
// And a role of the person's own.
const role = { id: "role-old", name: "Old role", brief: "As it was.", operator: false };
await old.host.root(async (root) => {
	const [row] = await listed(LibraryThen.name, w.pi, 1, root);
	const library = await root.get(LibraryThen.contract, { workspace: w.pi, thing: sure(row).thing as never });
	await sure(withTicks(library, "edit")).putRole(role, root);
}, context);
/** Who sees the note: whoever is linked to it, before a note said so itself (0.12), and as it was since. */
const scope = await w.as(async ({ read }, ctx) => {
	const [note] = await until(read.pins, (all) => all.length === 1, within("the note, then", ctx));
	return (note as { scope?: string }).scope ?? "linked";
});
const before = talksOn(old, w.owner);
await before.tell(ann, "One");
await before.heard(ann, /First is back/u);
await before.tell(ann, "Two");
await before.heard(ann, /Asked again/u);

// The update: this version stands where that one stood, and Pi starts again.
const now = await pluginCopy();
const is = await nameOf(now);
await rm(plugin, { recursive: true });
await cp(now, plugin, { recursive: true });
let server = await old.restart(context);

/** The things of a kind in a workspace, once there are `many`. */
async function listed(kind: string, workspace: WorkspaceId, many: number, root: Root) {
	const things = await root.get(ThingsList, { workspace, kind: kind as never, from: "" });
	const { rows } = await until(things.list, (all) => all.rows.length === many, within(`${many} of ${kind}`, root));
	return rows;
}
const grids = (many: number) => server.host.root((root) => listed(GridKind.name, w.home, many, root), context);
/** Does something on the one grid there is, as its owner. */
async function as<T>(fn: (grid: GridRef, ctx: Root) => Promise<T>): Promise<T> {
	const [row] = await grids(1);
	const person = await server.client(w.owner, context);
	return person.root(async (ctx) => fn(await gridAs(ctx, w.home, sure(row).thing as never), ctx), context);
}
/** Nothing is left under the plugin's former name but its library, which Pi never deletes: it says that it is empty. */
async function isBroughtOver(from: string): Promise<void> {
	await server.host.root((root) => listed(`${from}.grid`, w.home, 0, root), context);
	const [library] = await server.host.root((root) => listed(`${from}.library`, w.pi, 1, root), context);
	assert.match(sure(library).name, /before 0\.11 \(empty\)/u);
}

const [moved] = await grids(1);
assert.equal(sure(moved).name, "Kurowire", "the grid has another name");
assert.equal(
	sure(moved).thing === w.grid,
	was === is,
	"a grid has a new id where the plugin has a new name, and only there",
);
if (was !== is) {
	await isBroughtOver(was);
}
await as(async ({ read }, ctx) => {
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
	assert.equal(sure(cell).name, "Old cell");
	assert.equal(sure(agents[2]).cell, sure(cell).id);
	assert.equal(read.links.value.length, 2);
	// An update shows it to nobody else.
	const [note] = await until(read.pins, (all) => all.length === 1, within("the note", ctx));
	assert.deepEqual([sure(note).name, sure(note).scope], ["Old note", scope]);
	assert.equal(sure(read.sectors.value[0]).id, "core");
	const tasks = await until(read.tasks, (all) => all.length === 2, within("the tasks", ctx));
	assert.ok(tasks.some(({ title, state }) => title === "First" && state === "done"));
	assert.ok((await until(read.traffic, (all) => all.length > 0, within("the traffic", ctx))).length >= 3);
});
// The task that was under way ends as if nothing had happened, and its answer goes to who asked.
await talksOn(server, w.owner).heard(ann, /Did the second.*Second is back/su);

// The role saved then is there as it was. The crew is put on again: all of it, where there is room.
const crew = await server.host.root(async (root) => {
	const [row] = await listed(LibraryKind.name, w.pi, 1, root);
	const library = await root.get(LibraryKind.contract, { workspace: w.pi, thing: sure(row).thing as never });
	const roles = await until(sure(library.roles), (all) => all.some(({ id }) => id === role.id), within("it", root));
	assert.deepEqual(named(roles, role.name), role);
	const isThere = (all: readonly { name: string }[]) => all.some(({ name }) => name === "Old crew");
	return named(await until(sure(library.protocols), isThere, within("the crew", root)), "Old crew").id;
}, context);
await as(async ({ read, edit }, ctx) => {
	await edit.applyProtocol({ protocol: crew }, ctx);
	const agents = await until(read.agents, (all) => all.length === 6, within("the crew put on", ctx));
	assert.ok(agents.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)));
	const notes = await until(read.pins, (all) => all.length === 2, within("the crew's note", ctx));
	assert.deepEqual(
		notes.map((note) => [note.name, note.scope]),
		[
			["Old note", scope],
			["Old note", scope],
		],
	);
});

// It comes over once: another start finds it as it was left, and one deleted stays deleted.
server = await server.restart(context);
await as(({ read }, ctx) => until(read.agents, (all) => all.length === 6, within("all six", ctx)));
await server.host.root(
	async (root) => (await root.get(Things, {})).remove({ thing: sure(moved).thing }, root),
	context,
);
await grids(0);
server = await server.restart(context);
await nap(1500);
await grids(0);

console.log(was === is ? "All of it is there" : `All of it came over from ${was}`);
await server.close(context);
await w.close();
process.exit(0);
