// Checks an upgrade by hand: what the version at a commit stored, read by the one here.
//
//   node --import @earendil-works/pi-roam/v1/testing/register test/upgrade.ts <commit>
import { execFileSync } from "node:child_process";
import { cp, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BACKGROUND_CONTEXT as context, ThingsList, until, withTicks } from "@earendil-works/pi-roam/v1";
import { TEST_MODEL_PROVIDER, testServer } from "@earendil-works/pi-roam/v1/testing";
import { GridKind, LibraryKind } from "../contract.ts";
import { pluginCopy } from "./kit.ts";

const [commit = "HEAD"] = process.argv.slice(2);
/** Where the history is: a copy of the repository to run in has none. */
const history = { cwd: process.env.KUROWIRE_REPO ?? process.cwd() };
const dir = await mkdtemp(join(tmpdir(), "kurowire-upgrade-"));
execFileSync("sh", ["-c", `git archive ${commit} -- . ':!site' ':!test' | tar x -C "${dir}"`], history);
// That version's own helpers: they hold the grid as it was then.
const helpers = await mkdtemp(join(tmpdir(), "kurowire-helpers-"));
execFileSync("sh", ["-c", `git archive ${commit} -- . ':!site' | tar x -C "${helpers}"`], history);
await symlink(join(process.cwd(), "node_modules"), join(helpers, "node_modules"));
const { world } = (await import(join(helpers, "test", "kit.ts"))) as typeof import("./kit.ts");
const old = await testServer({ plugins: [dir, TEST_MODEL_PROVIDER], idleMs: 60_000 }, context);
const w = await world(old);
await w.add("Ann", ["ok"], { x: 0, y: 0 });
await w.as(async ({ read, edit }, ctx) => {
	await edit.makeCell({ name: "Old cell", members: read.agents.value.map(({ id }) => id) }, ctx);
	await edit.saveProtocol({ name: "Old crew", description: "", ids: read.agents.value.map(({ id }) => id) }, ctx);
});
const now = await pluginCopy();
await rm(dir, { recursive: true });
await cp(now, dir, { recursive: true });
const again = await old.restart(context);
const names = await again.host.root(async (ctx) => {
	const listed = await ctx.get(ThingsList, { workspace: w.pi, kind: LibraryKind.name, from: "" });
	const row = (await until(listed.list, (list) => list.rows.length > 0, ctx)).rows.at(-1)!;
	const library = await ctx.get(LibraryKind.contract, { workspace: w.pi, thing: row.thing as never });
	return (await until(library.protocols!, (all) => all.length > 0, ctx)).map(({ name }) => name);
}, context);
const cells = await again.host.root(async (ctx) => {
	const grid = await ctx.get(GridKind.contract, { workspace: w.home, thing: w.grid });
	const agents = await until(grid.agents!, (all) => all.length > 0, ctx);
	return (await until(grid.cells!, () => true, ctx)).filter((cell) => agents.some((agent) => agent.cell === cell.id));
}, context);
// The old crew is put on again, too: all of it, where there is room.
const person = await again.client(w.owner, context);
const crew = await person.root(async (ctx) => {
	const grid = await ctx.get(GridKind.contract, { workspace: w.home, thing: w.grid });
	const listed = await ctx.get(ThingsList, { workspace: w.pi, kind: LibraryKind.name, from: "" });
	const thing = (await until(listed.list, (list) => list.rows.length > 0, ctx)).rows.at(-1)!.thing as never;
	const library = await ctx.get(LibraryKind.contract, { workspace: w.pi, thing });
	const all = await until(library.protocols!, (each) => each.length > 0, ctx);
	await withTicks(grid, "edit")!.applyProtocol({ protocol: all.find(({ name }) => name === "Old crew")!.id }, ctx);
	return (await until(grid.agents!, (agents) => agents.length === 2, ctx)).every(({ x }) => Number.isFinite(x));
}, context);
const kept =
	crew && names.includes("Old crew") && cells.some(({ name, x }) => name === "Old cell" && (x === -24 || x === 0));
console.log(kept ? "Old crew and Old cell are there" : `LOST: ${JSON.stringify({ names, cells })}`);
await again.close(context);
await w.close();
process.exit(kept ? 0 : 1);
