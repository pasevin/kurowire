// A Pi of the test's own with Kurowire on it: a project in a git repository, a grid, agents on a scripted model.
import { execFile } from "node:child_process";
import { appendFile, cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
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
	type OpenedPage,
	type PagePerson,
	TEST_MODEL_PROVIDER,
	type TestServer,
	testModelProvider,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { type Agent, GridKind, type Task } from "../contract.ts";
import { saidIn } from "../transcript.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

/** Kurowire without its node_modules: Pi Roam's own plugins in there would be plugins inside this one. */
export async function pluginCopy(): Promise<string> {
	const to = await mkdtemp(join(tmpdir(), "kurowire-plugin-"));
	await cp(ROOT, to, { recursive: true, filter: (path) => !/\/(node_modules|\.git|\.agents|test|site)$/.test(path) });
	return to;
}
/**
 * The scripted model provider with more models, `{ id: name }`, for what a card says of its agent's model. `named`: what
 * the plain one is called; `pace`: how many tokens a second it speaks, all at once when left out.
 */
export async function modelsNamed(
	models: Readonly<Record<string, string>>,
	{ named = "faux-1", pace }: { readonly named?: string; readonly pace?: number } = {},
): Promise<string> {
	const to = await mkdtemp(join(tmpdir(), "kurowire-model-"));
	await cp(TEST_MODEL_PROVIDER, to, { recursive: true });
	const edit = async (file: string, from: string, into: string) => {
		const text = await readFile(join(to, file), "utf8");
		if (!text.includes(from)) {
			throw new Error(`the test model provider's ${file} changed`);
		}
		await writeFile(join(to, file), text.replace(from, into));
	};
	const all = Object.entries({ "faux-1": named, "faux-thinking": named, ...models });
	await edit(
		"contract.ts",
		'["faux-1", "faux-thinking"].map((id) => ({',
		`${JSON.stringify(all)}.map(([id, name]) => ({`,
	);
	await edit("contract.ts", "\tname: id,", "\tname,");
	if (pace !== undefined) {
		await edit("worker.ts", "provider: FAUX_PROVIDER })", `provider: FAUX_PROVIDER, tokensPerSecond: ${pace} })`);
	}
	return to;
}

/** Where what ran is written down, while the verification skill measures (`verify coverage`). */
const COUNT = process.env.KUROWIRE_COUNT;

/** Closes `page`; while measuring, what ran on it is written down first. */
export async function closePage(page: Pick<OpenedPage, "browser" | "close">): Promise<void> {
	if (COUNT !== undefined) {
		await appendFile(
			join(COUNT, `ran-page-${process.pid}.txt`),
			await page.browser.evaluate<string>(`localStorage.getItem("kurowire-ran") ?? ""`).catch(() => ""),
		);
	}
	await page.close(context);
}

export const run = (cwd: string, ...argv: string[]) =>
	new Promise<string>((done, failed) =>
		execFile(argv[0]!, argv.slice(1), { cwd }, (error, out, err) =>
			error === null ? done(out.trim()) : failed(new Error(`${argv.join(" ")}: ${err}`)),
		),
	);

export type GridRef = NonNullable<Awaited<ReturnType<typeof gridAs>>>;

async function gridAs(ctx: Ctx<PiRoamPrincipal>, home: WorkspaceId, grid: GridId) {
	const ref = await ctx.get(GridKind.contract, { workspace: home, thing: grid });
	return { read: withTicks(ref, "read")!, edit: withTicks(ref, "edit")! };
}
type GridId = NonNullable<ReturnType<typeof idOf<typeof GridKind>>>;

export type World = Awaited<ReturnType<typeof world>>;

/**
 * Sets a project and a grid up on server `t`, for its owner. `files`: more files of the project, by their paths;
 * `runsOn`: the model an agent gets, by its name (`modelsNamed`).
 */
export async function world(
	t: TestServer,
	{
		name: project = "Shop",
		files = {},
		runsOn = () => "faux-1",
	}: {
		readonly name?: string;
		readonly files?: Record<string, string>;
		readonly runsOn?: (name: string) => string;
	} = {},
) {
	const owner: PagePerson = await machineOwner(t, context);
	const base = await realpath(await mkdtemp(join(tmpdir(), "kurowire-world-")));
	const folder = join(base, project.toLowerCase());
	await mkdir(folder);
	await run(folder, "git", "init", "-q", "-b", "main");
	await run(folder, "git", "config", "user.name", "Test");
	await run(folder, "git", "config", "user.email", "test@example.com");
	await writeFile(join(folder, "a.txt"), "one\n");
	await writeFile(join(folder, ".gitignore"), ".env\n");
	await writeFile(join(folder, ".env"), "KEY=1\n");
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(folder, path)), { recursive: true });
		await writeFile(join(folder, path), text);
	}
	await run(folder, "git", "add", "-A");
	await run(folder, "git", "commit", "-qm", "First");
	const by = { kind: "person", person: owner.person } as const;
	const asServer = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => t.host.root(fn, context);
	const { pi, home, grid } = await asServer(async (ctx) => {
		const things = await ctx.get(Things, {});
		const pi = await things.pi({}, ctx);
		const { workspace } = await makeWorkspace(
			things,
			Project,
			{ workspace: pi, name: project, input: { folder: folder as FolderPath }, by },
			ctx,
		);
		const { thing } = await makeThing(things, GridKind, { workspace, name: "Kurowire", input: {}, by }, ctx);
		return { pi, home: workspace, grid: thing };
	});
	const link = await t.client(owner, context);
	const as = <T>(fn: (grid: GridRef, ctx: Ctx<PiRoamPrincipal>) => Promise<T>) =>
		link.root(async (ctx) => fn(await gridAs(ctx, home, grid), ctx), context);
	const agents = () => as(async ({ read }, ctx) => until(read.agents, () => true, ctx));
	const agent = async (name: string): Promise<Agent> => {
		const found = (await agents()).find((each) => each.name === name);
		if (found === undefined) {
			throw new Error(`no agent ${name}`);
		}
		return found;
	};
	/** Waits until the grid's tasks say `done`; what it answered. */
	const tasks = <T>(done: (all: readonly Task[]) => T | undefined | false) =>
		as(async ({ read }, ctx) => {
			await until(read.tasks, (all) => Boolean(done(all)), within("the tasks", ctx));
			return done(read.tasks.value) as T;
		});
	/** Gives agent `id` a model of its own that answers `script`, `named` one of the provider's; its provider. */
	const scripted = async (id: SessionId, script: readonly string[], named?: string) => {
		const which = named ?? runsOn((await agents()).find((each) => each.id === id)?.name ?? "");
		const provider = await testModelProvider(t, { workspace: home, by: owner, script, name: "Demo" }, context);
		await link.root(async (ctx) => {
			const things = await ctx.get(ThingsList, { workspace: id, kind: AgentKind.name, from: "" });
			const [row] = (await until(things.list, (list) => list.rows.length > 0, within("the agent", ctx))).rows;
			const thing = await ctx.get(AgentKind.contract, { workspace: id, thing: idOf(AgentKind, row!)! });
			const main = (await until(thing.main!, (key) => key !== null, within("its main", ctx)))!;
			const model = { provider, model: ids.model(which), thinking: "off" } as const;
			await withTicks(thing, "configure")!.setModel({ conversation: main, model }, ctx);
		}, context);
		return provider;
	};
	const add = async (
		name: string,
		script: readonly string[],
		more: Partial<Parameters<GridRef["edit"]["addAgent"]>[0]> = {},
		model?: string,
	) => {
		const { id } = await as(({ edit }, ctx) => edit.addAgent({ name, ...more }, ctx));
		await scripted(id, script, model);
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
		grid,
		folder,
		base,
		as,
		asServer,
		agents,
		agent,
		tasks,
		add,
		scripted,
		said,
		close,
		link,
	};
}

export async function kurowireServer(): Promise<{ t: TestServer; close: () => Promise<void> }> {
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

export const assign = (tasks: { to: string; title: string; details: string }[], gather = false) =>
	callAnswer("assign_task", { tasks, gather });
export const call = callAnswer;
export const script = (code: string) => callAnswer("codemode", { code });
