// What every scene does on the grid: agents put there with their words, lines between them, the view, and what it waits for.
import {
	BACKGROUND_CONTEXT as context,
	type SessionId,
	ThingsList,
	idOf as thingIdOf,
	until,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { SessionControl, SessionDefaultsKind } from "@earendil-works/pi-roam/v1/sessions";
import { callAnswer, callsAnswer, ids, type openPage, testModelProvider } from "@earendil-works/pi-roam/v1/testing";
import { sure } from "../../sure.ts";
import type { GridRef, World } from "../../test/kit.ts";
import { runsOn } from "./cast.ts";
import { type Film, later } from "./film.ts";
import { HELD_VIEW } from "./inpage.ts";

export interface Stage {
	readonly w: World;
	readonly film: Film;
	readonly page: Awaited<ReturnType<typeof openPage>>;
}
/** What happens in a scene. */
export type Act = (stage: Stage) => Promise<void>;

// ---- What agents say and do, as answers of their model

export const sh = (command: string) => callAnswer("bash", { command });
export const assign = (tasks: { to: string; title: string; details: string }[], gather = false) =>
	callAnswer("assign_task", { tasks, gather });
export const report = (text: string, state: "working" | "blocked" | "review" | "done", progress?: number) =>
	callAnswer("report_status", { text, state, ...(progress === undefined ? {} : { progress }) });
/** An operator spawns them, each on the model it has in every film. */
export const spawns = (...crew: { name: string; role: string }[]) =>
	callsAnswer(crew.map(({ name, role }) => ({ tool: "spawn_agent", args: { name, role, model: runsOn(name) } })));

// ---- Who and what is on the grid

export type Rule = Parameters<GridRef["edit"]["putDaemon"]>[0]["rule"];
export type Placed = Partial<Parameters<GridRef["edit"]["addAgent"]>[0]> & { readonly w?: number; readonly h?: number };
/** How large a card is in most films. */
export const CARD = { w: 370, h: 340 };

export const edits = <T>(
	{ w }: Stage,
	run: (edit: GridRef["edit"], ctx: Parameters<Parameters<World["as"]>[0]>[1]) => Promise<T>,
) => w.as(({ edit }, ctx) => run(edit, ctx));

/** Puts agent `name` on the grid with its words and its place. */
export async function put(
	{ w }: Stage,
	name: string,
	script: readonly string[],
	{ w: wide, h: high, ...more }: Placed,
) {
	const id = await w.add(name, script, more);
	if (wide !== undefined || high !== undefined) {
		await w.as(({ edit }, ctx) =>
			edit.place({ boxes: [{ id, x: more.x ?? 0, y: more.y ?? 0, w: wide ?? 420, h: high ?? 520 }] }, ctx),
		);
	}
	return id;
}
export const uplink = ({ w }: Stage, ...pairs: (readonly [string, string])[]) =>
	w.as(async ({ edit }, ctx) => {
		for (const [a, b] of pairs) {
			await edit.link({ a, b }, ctx);
		}
	});
export const idOf = async (w: World, name: string) => (await w.agent(name)).id;

/** What a new agent of the project runs on, and says: an operator started from the empty grid. */
export async function newOnesSay({ w }: Stage, words: readonly string[]): Promise<void> {
	const provider = await testModelProvider(
		w.t,
		{ workspace: w.home, by: w.owner, script: words, name: "Demo" },
		context,
	);
	await w.asServer(async (root) => {
		const listed = await root.get(ThingsList, { workspace: w.home, kind: SessionDefaultsKind.name, from: "" });
		const { rows } = await until(listed.list, (list) => list.rows.some((each) => each.from === null), root);
		const row = rows.find((each) => each.from === null);
		const defaults = await root.get(SessionDefaultsKind.contract, {
			workspace: w.home,
			thing: sure(thingIdOf(SessionDefaultsKind, sure(row))),
		});
		await sure(withTicks(defaults, "edit")).setFields(
			{ model: { provider, model: ids.model(runsOn("Nova")), thinking: "off" } },
			root,
		);
	});
}
/** Gives agents their words as soon as their operator has spawned them. */
export async function learns({ w }: Stage, words: Record<string, readonly string[]>): Promise<void> {
	for (const [name, script] of Object.entries(words)) {
		while (true) {
			const made = (await w.agents()).find((each) => each.name === name);
			if (made !== undefined) {
				await w.scripted(made.id, script);
				break;
			}
			await later(40);
		}
	}
}

/** Says `text` to agent `id` as the person. */
export const prompt = (w: World, id: SessionId, text: string) =>
	w.asServer(async (root) => {
		await (await root.get(SessionControl, { session: id })).send(
			{ text, author: { kind: "person", person: w.owner.person, name: "You" }, requestId: `film-${Math.random()}` },
			root,
		);
	});

// ---- What a scene waits for

export const card = (name: string) => `[data-kurowire-name="${name}"]`;
export const composer = (name: string) => `${card(name)} [data-composer-field] [contenteditable]`;
export const item = (words: string) =>
	`[...document.querySelectorAll('[role="menuitem"]')].find((each) => each.textContent.startsWith(${JSON.stringify(words)}))`;
export const many = (selector: string) => `document.querySelectorAll(${JSON.stringify(selector)}).length`;
export const see = ({ page }: Stage, expression: string) => page.browser.wait(expression);

/** Until agent `id` has said `words`. */
export async function says(id: SessionId, words: string, w: World): Promise<void> {
	for (let tries = 0; tries < 400; tries++) {
		if ((await w.said(id)).some(({ text }) => text.includes(words))) {
			return;
		}
		await later(80);
	}
	throw new Error(`never said ${words}`);
}

/** Wakes every agent: a session that sleeps takes a moment to take its first task. */
export async function awake({ w }: Stage): Promise<void> {
	for (const { id } of await w.agents()) {
		await w.said(id);
	}
	await later(2500);
}
/** Once somebody works: until then nothing moves. */
export const working = (stage: Stage) => see(stage, `${many("[data-kurowire-working]")} > 0`);

/** Once a command runs on the cards of all of `names`: their sessions are awake by then. */
export const running = (stage: Stage, ...names: string[]) =>
	see(
		stage,
		`${JSON.stringify(names)}.every((name) => /running|ran a|used/i.test(document.querySelector('[data-kurowire-name="' + name + '"] [data-kurowire-scrolls]')?.textContent ?? ""))`,
	);
/** Until so many conversations are there: a card that still opens is no picture to end on. */
export const opened = (stage: Stage, cards: number) =>
	stage.film.skipping(() =>
		see(
			stage,
			`[...document.querySelectorAll("[data-kurowire-card]")].filter((card) => card.textContent.includes("Message Pi") || card.querySelector("[contenteditable], textarea")).length >= ${cards}`,
		),
	);

// ---- The keys and the view

export async function key({ page }: Stage, name: string, code: string, modifiers = 0, keyCode = 0): Promise<void> {
	await page.browser.evaluate(`document.querySelector("[data-kurowire-stage]").focus()`);
	const press = { key: name, code, modifiers, windowsVirtualKeyCode: keyCode };
	await page.browser.call("Input.dispatchKeyEvent", {
		type: "keyDown",
		...press,
		...(name.length === 1 && modifiers === 0 ? { text: name } : {}),
	});
	await page.browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...press });
}

