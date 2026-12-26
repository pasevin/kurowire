// A Pi of the test's own with Kurowire on it: a project in a git repository, a grid, agents on a scripted model.
import { execFile } from "node:child_process";
import { appendFile, cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as nap } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import {
	BACKGROUND_CONTEXT as context,
	type FolderPath,
	idOf,
	type Party,
	type SessionId,
	ThingsList,
	until,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { makeThing, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentKind, SessionControl, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	callAnswer,
	ids,
	owner as machineOwner,
	type OpenedPage,
	type PagePerson,
	ROOT_CONVERSATION,
	TEST_MODEL_PROVIDER,
	type TestServer,
	testModelProvider,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { GridKind } from "../contract.ts";
import type { Root } from "../root.ts";
import type { Agent, Task } from "../shapes.ts";
import { sure } from "../sure.ts";
import { saidIn } from "../transcript.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const NOT_THE_PLUGIN = /\/(?:node_modules|\.git|\.agents|test|site)$/u;

/** Kurowire without its node_modules: Pi Roam's own plugins in there would be plugins inside this one. */
export async function pluginCopy(): Promise<string> {
	const to = await mkdtemp(join(tmpdir(), "kurowire-plugin-"));
	await cp(ROOT, to, { recursive: true, filter: (path) => !NOT_THE_PLUGIN.test(path) });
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
		execFile(sure(argv[0]), argv.slice(1), { cwd }, (error, out, err) =>
			error === null ? done(out.trim()) : failed(new Error(`${argv.join(" ")}: ${err}`)),
		),
	);

/** Makes a project in `folder`: a git repository with a commit in it, and a file that git ignores. */
async function makeRepository(folder: string, files: Readonly<Record<string, string>>): Promise<void> {
	await mkdir(folder);
	await run(folder, "git", "init", "-q", "-b", "main");
	await run(folder, "git", "config", "user.name", "Test");
	await run(folder, "git", "config", "user.email", "test@example.com");
	const all = { "a.txt": "one\n", ".gitignore": ".env\n", ".env": "KEY=1\n", ...files };
	for (const [path, text] of Object.entries(all)) {
		await mkdir(dirname(join(folder, path)), { recursive: true });
		await writeFile(join(folder, path), text);
	}
	await run(folder, "git", "add", "-A");
	await run(folder, "git", "commit", "-qm", "First");
}

/** Makes a project of `folder` on server `t`, for `person`, with a grid in it. */
const makeProject = (t: TestServer, { person }: PagePerson, name: string, folder: string) =>
	t.host.root(async (ctx) => {
		const by = { kind: "person", person } as const;
		const things = await ctx.get(Things, {});
		const pi = await things.pi({}, ctx);
		const input = { folder: folder as FolderPath };
		const { workspace: home } = await makeWorkspace(things, Project, { workspace: pi, name, input, by }, ctx);
		const { thing } = await makeThing(things, GridKind, { workspace: home, name: "Kurowire", input: {}, by }, ctx);
		return { pi, home, grid: thing };
	}, context);

type GridId = NonNullable<ReturnType<typeof idOf<typeof GridKind>>>;
export type GridRef = Awaited<ReturnType<typeof gridAs>>;

export async function gridAs(ctx: Root, home: WorkspaceId, grid: GridId) {
	const ref = await ctx.get(GridKind.contract, { workspace: home, thing: grid });
	return { read: sure(withTicks(ref, "read")), edit: sure(withTicks(ref, "edit")) };
}
/** What of a grid one can wait for. */
export type Part =
	"agents" | "cells" | "daemons" | "globals" | "links" | "pins" | "sectors" | "settings" | "tasks" | "traffic";
type ValueOf<P extends Part> = GridRef["read"][P]["value"];

/** What person `by` says to agents of server `t`, each in its own session, and what is said there. */
export function talksOn(t: TestServer, by: PagePerson) {
	const tell = (id: SessionId, text: string) =>
		t.host.root(async (root) => {
			const session = await root.get(SessionControl, { session: id });
			const author = { kind: "person", person: by.person, name: "Ghost" } as const;
			return session.send({ text, author, requestId: `${Math.random()}` }, root);
		}, context);
	/** What agent `id` was told and said, oldest first. */
	const said = (id: SessionId) =>
		t.host.root((root) => saidIn(id, ROOT_CONVERSATION, () => false, root).catch(() => []), context);
	/** The same as one text. */
	const spoken = async (id: SessionId) => (await said(id)).map(({ text }) => text).join("\n---\n");
	/** Waits until `words` are in it; all of it. */
	const heard = async (id: SessionId, words: RegExp) => {
		for (let tries = 0; tries < 300; tries++) {
			const all = await spoken(id);
			if (words.test(all)) {
				return all;
			}
			await nap(100);
		}
		throw new Error(`never heard ${words}: ${await spoken(id)}`);
	};
	return { tell, said, spoken, heard };
}

/** Has agent `id` run on `model`. */
async function runOn(id: SessionId, model: ModelChoice, ctx: Root): Promise<void> {
	const things = await ctx.get(ThingsList, { workspace: id, kind: AgentKind.name, from: "" });
	const [row] = (await until(things.list, (list) => list.rows.length > 0, within("the agent", ctx))).rows;
	const thing = await ctx.get(AgentKind.contract, { workspace: id, thing: sure(idOf(AgentKind, sure(row))) });
	const conversation = sure(await until(sure(thing.main), (key) => key !== null, within("its main", ctx)));
	await sure(withTicks(thing, "configure")).setModel({ conversation, model }, ctx);
}

export type World = Awaited<ReturnType<typeof world>>;

/**
 * Sets a project and a grid up on server `t`, for its owner. `files`: more files of the project, by their paths;
 * `runsOn`: the model an agent gets, by its name (`modelsNamed`). The `upgrade.ts` of versions to come makes a grid with
 * this one: what it takes from it now has to stay.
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
	await makeRepository(folder, files);
	const { pi, home, grid } = await makeProject(t, owner, project, folder);
	const link = await t.client(owner, context);

	const asServer = <T>(fn: (ctx: Root) => Promise<T>) => t.host.root(fn, context);
	/** Does something on the grid as its owner. */
	const as = <T>(fn: (grid: GridRef, ctx: Root) => Promise<T>) =>
		link.root(async (ctx) => fn(await gridAs(ctx, home, grid), ctx), context);
	/** Waits until `part` of the grid is `done`; what it is then. */
	const settled = <P extends Part>(part: P, done: (value: ValueOf<P>) => boolean = () => true): Promise<ValueOf<P>> =>
		as(({ read }, ctx) => until(read[part] as never, done as never, within(`the ${part}`, ctx)));

	const agents = () => settled("agents");
	const agent = async (name: string): Promise<Agent> => {
		const found = (await agents()).find((each) => each.name === name);
		if (found === undefined) {
			throw new Error(`no agent ${name}`);
		}
		return found;
	};
	/** Waits until the grid's tasks say `done`; what it answered. */
	const tasks = async <T>(done: (all: readonly Task[]) => T | undefined | false) =>
		done(await settled("tasks", (all) => Boolean(done(all)))) as T;

	/** Gives agent `id` a model of its own that says `answers`, `model` one of the provider's; its provider. */
	const scripted = async (id: SessionId, answers: readonly string[], model?: string) => {
		const which = model ?? runsOn((await agents()).find((each) => each.id === id)?.name ?? "");
		const provider = await testModelProvider(
			t,
			{ workspace: home, by: owner, script: answers, name: "Demo" },
			context,
		);
		await link.root((ctx) => runOn(id, { provider, model: ids.model(which), thinking: "off" }, ctx), context);
		return provider;
	};
	const add = async (
		name: string,
		answers: readonly string[],
		more: Partial<Parameters<GridRef["edit"]["addAgent"]>[0]> = {},
		model?: string,
	) => {
		const { id } = await as(({ edit }, ctx) => edit.addAgent({ name, ...more }, ctx));
		await scripted(id, answers, model);
		return id;
	};
	const by = { kind: "person", person: owner.person } as const;
	/** Makes another grid in the project. */
	const makeGrid = (name: string) =>
		asServer(async (ctx) => {
			const things = await ctx.get(Things, {});
			return (await makeThing(things, GridKind, { workspace: home, name, input: {}, by }, ctx)).thing;
		});
	/** Makes a session that is on no grid. */
	const makeSession = (name: string, workspace: WorkspaceId = home) =>
		asServer(async (ctx) => {
			const things = await ctx.get(Things, {});
			const made = await makeWorkspace(things, SessionWorkspace, { workspace, name, input: {}, by }, ctx);
			// A session goes by the id of its workspace.
			return made.workspace as string as SessionId;
		});
	/** Lets a person or an agent do what `role` may in the project. */
	const share = (party: Party, role: "editor" | "viewer") =>
		link.root(async (ctx) => {
			const place = sure(withTicks(await ctx.get(Workspace, { workspace: home }), "share"));
			await place.setRole({ party, role }, ctx);
		}, context);

	const close = () => rm(base, { recursive: true, force: true });
	return {
		t,
		owner,
		pi,
		home,
		grid,
		folder,
		base,
		link,
		as,
		asServer,
		settled,
		agents,
		agent,
		tasks,
		add,
		scripted,
		makeGrid,
		makeSession,
		share,
		close,
		...talksOn(t, owner),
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
