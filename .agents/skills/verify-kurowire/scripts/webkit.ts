// The grid in WebKit, the engine of Pi's Mac app: the main things a person does, by mouse and keys, and pictures in
// light, dark and neon to look at. The suites themselves run in Chromium.
//
//   verify webkit
import assert from "node:assert/strict";
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { webkit } from "playwright-core";
import { desk } from "../../../../test/hands.ts";
import { assign, call } from "../../../../test/kit.ts";

const [proof] = process.argv.slice(2) as [string];
mkdirSync(proof, { recursive: true });
const { h, w, close } = await desk();
const boss = await w.add("Boss", [assign([{ to: "Ann", title: "Look", details: "x" }]), "Asked.", "All good."], {
	x: 0,
	y: 0,
	operator: true,
	role: "Operator",
});
const { id: cell } = await w.as(({ edit }, ctx) =>
	edit.makeCell({ name: "Team", members: [], x: 1040, y: 0, goal: "Build", spawner: boss }, ctx),
);
await w.add("Ann", [call("bash", { command: "sleep 2" }), "Looked.", "ok"], { x: 520, y: 0, role: "Builder" });
await w.add("Bob", ["ok"], { cell, role: "Tester" });
await w.add("Cy", ["ok"], { cell });
await w.as(({ edit }, ctx) => edit.addNote({ name: "Plan", text: "# Plan\n\nBuild it.", x: 1040, y: 420 }, ctx));
await w.as(async ({ edit }, ctx) => edit.link({ a: boss, b: (await w.agent("Ann")).id }, ctx));

const browser = await webkit.launch();
const context = await browser.newContext({ viewport: { width: 1680, height: 980 }, deviceScaleFactor: 2 });
// Signed in as the page the suites drive.
const { url, kept } = await h.js<{ url: string; kept: Record<string, string> }>(
	"({ url: location.href, kept: { ...localStorage } })",
);
await context.addInitScript((all) => {
	for (const [key, value] of Object.entries(all)) {
		if (localStorage.getItem(key) === null) {
			localStorage.setItem(key, value);
		}
	}
}, kept);
const page = await context.newPage();
const errors: string[] = [];
page.on("pageerror", (error) => errors.push(error.message));
// Playwright puts a stylesheet of its own on the page for each picture, which Pi's page refuses.
let picturing = false;
page.on("console", (said) => said.type() === "error" && !picturing && errors.push(said.text()));
page.setDefaultTimeout(15_000);

const card = (name: string) => page.locator(`[data-kurowire-name="${name}"]`);
const press = async (key: string) => {
	await page.evaluate(() => document.querySelector<HTMLElement>("[data-kurowire-stage]")!.focus());
	await page.waitForTimeout(80);
	await page.keyboard.press(key);
};
let failed = 0;
const step = async (name: string, run: () => Promise<void>) => {
	let line = `pass ${name}`;
	try {
		await run();
	} catch (error) {
		failed++;
		line = `FAIL ${name}: ${error instanceof Error ? error.message.split("\n").slice(0, 6).join(" ") : error}`;
	}
	console.log(line);
	appendFileSync(join(proof, "tests.txt"), `${line}\n`);
	picturing = true;
	await page.screenshot({
		caret: "initial",
		path: join(proof, `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`),
	});
	await page.waitForTimeout(50);
	picturing = false;
};
const until = async <T>(read: () => Promise<T>, done: (value: T) => boolean) => {
	for (let tries = 0; ; tries++) {
		const value = await read();
		if (done(value)) {
			return value;
		}
		assert.ok(tries < 100, `still ${JSON.stringify(value)}`);
		await page.waitForTimeout(100);
	}
};

