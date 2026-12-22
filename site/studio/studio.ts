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
import { BACKGROUND_CONTEXT as context, type SessionId } from "@earendil-works/pi-roam/v1";
import {
	callAnswer,
	callsAnswer,
	openPage,
	owner,
	TEST_MODEL_PROVIDER,
	targetPath,
} from "@earendil-works/pi-roam/v1/testing";
// The camera's own line to the page, beside the driver's.
import { pageSession } from "../../node_modules/@earendil-works/pi-roam/dist/src/api/v1/testing/browser.js";
import { type GridRef, pluginCopy, run, type World, world } from "../../test/kit.ts";
import { Film, later } from "./film.ts";

const OUT = fileURLToPath(new URL("../footage/", import.meta.url));
const VIEW = { width: 1344, height: 760, phone: false } as const;
/** Pi's top bar is above the picture, its list beside it folded. */
const FRAME = { width: 1280, height: 720, top: 40, left: 64 } as const;
/** Chromium runs with `--force-device-scale-factor=1.5`: a picture 1920 wide. */
const SCALE = 1.5;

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

/** Shows the grid from `x`, `y` at `zoom`, as if it had been left there. */
async function look(stage: Stage, x: number, y: number, zoom: number, sector = "core"): Promise<void> {
	const { page, w, film } = stage;
	const [camera, last] = [`ghost.kurowire.camera.${w.grid}.${sector}`, `ghost.kurowire.sector.${w.grid}`];
	await later(500);
	await page.browser.evaluate(
		`localStorage.setItem(${JSON.stringify(camera)}, ${JSON.stringify(JSON.stringify({ x, y, zoom }))}); localStorage.setItem(${JSON.stringify(last)}, ${JSON.stringify(sector)})`,
	);
	await page.browser.reload();
	await see(stage, `document.querySelector("[data-kurowire-card] [data-composer-field]") !== null`);
	await film.cursor();
	await later(1_400);
}
const rail = ({ page }: Stage, folded: boolean) =>
	page.browser.evaluate(`localStorage.setItem("ghost.kurowire.rail", ${folded ? '"folded"' : '""'})`);
const many = (selector: string) => `document.querySelectorAll(${JSON.stringify(selector)}).length`;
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
					to: "Builder",
					title: "Magic-link endpoint",
					details: "Add POST /login/link: single-use, expires in 10 minutes. Have Reviewer check it.",
				},
				{
					to: "Designer",
					title: "Sign-in screen",
					details: "One email field. Cover sent, expired and already used.",
				},
			],
			true,
		),
		"Builder has the endpoint, Designer has the screen. I'll put both together when they're back.",
		"Passwordless login is ready to merge. Links work once, expire in 10 minutes and only open in the browser that asked. Passwords still work. Reviewed, 24 tests pass.",
	],
	builder: [
		report("Writing the magic-link endpoint", "working", 0.3),
		sh("npm test -- links:1.3"),
		assign([
			{
				to: "Reviewer",
				title: "Review the endpoint",
				details: "Read src/login/link.js. Look for replay and theft.",
			},
		]),
		"The endpoint is written. Waiting for the review.",
		"POST /login/link is in. Links are now bound to the browser that asked, as the review found.",
	],
	reviewer: [
		sh("git diff --stat && npm test -- replay:2.4"),
		"One finding: a stolen link opens in any browser. Bind it to the one that asked.",
	],
	designer: [sh("npm test -- screen:4.6"), "The screen has one field and three states: sent, expired, already used."],
};

/** The four of the login story, uplinked. */
async function loginCrew(stage: Stage): Promise<SessionId> {
	const operator = await put(stage, "Operator", LOGIN.operator, {
		...{ role: "Operator", operator: true, x: 0, y: 195 },
		...CARD,
	});
	const builder = await put(stage, "Builder", LOGIN.builder, { role: "Builder", x: 570, y: 0, ...CARD });
	const reviewer = await put(stage, "Reviewer", LOGIN.reviewer, { role: "Reviewer", x: 1140, y: 0, ...CARD });
	const designer = await put(stage, "Designer", LOGIN.designer, { role: "Designer", x: 570, y: 390, ...CARD });
	await uplink(stage, [operator, builder], [operator, designer], [builder, reviewer]);
	return operator;
}

