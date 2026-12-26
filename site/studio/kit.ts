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
import type { GridRef, World } from "../../test/kit.ts";
import { type Film, later } from "./film.ts";

export const VIEW = { width: 1344, height: 760, phone: false } as const;
/** Pi's top bar is above the picture, its list beside it folded. */
export const FRAME = { width: 1280, height: 720, top: 40, left: 64 } as const;
/** How many of the screen's points a page's point is (chromium.sh): 1.5 makes a picture 1920 wide. */
export const SCALE = Number(process.env.STUDIO_SCALE ?? 1.5);

export const card = (name: string) => `[data-kurowire-name="${name}"]`;
export const composer = (name: string) => `${card(name)} [data-composer-field] [contenteditable]`;
export const sh = (command: string) => callAnswer("bash", { command });
export const assign = (tasks: { to: string; title: string; details: string }[], gather = false) =>
	callAnswer("assign_task", { tasks, gather });
export const report = (text: string, state: "working" | "blocked" | "review" | "done", progress?: number) =>
	callAnswer("report_status", { text, state, ...(progress === undefined ? {} : { progress }) });

/** The models of the films, by id and name; what they say is written here all the same. */
export const MODELS = {
	"claude-opus-5-6": "Claude Opus 5.6",
	"claude-sonnet-5-6": "Claude Sonnet 5.6",
	"claude-haiku-5-5": "Claude Haiku 5.5",
	"gpt-6.2-sol": "GPT 6.2 Sol",
	"gemini-4-neon": "Gemini 4 Neon",
	"grok-4.7": "Grok 4.7",
	"deepseek-v4.1-flash": "DeepSeek V4.1 Flash",
	"mistral-large-4": "Mistral Large 4",
} as const;
/** Who runs on what, the same in every film: whoever checks another's work does so on another maker's model. */
const CREW: Readonly<Record<keyof typeof MODELS, readonly string[]>> = {
	"claude-opus-5-6": ["Nova", "Rook", "Vera", "Echo"],
	"claude-sonnet-5-6": ["Kaito", "Juno", "Milo", "Ren", "Quill", "Zuri"],
	"claude-haiku-5-5": ["Wren"],
	"gpt-6.2-sol": ["Iris", "Sable", "Noor", "Orin", "Koda"],
	"gemini-4-neon": ["Mika", "Lyra", "Suki", "Cleo", "Haru"],
	"grok-4.7": ["Onyx"],
	"deepseek-v4.1-flash": ["Dex", "Vex", "Jax", "Bram"],
	"mistral-large-4": ["Ash"],
};
/** The model agent `name` runs on. */
export const runsOn = (name: string): string =>
	Object.entries(CREW).find(([, names]) => names.includes(name))?.[0] ?? "claude-sonnet-5-6";

/** The project the agents work on: a small shop whose checks take as long as a scene wants. */
export const PROJECT = {
	name: "Nightmarket",
	runsOn,
	files: {
		"package.json": `${JSON.stringify({ name: "nightmarket", type: "module", scripts: { test: "node test/run.js" } }, null, "\t")}\n`,
		"test/run.js": `// Runs the suites named, "login:2" for two seconds.
const suites = process.argv.slice(2).map((each) => each.split(":"));
let passed = 0;
for (const [name, seconds] of suites) {
	await new Promise((done) => setTimeout(done, Number(seconds ?? 1) * 1000));
	passed += name.length + 5;
}
console.log(\`\${passed} passed, 0 failed\`);
`,
		// What somebody without a project of code looks things up with, for as long as a scene wants.
		query: 'sleep "$2"; echo "$1: found"\n',
		"src/shop.js": "export const cart = [];\n\nexport function add(item) {\n\tcart.push(item);\n}\n",
		"README.md": "# Nightmarket\n\nA shop that opens after dark.\n",
	},
};

export type Rule = Parameters<GridRef["edit"]["putDaemon"]>[0]["rule"];
export interface Stage {
	readonly w: World;
	readonly film: Film;
	readonly page: Awaited<ReturnType<typeof openPage>>;
}
export type Placed = Partial<Parameters<GridRef["edit"]["addAgent"]>[0]> & { readonly w?: number; readonly h?: number };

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
export const says = (id: SessionId, words: RegExp, w: World) =>
	(async () => {
		for (let tries = 0; tries < 400; tries++) {
			if ((await w.said(id)).some((one) => words.test(one.text))) {
				return;
			}
			await later(80);
		}
		throw new Error(`never said ${words}`);
	})();
export const key = async ({ page }: Stage, name: string, code: string, modifiers = 0, keyCode = 0) => {
	await page.browser.evaluate(`document.querySelector("[data-kurowire-stage]").focus()`);
	const press = { key: name, code, modifiers, windowsVirtualKeyCode: keyCode };
	await page.browser.call("Input.dispatchKeyEvent", {
		type: "keyDown",
		...press,
		...(name.length === 1 && modifiers === 0 ? { text: name } : {}),
	});
	await page.browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...press });
};
export const see = ({ page }: Stage, expression: string) => page.browser.wait(expression);