await step("opens the grid", async () => {
	await page.goto(url);
	await card("Ann").locator("[data-composer-field]").waitFor();
	await page.locator('[data-kurowire-member="Bob"]').waitFor();
	await press("Shift+!");
	await page.waitForTimeout(600);
});
await step("writes to an operator, and its task goes round", async () => {
	await card("Boss").locator("[data-composer-field] [contenteditable]").click();
	await page.keyboard.type("Have it looked at");
	await page.keyboard.press("Enter");
	await card("Boss").getByText("All good.").waitFor();
	await card("Ann").getByText("Looked.").first().waitFor();
});
await step("moves a card by its head, and undoes it", async () => {
	const { x } = await w.agent("Ann");
	const box = (await card("Ann").locator("header strong").boundingBox())!;
	await page.mouse.move(box.x + 5, box.y + 5);
	await page.mouse.down();
	await page.mouse.move(box.x + 5, box.y + 160, { steps: 12 });
	await page.mouse.up();
	await until(
		() => w.agent("Ann"),
		(ann) => ann.y > 50,
	);
	await press("Meta+z");
	await until(
		() => w.agent("Ann"),
		(ann) => ann.x === x && ann.y === 0,
	);
});
await step("opens an agent large by a double click, and closes it", async () => {
	await card("Ann").locator("header strong").dblclick();
	await page.locator("[data-kurowire-large] [data-composer-field]").waitFor();
	await press("Escape");
	await page.locator("[data-kurowire-large]").waitFor({ state: "detached" });
});
await step("reads one of a cell beside the others", async () => {
	await page.locator('[data-kurowire-member="Bob"] button').first().click();
	await page.locator("[data-kurowire-reader] [data-composer-field]").waitFor();
	await page.locator("[data-kurowire-reader-close]").click();
});
await step("offers the card's menu on a right click, and collapses", async () => {
	await card("Ann").locator("header strong").click({ button: "right" });
	await page.getByRole("menuitem", { name: /^Collapse/ }).click();
	await until(
		() => page.locator('[data-kurowire-name="Ann"][data-collapsed]').count(),
		(count) => count === 1,
	);
	await press("c");
	await until(
		() => page.locator('[data-kurowire-name="Ann"][data-collapsed]').count(),
		(count) => count === 0,
	);
});
await step("spawns an agent by its form", async () => {
	await press("a");
	await page.locator('[data-kurowire-dialog="agent"] [data-kurowire-field="name"]').fill("Dee");
	await page.locator('[data-kurowire-dialog="agent"] [data-kurowire-submit]').click();
	await card("Dee").waitFor();
});
await step("writes in a note, and goes on while agents arrive", async () => {
	const note = page.locator('[data-kurowire-card][data-kind="pin"]');
	await press("Shift+!");
	await page.waitForTimeout(600);
	await note.getByRole("button", { name: "Edit" }).click();
	const field = note.locator("[contenteditable]").first();
	await field.click();
	await page.keyboard.press("Meta+ArrowDown");
	let said = "Build it.";
	for (let n = 0; n < 4; n++) {
		await w.as(({ edit }, ctx) => edit.addAgent({ name: `Eve ${n}`, x: 0, y: 640 + n * 380 }, ctx));
		// Without a pause: a card takes the caret for some milliseconds only.
		for (let word = 0; word < 40; word++) {
			await page.keyboard.insertText(` ${n}.${word}`);
			said += ` ${n}.${word}`;
			await page.waitForTimeout(8);
		}
	}
	await until(
		() => field.innerText(),
		(text) => text.includes(said),
	);
	assert.equal(await page.locator("[data-kurowire-dialog]").count(), 0);
});
await step("zooms and goes far", async () => {
	await press("Shift+!");
	await page.waitForTimeout(500);
	for (let n = 0; n < 4; n++) {
		await press("-");
	}
	await page.waitForTimeout(500);
});
await step("wears neon", async () => {
	await press("Shift+!");
	await press("Shift+N");
	await page.waitForTimeout(900);
	assert.ok(await page.evaluate(() => document.documentElement.hasAttribute("data-kurowire-neon")));
});
await step("reads in the dark", async () => {
	await press("Shift+N");
	await page.emulateMedia({ colorScheme: "dark" });
	await page.waitForTimeout(900);
	assert.ok(!(await page.evaluate(() => document.documentElement.hasAttribute("data-kurowire-neon"))));
});
await step("wrote no error to the page", async () => assert.ok(errors.length === 0, errors.join(" | ")));
await browser.close();
await close();
process.exit(failed === 0 ? 0 : 1);