const SCENES: Record<string, (stage: Stage) => Promise<void>> = {
	/** A person asks once; the crew splits the work, reviews itself and answers with one result. */
	async crew(stage) {
		const { film, w, page } = stage;
		const operator = await loginCrew(stage);
		await look(stage, -20, -80, 0.78);
		await film.record("crew", async () => {
			await later(300);
			await film.click(composer("Operator"), 700);
			await film.type("Ship passwordless login. Keep passwords working.");
			await later(250);
			await page.browser.enter();
			await film.move({ x: 420, y: 700 }, 900);
			await film.hideCursor();
			await see(stage, `${many("[data-kurowire-flow]")} === 3`);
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
				agent: "Search builder",
				file: "search",
				seconds: 3.2,
				done: "Search finds products as you type",
			},
			{
				name: "Reviews",
				agent: "Reviews builder",
				file: "reviews",
				seconds: 4.6,
				done: "Star ratings, verified buyers only",
			},
			{
				name: "Gift cards",
				agent: "Gift card builder",
				file: "gift",
				seconds: 6,
				done: "Gift cards work at checkout",
			},
		];
		const operator = await put(
			stage,
			"Operator",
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
			await film.click(composer("Operator"), 600);
			await film.type("Build search, reviews and gift cards. In parallel.");
			await later(200);
			await page.browser.enter();
			await film.move({ x: 900, y: 660 }, 800);
			await film.hideCursor();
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
		await put(stage, "Builder", ["Ready when you are."], { role: "Builder", x: 0, y: 60, ...CARD });
		await put(stage, "Reviewer", ["Ready when you are."], { role: "Reviewer", x: 640, y: -40, ...CARD });
		await look(stage, -130, -190, 0.92);
		await film.record("uplink", async () => {
			await later(300);
			await film.move(await film.middle(`${card("Builder")} header strong`), 500);
			await later(150);
			const port = await film.middle(`${card("Builder")} [data-kurowire-port="right"]`);
			const target = await film.middle(`${card("Reviewer")} header`);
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
			await film.move(await film.middle(`${card("Reviewer")} header strong`), 600);
			await later(150);
			const below = await film.middle(`${card("Reviewer")} [data-kurowire-port="bottom"]`);
			await film.drag(below, [{ x: below.x - 210, y: below.y + 150 }], 800, 350);
			await see(stage, `${many('[data-kurowire-dialog="agent"]')} === 1`);
			await later(700);
			await film.click('[data-kurowire-role="Tester"]', 600);
			await later(700);
			await film.still("still-spawn");
			await film.click('[data-kurowire-dialog="agent"] [data-kurowire-submit]', 700);
			await see(stage, `${many(card("Tester"))} === 1`);
			await w.scripted(await idOf(w, "Tester"), ["Ready when you are."]);
			await film.move({ x: 1_120, y: 700 }, 900);
			await film.hideCursor();
			await later(1_500);
		});
	},

	/** A sector's work merged into the project, on this machine. */
	async merge(stage) {
		const { film, w } = stage;
		const sector = await edits(stage, (edit, ctx) => edit.openSector({ name: "Passwordless login" }, ctx));
		const builder = await put(
			stage,
			"Builder",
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
			"Reviewer",
			["No findings left. Links are single-use and bound to the browser that asked for them."],
			{ role: "Reviewer", sector: sector.id, x: 600, y: 0, w: 420, h: 400 },
		);
		await put(stage, "Operator", ["Passwordless login is ready to merge."], {
			role: "Operator",
			operator: true,
			x: 0,
			y: 0,
			w: 440,
			h: 400,
		});
		await uplink(stage, [builder, reviewer], [builder, await idOf(w, "Operator")]);
		for (const [path, text, message] of COMMITS) {
			await mkdir(dirname(join(sector.workdir, path)), { recursive: true });
			await writeFile(join(sector.workdir, path), text);
			await run(sector.workdir, "git", "add", "-A");
			await run(sector.workdir, "git", "commit", "-qm", message);
		}
		await prompt(w, builder, "Build passwordless login.");
		await prompt(w, await idOf(w, "Operator"), "Is anything ready?");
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
			await see(stage, `${many('[data-kurowire-show-sector="Passwordless login"]')} === 0`);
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
			await see(stage, `${many("[data-kurowire-card]")} === 5`);
			await film.move({ x: 1_180, y: 420 }, 700);
			await film.hideCursor();
			await later(2_600);
		});
		await key(stage, "b", "KeyB", 0, 66);
		await see(stage, `${many("[data-kurowire-protocol]")} === 4`);
		await later(600);
		await film.still("still-protocols");
	},

	/** Twenty-five agents in four cells, from one card to all of them. */
	async scale(stage) {
		const { film, w } = stage;
		const operator = await put(stage, "Operator", ["Four cells are on it. I'll bring you one result."], {
			...{ role: "Operator", operator: true, x: 1_420, y: 1_120, w: 440, h: 420 },
		});
		const cells = [
			{ name: "Checkout", hue: "green", x: 0, y: 0 },
			{ name: "Search", hue: "violet", x: 1_900, y: 0 },
			{ name: "Payments", hue: "amber", x: 0, y: 1_620 },
			{ name: "Support", hue: "teal", x: 1_900, y: 1_620 },
		] as const;
		const roles = ["Builder", "Builder", "Reviewer", "Tester", "Designer", "Writer"];
		const work = [
			"Cart totals",
			"Empty cart",
			"Read the diff",
			"Break the totals",
			"Error states",
			"Release notes",
			"Typo search",
			"Ranking",
			"Read the diff",
			"Slow networks",
			"Result cards",
			"Search tips",
			"Refunds",
			"Card vault",
			"Audit the vault",
			"Double charges",
			"Receipt",
			"Refund policy",
			"Help widget",
			"Canned replies",
			"Read the diff",
			"Angry customers",
			"Chat bubble",
			"Help articles",
		];
		let n = 0;
		for (const cell of cells) {
			const members: SessionId[] = [];
			for (const [index, role] of roles.entries()) {
				const title = work[n]!;
				const seconds = 6 + ((n * 7) % 11) * 1.6;
				members.push(
					await put(
						stage,
						`${cell.name} ${role.toLowerCase()}${index === 1 ? " 2" : ""}`,
						[
							sh(`npm test -- ${title.toLowerCase().replaceAll(" ", "-")}:${seconds}`),
							`${title}: done. Tests pass, nothing left open.`,
						],
						{ role, x: cell.x + (index % 3) * 440, y: cell.y + Math.floor(index / 3) * 500, w: 400, h: 450 },
					),
				);
				n++;
			}
			const { id } = await edits(stage, (edit, ctx) =>
				edit.makeCell({ name: cell.name, hue: cell.hue, members }, ctx),
			);
			await uplink(stage, [operator, id]);
		}
		const agents = await w.agents();
		await w.scripted(operator, [
			assign(
				agents
					.filter(({ id }) => id !== operator)
					.map(({ name }, index) => ({
						to: name,
						title: work[index]!,
						details: `${work[index]}. Answer when the tests pass.`,
					})),
				true,
			),
			"Twenty-four tasks are out, six to a cell. I'll bring you one result.",
			"All 24 are back. The release is ready to merge.",
		]);
		// The operator in the middle of the view: the grid zooms out around it.
		await look(stage, 996, 951, 0.95);
		film.at = { x: 732, y: 400 };
		await prompt(w, operator, "Get the winter release ready.");
		await see(
			stage,
			`document.querySelector(${JSON.stringify(`${card("Operator")} header`)}).textContent.includes("Waiting on")`,
		);
		await film.record("scale", async () => {
			await later(900);
			await film.zoom(0.285, 2_600);
			await film.hideCursor();
			await later(3_800);
			await film.still("still-scale");
			await film.move({ x: 520, y: 235 }, 600);
			await film.hideCursor();
			await film.zoom(3, 2_200);
			await later(1_800);
		});
	},

	/** The same grid in Pi's own look and in neon. */
	async neon(stage) {
		const { film, w, page } = stage;
		await loginCrew(stage);
		await page.browser.evaluate(`localStorage.setItem("ghost.kurowire.neon", "off")`);
		await look(stage, -20, -80, 0.78);
		const operator = await idOf(w, "Operator");
		await w.scripted(await idOf(w, "Reviewer"), [sh("npm test -- replay:22"), "Done."]);
		await w.scripted(await idOf(w, "Designer"), [sh("npm test -- screen:22"), "Done."]);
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
			await edit.link({ a: id, b: (await w.agent("Designer")).id }, ctx);
			const daily: Rule = { kind: "weekly", days: [1, 2, 3, 4, 5], at: "09:00" };
			await edit.putDaemon(
				{ name: "Morning report", prompt: "What changed since yesterday?", to: operator, rule: daily },
				ctx,
			);
			await edit.putDaemon(
				{
					name: "Dependency watch",
					prompt: "Check for security updates.",
					to: await idOf(w, "Reviewer"),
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
		await film.click(`${card("Operator")} header strong`, 200);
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
		await page.browser.evaluate(`localStorage.setItem("ghost.kurowire.neon", "on")`);
		await page.browser.evaluate(`localStorage.setItem("ghost.kurowire.rail", "folded")`);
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
