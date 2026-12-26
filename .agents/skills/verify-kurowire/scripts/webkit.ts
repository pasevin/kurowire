// The grid in WebKit, the engine of Pi's Mac app: the main things a person does, by mouse and keys, and pictures in
// light, dark and neon to look at. The suites themselves run in Chromium.
//
//   verify webkit
// biome-ignore-all lint/suspicious/noMisplacedAssertion: a step is a test here, and the next ones run though it failed
import assert from "node:assert/strict";
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as nap } from "node:timers/promises";
import { webkit } from "playwright-core";
import { sure } from "../../../../sure.ts";
import { desk } from "../../../../test/desk.ts";
import {
	card,
	collapsed,
	composer,
	dialog,
	field,
	head,
	LARGE,
	member,
	NOTE,
	READER,
	STAGE,
	submit,
} from "../../../../test/elements.ts";
import { assign, call } from "../../../../test/kit.ts";
import { slug } from "../../../../test/proof.ts";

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
const ann = await w.add("Ann", [call("bash", { command: "sleep 2" }), "Looked.", "ok"], {
	x: 520,
	y: 0,
	role: "Builder",
});
await w.add("Bob", ["ok"], { cell, role: "Tester" });
await w.add("Cy", ["ok"], { cell });
await w.as(({ edit }, ctx) => edit.addNote({ name: "Plan", text: "# Plan\n\nBuild it.", x: 1040, y: 420 }, ctx));
await w.as(({ edit }, ctx) => edit.link({ a: boss, b: ann }, ctx));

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
page.setDefaultTimeout(15_000);
const errors: string[] = [];
page.on("pageerror", (error) => errors.push(error.message));
// Playwright puts a stylesheet of its own on the page for each picture, which Pi's page refuses.
let picturing = false;
page.on("console", (said) => said.type() === "error" && !picturing && errors.push(said.text()));

/** Waits until the page has drawn what it was told before. */
const drawn = () =>
	page.evaluate(async () => {
		await new Promise(requestAnimationFrame);
		await new Promise(requestAnimationFrame);
	});
/** Waits until nothing is on its way any more: the view stands still, and no colour changes. */
const calm = () =>
	page.evaluate(async () => {
		const view = () => document.querySelector("[data-kurowire-stage] > div")?.getAttribute("style");
		// Those of what isn't drawn just now stay on the list when they are over.
		const isChanging = () =>
			document.getAnimations().some((each) => each instanceof CSSTransition && each.playState === "running");
		let [last, since] = [view(), performance.now()];
		while (performance.now() - since < 200) {
			await new Promise(requestAnimationFrame);
			if (isChanging() || view() !== last) {
				[last, since] = [view(), performance.now()];
			}
		}
	});
/** Presses a key with the focus on the grid. */
const press = async (key: string) => {
	await page.locator(STAGE).focus();
	// The keys are the grid's once the page has drawn that the field one wrote in was left.
	await drawn();
	await page.keyboard.press(key);
};
const until = async <T>(read: () => Promise<T>, done: (value: T) => boolean) => {
	for (let tries = 0; ; tries++) {
		const value = await read();
		if (done(value)) {
			return value;
		}
		assert.ok(tries < 100, `still ${JSON.stringify(value)}`);
		await nap(100);
	}
};

/** A step that hangs is a failure like any other. */
const aMinute = async () => {
	await nap(60_000);
	throw new Error("not within a minute");
};
const failed: string[] = [];
/** Does `run`, and takes a picture of the page once that is at rest again. */
const step = async (name: string, run: () => Promise<void>) => {
	const toRest = async () => {
		await run();
		await calm();
	};
	let line = `pass ${name}`;
	try {
		await Promise.race([toRest(), aMinute()]);
	} catch (error) {
		failed.push(name);
		line = `FAIL ${name}: ${error instanceof Error ? error.message.split("\n").slice(0, 6).join(" ") : error}`;
	}
	console.log(line);
	appendFileSync(join(proof, "tests.txt"), `${line}\n`);
	picturing = true;
	await page.screenshot({ caret: "initial", path: join(proof, `${slug(name)}.png`) });
	// What the page said of the picture is here once it answers again.
	await drawn();
	picturing = false;
};