/** Wakes every agent: a session that sleeps takes a moment to take its first task. */
export const awake = async ({ w }: Stage) => {
	for (const { id } of await w.agents()) {
		await w.said(id);
	}
	await later(2500);
};

/** Once somebody works: until then nothing moves. */
export const working = (stage: Stage) => see(stage, `${many("[data-kurowire-working]")} > 0`);

/** Once a command runs on the cards of all of `names`: their sessions are awake by then. */
export const running = (stage: Stage, ...names: string[]) =>
	see(
		stage,
		`${JSON.stringify(names)}.every((name) => /running|ran a|used/i.test(document.querySelector('[data-kurowire-name="' + name + '"] [data-kurowire-scrolls]')?.textContent ?? ""))`,
	);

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
export interface Camera {
	readonly x: number;
	readonly y: number;
	readonly zoom: number;
}
/**
 * Holds the grid's view, to put it exactly where a picture wants it: the page's own camera, found in what React keeps.
 * What a card says from afar comes when it is told to, not when the view rests; and what was to be read stays there.
 */
export const holdsView = ({ page }: Stage) =>
	page.browser.evaluate(`(() => {
		const stage = document.querySelector("[data-kurowire-stage]");
		const camera = studioKept((one) => typeof one.zoomBy === "function");
		const live = studioKept((one) => typeof one.want === "function" && typeof one.drop === "function");
		const from = { ...camera.value };
		let far = false;
		Object.defineProperty(camera, "far", { get: () => far, set() {} });
		const want = live.want.bind(live);
		live.want = (id, wanted) => { if (wanted) want(id, true); };
		// How finely the ground is lined changes with what is said on it, not at a zoom of its own.
		const unit = 80;
		window.studioView = {
			now: () => from,
			at(view, layer) {
				far = layer === "far";
				camera.set(view);
				const size = (far ? unit : unit / 4) * view.zoom;
				stage.style.backgroundSize = size + "px " + size + "px";
			},
			shown: () => [...document.querySelectorAll('[data-kurowire-card][data-kind="agent"] [data-shows]')].every((one) => one.dataset.shows === "shown"),
		};
	})()`);
export const rail = ({ page }: Stage, folded: boolean) =>
	page.browser.evaluate(`localStorage.setItem("pasevin.kurowire.rail", ${folded ? '"folded"' : '""'})`);
export const many = (selector: string) => `document.querySelectorAll(${JSON.stringify(selector)}).length`;
/** Until so many conversations are there: a card that still opens is no picture to end on. */
export const opened = ({ film, ...stage }: Stage, cards: number) =>
	film.skipping(() =>
		see(
			{ film, ...stage },
			`[...document.querySelectorAll("[data-kurowire-card]")].filter((card) => card.textContent.includes("Message Pi") || card.querySelector("[contenteditable], textarea")).length >= ${cards}`,
		),
	);

export const idOf = async (w: World, name: string) => (await w.agent(name)).id;
export const item = (words: string) =>
	`[...document.querySelectorAll('[role="menuitem"]')].find((each) => each.textContent.startsWith(${JSON.stringify(words)}))`;
export const edits = <T>(
	{ w }: Stage,
	run: (edit: GridRef["edit"], ctx: Parameters<Parameters<World["as"]>[0]>[1]) => Promise<T>,
) => w.as(({ edit }, ctx) => run(edit, ctx));

export const CARD = { w: 370, h: 340 };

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
			thing: thingIdOf(SessionDefaultsKind, row!)!,
		});
		await withTicks(defaults, "edit")!.setFields(
			{ model: { provider, model: ids.model(runsOn("Nova")), thinking: "off" } },
			root,
		);
	});
}
/** An operator spawns them, each on the model it has in every film. */
export const spawns = (...crew: { name: string; role: string }[]) =>
	callsAnswer(crew.map(({ name, role }) => ({ tool: "spawn_agent", args: { name, role, model: runsOn(name) } })));
/** Gives agents their words as soon as their operator has spawned them. */
export const learns = async ({ w }: Stage, words: Record<string, readonly string[]>) => {
	for (const [name, script] of Object.entries(words)) {
		for (;;) {
			const made = (await w.agents()).find((each) => each.name === name);
			if (made !== undefined) {
				await w.scripted(made.id, script);
				break;
			}
			await later(40);
		}
	}
};

/** Says `text` to agent `id` as the person. */
export const prompt = (w: World, id: SessionId, text: string) =>
	w.asServer(async (root) => {
		await (await root.get(SessionControl, { session: id })).send(
			{ text, author: { kind: "person", person: w.owner.person, name: "You" }, requestId: `film-${Math.random()}` },
			root,
		);
	});
