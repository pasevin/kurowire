// A Pi of the test's own with Relay on it: a project in a git repository, a canvas, agents on a scripted model.
import { execFile } from "node:child_process";
import { cp, mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	type FolderPath,
	idOf,
	type PiRoamPrincipal,
	type SessionId,
	ThingsList,
	until,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeThing, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentKind } from "@earendil-works/pi-roam/v1/sessions";
import {
	callAnswer,
	ids,
	owner as machineOwner,
	type PagePerson,
	TEST_MODEL_PROVIDER,
	type TestServer,
	testModelProvider,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { type Agent, CanvasKind, type Handoff } from "../contract.ts";
import { saidIn } from "../transcript.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

/** Relay without its node_modules: Pi Roam's own plugins in there would be plugins inside this one. */
export async function pluginCopy(): Promise<string> {
	const to = await mkdtemp(join(tmpdir(), "relay-plugin-"));
	await cp(ROOT, to, { recursive: true, filter: (path) => !/\/(node_modules|\.git|test)$/.test(path) });
	return to;
}

export const run = (cwd: string, ...argv: string[]) =>
	new Promise<string>((done, failed) =>
		execFile(argv[0]!, argv.slice(1), { cwd }, (error, out, err) =>
			error === null ? done(out.trim()) : failed(new Error(`${argv.join(" ")}: ${err}`)),
		),
	);

export type CanvasRef = NonNullable<Awaited<ReturnType<typeof canvasAs>>>;

async function canvasAs(ctx: Ctx<PiRoamPrincipal>, home: WorkspaceId, canvas: CanvasId) {
	const ref = await ctx.get(CanvasKind.contract, { workspace: home, thing: canvas });
	return { read: withTicks(ref, "read")!, edit: withTicks(ref, "edit")! };
}
type CanvasId = NonNullable<ReturnType<typeof idOf<typeof CanvasKind>>>;

export type World = Awaited<ReturnType<typeof world>>;

/** Sets a project and a canvas up on server `t`, for its owner. */
export async function world(t: TestServer) {
	const owner: PagePerson = await machineOwner(t, context);
	const base = await realpath(await mkdtemp(join(tmpdir(), "relay-world-")));
	const folder = join(base, "shop");
	await mkdir(folder);
	await run(folder, "git", "init", "-q", "-b", "main");
	await run(folder, "git", "config", "user.name", "Test");
	await run(folder, "git", "config", "user.email", "test@example.com");
	await writeFile(join(folder, "a.txt"), "one\n");
	await writeFile(join(folder, ".gitignore"), ".env\n");
	await writeFile(join(folder, ".env"), "KEY=1\n");
	await run(folder, "git", "add", "-A");
	await run(folder, "git", "commit", "-qm", "First");
	const by = { kind: "person", person: owner.person } as const;
	const asServer = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => t.host.root(fn, context);
	const { pi, home, canvas } = await asServer(async (ctx) => {
		const things = await ctx.get(Things, {});
		const pi = await things.pi({}, ctx);
		const { workspace } = await makeWorkspace(
			things,
			Project,
			{ workspace: pi, name: "Shop", input: { folder: folder as FolderPath }, by },
			ctx,
		);
		const { thing } = await makeThing(things, CanvasKind, { workspace, name: "Relay", input: {}, by }, ctx);
		return { pi, home: workspace, canvas: thing };
	});
	const link = await t.client(owner, context);
	const as = <T>(fn: (canvas: CanvasRef, ctx: Ctx<PiRoamPrincipal>) => Promise<T>) =>
		link.root(async (ctx) => fn(await canvasAs(ctx, home, canvas), ctx), context);
	const agents = () => as(async ({ read }, ctx) => until(read.agents, () => true, ctx));
	const agent = async (name: string): Promise<Agent> => {
		const found = (await agents()).find((each) => each.name === name);
		if (found === undefined) throw new Error(`no agent ${name}`);
		return found;
	};
	/** Waits until the canvas's handoffs say `done`; what it answered. */
	const handoffs = <T>(done: (all: readonly Handoff[]) => T | undefined | false) =>
		as(async ({ read }, ctx) => {
			await until(read.handoffs, (all) => Boolean(done(all)), within("the handoffs", ctx));
			return done(read.handoffs.value) as T;
		});
	/** Gives agent `id` a model of its own that answers `script`. */
	const scripted = async (id: SessionId, script: readonly string[]) => {
		const provider = await testModelProvider(t, { workspace: home, by: owner, script, name: `Model ${id}` }, context);
		await link.root(async (ctx) => {
			const things = await ctx.get(ThingsList, { workspace: id, kind: AgentKind.name, from: "" });
			const [row] = (await until(things.list, (list) => list.rows.length > 0, within("the agent", ctx))).rows;
			const thing = await ctx.get(AgentKind.contract, { workspace: id, thing: idOf(AgentKind, row!)! });
			const main = (await until(thing.main!, (key) => key !== null, within("its main", ctx)))!;
			const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
			await withTicks(thing, "configure")!.setModel({ conversation: main, model }, ctx);
		}, context);
	};
	const add = async (
		name: string,
		script: readonly string[],
		more: Partial<Parameters<CanvasRef["edit"]["addAgent"]>[0]> = {},
	) => {
		const { id } = await as(({ edit }, ctx) => edit.addAgent({ name, ...more }, ctx));
		await scripted(id, script);
		return id;
	};
	/** What agent `id` was told and said, oldest first. */
	const said = (id: SessionId) => asServer((root) => saidIn(id, "1" as never, () => false, root).catch(() => []));
	const close = () => rm(base, { recursive: true, force: true });
	return {
		t,
		owner,
		pi,
		home,
		canvas,
		folder,
		base,
		as,
		asServer,
		agents,
		agent,
		handoffs,
		add,
		scripted,
		said,
		close,
		link,
	};
}

export async function relayServer(): Promise<{ t: TestServer; close: () => Promise<void> }> {
	const plugin = await pluginCopy();
	const t = await testServer({ plugins: [plugin, TEST_MODEL_PROVIDER], idleMs: 60_000 }, context);
	return {
		t,
		close: async () => {
			await t.close(context);
			await rm(plugin, { recursive: true, force: true });
		},
	};
}

export const handOff = (tasks: { to: string; title: string; task: string }[], gather = false) =>
	callAnswer("hand_off", { tasks, gather });
export const call = callAnswer;
export const script = (code: string) => callAnswer("codemode", { code });
