// Checks an upgrade by hand: what the version at a commit stored, read by the one here.
//
//   node --import @earendil-works/pi-roam/v1/testing/register test/upgrade.ts <commit>
import { execFileSync } from "node:child_process";
import { cp, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BACKGROUND_CONTEXT as context, ThingsList, until } from "@earendil-works/pi-roam/v1";
import { TEST_MODEL_PROVIDER, testServer } from "@earendil-works/pi-roam/v1/testing";
import { LibraryKind } from "../contract.ts";
import { pluginCopy } from "./kit.ts";

const [commit = "HEAD"] = process.argv.slice(2);
const dir = await mkdtemp(join(tmpdir(), "kurowire-upgrade-"));
execFileSync("sh", ["-c", `git archive ${commit} -- . ':!site' ':!test' | tar x -C "${dir}"`]);
// That version's own helpers: they hold the grid as it was then.
const helpers = await mkdtemp(join(tmpdir(), "kurowire-helpers-"));
execFileSync("sh", ["-c", `git archive ${commit} -- . ':!site' | tar x -C "${helpers}"`]);
await symlink(join(process.cwd(), "node_modules"), join(helpers, "node_modules"));
const { world } = (await import(join(helpers, "test", "kit.ts"))) as typeof import("./kit.ts");
const old = await testServer({ plugins: [dir, TEST_MODEL_PROVIDER], idleMs: 60_000 }, context);
const w = await world(old);
await w.add("Ann", ["ok"], { x: 0, y: 0 });
await w.as(async ({ read, edit }, ctx) => {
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
console.log(names.includes("Old crew") ? "Old crew is there" : `LOST: ${names.join(", ")}`);
await again.close(context);
await w.close();
process.exit(names.includes("Old crew") ? 0 : 1);