await step("opens the grid", async () => {
	await page.goto(url);
	await page.locator(`${card("Ann")} [data-composer-field]`).waitFor();
	await page.locator(member("Bob")).waitFor();
	await press("Shift+!");
});
await step("writes to an operator, and its task goes round", async () => {
	await page.locator(composer("Boss")).click();
	await page.keyboard.type("Have it looked at");
	await page.keyboard.press("Enter");
	await page.locator(card("Boss")).getByText("All good.").waitFor();
	await page.locator(card("Ann")).getByText("Looked.").first().waitFor();
});
await step("moves a card by its head, and undoes it", async () => {
	const { x } = await w.agent("Ann");
	const box = sure(await page.locator(head("Ann")).boundingBox());
	await page.mouse.move(box.x + 5, box.y + 5);
	await page.mouse.down();
	await page.mouse.move(box.x + 5, box.y + 160, { steps: 12 });
	await page.mouse.up();
	await until(
		() => w.agent("Ann"),
		(now) => now.y > 50,
	);
	await press("Meta+z");
	await until(
		() => w.agent("Ann"),
		(now) => now.x === x && now.y === 0,
	);
});
await step("opens an agent large by a double click, and closes it", async () => {
	await page.locator(head("Ann")).dblclick();
	await page.locator(`${LARGE} [data-composer-field]`).waitFor();
	await press("Escape");
	await page.locator(LARGE).waitFor({ state: "detached" });
});
await step("reads one of a cell beside the others", async () => {
	await page
		.locator(`${member("Bob")} button`)
		.first()
		.click();
	await page.locator(`${READER} [data-composer-field]`).waitFor();
	await page.locator("[data-kurowire-reader-close]").click();
});
await step("offers the card's menu on a right click, and collapses", async () => {
	await page.locator(head("Ann")).click({ button: "right" });
	await page.getByRole("menuitem", { name: "Collapse" }).click();
	await page.locator(collapsed("Ann")).waitFor();
	await press("c");
	await page.locator(collapsed("Ann")).waitFor({ state: "detached" });
});
await step("spawns an agent by its form", async () => {
	await press("a");
	await page.locator(`${dialog("agent")} ${field("name")}`).fill("Dee");
	await page.locator(submit("agent")).click();
	await page.locator(card("Dee")).waitFor();
});
await step("writes in a note, and goes on while agents arrive", async () => {
	const note = page.locator(NOTE);
	await press("Shift+!");
	await calm();
	await note.getByRole("button", { name: "Edit" }).click();
	const words = note.locator("[contenteditable]").first();
	await words.click();
	await page.keyboard.press("Meta+ArrowDown");
	let said = "Build it.";
	for (let n = 0; n < 4; n++) {
		await w.as(({ edit }, ctx) => edit.addAgent({ name: `Eve ${n}`, x: 0, y: 640 + n * 380 }, ctx));
		// Without a pause: a card takes the caret for some milliseconds only.
		for (let word = 0; word < 40; word++) {
			await page.keyboard.insertText(` ${n}.${word}`);
			said += ` ${n}.${word}`;
			await nap(8);
		}
	}
	await until(
		() => words.innerText(),
		(text) => text.includes(said),
	);
	assert.equal(await page.locator("[data-kurowire-dialog]").count(), 0);
});
await step("zooms and goes far", async () => {
	await press("Shift+!");
	await calm();
	for (let n = 0; n < 4; n++) {
		await press("-");
	}
});
const isNeon = () => page.evaluate(() => document.documentElement.hasAttribute("data-kurowire-neon"));
await step("wears neon", async () => {
	await press("Shift+!");
	await press("Shift+N");
	await until(isNeon, Boolean);
	await calm();
	assert.ok(await isNeon());
});
await step("reads in the dark", async () => {
	await press("Shift+N");
	await until(isNeon, (neon) => !neon);
	await page.emulateMedia({ colorScheme: "dark" });
	await calm();
	assert.ok(!(await isNeon()));
});
await step("wrote no error to the page", async () => assert.ok(errors.length === 0, errors.join(" | ")));
await browser.close();
await close();
process.exit(failed.length === 0 ? 0 : 1);
