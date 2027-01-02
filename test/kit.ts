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
	type KindName,
	type Party,
	type SessionId,
	ThingsList,
	until,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { type MachineId, ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { makeThing, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, AgentKind, SessionControl, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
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
import { inTurn } from "../lists.ts";
import type { Root } from "../root.ts";
import type { Agent, Task } from "../shapes.ts";
import { edit as change, KurowireStore, TASKS_SHOWN } from "../store.ts";
import { sure } from "../sure.ts";
import { saidIn } from "../transcript.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const NOT_THE_PLUGIN = /\/(?:node_modules|\.git|\.agents|test|site)$/u;

/** What the page logs of an error says what it was: a browser hands on no more than "Object". */
const WHOLE = `
const logged = console.error;
console.error = (...all: unknown[]) =>
	logged(...all.map((one) => typeof one === "object"
		? JSON.stringify(one, (_key, value) => (value instanceof Error ? String(value.stack) : value))
		: one));
`;

/** Kurowire without its node_modules: Pi Roam's own plugins in there would be plugins inside this one. */
export async function pluginCopy(): Promise<string> {
	const to = await mkdtemp(join(tmpdir(), "kurowire-plugin-"));
	await cp(ROOT, to, { recursive: true, filter: (path) => !NOT_THE_PLUGIN.test(path) });
	await appendFile(join(to, "web.tsx"), WHOLE);
	return to;
}

/** A plugin with a second machine on it (`machine/`). */
export async function machineCopy(): Promise<string> {
	const to = await mkdtemp(join(tmpdir(), "kurowire-machine-"));
	await cp(join(ROOT, "test/machine"), to, { recursive: true });
	const about = {
		name: "test.machine",
		version: "1.0.0",
		title: "Second machine",
		description: "Another machine, for tests.",
	};
	await writeFile(join(to, "plugin.json"), JSON.stringify(about));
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
	| "agents"
	| "arranged"
	| "cells"
	| "daemons"
	| "globals"
	| "groups"
	| "links"
	| "ownWords"
	| "pins"
	| "questions"
	| "runs"
	| "sectors"
	| "settings"
	| "tasks"
	| "deletedNotes"
	| "traffic"
	| "past";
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
	/** The first of what stands in the conversation of agent `id`, tools and authors too, as one text. */
	const entriesIn = (id: SessionId) =>
		t.host.root(async (root) => {
			const at = { session: id, conversation: ROOT_CONVERSATION };
			const feed = sure(withTicks(await root.get(AgentConversation, at), "read"));
			return JSON.stringify((await feed.entries({ order: "ascending", limit: 30 }, root)).items);
		}, context);
	return { tell, said, spoken, heard, entriesIn };
}

/** The first thing of `kind` in `workspace` or above it. */
async function thingIn(workspace: WorkspaceId, kind: string, ctx: Root) {
	const things = await ctx.get(ThingsList, { workspace, kind: kind as KindName, from: "" });
	return sure((await until(things.list, (list) => list.rows.length > 0, within(`a ${kind}`, ctx))).rows[0]);
}
/** What session `id` runs on and where. */
export async function sessionThing(id: SessionId, ctx: Root) {
	const thing = sure(idOf(AgentKind, await thingIn(id, AgentKind.name, ctx)));
	return ctx.get(AgentKind.contract, { workspace: id, thing });
}

/** Has agent `id` run on `model`. */
async function runOn(id: SessionId, model: ModelChoice, ctx: Root): Promise<void> {
	const thing = await sessionThing(id, ctx);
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
		base: given,
	}: {
		readonly name?: string;
		readonly files?: Record<string, string>;
		readonly runsOn?: (name: string) => string;
		/** Where its folder goes, for one that is kept; left out, a temporary one. */
		readonly base?: string;
	} = {},
) {
	const owner: PagePerson = await machineOwner(t, context);
	const base = given ?? (await realpath(await mkdtemp(join(tmpdir(), "kurowire-world-"))));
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
	/** The grid's tasks, newest first, each with its words: a page reads those one by one. */
	const tasksNow = () =>
		asServer(async (root) => {
			const { items } = await (await root.get(KurowireStore, {})).tasks.of.page({ grid }, TASKS_SHOWN, root);
			return items.map(({ task }) => task);
		});
	/** Waits until the grid's tasks say `done`; what it answered. */
	const tasks = async <T>(done: (all: readonly Task[]) => T | undefined | false): Promise<T> => {
		for (let tries = 0; tries < 600; tries++) {
			const said = done(await tasksNow());
			if (said) {
				return said;
			}
			await nap(50);
		}
		throw new Error(
			`the tasks stay ${(await tasksNow()).map(({ title, state }) => `${title}: ${state}`).join(", ")}`,
		);
	};

	/** Gives agent `id` a model of its own that says `answers`, `model` one of the provider's, which is in `place`; its provider. */
	const scripted = async (id: SessionId, answers: readonly string[], model?: string, place: WorkspaceId = home) => {
		const which = model ?? runsOn((await agents()).find((each) => each.id === id)?.name ?? "");
		const provider = await testModelProvider(
			t,
			{ workspace: place, by: owner, script: answers, name: "Demo" },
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
	/** The machine whose kind is `kind`. */
	const machine = (kind: string = ThisDevice.name) =>
		asServer(async (ctx) => (await thingIn(pi, kind, ctx)).thing as MachineId);
	/** Where session `id` works. */
	const worksIn = (id: SessionId) =>
		asServer(async (ctx) => until((await sessionThing(id, ctx)).location, (at) => at !== null, ctx));
	/** Has session `id` work somewhere else, as a person does in Pi. */
	const workIn = (id: SessionId, at: { readonly machine: MachineId; readonly folder: string } | null) =>
		link.root(async (ctx) => {
			const thing = await sessionThing(id, ctx);
			const conversation = sure(await until(sure(thing.main), (key) => key !== null, ctx));
			await sure(withTicks(thing, "configure")).moveLocation({ conversation, location: at }, ctx);
		}, context);
	/** Has sector `id` be in `state`, as it is for a while on a slow machine. */
	const setSector = (id: string, state: "preparing" | "ready") =>
		asServer((ctx) =>
			change(
				grid,
				(now) => ({ ...now, sectors: now.sectors.map((each) => (each.id === id ? { ...each, state } : each)) }),
				ctx,
			),
		);
	/** Makes a session that is on no grid; `at`: the folder it works in, left out the project's. */
	const makeSession = (
		name: string,
		workspace: WorkspaceId = home,
		at?: { readonly machine: MachineId; readonly folder: string },
	) =>
		asServer(async (ctx) => {
			const things = await ctx.get(Things, {});
			const input =
				at === undefined
					? {}
					: { location: { kind: "folder", location: { ...at, folder: at.folder as FolderPath } } as const };
			const made = await makeWorkspace(things, SessionWorkspace, { workspace, name, input, by }, ctx);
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
		tasksNow,
		add,
		scripted,
		makeGrid,
		makeSession,
		machine,
		worksIn,
		workIn,
		setSector,
		share,
		close,
		...talksOn(t, owner),
	};
}

/**
 * `more`: other plugins to have there. `provider`: another scripted one than Pi's own (`modelsNamed`). `idleMs`: how long
 * a session's worker that does nothing stays. `changed`: what is another way in the plugin's files, to break it.
 */
export async function kurowireServer({
	more = [],
	provider,
	idleMs = 60_000,
	changed = [],
}: {
	readonly more?: readonly string[];
	readonly provider?: string;
	readonly idleMs?: number;
	readonly changed?: readonly { readonly file: string; readonly from: string; readonly to: string }[];
} = {}): Promise<{ t: TestServer; plugin: string; close: () => Promise<void> }> {
	const plugin = await pluginCopy();
	await inTurn(changed, async ({ file, from, to }) => {
		const text = await readFile(join(plugin, file), "utf8");
		if (!text.includes(from)) {
			throw new Error(`${file} says nothing like: ${from}`);
		}
		await writeFile(join(plugin, file), text.replace(from, to));
	});
	const given =
		provider === undefined
			? { plugins: [plugin, TEST_MODEL_PROVIDER, ...more] }
			: { plugins: [plugin, ...more], shipped: [provider] };
	const t = await testServer({ ...given, idleMs }, context);
	return {
		t,
		plugin,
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