/** Shows the grid from `x`, `y` at `zoom`, as if it had been left there. */
export async function look(
	stage: Stage,
	x: number,
	y: number,
	zoom: number,
	sector = "core",
	// From afar the cards have no field to write in, and a cell has none at all.
	shown = `[data-kurowire-card]${zoom < 0.5 ? "" : " [data-composer-field]"}`,
): Promise<void> {
	const { page, w, film } = stage;
	const [camera, last] = [`pasevin.kurowire.camera.${w.grid}.${sector}`, `pasevin.kurowire.sector.${w.grid}`];
	await later(500);
	await page.browser.evaluate(
		`localStorage.setItem(${JSON.stringify(camera)}, ${JSON.stringify(JSON.stringify({ x, y, zoom }))}); localStorage.setItem(${JSON.stringify(last)}, ${JSON.stringify(sector)})`,
	);
	await page.browser.reload();
	await see(stage, `document.querySelector(${JSON.stringify(shown)}) !== null`);
	await film.cursor();
	await later(1400);
}
/** Holds the grid's view: from then on `studioView` in the page puts it exactly where a picture wants it (inpage.ts). */
export const holdsView = ({ page }: Stage) => page.browser.evaluate(HELD_VIEW);
export const rail = ({ page }: Stage, folded: boolean) =>
	page.browser.evaluate(`localStorage.setItem("pasevin.kurowire.rail", ${folded ? '"folded"' : '""'})`);
