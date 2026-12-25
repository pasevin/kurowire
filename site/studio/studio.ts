// The website's footage: Kurowire itself on a Pi of its own, with agents whose words are written here. Nothing in it is
// drawn by hand: every card, uplink, sector and merge is the app's, on a real git repository.
//
//   node --import @earendil-works/pi-roam/v1/testing/register site/studio/studio.ts [scene…]
//
// Needs CHROMIUM_BIN and ffmpeg. Writes to site/footage.
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
	BACKGROUND_CONTEXT as context,
	type SessionId,
	ThingsList,
	idOf as thingIdOf,
	until,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { SessionDefaultsKind } from "@earendil-works/pi-roam/v1/sessions";
import {
	callAnswer,
	callsAnswer,
	ids,
	openPage,
	owner,
	TEST_MODEL_PROVIDER,
	targetPath,
	testModelProvider,
} from "@earendil-works/pi-roam/v1/testing";
// The camera's own line to the page, beside the driver's.
import { pageSession } from "../../node_modules/@earendil-works/pi-roam/dist/src/api/v1/testing/browser.js";
import { type GridRef, pluginCopy, run, script, type World, world } from "../../test/kit.ts";
import { between, type Layer, outBy, shotsOf } from "../promo/reel.ts";
import { Film, later } from "./film.ts";

const OUT = fileURLToPath(new URL("../footage/", import.meta.url));
const VIEW = { width: 1344, height: 760, phone: false } as const;
/** Pi's top bar is above the picture, its list beside it folded. */
const FRAME = { width: 1280, height: 720, top: 40, left: 64 } as const;
/** How many of the screen's points a page's point is (chromium.sh): 1.5 makes a picture 1920 wide. */
const SCALE = Number(process.env.STUDIO_SCALE ?? 1.5);

const card = (name: string) => `[data-kurowire-name="${name}"]`;
const composer = (name: string) => `${card(name)} [data-composer-field] [contenteditable]`;
const sh = (command: string) => callAnswer("bash", { command });
const assign = (tasks: { to: string; title: string; details: string }[], gather = false) =>
	callAnswer("assign_task", { tasks, gather });
const report = (text: string, state: "working" | "blocked" | "review" | "done", progress?: number) =>
	callAnswer("report_status", { text, state, ...(progress === undefined ? {} : { progress }) });

/** The project the agents work on: a small shop whose checks take as long as a scene wants. */
const PROJECT = {
	name: "Nightmarket",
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
		"src/shop.js": `export const cart = [];\n\nexport function add(item) {\n\tcart.push(item);\n}\n`,
		"README.md": "# Nightmarket\n\nA shop that opens after dark.\n",
	},
};

type Rule = Parameters<GridRef["edit"]["putDaemon"]>[0]["rule"];
type Stage = { readonly w: World; readonly film: Film; readonly page: Awaited<ReturnType<typeof openPage>> };
type Placed = Partial<Parameters<GridRef["edit"]["addAgent"]>[0]> & { readonly w?: number; readonly h?: number };

/** Puts agent `name` on the grid with its words and its place. */
async function put({ w }: Stage, name: string, script: readonly string[], { w: wide, h: high, ...more }: Placed) {
	const id = await w.add(name, script, more);
	if (wide !== undefined || high !== undefined)
		await w.as(({ edit }, ctx) =>
			edit.place({ boxes: [{ id, x: more.x ?? 0, y: more.y ?? 0, w: wide ?? 420, h: high ?? 520 }] }, ctx),
		);
	return id;
}
const uplink = ({ w }: Stage, ...pairs: (readonly [string, string])[]) =>
	w.as(async ({ edit }, ctx) => {
		for (const [a, b] of pairs) await edit.link({ a, b }, ctx);
	});
const says = (id: SessionId, words: RegExp, w: World) =>
	(async () => {
		for (let tries = 0; tries < 400; tries++) {
			if ((await w.said(id)).some((one) => words.test(one.text))) return;
			await later(80);
		}
		throw new Error(`never said ${words}`);
	})();
const key = async ({ page }: Stage, name: string, code: string, modifiers = 0, keyCode = 0) => {
	await page.browser.evaluate(`document.querySelector("[data-kurowire-stage]").focus()`);
	const press = { key: name, code, modifiers, windowsVirtualKeyCode: keyCode };
	await page.browser.call("Input.dispatchKeyEvent", {
		type: "keyDown",
		...press,
		...(name.length === 1 && modifiers === 0 ? { text: name } : {}),
	});
	await page.browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...press });
};
const see = ({ page }: Stage, expression: string) => page.browser.wait(expression);

/** Wakes every agent: a session that sleeps takes a moment to take its first task. */
const awake = async ({ w }: Stage) => {
	for (const { id } of await w.agents()) await w.said(id);
	await later(2_500);
};

/** Once somebody works: until then nothing moves. */
const working = (stage: Stage) => see(stage, `${many("[data-kurowire-working]")} > 0`);

/** Once a command runs on the cards of all of `names`: their sessions are awake by then. */
const running = (stage: Stage, ...names: string[]) =>
	see(
		stage,
		`${JSON.stringify(names)}.every((name) => /running|ran a|used/i.test(document.querySelector('[data-kurowire-name="' + name + '"] [data-kurowire-scrolls]')?.textContent ?? ""))`,
	);

/** Shows the grid from `x`, `y` at `zoom`, as if it had been left there. */
async function look(stage: Stage, x: number, y: number, zoom: number, sector = "core"): Promise<void> {
	const { page, w, film } = stage;
	const [camera, last] = [`pasevin.kurowire.camera.${w.grid}.${sector}`, `pasevin.kurowire.sector.${w.grid}`];
	await later(500);
	await page.browser.evaluate(
		`localStorage.setItem(${JSON.stringify(camera)}, ${JSON.stringify(JSON.stringify({ x, y, zoom }))}); localStorage.setItem(${JSON.stringify(last)}, ${JSON.stringify(sector)})`,
	);
	await page.browser.reload();
	// From afar the cards have no field to write in.
	await see(
		stage,
		`document.querySelector("[data-kurowire-card]${zoom < 0.5 ? "" : " [data-composer-field]"}") !== null`,
	);
	await film.cursor();
	await later(1_400);
}
type Camera = { readonly x: number; readonly y: number; readonly zoom: number };
/**
 * Holds the grid's view, to put it exactly where a picture wants it: the page's own camera, found in what React keeps.
 * What a card says from afar comes when it is told to, not when the view rests; and what was to be read stays there.
 */
const holdsView = ({ page }: Stage) =>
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
const rail = ({ page }: Stage, folded: boolean) =>
	page.browser.evaluate(`localStorage.setItem("pasevin.kurowire.rail", ${folded ? '"folded"' : '""'})`);
const many = (selector: string) => `document.querySelectorAll(${JSON.stringify(selector)}).length`;
/** Until so many conversations are there: a card that still opens is no picture to end on. */
const opened = ({ film, ...stage }: Stage, cards: number) =>
	film.skipping(() =>
		see(
			{ film, ...stage },
			`[...document.querySelectorAll("[data-kurowire-card]")].filter((card) => card.textContent.includes("Message Pi") || card.querySelector("[contenteditable], textarea")).length >= ${cards}`,
		),
	);

const idOf = async (w: World, name: string) => (await w.agent(name)).id;
const item = (words: string) =>
	`[...document.querySelectorAll('[role="menuitem"]')].find((each) => each.textContent.startsWith(${JSON.stringify(words)}))`;
const edits = <T>(
	{ w }: Stage,
	run: (edit: GridRef["edit"], ctx: Parameters<Parameters<World["as"]>[0]>[1]) => Promise<T>,
) => w.as(({ edit }, ctx) => run(edit, ctx));

const CARD = { w: 370, h: 340 };

