// Checks an upgrade by hand: a grid at work under the version at a commit, taken over by the one here. Before 0.11 the
// plugin had another name, so its grids come over to new ones (`former.ts`).
//
//   node --import @earendil-works/pi-roam/v1/testing/register test/upgrade.ts <commit>
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdtemp, readFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as nap } from "node:timers/promises";
import {
	BACKGROUND_CONTEXT as context,
	type FolderPath,
	ThingsList,
	until,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { MessagesKind } from "@earendil-works/pi-roam/v1/agent-to-agent";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeThing, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { TEST_MODEL_PROVIDER, type TestServer, testServer, within as waited } from "@earendil-works/pi-roam/v1/testing";
import { GridKind, LibraryKind, Roles } from "../contract.ts";
import { dismissedBy } from "../dismissed.ts";
import { Ends } from "../ends/contract.ts";
import { PROTOCOLS } from "../library.ts";
import { Asking } from "../questions/asking-contract.ts";
import { firstOf, named as meant } from "../roles/here.ts";
import type { Root } from "../root.ts";
import { sure } from "../sure.ts";
import { assign, call, type GridRef, gridAs, pluginCopy, talksOn, type World } from "./kit.ts";
import { named } from "./lists.ts";

const [commit = "HEAD"] = process.argv.slice(2);
/** What is waited for. Nothing ends Pi's waits outside a test, so this does, and says which one it was. */
let awaited = "the version before";
const PATIENCE = 180_000;
/** How often a card's last words are looked for. */
const LOOKS = 30;
const giveUp = () => {
	console.error(`gave up after ${PATIENCE / 1000} seconds, waiting for ${awaited}`);
	process.exit(1);
};
setTimeout(giveUp, PATIENCE).unref();
const within: typeof waited = (what, ctx) => {
	awaited = what;
	return waited(what, ctx);
};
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

const { GridKind: GridThen, LibraryKind: LibraryThen } = (await import(join(helpers, "contract.ts"))) as {
	GridKind: typeof GridKind;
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
/** Whether agents could ask a person then: Cid does, and is answered under this version. */
const isAsking = existsSync(join(helpers, "questions/store.ts"));
const asks = call("ask_person", { about: "Old question", questions: [{ question: "Which colour?" }] });
const cid = await w.add("Cid", isAsking ? [asks, "Asked.", "Noted."] : ["ok"], { x: 0, y: 900 });
await w.as(async ({ edit }, ctx) => {
	await edit.link({ a: ann, b: bob }, ctx);
	await edit.makeCell({ name: "Old cell", members: [cid] }, ctx);
	const { id: note } = await edit.addNote({ name: "Old note", text: "Kept." }, ctx);
	await edit.link({ a: note, b: ann }, ctx);
	await edit.putDaemon({ name: "Old daemon", prompt: "Look.", to: ann, rule: { kind: "every", minutes: 600 } }, ctx);
	await edit.saveProtocol({ name: "Old crew", description: "", ids: [ann, bob, cid, note] }, ctx);
});
// And one whose sector was closed: its session is in Pi's Archive, and nothing says that it was on a grid.
const gone = await w.as(({ edit }, ctx) => edit.openSector({ name: "Gone" }, ctx));
const dan = await w.add("Dan", ["ok"], { sector: gone.id });
await w.as(({ edit }, ctx) => edit.closeSector({ id: gone.id, discard: true }, ctx));
// And roles of the person's own: before 0.16 one saved over Kurowire's own was another one of its name each time.
const own = [
	{ id: "role-old", name: "Old role", brief: "As it was.", operator: false },
	{ id: "role-one", name: "Builder", brief: "First.", operator: false },
	{ id: "role-two", name: "Builder", brief: "Second.", operator: false },
];
let isRolesThen = false;
await old.host.root(async (root) => {
	const [row] = await listed(LibraryThen.name, w.pi, 1, root);
	const library = await root.get(LibraryThen.contract, { workspace: w.pi, thing: sure(row).thing as never });
	const edit = withTicks(library, "edit") as unknown as { putRole: (role: object, ctx: Root) => Promise<unknown> };
	for (const role of edit.putRole === undefined ? [] : own) {
		await edit.putRole(role, root);
	}
	isRolesThen = edit.putRole === undefined;
}, context);
/** The name one of Kurowire's own protocols was given, in versions that let a person change those (0.15). */
const changed = existsSync(join(helpers, "default-store.ts")) ? "Moth hunt" : undefined;
if (changed !== undefined) {
	const { PROTOCOLS: then } = (await import(join(helpers, "library.ts"))) as typeof import("../library.ts");
	await old.host.root(async (root) => {
		const [row] = await listed(LibraryThen.name, w.pi, 1, root);
		const library = await root.get(LibraryThen.contract, { workspace: w.pi, thing: sure(row).thing as never });
		await sure(withTicks(library, "edit")).putProtocol({ ...named(then, "Bug hunt"), name: changed }, root);
	}, context);
}
// Since 0.16 they are kept in a place of their own.
if (isRolesThen) {
	const { RoleStore } = (await import(join(helpers, "role-store.ts"))) as typeof import("../role-store.ts");
	await old.host.root(async (root) => {
		const [row] = await listed(LibraryThen.name, w.pi, 1, root);
		await (await root.get(RoleStore, {})).bring({ library: sure(row).thing, roles: own }, root);
	}, context);
}
// And a grid in a session, where nobody could ever be on it: made before 0.15, which makes none there (`false`).
const solo = await old.host.root(async (root) => {
	const things = await root.get(Things, {});
	const by = { kind: "person", person: w.owner.person } as const;
	const { workspace } = await makeWorkspace(
		things,
		SessionWorkspace,
		{ workspace: w.pi, name: "Solo", input: {}, by },
		root,
	);
	const isMade = await makeThing(things, GridThen, { workspace, name: "Inside", input: {}, by }, root).then(
		() => true,
		() => false,
	);
	return isMade && workspace;
}, context);
// And a project in Pi's Archive, whose grid can't be brought over until it is back.
const [away, eve] = await old.host
	.root(async (root) => {
		const things = await root.get(Things, {});
		const by = { kind: "person", person: w.owner.person } as const;
		const input = { folder: plugin as FolderPath };
		const { workspace } = await makeWorkspace(things, Project, { workspace: w.pi, name: "Away", input, by }, root);
		const { thing } = await makeThing(things, GridThen, { workspace, name: "Put away", input: {}, by }, root);
		return [workspace, thing] as const;
	}, context)
	.then(async ([workspace, thing]) => {
		const person = await old.client(w.owner, context);
		const { id } = await person.root(async (root) => {
			const grid = await root.get(GridThen.contract, { workspace, thing: thing as never });
			return sure(withTicks(grid, "edit")).addAgent({ name: "Eve" }, root);
		}, context);
		return [workspace, id] as const;
	});
/** Puts that project in the archive of server `on`, or brings it back. */
const putAway = (on: TestServer, archived: boolean) =>
	on.host.root(async (root) => {
		const place = sure(withTicks(await root.get(Workspace, { workspace: w.pi }), "move"));
		await place.archiveWorkspace({ workspace: away, archived }, root);
	}, context);
await putAway(old, true);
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
if (isAsking) {
	await before.tell(cid, "Ask");
	await before.heard(cid, /Asked\./u);
}

// What Bob said of his work, with the steps he counted, since those are. The first versions had no such file.
const shapes = join(helpers, "shapes.ts");
const counts = existsSync(shapes) && (await readFile(shapes, "utf8")).includes("export const Count =");
/** Has Bob say how his work stands, as its own session does. */
const says = (on: TestServer, kind: typeof GridKind, thing: unknown, said: object) =>
	on.host.root(
		async (root) => {
			const grid = await root.get(kind.contract, { workspace: bob, thing: thing as never });
			await sure(withTicks(grid, "use")).report(said as never, root);
		},
		context,
		{ principal: { kind: "worker", session: bob } },
	);
await says(old, GridThen, w.grid, { text: "Half of it", state: "working", ...(counts ? { done: 1, of: 2 } : {}) });

// The update: this version stands where that one stood. It is loaded into the Pi that runs, as an update is, and Pi
// starts again.
const now = await pluginCopy();
const is = await nameOf(now);
await rm(plugin, { recursive: true });
await cp(now, plugin, { recursive: true });
await until(old.plugins, ({ dirty }) => dirty.length > 0, within("Pi to see it", context));
const { record } = await old.apply(context);
const hosts = record.steps.flatMap((step) => step.hosts);
const failed = [
	...hosts.flatMap((host) => (host.kind === "reloaded" ? host.failed.flatMap(({ lines }) => lines) : [])),
	...hosts.flatMap((host) => (host.kind === "failed" ? host.lines : [])),
];
assert.deepEqual([failed, record.stopped], [[], null], "it doesn't load into a Pi that runs");
let server = await old.restart(context);

/** The things of a kind in a workspace, once there are `many`. */
async function listed(kind: string, workspace: WorkspaceId, many: number, root: Root) {
	const things = await root.get(ThingsList, { workspace, kind: kind as never, from: "here" });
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
// The one in the session opens, there or, with a new id, beside that session; and it can be deleted.
await server.host.root(async (root) => {
	if (solo === false) {
		return;
	}
	const place = was === is ? solo : w.pi;
	const [inside] = await listed(GridKind.name, place, 1, root);
	const { thing, name } = sure(inside);
	assert.equal(name, "Inside");
	const { read } = await gridAs(root, place, thing as never);
	await until(read.sectors, (all) => all.length === 1, within("its sector", root));
	await (await root.get(Things, {})).remove({ thing }, root);
	await listed(GridKind.name, place, 0, root);
}, context);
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
	// Nobody had a plan. What was reported and counted is there as it was.
	assert.ok(agents.every(({ plan }) => plan === undefined));
	const [core] = read.sectors.value;
	assert.equal(core?.report?.text, "Half of it");
	assert.deepEqual([core?.count?.done, core?.count?.of], counts ? [1, 2] : [undefined, undefined]);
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
// And from now on one can have a plan.
await says(server, GridKind, sure(moved).thing, { steps: ["One", "Two"], done: 1 });
await as(async ({ read }, ctx) => {
	const agents = await until(read.agents, (all) => all.some(({ plan }) => plan !== undefined), within("a plan", ctx));
	assert.deepEqual(named(agents, "Bob").plan?.steps, ["One", "Two"]);
});
// Its daemon goes on as it did, and looks at nothing first.
await as(async ({ read }, ctx) => {
	const [daemon] = await until(read.daemons, (all) => all.length === 1, within("the daemon", ctx));
	const { name, prompt, to, on, outcome, look } = sure(daemon);
	assert.deepEqual([name, prompt, to, on, outcome, look], ["Old daemon", "Look.", ann, true, "none", undefined]);
});
// The other tables are read too: Pi says that one can't be only as it is asked for.
assert.deepEqual(await server.host.root((root) => dismissedBy(ann, sure(moved).thing as never, root), context), []);
// What Ann said last is there as that version kept it (since 0.18); before that nobody kept it, and it is read from her session.
const isKept = existsSync(join(helpers, "ends/store.ts"));
await (await server.client(w.owner, context)).root(async (ctx) => {
	const ends = await ctx.get(Ends, { session: ann });
	// Right after its start Pi may say of her still that she works: then nothing is read, and a card looks again. So does this.
	if (!isKept) {
		for (let looks = 0; looks < LOOKS && (await until(ends.end, () => true, ctx)) === null; looks++) {
			await ends.read({}, ctx);
			await nap(500);
		}
	}
	const end = await until(ends.end, (one) => isKept || one !== null, within("what Ann said last", ctx));
	assert.match(JSON.stringify(sure(end).rows), /Asked again/u);
}, context);
// The task that was under way ends as if nothing had happened, and its answer goes to who asked.
await talksOn(server, w.owner).heard(ann, /Did the second.*Second is back/su);

// What was asked is open still, and its answer comes to who asked.
if (isAsking) {
	const [asked] = await as(({ read }, ctx) =>
		until(read.questions, (all) => all.length === 1, within("the question", ctx)),
	);
	await (await server.client(w.owner, context)).root(async (ctx) => {
		const reply = { each: [{ picks: [], words: "Blue" }], all: "" };
		await (await ctx.get(Asking, { session: cid })).answer({ id: sure(asked).id, reply }, ctx);
	}, context);
	await talksOn(server, w.owner).heard(cid, /“Blue”.*Noted/su);
}

// Brought back and used again, Dan can write to other sessions.
await server.host.root(async (root) => {
	const place = sure(withTicks(await root.get(Workspace, { workspace: w.home }), "move"));
	await place.archiveWorkspace({ workspace: dan as string as WorkspaceId, archived: false }, root);
}, context);
await talksOn(server, w.owner).tell(dan, "Hello");
await server.host.root((root) => listed(MessagesKind.name, dan as string as WorkspaceId, 0, root), context);

// The roles saved then are there as they were, for every project, and of two of one name the one saved last counts.
await (await server.client(w.owner, context)).root(async (ctx) => {
	const { here } = await ctx.get(Roles, { place: w.home });
	const isOld = ({ at }: { readonly at: string }) => at === "global";
	const { roles } = await until(sure(here), (all) => all.roles.filter(isOld).length === 3, within("the roles", ctx));
	const said = ({ name, brief, may, by }: (typeof roles)[number]) => [name, brief, may, by];
	assert.deepEqual(roles.filter(isOld).map(said), [
		["Builder", "Second.", true, null],
		["Builder", "First.", true, null],
		["Old role", "As it was.", true, null],
	]);
	assert.equal(sure(meant("Builder", roles)).brief, "Second.");
}, context);
// The crew is put on again: all of it, where there is room.
const crew = await server.host.root(async (root) => {
	const [row] = await listed(LibraryKind.name, w.pi, 1, root);
	const library = await root.get(LibraryKind.contract, { workspace: w.pi, thing: sure(row).thing as never });
	const isThere = (those: readonly { name: string }[]) => those.some(({ name }) => name === "Old crew");
	const all = await until(sure(library.protocols), isThere, within("the crew", root));
	// One of Kurowire's own that was changed then is as it was changed, all of it.
	const wanted = PROTOCOLS.map((one) =>
		one.name === "Bug hunt" && changed !== undefined ? { ...one, name: changed } : one,
	);
	assert.deepEqual(all.slice(0, PROTOCOLS.length), wanted);
	return named(all, "Old crew").id;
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
	// Each stands by itself, untinted, and can be put on one card now.
	assert.deepEqual([read.groups.value, notes.map(({ tint }) => tint)], [[], [undefined, undefined]]);
	const { back } = await edit.groupNotes({ notes: notes.map(({ id }) => id) }, ctx);
	await until(read.groups, (all) => all.length === 1, within("the group", ctx));
	await edit.regroup(back, ctx);
	await until(read.groups, (all) => all.length === 0, within("the notes apart", ctx));
});

// It comes over once: another start finds it as it was left, and one deleted stays deleted.
server = await server.restart(context);
await as(({ read }, ctx) => until(read.agents, (all) => all.length === 6, within("all six", ctx)));
await (await server.client(w.owner, context)).root(async (ctx) => {
	const { here } = await ctx.get(Roles, { place: w.home });
	const { roles } = await until(sure(here), ({ may }) => may.length > 0, within("the roles again", ctx));
	assert.equal(roles.filter(({ at }) => at === "global").length, 3);
}, context);

// What comes with it is there, changed and deleted, all of it at once: another start leaves it so.
const defaults = async <T>(fn: (roles: Awaited<ReturnType<typeof rolesOf>>, ctx: Root) => Promise<T>) =>
	(await server.client(w.owner, context)).root(async (ctx) => fn(await rolesOf(ctx), ctx), context);
const rolesOf = (ctx: Root) => ctx.get(Roles, { place: w.home });
await defaults(async (roles, ctx) => {
	const { roles: all, protocols } = await until(sure(roles.here), ({ may }) => may.length > 0, ctx);
	// Those nobody changed.
	assert.equal(protocols.length, PROTOCOLS.length - (changed === undefined ? 0 : 1));
	const lead = sure(all.find(({ id }) => id === "kurowire:lead"));
	await roles.saveRole({ id: lead.id, to: "kurowire", role: { name: "Boss", brief: "Ours.", operator: true } }, ctx);
	await roles.removeRole({ id: "kurowire:tester" }, ctx);
	await roles.saveRole({ role: { name: "First", brief: "", operator: false }, to: "project", first: true }, ctx);
});
/** The defaults there are, by name. */
const left = () =>
	defaults(async (roles, ctx) => {
		const { roles: all } = await until(sure(roles.here), ({ may }) => may.length > 0, ctx);
		return all.filter((each) => each.at === "kurowire" && !each.gone).map(({ name }) => name);
	});
server = await server.restart(context);
const kept = await left();
await defaults((roles, ctx) =>
	until(sure(roles.here), ({ roles: all }) => firstOf(all)?.name === "First", within("the mark", ctx)),
);
assert.ok(kept.includes("Boss") && kept.includes("Builder") && !kept.includes("Lead") && !kept.includes("Tester"));
await defaults((roles, ctx) => roles.removeDefaults({}, ctx));
server = await server.restart(context);
assert.deepEqual(await left(), []);
await server.host.root(
	async (root) => (await root.get(Things, {})).remove({ thing: sure(moved).thing }, root),
	context,
);
await grids(0);
await putAway(server, false);
server = await server.restart(context);
await nap(1500);
await grids(0);
// The one that was put away comes over once it is back, with who was on it.
await server.host.root(async (root) => {
	const [back] = await listed(GridKind.name, away, 1, root);
	const { read } = await gridAs(root, away, sure(back).thing as never);
	const [agent] = await until(read.agents, (all) => all.length === 1, within("Eve", root));
	assert.deepEqual([sure(agent).id, sure(agent).name], [eve, "Eve"]);
}, context);

console.log(was === is ? "All of it is there" : `All of it came over from ${was}`);
await server.close(context);
await w.close();
process.exit(0);
