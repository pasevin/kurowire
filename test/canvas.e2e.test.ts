// The canvas in a browser, on a Pi of its own with a scripted model: what a person does, start to end. Runs when asked:
// PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, until } from "@earendil-works/pi-roam/v1";
import {
	BROWSER_SKIP,
	type OpenedPage,
	openPage,
	owner,
	SHOTS,
	TEST_MODEL_PROVIDER,
	targetPath,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import type { Agent, Link } from "../contract.ts";
import { call, handOff, pluginCopy, type World, world } from "./kit.ts";

describe("the canvas", { skip: BROWSER_SKIP }, () => {
	let page: OpenedPage;
	let w: World;
	let plugin: string;
	const shot = (name: string) => page.browser.screenshot(join(SHOTS, `relay-${name}.png`));
	const q = (selector: string) => JSON.stringify(selector);
	const count = (selector: string) => `document.querySelectorAll(${q(selector)}).length`;
	const card = (name: string) => `[data-relay-name="${name}"]`;
	const see = (expression: string) => page.browser.wait(expression);
	const click = (selector: string) => page.browser.click(selector);
	const text = (selector: string) =>
		page.browser.evaluate<string>(`document.querySelector(${q(selector)})?.textContent ?? ""`);
	const item = async (words: string) => {
		const found = `[...document.querySelectorAll('[role="menuitem"]')].find((each) => each.textContent.startsWith(${JSON.stringify(words)}))`;
		await see(`${found} !== undefined`);
		await page.browser.evaluate(`${found}.click()`);
	};
	const key = async (name: string, code: string, modifiers = 0, keyCode = 0) => {
		await page.browser.evaluate(`document.querySelector("[data-relay-stage]").focus()`);
		const press = {
			key: name,
			code,
			modifiers,
			windowsVirtualKeyCode: keyCode,
			...(name.length === 1 && modifiers === 0 ? { text: name } : {}),
		};
		await page.browser.call("Input.dispatchKeyEvent", { type: "keyDown", ...press });
		await page.browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...press });
	};
	const state = <T>(pick: (read: Parameters<Parameters<World["as"]>[0]>[0]["read"]) => T) =>
		w.as(async ({ read }) => pick(read));
	const links = (many: number) =>
		w.as(async ({ read }, ctx) =>
			until(read.links, (all) => all.length === many, within("the links", ctx)),
		) as Promise<Link[]>;
	const agents = (done: (all: Agent[]) => boolean) =>
		w.as(async ({ read }, ctx) => until(read.agents, done, within("the agents", ctx))) as Promise<Agent[]>;
	const middle = async (selector: string) => {
		const { x, y, width, height } = await page.browser.box(selector);
		return { x: x + width / 2, y: y + height / 2 };
	};
	const fill = async (selector: string, words: string) => {
		await see(`document.querySelector(${q(selector)}) !== null`);
		await page.browser.evaluate(
			`(() => { const e = document.querySelector(${q(selector)}); e.focus(); e.select(); })()`,
		);
		await page.browser.call("Input.insertText", { text: words });
	};
	const tell = async (name: string, words: string) => {
		const field = `${card(name)} [data-composer-field] [contenteditable]`;
		await see(`document.querySelector(${q(field)}) !== null`);
		await page.browser.type(field, words);
		await page.browser.enter();
	};

	before(async () => {
		plugin = await pluginCopy();
		page = await openPage(
			{
				plugins: [plugin, TEST_MODEL_PROVIDER],
				as: owner,
				viewport: { width: 1680, height: 980, phone: false },
				idleMs: 60_000,
				colorScheme: process.env.RELAY_DARK === "1" ? "dark" : "light",
			},
			context,
		);
		w = await world(page.server);
		await page.open(targetPath([w.pi, w.home], { kind: "thing", workspace: w.home, thing: w.canvas }));
	});
	after(async () => {
		await page?.close(context);
		await w?.close();
		await rm(plugin, { recursive: true, force: true });
	});

	it("starts from a blueprint on an empty canvas", async () => {
		await see(`${count("[data-relay-start]")} === 4`);
		await shot("01-empty");
		await click('[data-relay-start="Build and review"]');
		await see(`${count("[data-relay-card]")} === 3 && ${count("[data-relay-link]")} === 3`);
		await see(`${count("[data-relay-card] [data-composer-field]")} === 3`);
		await shot("02-team");
	});

	it("shows a job going round, and who waits on whom", { timeout: 60_000 }, async () => {
		const id = async (name: string) => (await w.agent(name)).id;
		await w.scripted(await id("Lead"), [
			handOff([{ to: "Builder", title: "Write slugify", task: "Write slugify(text) and have it reviewed." }]),
			"Builder is on it.",
			"slugify is written and reviewed.",
		]);
		await w.scripted(await id("Builder"), [
			call("report_status", { text: "Writing slugify", state: "working", progress: 0.4 }),
			handOff([{ to: "Reviewer", title: "Review slugify", task: "Look at slugify." }]),
			"Waiting for the review.",
			"slugify is done. The review found nothing.",
		]);
		await w.scripted(await id("Reviewer"), [call("bash", { command: "sleep 3" }), "No findings."]);
		await tell("Lead", "Build a slugify function");
		await see(`${count("[data-relay-flow]")} === 2`);
		await new Promise((next) => setTimeout(next, 700));
		await shot("03-working");
		assert.match(await text(`${card("Builder")} header`), /Waiting on Reviewer/);
		assert.match(await text('[data-relay-show-track="Main"]'), /Writing slugify/);
		await see(`${count("[data-relay-flow]")} === 0`);
		await see(`document.querySelector(${q(card("Lead"))}).textContent.includes("written and reviewed")`);
		await click("[data-relay-activity]");
		await see(`${count("[data-relay-handoff]")} === 2`);
		await shot("04-activity");
		await click("[data-relay-activity]");
	});

	it("moves a card, snapping, and takes it back", async () => {
		const before = await w.agent("Reviewer");
		const at = await middle(`${card("Reviewer")} header strong`);
		await page.browser.drag(`${card("Reviewer")} header strong`, at.x + 170, at.y + 40);
		const [moved] = (await agents((all) => all.find((each) => each.name === "Reviewer")!.x !== before.x)).filter(
			(each) => each.name === "Reviewer",
		);
		assert.equal(moved!.x % 10, 0);
		await key("z", "KeyZ", 4, 90);
		await agents((all) => all.find((each) => each.name === "Reviewer")!.x === before.x);
	});

	it("removes a link and draws it again from a port", async () => {
		const [lead, reviewer] = [(await w.agent("Lead")).id, (await w.agent("Reviewer")).id];
		const wire = [lead, reviewer].sort().join(" ");
		await page.browser.evaluate(
			`document.querySelector('[data-relay-link="${wire}"]').dispatchEvent(new MouseEvent("click", { bubbles: true }))`,
		);
		await see(`${count("[data-relay-unlink]")} === 1`);
		await shot("05-link");
		await click("[data-relay-unlink]");
		await links(2);
		const to = await middle(`${card("Reviewer")} header`);
		await page.browser.evaluate(
			`document.querySelector(${q(`${card("Lead")} [data-relay-port="right"]`)}).style.opacity = 1`,
		);
		await page.browser.drag(`${card("Lead")} [data-relay-port="right"]`, to.x, to.y + 60, () => shot("06-linking"));
		await links(3);
	});

	it("groups agents into a team, and the menu offers what one can do", async () => {
		await click(`${card("Builder")} header strong`);
		await page.browser.evaluate(
			`document.querySelector(${q(`${card("Reviewer")} header`)}).dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, shiftKey: true, button: 0, pointerId: 1 }))`,
		);
		await see(`${count("[data-relay-card][data-selected]")} === 2`);
		await key("g", "KeyG", 4, 71);
		await see(`${count("[data-relay-team]")} === 1`);
		await key("Escape", "Escape", 0, 27);
		await click(`${card("Builder")} [data-relay-menu]`);
		await see(`${count('[role="menuitem"]')} > 4`);
		await shot("07-team-menu");
		await page.browser.escape();
	});

	it("opens a track on a branch of its own, works there, and lands it", { timeout: 60_000 }, async () => {
		await key("t", "KeyT", 0, 84);
		await see(`${count('[data-relay-dialog="track"]')} === 1`);
		await fill('[data-relay-field="track"]', "Fix login");
		await shot("08-track");
		await page.browser.enter();
		await see(`${count('[data-relay-show-track="Fix login"]')} === 1 && ${count("[data-relay-track-bar]")} === 1`);
		await shot("09-track-empty");
		await click("[data-relay-add-agent]");
		await see(`${count('[data-relay-dialog="agent"]')} === 1`);
		await click('[data-relay-role="Builder"]');
		await fill('[data-relay-field="name"]', "Fixer");
		await shot("10-agent");
		await click('[data-relay-dialog="agent"] [data-relay-submit]');
		await see(`${count(card("Fixer"))} === 1`);
		const fixer = await w.agent("Fixer");
		await w.scripted(fixer.id, [
			call("bash", { command: "echo fixed > a.txt && echo new > b.txt" }),
			call("report_status", { text: "Login redirect fixed", state: "review", progress: 1 }),
			"The redirect is fixed.",
		]);
		await tell("Fixer", "Fix the login redirect");
		await see(`document.querySelector("[data-relay-track-bar]").textContent.includes("2 uncommitted")`);
		await shot("11-track-working");
		await click("[data-relay-land]");
		await see(`${count("[data-relay-commit]")} === 1`);
		await shot("12-land");
		await click("[data-relay-commit]");
		await see(`${count("[data-relay-commit]")} === 0`);
		await see(`!document.querySelector('[data-relay-dialog="land"] [data-relay-submit]').disabled`);
		await click('[data-relay-dialog="land"] [data-relay-submit]');
		await see(`${count('[data-relay-show-track="Fix login"]')} === 0`);
		assert.equal(await readFile(join(w.folder, "a.txt"), "utf8"), "fixed\n");
		assert.ok(existsSync(join(w.folder, "b.txt")));
		await see(`${count("[data-relay-card]")} === 3`);
	});

	it("says who is who from far away, and tidies up", async () => {
		await key("T", "KeyT", 8, 84);
		await new Promise((next) => setTimeout(next, 600));
		await shot("13-tidy");
		for (let n = 0; n < 5; n++) await key("-", "Minus", 0, 189);
		await see(`${count("[data-relay-card][data-far]")} === 3`);
		await new Promise((next) => setTimeout(next, 300));
		await shot("14-far");
		await key("!", "Digit1", 8, 49);
		await see(`${count("[data-relay-card][data-far]")} === 0`);
	});

	it("takes an agent off, and puts it back as it was", async () => {
		await click(`${card("Reviewer")} header strong`);
		await key("Backspace", "Backspace", 0, 8);
		const undo = `[...document.querySelectorAll("[data-relay-toast] button")].find((each) => each.textContent === "Undo")`;
		await see(`${count("[data-relay-card]")} === 2 && ${undo} !== undefined`);
		await shot("15-removed");
		await page.browser.evaluate(`${undo}.click()`);
		await see(`${count("[data-relay-card]")} === 3`);
		await links(3);
	});

	it("opens an agent large, and adds a note both can write in", async () => {
		await click(`${card("Lead")} header strong`);
		await key("f", "KeyF", 0, 70);
		await see(`${count("[data-relay-large] [data-composer-field]")} === 1`);
		await shot("16-large");
		await key("Escape", "Escape", 0, 27);
		await see(`${count("[data-relay-large]")} === 0`);
		await key("n", "KeyN", 0, 78);
		await see(`${count('[data-relay-dialog="note"]')} === 1`);
		await page.browser.enter();
		await see(`${count('[data-relay-card][data-kind="pin"]')} === 1`);
		await new Promise((next) => setTimeout(next, 700));
		await shot("17-note");
		assert.equal((await state((read) => read.pins.value)).length, 1);
	});

	it("offers blueprints, schedules and settings", async () => {
		await key("b", "KeyB", 0, 66);
		await see(`${count("[data-relay-blueprint]")} === 4`);
		await shot("18-blueprints");
		await page.browser.escape();
		await see(`${count("[data-relay-dialog]")} === 0`);
		await click("[data-relay-more]");
		await item("Schedules");
		await see(`${count('[data-relay-dialog="schedules"]')} === 1`);
		await shot("19-schedules");
		await page.browser.escape();
		await see(`${count("[data-relay-dialog]")} === 0`);
		await click("[data-relay-more]");
		await item("Canvas settings");
		await see(`${count('[data-relay-toggle="leads-land"]')} === 1`);
		await shot("20-settings");
		await click('[data-relay-toggle="leads-land"]');
		await w.as(async ({ read }, ctx) =>
			until(read.settings, ({ leadsLand }) => leadsLand, within("the setting", ctx)),
		);
	});

	it("keeps the caret where the person writes while many other agents arrive", { timeout: 60_000 }, async () => {
		await page.browser.escape();
		await see(`${count("[data-relay-dialog]")} === 0`);
		const field = `${card("Lead")} [data-composer-field] [contenteditable]`;
		await key("!", "Digit1", 8, 49);
		// The dialog gives the focus back as it goes; the person presses after that.
		await new Promise((next) => setTimeout(next, 500));
		await click(field);
		const writing = `document.querySelector(${q(field)}).contains(document.activeElement)`;
		await see(writing);
		await page.browser.call("Input.insertText", { text: "Half a sent" });
		// The press that put it there is long past: what comes now is not the person's doing.
		await new Promise((next) => setTimeout(next, 900));
		const lead = await w.agent("Lead");
		await w.as(async ({ edit }, ctx) => {
			for (let n = 0; n < 12; n++)
				await edit.addAgent(
					{ name: `Extra ${n}`, x: lead.x + (n % 4) * 460, y: lead.y + 560 + Math.floor(n / 4) * 560 },
					ctx,
				);
		});
		await see(`${count("[data-relay-card]")} >= 15`);
		await new Promise((next) => setTimeout(next, 1_500));
		assert.ok(await page.browser.evaluate(writing), "the caret left the field");
		await page.browser.call("Input.insertText", { text: "ence" });
		assert.equal((await text(field)).trim(), "Half a sentence");
	});

	it("wrote no error to the page", () => assert.deepEqual(page.browser.errors, []));
});