/** What the login sector is merged with. */
const COMMITS = [
	[
		"src/login/link.js",
		`import { randomBytes, timingSafeEqual } from "node:crypto";

const MINUTES = 10;
const links = new Map();

/** A link for \`email\`, good once, in the browser that asked. */
export function makeLink(email, browser) {
	const token = randomBytes(32).toString("base64url");
	links.set(token, { email, browser, until: Date.now() + MINUTES * 60_000 });
	return \`/login/link/\${token}\`;
}

export function openLink(token, browser) {
	const link = links.get(token);
	if (link === undefined) return { state: "used" };
	if (link.until < Date.now()) return { state: "expired" };
	if (!same(link.browser, browser)) return { state: "elsewhere" };
	links.delete(token);
	return { state: "in", email: link.email };
}

const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
`,
		"Add magic links",
	],
	[
		"src/login/screen.js",
		`export const states = {
	ask: "What is your email?",
	sent: "Check your mail. The link works for ten minutes.",
	expired: "That link has expired. We can send another.",
	used: "That link was used already.",
};
`,
		"Add the sign-in screen",
	],
	[
		"test/login.js",
		`import assert from "node:assert/strict";
import { makeLink, openLink } from "../src/login/link.js";

const token = makeLink("mo@example.com", "browser-a").split("/").at(-1);
assert.equal(openLink(token, "browser-b").state, "elsewhere");
assert.equal(openLink(token, "browser-a").state, "in");
assert.equal(openLink(token, "browser-a").state, "used");
`,
		"Test links that are stolen, used and late",
	],
] as const;

const LOGIN = {
	operator: [
		assign(
			[
				{
					to: "Kaito",
					title: "Magic-link endpoint",
					details: "Add POST /login/link: single-use, expires in 10 minutes. Have Iris check it.",
				},
				{
					to: "Mika",
					title: "Sign-in screen",
					details: "One email field. Cover sent, expired and already used.",
				},
			],
			true,
		),
		"Kaito has the endpoint, Mika has the screen. I'll put both together when they're back.",
		"Passwordless login is ready to merge. Links work once, expire in 10 minutes and only open in the browser that asked. Passwords still work. Reviewed, 24 tests pass.",
	],
	builder: [
		report("Writing the magic-link endpoint", "working", 0.3),
		sh("npm test -- links:1.6"),
		assign([
			{
				to: "Iris",
				title: "Review the endpoint",
				details: "Read src/login/link.js. Look for replay and theft.",
			},
		]),
		"The endpoint is written. Waiting for the review.",
		"POST /login/link is in. Links are now bound to the browser that asked, as the review found.",
	],
	reviewer: [
		sh("git diff --stat && npm test -- replay:3.4"),
		"One finding: a stolen link opens in any browser. Bind it to the one that asked.",
	],
	designer: [sh("npm test -- screen:9"), "The screen has one field and three states: sent, expired, already used."],
};

/** The four of the login story, uplinked. */
async function loginCrew(stage: Stage, words: Partial<Record<keyof typeof LOGIN, string[]>> = {}): Promise<SessionId> {
	const LINES = { ...LOGIN, ...words };
	const operator = await put(stage, "Nova", LINES.operator, {
		...{ role: "Operator", operator: true, x: 0, y: 195 },
		...CARD,
	});
	const builder = await put(stage, "Kaito", LINES.builder, { role: "Builder", x: 570, y: 0, ...CARD });
	const reviewer = await put(stage, "Iris", LINES.reviewer, { role: "Reviewer", x: 1140, y: 0, ...CARD });
	const designer = await put(stage, "Mika", LINES.designer, { role: "Designer", x: 570, y: 390, ...CARD });
	await uplink(stage, [operator, builder], [operator, designer], [builder, reviewer]);
	return operator;
}

/** What a new agent of the project runs on, and says: an operator started from the empty grid. */
async function runsOn({ w }: Stage, words: readonly string[]): Promise<void> {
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
			{ model: { provider, model: ids.model("faux-1"), thinking: "off" } },
			root,
		);
	});
}
const spawns = (...crew: { name: string; role: string }[]) =>
	callsAnswer(crew.map((args) => ({ tool: "spawn_agent", args })));
/** Gives agents their words as soon as their operator has spawned them. */
const learns = async ({ w }: Stage, words: Record<string, readonly string[]>) => {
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

const ANSWERED = new Set(["Kaito", "Iris", "Mika", "Ash", "Juno", "Vera", "Quill", "Wren"]);
/**
 * The ticket shop of the film on one grid, laid out by hand: what belongs together stands together, each decision beside
 * what it is about, and five things are being worked on. `act` is what one sees of it.
 */
const mapped =
	(
		act: (stage: Stage, at: (name: string) => string) => Promise<void>,
		{ lasts = 40, cast = {} }: { lasts?: number; cast?: Record<string, readonly [name: string, role: string]> } = {},
	) =>
	async (stage: Stage) => {
		const { w } = stage;
		const ids = new Map<string, string>();
		const of = (name: string) => ids.get(name)!;
		type Spot = readonly [x: number, y: number, w?: number, h?: number];
		/** Works on something long enough to be filmed at it. */
		const busy = (name: string, seconds: number) =>
			sh(`npm test -- ${name.toLowerCase().replaceAll(" ", "-")}:${seconds}`);
		const one = async (
			name: string,
			role: string,
			[x, y, wide = 380, high = 300]: Spot,
			asked = "",
			...script: string[]
		) => {
			const [called, as] = cast[name] ?? [name, role];
			const id = await put(stage, called, script, { role: as, operator: role === "Lead", x, y, w: wide, h: high });
			ids.set(name, id);
			if (asked !== "") await prompt(w, id, asked);
		};
		const cell = async (
			name: string,
			hue: "green" | "violet" | "amber" | "teal",
			[x, y]: Spot,
			goal: string,
			who: readonly (readonly [string, string])[],
		) => {
			const { id } = await edits(stage, (edit, ctx) =>
				edit.makeCell({ name, hue, goal, members: [], spawner: of("Nova") as SessionId, x, y }, ctx),
			);
			ids.set(name, id);
			for (const [each, role] of who) {
				const [called, as] = cast[each] ?? [each, role];
				await put(stage, called, [busy(name, lasts), "Done."], { role: as, cell: id });
			}
		};
		/** `linked`: seen by who has a line to it alone, not by everyone here. */
		const note = async (name: string, lines: string, [x, y, wide = 380, high = 280]: Spot, linked = false) => {
			const { id } = await edits(stage, (edit, ctx) =>
				edit.addNote({ name, text: `# ${name}\n\n${lines}\n`, scope: linked ? "linked" : "grid" }, ctx),
			);
			await edits(stage, (edit, ctx) => edit.place({ boxes: [{ id, x, y, w: wide, h: high }] }, ctx));
			ids.set(name, id);
		};
		const jobs: { to: string; title: string; details: string }[] = [
			{ to: "Kaito", title: "Seats by keyboard", details: "The seat map has to work without a mouse." },
			{ to: "Orders", title: "Expire old holds", details: "Every minute, all of them." },
			{ to: "Juno", title: "Refunds", details: "One press, the whole order." },
			{ to: "Rehearsal", title: "40,000 buyers", details: "No seat may be sold twice." },
			{ to: "Launch page", title: "Seven languages", details: "Dates and prices, too." },
		];
		await one("Nova", "Lead", [-170, -150, 460, 430], "", assign(jobs), "Five are on it. Opening day is on Tuesday.");
		// What the project knows stands beside who needs it most. The seats: who builds them, and what is known about them.
		await note(
			"Context",
			"- A seat is held for ten minutes\n- A payment may arrive twice\n- The database decides who gets a seat",
			[-1_560, -960, 420, 290],
		);
		await one(
			"Kaito",
			"Builder",
			[-1_020, -890, 420, 340],
			"Build the seat map.",
			"Done. A seat is held for ten minutes, then it is free again.",
			busy("Seats", lasts),
			"Done.",
		);
		await one(
			"Iris",
			"Reviewer",
			[-1_560, -560],
			"Review src/seats.",
			"One finding. A hold never expired. Kaito fixed it.",
		);
		await one(
			"Mika",
			"Designer",
			[-1_060, -420, 380, 290],
			"Draw the seat map for a phone.",
			"Two fingers zoom, one tap takes a seat.",
		);
		await cell("Orders", "green", [-1_600, 20], "Every order is written once.", [
			["Suki", "Data"],
			["Rook", "Builder"],
			["Sable", "Reviewer"],
			["Orin", "Builder"],
		]);
		await note(
			"Tasks",
			"- [x] Seat map\n- [x] Checkout\n- [ ] Refunds\n- [ ] Seven languages",
			[-1_090, 130, 430, 330],
		);
		await one(
			"Ash",
			"Analyst",
			[-1_500, 560, 380, 280],
			"What sells first?",
			"The front rows, and row 14. Nobody knows why row 14.",
		);
		await note("Roadmap", "1. Rehearse with 40,000 buyers\n2. Ship\n3. Watch the first hour", [-190, 480, 460, 320]);
		// Money, and whoever reads what touches it.
		await one(
			"Juno",
			"Builder",
			[720, -930, 420, 340],
			"Take the payments.",
			"A payment that arrives twice is counted once.",
			busy("Refunds", lasts),
			"Done.",
		);
		await one(
			"Vera",
			"Security",
			[1_280, -980, 390, 300],
			"Read whatever touches card data.",
			"No card number is ever stored.",
		);
		await note(
			"Ideas",
			"- Refund the whole order in one press\n- A waitlist for nights that are sold out\n- Tickets as a present",
			[1_330, -560, 390, 280],
			true,
		);
		await one(
			"Quill",
			"Writer",
			[700, -450, 390, 290],
			"Write what a buyer reads.",
			"Nine words for a receipt, and no exclamation mark.",
		);
		await cell("Rehearsal", "amber", [620, 0], "40,000 buyers, no seat sold twice.", [
			["Dex", "Tester"],
			["Haru", "Tester"],
			["Zuri", "Tester"],
			["Bram", "Data"],
			["Echo", "Tester"],
		]);
		await one(
			"Wren",
			"Watch",
			[1_160, -130, 390, 300],
			"Look at the shop every night.",
			"42 nights without a double sale.",
		);
		await cell("Launch page", "violet", [1_100, 330], "Make somebody want to go to a concert.", [
			["Lyra", "Designer"],
			["Onyx", "Writer"],
			["Milo", "Builder"],
		]);
		await uplink(
			stage,
			...(
				[
					["Nova", "Kaito"],
					["Kaito", "Context"],
					["Kaito", "Iris"],
					["Kaito", "Mika"],
					["Nova", "Orders"],
					["Orders", "Tasks"],
					["Orders", "Ash"],
					["Nova", "Roadmap"],
					["Nova", "Juno"],
					["Juno", "Vera"],
					["Vera", "Ideas"],
					["Juno", "Quill"],
					["Nova", "Rehearsal"],
					["Rehearsal", "Wren"],
					["Nova", "Launch page"],
				] as const
			).map(([a, b]) => [of(a), of(b)] as const),
		);
		await awake(stage);
		// What was answered before is no news any more: the grid keeps what one has seen by agent.
		const answered = new Set([...ANSWERED].map((name) => of(name)));
		for (const { id } of await w.agents()) {
			for (let tries = 0; tries < 100 && answered.has(id) && (await w.said(id)).length < 2; tries++) await later(80);
			await stage.page.browser.evaluate(
				`localStorage.setItem("pasevin.kurowire.seen.${id}", "${Date.now() + 5_000}")`,
			);
		}
		await prompt(w, of("Nova") as SessionId, "Get the shop ready for opening day.");
		await see(stage, `${many("svg g[data-flowing]")} >= 5`);
		// Up close on Nova, in the middle of it all: the view goes out around it.
		await look(stage, 60 - 648 / 1.62, 65 - 394 / 1.62, 1.62);
		stage.film.at = { x: 648, y: 394 };
		await opened(stage, 1);
		await later(700);
		await act(stage, of);
	};

const SCENES: Record<string, (stage: Stage) => Promise<void>> = {
	/** An empty grid, a goal; the operator spawns whom it needs, and the work goes round. */
	async build(stage) {
		const { film, w, page } = stage;
		await runsOn(stage, [
			spawns(
				{ name: "Kaito", role: "Builder" },
				{ name: "Mika", role: "Designer" },
				{ name: "Iris", role: "Reviewer" },
			),
			script(
				`await tools.pasevin__kurowire__grid__add_uplink({ a: "Kaito", b: "Iris" }); await tools.bash({ command: "sleep 2.4" });`,
			),
			LOGIN.operator[0]!,
			"I spawned a builder, a designer and a reviewer. Kaito has the endpoint, Mika the screen.",
			LOGIN.operator[2]!,
		]);
		await see(stage, `${many("[data-kurowire-goal]")} === 1`);
		await later(900);
		await film.still("still-goal");
		await film.record("build", async () => {
			await later(500);
			await page.browser.evaluate(`document.querySelector("[data-kurowire-goal]").spellcheck = false`);
			await film.click("[data-kurowire-goal]", 700);
			await film.type("Ship passwordless login. Keep passwords working.");
			await later(300);
			await film.click("[data-kurowire-start-goal]", 550);
			await film.skipping(() => see(stage, `${many("[data-kurowire-card]")} === 1`));
			await film.move({ x: 200, y: 690 }, 900);
			await film.hideCursor();
			const taught = learns(stage, { Kaito: LOGIN.builder, Mika: LOGIN.designer, Iris: LOGIN.reviewer });
			await film.skipping(() => see(stage, `${many("[data-kurowire-card]")} >= 2`));
			await see(stage, `${many("[data-kurowire-card]")} === 4`);
			await taught;
			await later(1_300);
			await film.skipping(() => see(stage, `${many("svg g[data-flowing]")} >= 1`));
			await later(900);
			await see(stage, `${many("svg g[data-flowing]")} >= 3`);
			await later(900);
			await film.still("still-build");
			await says(await idOf(w, "Nova"), /ready to merge/, w);
			await later(1_700);
			// In on what came of it.
			await film.move(await film.middle(`${card("Nova")}`), 700);
			await film.zoom(1.75, 1_500);
			await film.hideCursor();
			await later(1_800);
		});
	},

	/** A crew put together in a talk with its operator, and kept as a protocol. */
	async shape(stage) {
		const { film, w, page } = stage;
		await runsOn(stage, ["Ready when you are."]);
		const nova = await put(
			stage,
			"Nova",
			[
				"Two builders, one for the ledger and one for invoices. A reviewer who reads every diff. A tester on a small model. Shall I spawn them?",
				spawns(
					{ name: "Kaito", role: "Builder" },
					{ name: "Rook", role: "Builder" },
					{ name: "Iris", role: "Reviewer" },
					{ name: "Dex", role: "Tester" },
					{ name: "Vera", role: "Security" },
				),
				"All five are here. Vera reads whatever touches card data before Iris does.",
				script(
					`await tools.pasevin__kurowire__grid__save_protocol({ name: "Billing crew", description: "Ledger, invoices, review, tests and security. For work on payments." });`,
				),
				"Saved as Billing crew. Every grid offers it now.",
			],
			{ role: "Operator", operator: true, x: 0, y: 0 },
		);
		await look(stage, -430, -100, 1);
		const send = async (words: string) => {
			await film.click(composer("Nova"), 600);
			await film.type(words, 26);
			await later(250);
			await page.browser.enter();
		};
		await film.record("shape", async () => {
			await later(300);
			await send("Which crew would you put on the billing rewrite?");
			await film.skipping(() => working(stage));
			await says(nova, /Shall I spawn them/, w);
			await later(2_600);
			await send("Yes. Add someone for security.");
			await film.move({ x: 240, y: 660 }, 500);
			await film.hideCursor();
			await film.skipping(() => see(stage, `${many("[data-kurowire-card]")} >= 2`));
			await see(stage, `${many("[data-kurowire-card]")} === 6`);
			await key(stage, "!", "Digit1", 8, 49);
			await says(nova, /All five are here/, w);
			await later(2_300);
			await film.still("still-shape");
			// Back in on Nova, to write to it again.
			await film.click(`${card("Nova")} strong`, 600);
			await key(stage, "Enter", "Enter", 0, 13);
			await see(stage, `document.querySelector(${JSON.stringify(composer("Nova"))}) !== null`);
			await later(900);
			await send("Save this crew.");
			await film.hideCursor();
			await says(nova, /Every grid offers it now/, w);
			await later(1_500);
			await film.click("[data-kurowire-protocols]", 800);
			await see(stage, `${many("[data-kurowire-protocol]")} === 9`);
			await later(500);
			await film.move(await film.middle('[data-kurowire-protocol="Billing crew"]'), 800);
			await later(2_200);
		});
	},

	/** What a person leaves to the agents, set on the grid; and stepping in all the same. */
	async guardrails(stage) {
		const { film, w, page } = stage;
		const operator = await loginCrew(stage, {
			operator: [
				...LOGIN.operator.slice(0, 2),
				"Passwordless login is done and reviewed, and 24 tests pass. The screen matches checkout, as you told Mika.",
			],
			designer: [
				sh("npm test -- screen:11"),
				"The screen has one field and three states: sent, expired, already used.",
				"It has the spacing and the button of the checkout screen now.",
			],
		});
		await look(stage, -20, -80, 0.78);
		await prompt(w, operator, "Ship passwordless login. Keep passwords working.");
		await see(stage, `${many("[data-kurowire-flow]")} >= 2`);
		await running(stage, "Kaito", "Mika");
		await film.record("guardrails", async () => {
			await later(700);
			await film.click("[data-kurowire-more]", 800);
			await later(350);
			await page.browser.evaluate(`${item("Grid settings")}.setAttribute("data-film", "")`);
			await film.click("[data-film]", 600);
			await see(stage, `${many('[data-kurowire-dialog="settings"]')} === 1`);
			await later(900);
			await film.click('[data-kurowire-limit="agents"] input', 700);
			await film.type("12", 120);
			await later(250);
			await film.click('[data-kurowire-toggle="operators-merge"] [role="switch"]', 650);
			await later(450);
			await film.click('[data-kurowire-toggle="agents-push"] [role="switch"]', 550);
			await later(900);
			await film.still("still-guardrails");
			await page.browser.escape();
			await see(stage, `${many('[data-kurowire-dialog="settings"]')} === 0`);
			await later(500);
			await film.click(composer("Mika"), 900);
			await film.type("Match the checkout screen, please.", 26);
			await later(250);
			await page.browser.enter();
			await film.move({ x: 420, y: 700 }, 800);
			await film.hideCursor();
			await says(operator, /matches checkout/, w);
			await later(2_400);
		});
	},

	/** A person asks once; the crew splits the work, reviews itself and answers with one result. */
	async crew(stage) {
		const { film, w, page } = stage;
		const operator = await loginCrew(stage);
		await look(stage, -20, -80, 0.78);
		await film.record("crew", async () => {
			await later(300);
			await film.click(composer("Nova"), 700);
			await film.type("Ship passwordless login. Keep passwords working.");
			await later(250);
			await page.browser.enter();
			await film.move({ x: 420, y: 700 }, 900);
			await film.hideCursor();
			await film.skipping(() => working(stage));
			await see(stage, `${many("[data-kurowire-flow]")} >= 2`);
			await later(700);
			await film.skipping(() => running(stage, "Kaito", "Mika"));
			await see(stage, `${many("[data-kurowire-flow]")} >= 3 || /ready to merge/.test(document.body.textContent)`);
			await later(900);
			await film.still("still-crew");
			await says(operator, /ready to merge/, w);
			await later(3_400);
		});
	},

	/** Three features at once, each in a sector of its own. */
	async sectors(stage) {
		const { film, w, page } = stage;
		const features = [
			{
				name: "Search",
				agent: "Juno",
				file: "search",
				seconds: 3.2,
				done: "Search finds products as you type",
			},
			{
				name: "Reviews",
				agent: "Orin",
				file: "reviews",
				seconds: 4.6,
				done: "Star ratings, verified buyers only",
			},
			{
				name: "Gift cards",
				agent: "Dex",
				file: "gift",
				seconds: 6,
				done: "Gift cards work at checkout",
			},
		];
		const operator = await put(
			stage,
			"Nova",
			[
				callsAnswer(features.map(({ name }) => ({ tool: "open_sector", args: { name } }))),
				sh("ls src test && npm test -- smoke:3"),
				assign(
					features.map(({ name, agent }) => ({
						to: agent,
						title: name,
						details: `Build ${name.toLowerCase()}. Commit when the tests pass.`,
					})),
					true,
				),
				"Three sectors are open, one builder in each. None of them touches another's files.",
				"Search, reviews and gift cards are built, tested and committed. All three are ready to merge.",
			],
			{ role: "Operator", operator: true, x: 0, y: 0, w: 440, h: 420 },
		);
		await rail(stage, false);
		await look(stage, -310, -110, 0.95);
		await film.record("sectors", async () => {
			await later(300);
			await film.click(composer("Nova"), 600);
			await film.type("Build search, reviews and gift cards. In parallel.");
			await later(200);
			await page.browser.enter();
			await film.move({ x: 900, y: 660 }, 800);
			await film.hideCursor();
			await film.skipping(() => working(stage));
			await see(stage, `${many("[data-kurowire-show-sector]")} === 4`);
			const sectors = await w.as(async ({ read }) => {
				for (let tries = 0; tries < 200; tries++) {
					if (read.sectors.value.length === 4 && read.sectors.value.every((each) => each.state === "ready")) break;
					await later(50);
				}
				return read.sectors.value;
			});
			await Promise.all(
				features.map(async ({ name, agent, file, seconds, done }) => {
					const id = await w.add(
						agent,
						[
							report(`Building ${name.toLowerCase()}`, "working", 0.35),
							sh(`echo "export const ${file} = {};" > src/${file}.js && npm test -- ${file}:${seconds}`),
							report("Tests pass, committing", "working", 0.8),
							sh(`git add -A && git commit -qm "Add ${name.toLowerCase()}" && npm test -- all:0.8`),
							report(done, "review", 1),
							`${done}. Committed, tests pass.`,
						],
						{ role: "Builder", sector: sectors.find((each) => each.name === name)!.id, x: 0, y: 0 },
					);
					await edits(stage, (edit, ctx) => edit.link({ a: operator, b: id }, ctx));
				}),
			);
			await see(stage, `${many("[data-kurowire-stub][data-open]")} === 3`);
			await later(1_200);
			await film.still("still-sectors");
			await says(operator, /ready to merge/, w);
			await later(1_300);
			await film.click('[data-kurowire-show-sector="Search"]', 900);
			await later(2_400);
		});
	},

	/** An uplink drawn by hand, and an agent spawned at the end of another. */
	async uplink(stage) {
		const { film, w } = stage;
		await put(stage, "Kaito", ["Ready when you are."], { role: "Builder", x: 0, y: 60, ...CARD });
		await put(stage, "Iris", ["Ready when you are."], { role: "Reviewer", x: 640, y: -40, ...CARD });
		await look(stage, -130, -190, 0.92);
		await film.record("uplink", async () => {
			await later(300);
			await film.move(await film.middle(`${card("Kaito")} header strong`), 500);
			await later(150);
			const port = await film.middle(`${card("Kaito")} [data-kurowire-port="right"]`);
			const target = await film.middle(`${card("Iris")} header`);
			await film.drag(
				port,
				[
					{ x: (port.x + target.x) / 2, y: port.y - 90 },
					{ x: target.x - 60, y: target.y + 90 },
				],
				650,
				180,
			);
			await see(stage, `${many("[data-kurowire-link]")} === 1`);
			await later(900);
			await film.move(await film.middle(`${card("Iris")} header strong`), 600);
			await later(150);
			const below = await film.middle(`${card("Iris")} [data-kurowire-port="bottom"]`);
			await film.drag(below, [{ x: below.x - 210, y: below.y + 150 }], 800, 350);
			await see(stage, `${many('[data-kurowire-dialog="agent"]')} === 1`);
			await later(700);
			await film.click('[data-kurowire-role="Tester"]', 600);
			await later(700);
			await film.still("still-spawn");
			await film.click('[data-kurowire-dialog="agent"] [data-kurowire-submit]', 700);
			await see(stage, `${many("[data-kurowire-card]")} === 3`);
			const tester = (await w.agents()).find(({ role }) => role === "Tester")!;
			await w.scripted(tester.id, ["Ready when you are."]);
			await film.move({ x: 1_120, y: 700 }, 900);
			await film.hideCursor();
			await opened(stage, 3);
			await later(2_000);
		});
	},

	/** A workflow drawn by hand: a note, a builder, a reviewer and a tester, lines between them, and work that runs along those. */
	async draw(stage) {
		const { film, w, page } = stage;
		const text =
			"# The seat map\n\n- 2,304 seats, six blocks\n- A seat is held for ten minutes\n- It has to work on a phone\n";
		const { id: note } = await edits(stage, (edit, ctx) =>
			edit.addNote({ name: "The seat map", text, scope: "linked" }, ctx),
		);
		await edits(stage, (edit, ctx) => edit.place({ boxes: [{ id: note, x: -90, y: -90, w: 370, h: 310 }] }, ctx));
		const kaito = await put(
			stage,
			"Kaito",
			[
				sh("npm test -- seats:1.8"),
				assign([{ to: "Iris", title: "Review the seat map", details: "Read src/seats. Have Dex try it." }]),
				"It is built. Iris is reading it.",
				"The seat map is in: reviewed, and tried by 10,000 buyers.",
			],
			{ role: "Builder", x: 400, y: 50, w: 370, h: 310 },
		);
		await put(
			stage,
			"Iris",
			[
				sh("npm test -- diff:1.6"),
				assign([{ to: "Dex", title: "10,000 buyers", details: "Buy every seat at the same time." }]),
				"One finding, and it is fixed. Dex is trying to break it.",
				"No findings are left. Nobody got a seat twice.",
			],
			{ role: "Reviewer", x: 940, y: -130, w: 370, h: 310 },
		);
		await put(stage, "Dex", [sh("npm test -- buyers:2.6"), "10,000 buyers. No seat sold twice."], {
			...{ role: "Tester", x: 850, y: 350, w: 340, h: 290 },
		});
		await look(stage, -190, -180, 0.78);
		await awake(stage);
		const noteCard = `[data-kurowire-card="${note}"]`;
		await film.record("draw", async () => {
			await later(500);
			const line = async (from: string, side: string, to: string, off: { x: number; y: number }) => {
				await film.move(await film.middle(`${from} header`), 550);
				await later(120);
				const port = await film.middle(`${from} [data-kurowire-port="${side}"]`);
				const target = await film.middle(`${to} header`);
				await film.drag(port, [{ x: target.x + off.x, y: target.y + off.y }], 850, 140);
				await later(260);
			};
			await line(noteCard, "right", card("Kaito"), { x: -70, y: 80 });
			await line(card("Kaito"), "right", card("Iris"), { x: -70, y: 90 });
			await line(card("Iris"), "bottom", card("Dex"), { x: 20, y: 70 });
			await later(300);
			await film.click(composer("Kaito"), 700);
			await film.type("Build what the note says.", 26);
			await later(200);
			await page.browser.enter();
			await film.move({ x: 300, y: 610 }, 800);
			await film.hideCursor();
			await film.skipping(() => working(stage));
			await see(stage, `${many("svg g[data-flowing]")} >= 2`);
			await later(900);
			await film.still("still-draw");
			await says(kaito, /10,000 buyers/, w);
			await later(1_900);
		});
	},

	/** A sector's work merged into the project, on this machine. */
	async merge(stage) {
		const { film, w } = stage;
		const sector = await edits(stage, (edit, ctx) => edit.openSector({ name: "Passwordless login" }, ctx));
		const builder = await put(
			stage,
			"Kaito",
			[
				report("Writing the magic-link endpoint", "working", 0.4),
				sh("npm test -- login:0.6"),
				report("Magic links work, reviewed, 24 tests pass", "review", 1),
				"Passwordless login is in: magic links that work once, and a sign-in screen with three states. Three commits, 24 tests pass.",
			],
			{ role: "Builder", sector: sector.id, x: 0, y: 0, w: 420, h: 400 },
		);
		const reviewer = await put(
			stage,
			"Iris",
			["No findings left. Links are single-use and bound to the browser that asked for them."],
			{ role: "Reviewer", sector: sector.id, x: 600, y: 0, w: 420, h: 400 },
		);
		await put(stage, "Nova", ["Passwordless login is ready to merge."], {
			role: "Operator",
			operator: true,
			x: 0,
			y: 0,
			w: 440,
			h: 400,
		});
		await uplink(stage, [builder, reviewer], [builder, await idOf(w, "Nova")]);
		for (const [path, text, message] of COMMITS) {
			await mkdir(dirname(join(sector.workdir, path)), { recursive: true });
			await writeFile(join(sector.workdir, path), text);
			await run(sector.workdir, "git", "add", "-A");
			await run(sector.workdir, "git", "commit", "-qm", message);
		}
		await prompt(w, builder, "Build passwordless login.");
		await prompt(w, await idOf(w, "Nova"), "Is anything ready?");
		await prompt(w, reviewer, "Review the login sector.");
		await says(builder, /Three commits/, w);
		await rail(stage, false);
		await look(stage, -300, -120, 0.88);
		await look(stage, -45, -120, 0.88, sector.id);
		await see(stage, `document.querySelector("[data-kurowire-sector-bar]").textContent.includes("3 commits")`);
		await later(600);
		await film.record("merge", async () => {
			await later(700);
			await film.click("[data-kurowire-merge]", 800);
			await see(stage, `${many('[data-kurowire-dialog="merge"]')} === 1`);
			await later(1_500);
			await film.still("still-merge");
			await film.click('[data-kurowire-dialog="merge"] [data-kurowire-submit]', 900);
			await film.skipping(() => see(stage, `${many('[data-kurowire-show-sector="Passwordless login"]')} === 0`));
			await film.skipping(() =>
				see(
					stage,
					`/ready to merge/.test(document.querySelector('${card("Nova")} [data-kurowire-scrolls]')?.textContent ?? "")`,
				),
			);
			await film.move({ x: 1_000, y: 560 }, 700);
			await film.hideCursor();
			await later(2_300);
		});
	},

	/** A whole crew from one press. */
	async protocol(stage) {
		const { film } = stage;
		await see(stage, `${many("[data-kurowire-start]")} === 4`);
		await later(900);
		await film.still("still-empty");
		await film.record("protocol", async () => {
			await later(500);
			await film.click('[data-kurowire-start="Research desk"]', 800);
			await see(stage, `${many("[data-kurowire-card]")} === 2 && ${many("[data-kurowire-member]")} === 3`);
			for (const { id } of await stage.w.agents()) await stage.w.scripted(id, ["Ready when you are."]);
			await film.move({ x: 1_180, y: 420 }, 700);
			await film.hideCursor();
			await opened(stage, 2);
			await later(2_600);
		});
		await key(stage, "b", "KeyB", 0, 66);
		await see(stage, `${many("[data-kurowire-protocol]")} === 8`);
		await later(600);
		await film.still("still-protocols");
	},

	/** Twenty-five agents: one who leads, four cells of six, from one card to all of them and back into one cell. */
	async scale(stage) {
		const { film, w } = stage;
		const operator = await put(stage, "Nova", ["Four cells are on it. I'll bring you one result."], {
			...{ role: "Operator", operator: true, x: 620, y: 230, w: 440, h: 420 },
		});
		const cells = [
			{ name: "Checkout", hue: "green", x: 0, y: -40, goal: "Nobody waits, nobody gives up at the till." },
			{ name: "Search", hue: "violet", x: 1_340, y: -40, goal: "Find it, however badly you spell it." },
			{ name: "Payments", hue: "amber", x: 0, y: 460, goal: "Every payment goes through exactly once." },
			{ name: "Support", hue: "teal", x: 1_340, y: 460, goal: "An answer before anybody gets angry." },
		] as const;
		const crew = [
			["Kaito", "Builder", "Cart totals"],
			["Rook", "Builder", "Empty cart"],
			["Iris", "Reviewer", "Read the diff"],
			["Vex", "Tester", "Break the totals"],
			["Mika", "Designer", "Error states"],
			["Quill", "Writer", "Release notes"],
			["Juno", "Builder", "Typo search"],
			["Orin", "Builder", "Ranking"],
			["Sable", "Reviewer", "Read the diff"],
			["Dex", "Tester", "Slow networks"],
			["Lyra", "Designer", "Result cards"],
			["Haru", "Writer", "Search tips"],
			["Onyx", "Builder", "Refunds"],
			["Koda", "Builder", "Card vault"],
			["Vera", "Reviewer", "Audit the vault"],
			["Jax", "Tester", "Double charges"],
			["Suki", "Designer", "Receipt"],
			["Wren", "Writer", "Refund policy"],
			["Milo", "Builder", "Help widget"],
			["Ren", "Builder", "Canned replies"],
			["Noor", "Reviewer", "Read the diff"],
			["Ash", "Tester", "Angry customers"],
			["Cleo", "Designer", "Chat bubble"],
			["Echo", "Writer", "Help articles"],
		] as const;
		for (const [at, { goal, ...cell }] of cells.entries()) {
			const { id } = await edits(stage, (edit, ctx) =>
				edit.makeCell({ ...cell, goal, members: [], spawner: operator }, ctx),
			);
			for (const [index, [name, role, title]] of crew.slice(at * 6, at * 6 + 6).entries()) {
				const n = at * 6 + index;
				const seconds = 6 + ((n * 7) % 11) * 1.6;
				await put(
					stage,
					name,
					[
						sh(`npm test -- ${title.toLowerCase().replaceAll(" ", "-")}:${seconds}`),
						`${title}: done. Tests pass, nothing left open.`,
					],
					{ role, cell: id },
				);
			}
		}
		await w.scripted(operator, [
			assign(
				crew.map(([to, , title]) => ({ to, title, details: `${title}. Answer when the tests pass.` })),
				true,
			),
			"Twenty-four tasks are out, six to a cell. I'll bring you one result.",
			"All 24 are back. The release is ready to merge.",
		]);
		await awake(stage);
		// The operator in the middle of the view: the grid zooms out around it.
		await look(stage, 200, 60, 1);
		film.at = { x: 704, y: 400 };
		await prompt(w, operator, "Get the winter release ready.");
		await see(
			stage,
			`document.querySelector(${JSON.stringify(`${card("Nova")} header`)}).textContent.includes("Waiting on")`,
		);
		await film.record("scale", async () => {
			await later(1_000);
			await film.zoom(0.66, 2_600);
			await film.hideCursor();
			await later(4_200);
			await film.still("still-scale");
			await film.move({ x: 1_130, y: 250 }, 700);
			await film.hideCursor();
			await film.zoom(1.5, 2_000);
			await later(3_200);
		});
	},

	/** A project as somebody laid it out: from one message to all of it, and a note moved to where it belongs. For the site. */
	map: mapped(({ film }) =>
		film.record("map", async () => {
			await later(1_100);
			await film.zoom(0.2, 3_000);
			await film.hideCursor();
			await later(2_700);
			await film.still("still-map");
			// The ideas go to who is working on one of them, and their line comes along.
			const [from, juno] = [await film.middle(card("Ideas")), await film.middle(card("Juno"))];
			await film.move({ x: from.x + 90, y: from.y + 130 }, 700);
			await film.drag(
				from,
				[
					{ x: from.x - 40, y: from.y - 30 },
					{ x: juno.x - 164, y: juno.y - 8 },
				],
				900,
				90,
			);
			await film.hideCursor();
			await later(1_900);
		}),
	),
	/** The same for the film (promo/reel.ts): from close by and from afar, so that the one can become the other. */
	"launch-zoom": mapped(
		async (stage) => {
			const { film, page } = stage;
			const only = process.env.STUDIO_EVERY === undefined ? 1 : Number(process.env.STUDIO_EVERY);
			await film.hideCursor();
			await holdsView(stage);
			// All of it, a little to the left: the map of it in the corner covers nothing.
			const [zoom, across, down] = [0.3, 626, 350];
			const from = (await page.browser.evaluate(`studioView.now()`)) as Camera;
			const to: Camera = { x: 60 - across / zoom, y: -70 - down / zoom, zoom };
			for (const layer of ["near", "far"] as const satisfies readonly Layer[]) {
				const shots = shotsOf(layer).filter((_, n) => n % only === 0);
				await page.browser.evaluate(`studioView.at(${JSON.stringify(to)}, "${layer}")`);
				if (layer === "near") await see(stage, `studioView.shown()`);
				await later(2_500);
				await film.exactly(
					`launch-zoom-${layer}`,
					shots.map(({ t }) => t),
					(n) => `studioView.at(${JSON.stringify(between(from, to, outBy(shots[n]!.t)))}, "${layer}")`,
				);
			}
		},
		{
			// As long as it takes to picture it.
			lasts: 7_200,
			// Who the film has told what they are for.
			cast: {
				Kaito: ["Kaito", "Booking engineer"],
				Iris: ["Iris", "Bug hunter"],
				Mika: ["Suki", "Seat map artist"],
				Suki: ["Mika", "Data"],
				Dex: ["Dex", "Load tester"],
			},
		},
	),

	/** A cell: given one task, its agents share it out among themselves, and one of them answers for all. */
	async cell(stage) {
		const { film, w, page } = stage;
		const nova = await put(stage, "Nova", ["Ready when you are."], {
			...{ role: "Operator", operator: true, x: 0, y: 0, ...CARD },
		});
		const note = await edits(stage, (edit, ctx) =>
			edit.addNote(
				{
					name: "What we know",
					scope: "linked",
					x: 940,
					y: 0,
					text: "# What we know\n\n- Checkout takes 4 seconds since Monday\n- Only with more than 20 items\n- The database is fine\n",
				},
				ctx,
			),
		);
		const { id: cell } = await edits(stage, (edit, ctx) =>
			edit.makeCell(
				{
					...{ name: "Checkout", hue: "violet", members: [], x: 490, y: 0 },
					goal: "Find out why checkout is slow, and fix it.",
					spawner: nova,
					notes: [note.id],
				},
				ctx,
			),
		);
		await put(
			stage,
			"Dex",
			[
				assign(
					[
						{ to: "Kaito", title: "Total the cart once", details: "It is worked out again for each item." },
						{ to: "Iris", title: "Check the totals agree", details: "Old and new, on 500 real carts." },
					],
					true,
				),
				"Found it: the cart is totalled again for every item in it. Kaito is on the fix, Iris checks the sums.",
				"Checkout is fast again: 4 seconds down to 0.3. The cart was totalled once for every item in it. The new totals match the old ones on 500 real carts.",
			],
			{ role: "Debugger", cell },
		);
		await put(stage, "Kaito", [sh("npm test -- totals:2.6"), "Totalled once now. 0.3 seconds."], {
			role: "Builder",
			cell,
		});
		await put(stage, "Iris", [sh("npm test -- carts:4"), "All 500 agree."], { role: "Reviewer", cell });
		await put(stage, "Quill", ["Ready."], { role: "Writer", cell });
		await look(stage, -90, -170, 0.86);
		await awake(stage);
		await film.record("cell", async () => {
			await later(500);
			await film.move(await film.middle("[data-kurowire-cell-head]"), 700);
			await later(250);
			await film.click("[data-kurowire-cell-write]", 500);
			await see(stage, `${many('[data-kurowire-dialog="write"]')} === 1`);
			await later(300);
			await film.type("Checkout is slow since Monday. Find out why and fix it.", 20);
			await later(300);
			await film.click('[data-kurowire-dialog="write"] [data-kurowire-submit]', 600);
			await film.move({ x: 620, y: 690 }, 800);
			await film.hideCursor();
			await film.skipping(() => see(stage, `${many('[data-kurowire-member][data-tone="working"]')} >= 1`));
			await see(stage, `${many('[data-kurowire-member][data-tone="working"]')} >= 2`);
			await later(1_300);
			await film.still("still-cell");
			await says(await idOf(w, "Dex"), /fast again/, w);
			await later(500);
			await film.click('[data-kurowire-member="Dex"] button', 800);
			await film.move({ x: 1_010, y: 690 }, 900);
			await film.hideCursor();
			await later(2_600);
			void page;
		});
	},

	/** Research: one question, three lines of evidence, one finding in a note. */
	async research(stage) {
		const { film, w, page } = stage;
		const nova = await put(
			stage,
			"Nova",
			[
				assign(
					[
						{
							to: "Haru",
							title: "Find where it starts",
							details: "By day, platform and step. Name the first bad day.",
						},
						{ to: "Suki", title: "Read the tickets", details: "Everything from March that mentions checkout." },
						{ to: "Wren", title: "Match the releases", details: "What shipped in the two days before the drop." },
					],
					true,
				),
				"Haru has the numbers, Suki the tickets, Wren the release history. I'll write up what they agree on.",
				script(
					`await tools.pasevin__kurowire__grid__add_note({ name: "Why conversion fell", text: ${JSON.stringify("# Why conversion fell\n\n- Starts 4 March, on mobile only\n- New address form shipped the day before\n- 38 of 52 tickets name the postcode field\n\nNext: bring the old form back for half of mobile and compare for a week.\n")} });`,
				),
				"It's the new address form: the drop starts the day after it shipped, on mobile only. Evidence and next step are in the note.",
			],
			{ role: "Operator", operator: true, x: 0, y: -170, ...CARD },
		);
		const helpers = [
			[
				"Haru",
				"Analyst",
				0,
				'bash query "conversion by day and platform" 3',
				"Mobile falls from 3.1 to 2.2 percent on 4 March. Desktop does not move.",
			],
			[
				"Suki",
				"Researcher",
				1,
				'bash query "tickets: checkout, March" 4.4',
				"38 of 52 tickets say the same: the postcode field rejects a valid code.",
			],
			[
				"Wren",
				"Engineer",
				2,
				'bash query "releases, 1 to 5 March" 5.6',
				"One release fits: the new address form, on 3 March. Nothing else touched checkout.",
			],
		] as const;
		for (const [name, role, at, command, words] of helpers) {
			const id = await put(stage, name, [sh(command), words], {
				...{ role, x: 560, y: at * 290 - 170, w: 370, h: 250 },
			});
			await uplink(stage, [nova, id]);
		}
		await look(stage, -120, -205, 0.82);
		await awake(stage);
		await film.record("research", async () => {
			await later(300);
			await film.click(composer("Nova"), 700);
			await film.type("Conversion dropped in March. Find out why.", 20);
			await later(250);
			await page.browser.enter();
			await film.move({ x: 420, y: 700 }, 900);
			await film.hideCursor();
			await film.skipping(() => working(stage));
			await see(stage, `${many("[data-kurowire-flow]")} === 3`);
			await later(900);
			await film.skipping(() => running(stage, "Haru", "Suki", "Wren"));
			// The finding stands where one sees it, under who wrote it.
			const plan = async () => {
				for (let tries = 0; tries < 600; tries++) {
					const [note] = await w.as(async ({ read }) => read.pins.value);
					if (note !== undefined)
						return edits(stage, (edit, ctx) =>
							edit.place({ boxes: [{ id: note.id, x: 0, y: 215, w: 420, h: 330 }] }, ctx),
						);
					await later(40);
				}
			};
			void plan();
			await says(nova, /are in the note/, w);
			await later(900);
			await film.still("still-research");
			await later(3_000);
		});
	},

	/** What the project remembers: whoever works on it writes it down, the person does, and somebody new reads it. */
	async memory(stage) {
		const { film, w, page } = stage;
		const note = async (name: string, lines: string, x: number, y: number) => {
			const { id } = await edits(stage, (edit, ctx) => edit.addNote({ name, text: `# ${name}\n\n${lines}\n` }, ctx));
			await edits(stage, (edit, ctx) => edit.place({ boxes: [{ id, x, y, w: 380, h: 300 }] }, ctx));
			// The card is the grid's, the document in it a thing of its own.
			const pin = (await w.as(async ({ read }) => read.pins.value)).find((each) => each.id === id)!;
			return { id, document: pin.thing };
		};
		await note("Roadmap", "1. Seat map\n2. Checkout\n3. Refunds\n4. Opening day", 0, 0);
		const tasks = await note("Tasks", "- [x] Draw six blocks\n- [ ] Hold a seat\n- [ ] Try it on a phone", 410, 0);
		const ideas = await note("Ideas", "- A waitlist for nights that are sold out\n- Choose seats together", 0, 330);
		const context = await note("Context", "- 2,304 seats in six blocks\n- The hall opens in September", 410, 330);
		/** An agent writes in a note, as it does it by itself: in Pi's code mode. */
		const writes = ({ document }: { document: string }, old: string, words: string) =>
			script(
				`await tools.pi__markdown_documents__document__edit({ document: ${JSON.stringify(document)}, edits: [{ old: ${JSON.stringify(old)}, new: ${JSON.stringify(words)} }] });`,
			);
		const kaito = await put(
			stage,
			"Kaito",
			[
				sh("npm test -- hold:4.6"),
				writes(tasks, "- [ ] Hold a seat", "- [x] Hold a seat"),
				writes(
					context,
					"- The hall opens in September",
					"- The hall opens in September\n- A seat is held for ten minutes",
				),
				"A seat is held for ten minutes. It is ticked off, and in the context for everybody else.",
			],
			{ role: "Builder", x: 850, y: 0, w: 380, h: 300 },
		);
		const iris = await put(
			stage,
			"Iris",
			["A seat is held for ten minutes, checkout is next, and we open in September. I'll start with the phone."],
			{ role: "Reviewer", x: 850, y: 330, w: 380, h: 300 },
		);
		await uplink(stage, [kaito, tasks.id], [kaito, context.id], [iris, context.id], [kaito, iris]);
		await look(stage, -52, -92, 0.92);
		await awake(stage);
		await film.record("memory", async () => {
			await later(400);
			await prompt(w, kaito, "Hold a seat while somebody pays.");
			// An idea of the person's own, while the agent works.
			const mine = `[data-kurowire-card="${ideas.id}"]`;
			const box = await film.middle(mine);
			await film.move({ x: box.x + 40, y: box.y + 20 }, 600);
			await film.click(`${mine} [data-markdown-documents-edit]`, 500);
			await see(stage, `document.querySelector('${mine} [data-text-editor]') !== null`);
			await later(500);
			// Into the text, and to its end.
			await film.click(`${mine} [data-text-editor]`, 350);
			const down = { key: "ArrowDown", code: "ArrowDown", modifiers: 4, windowsVirtualKeyCode: 40 };
			await page.browser.call("Input.dispatchKeyEvent", { type: "keyDown", ...down });
			await page.browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...down });
			await film.type("- Tickets as a present", 42);
			await later(450);
			await film.click(`${mine} [data-markdown-documents-done]`, 450);
			await film.move({ x: 620, y: 690 }, 700);
			await film.hideCursor();
			await says(kaito, /everybody else/, w);
			await later(700);
			await prompt(w, iris, "You are new here. What should you know?");
			await says(iris, /with the phone/, w);
			await later(500);
			await film.still("still-memory");
			await later(2_600);
		});
	},

	/** Who sees a note: made global by its tag, it is read by an agent of another project, whom nobody told of it. */
	async notes(stage) {
		const { film, w, page } = stage;
		const add = async (of: World, name: string, lines: string, [x, y]: readonly [number, number], linked = false) => {
			const made = await of.as(({ edit }, ctx) =>
				edit.addNote({ name, text: `# ${name}\n\n${lines}\n`, scope: linked ? "linked" : "grid" }, ctx),
			);
			await of.as(({ edit }, ctx) => edit.place({ boxes: [{ id: made.id, x, y, w: 400, h: 300 }] }, ctx));
			return made;
		};
		const rules = "- Short sentences\n- Say what it does\n- No exclamation marks";
		const style = await add(w, "House style", rules, [0, 0]);
		await add(w, "Roadmap", "1. Seat map\n2. Checkout\n3. Refunds", [440, 0]);
		const spec = await add(w, "Refunds", "- One press, the whole order\n- Money back in two days", [0, 340], true);
		const size = { w: 400, h: 300 };
		const kaito = await put(
			stage,
			"Kaito",
			["Done. One press sends the whole order back, and the money is there in two days."],
			{ role: "Builder", x: 440, y: 340, ...size },
		);
		const iris = await put(stage, "Iris", ["No findings. The money is there in two days."], {
			...{ role: "Reviewer", x: 880, y: 0, ...size },
		});
		await uplink(stage, [spec.id, kaito], [kaito, iris]);
		// The other project: a newsletter, and who writes it.
		const other = await world(page.server, { name: "Newsletter" });
		const there: Stage = { ...stage, w: other };
		await add(other, "Newsletter", "- [x] Interview\n- [ ] Refunds, in two lines\n- [ ] Dates", [440, 60]);
		const quill = await put(
			there,
			"Quill",
			[
				script(
					`return (await tools.pi__markdown_documents__document__read({ document: ${JSON.stringify(style.thing)} })).markdown;`,
				),
				"“One press sends the whole order back. The money is there in two days.”\n\nShort, and without an exclamation mark. House style asks for that, the global note.",
			],
			{ role: "Writer", x: 880, y: 60, w: 400, h: 460 },
		);
		try {
			await look(there, 230, -90, 0.92);
			await page.open(targetPath([w.pi, w.home], { kind: "thing", workspace: w.home, thing: w.grid }));
			await see(stage, `document.querySelector("[data-kurowire-stage]") !== null`);
			await prompt(w, kaito, "Build the refunds.");
			await prompt(w, iris, "Review src/refunds.");
			await says(kaito, /two days/, w);
			await says(iris, /two days/, w);
			await look(stage, -56, -76, 0.92);
			await awake(there);
			const tag = `[data-kurowire-card="${style.id}"] [data-kurowire-scope]`;
			await film.record("notes", async () => {
				await later(700);
				await film.click(tag, 800);
				await see(stage, `${many("[data-kurowire-scope-of]")} === 3`);
				await later(1_300);
				await film.click('[data-kurowire-scope-of="global"]', 450);
				await see(stage, `document.querySelector('${tag}').dataset.kurowireScope === "global"`);
				await later(500);
				await film.still("still-notes");
				await later(1_300);
				await film.hideCursor();
				await film.skipping(async () => {
					await page.open(
						targetPath([other.pi, other.home], { kind: "thing", workspace: other.home, thing: other.grid }),
					);
					await see(there, `document.querySelector("[data-kurowire-card] [data-composer-field]") !== null`);
					await film.cursor();
					await later(1_200);
				});
				await later(900);
				await film.click(composer("Quill"), 700);
				await film.type("Write the two lines on refunds.", 28);
				await later(250);
				await page.browser.enter();
				await film.move({ x: 420, y: 640 }, 800);
				await film.hideCursor();
				await says(quill, /exclamation mark/, other);
				await later(3_600);
			});
		} finally {
			await other.close();
		}
	},

	/** The same grid in Pi's own look and in neon. */
	async neon(stage) {
		const { film, w, page } = stage;
		await loginCrew(stage);
		await page.browser.evaluate(`localStorage.setItem("pasevin.kurowire.neon", "off")`);
		await look(stage, -20, -80, 0.78);
		const operator = await idOf(w, "Nova");
		await w.scripted(await idOf(w, "Iris"), [sh("npm test -- replay:22"), "Done."]);
		await w.scripted(await idOf(w, "Mika"), [sh("npm test -- screen:22"), "Done."]);
		await prompt(w, operator, "Ship passwordless login. Keep passwords working.");
		await see(stage, `${many("[data-kurowire-flow]")} === 3`);
		await later(1_300);
		await film.still("still-light");
		await film.record("neon", async () => {
			await later(900);
			await film.click("[data-kurowire-more]", 700);
			await later(450);
			await film.click("[data-kurowire-neon-toggle]", 500);
			await film.move({ x: 420, y: 700 }, 700);
			await film.hideCursor();
			await later(2_600);
		});
		await film.still("still-neon");
	},

	/** The panels: what went by, daemons, a note, the kill switch, an agent large. */
	async panels(stage) {
		const { film, w, page } = stage;
		const operator = await loginCrew(stage);
		await edits(stage, async (edit, ctx) => {
			const { id } = await edit.addNote(
				{
					name: "What login must do",
					x: 1_140,
					y: 390,
					text: "# What login must do\n\n- One email field, no password\n- A link works once, for ten minutes\n- Only in the browser that asked\n- Passwords keep working\n\nOpen: what do we show when mail is slow?\n",
				},
				ctx,
			);
			await edit.place({ boxes: [{ id, x: 0, y: 590, ...CARD }] }, ctx);
			await edit.link({ a: id, b: (await w.agent("Mika")).id }, ctx);
			const daily: Rule = { kind: "weekly", days: [1, 2, 3, 4, 5], at: "09:00" };
			await edit.putDaemon(
				{ name: "Morning report", prompt: "What changed since yesterday?", to: operator, rule: daily },
				ctx,
			);
			await edit.putDaemon(
				{
					name: "Dependency watch",
					prompt: "Check for security updates.",
					to: await idOf(w, "Iris"),
					rule: { kind: "every", minutes: 360 },
				},
				ctx,
			);
			await edit.putDaemon(
				{
					name: "Friday clean-up",
					prompt: "Close what is finished.",
					to: operator,
					rule: { kind: "weekly", days: [5], at: "16:30" },
				},
				ctx,
			);
		});
		await look(stage, -40, -70, 0.7);
		await prompt(w, operator, "Ship passwordless login. Keep passwords working.");
		await see(stage, `${many("[data-kurowire-flow]")} === 3`);
		await later(700);
		await film.click("[data-kurowire-working]", 200);
		await later(600);
		await film.still("still-kill");
		await page.browser.escape();
		await says(operator, /ready to merge/, w);
		await later(3_200);
		await film.still("still-note");
		await key(stage, "i", "KeyI", 0, 73);
		await later(900);
		await film.still("still-activity");
		await key(stage, "i", "KeyI", 0, 73);
		await film.click("[data-kurowire-more]", 200);
		await page.browser.evaluate(`${item("Daemons")}.click()`);
		await see(stage, `${many('[data-kurowire-dialog="daemons"]')} === 1`);
		await later(700);
		await film.still("still-daemons");
		await page.browser.escape();
		await later(400);
		await film.click(`${card("Nova")} header strong`, 200);
		await key(stage, "f", "KeyF", 0, 70);
		await see(stage, `${many("[data-kurowire-large] [data-composer-field]")} === 1`);
		await later(900);
		await film.still("still-large");
	},
};

/** Says `text` to agent `id` as the person. */
const prompt = (w: World, id: SessionId, text: string) =>
	w.asServer(async (root) => {
		const { SessionControl } = await import("@earendil-works/pi-roam/v1/sessions");
		await (await root.get(SessionControl, { session: id })).send(
			{ text, author: { kind: "person", person: w.owner.person, name: "You" }, requestId: `film-${Math.random()}` },
			root,
		);
	});

async function main(): Promise<void> {
	const wanted = process.argv.slice(2);
	const names = wanted.length === 0 ? Object.keys(SCENES) : wanted;
	await mkdir(OUT, { recursive: true });
	const plugin = await pluginCopy();
	const model = await demoModel();
	try {
		for (const name of names) await scene(name, plugin, model);
	} finally {
		await rm(plugin, { recursive: true, force: true });
		await rm(model, { recursive: true, force: true });
	}
}

async function scene(name: string, plugin: string, model: string): Promise<void> {
	const page = await openPage(
		{
			plugins: [plugin],
			shipped: [model],
			as: owner,
			viewport: VIEW,
			idleMs: 60_000,
			colorScheme: name === "neon" ? "light" : "dark",
			allowWarnings: "footage",
		},
		context,
	);
	const w = await world(page.server, PROJECT);
	try {
		await page.browser.call("Emulation.setDeviceMetricsOverride", {
			...{ width: VIEW.width, height: VIEW.height, deviceScaleFactor: 0, mobile: false },
		});
		await page.browser.evaluate(`localStorage.setItem("pasevin.kurowire.neon", "on")`);
		await page.browser.evaluate(`localStorage.setItem("pasevin.kurowire.rail", "folded")`);
		await page.open(targetPath([w.pi, w.home], { kind: "thing", workspace: w.home, thing: w.grid }));
		await page.browser.wait(`document.querySelector("[data-kurowire-stage]") !== null`);
		const film = new Film(page, await pageSession(page.browser), OUT, FRAME, SCALE);
		await page.browser.click('button[aria-label*="sidebar" i]');
		await film.cursor();
		await SCENES[name]!({ w, film, page });
	} catch (error) {
		await page.browser.screenshot(join(OUT, `failed-${name}.png`)).catch(() => {});
		throw error;
	} finally {
		await page.close(context);
		await w.close();
	}
}

/** The test model provider, named for what it is on screen and speaking at a pace one can read. */
async function demoModel(): Promise<string> {
	const to = await mkdtemp(join(tmpdir(), "kurowire-model-"));
	await cp(TEST_MODEL_PROVIDER, to, { recursive: true });
	const edit = async (file: string, from: string | RegExp, into: string) => {
		const text = await readFile(join(to, file), "utf8");
		if (!text.includes(from as string)) throw new Error(`studio: ${file} changed`);
		await writeFile(join(to, file), text.replace(from, into));
	};
	await edit("contract.ts", "	name: id,", '	name: "demo",');
	await edit("worker.ts", "provider: FAUX_PROVIDER })", "provider: FAUX_PROVIDER, tokensPerSecond: 85 })");
	return to;
}

await main();
