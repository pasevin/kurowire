// The grid in a browser, on a Pi of its own with a scripted model: what a person does, start to end. Runs when asked:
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
import { assign, call, closePage, pluginCopy, type World, world } from "./kit.ts";
import { proven } from "./proof.ts";

describe("the grid", { skip: BROWSER_SKIP }, () => {
	let page: OpenedPage;
	let w: World;
	let plugin: string;
	const shot = (name: string) => page.browser.screenshot(join(SHOTS, `kurowire-${name}.png`));
	const q = (selector: string) => JSON.stringify(selector);
	const count = (selector: string) => `document.querySelectorAll(${q(selector)}).length`;
	const card = (name: string) => `[data-kurowire-name="${name}"]`;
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
		await page.browser.evaluate(`document.querySelector("[data-kurowire-stage]").focus()`);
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
	const comes = async (done: () => Promise<boolean>) => {
		for (let tries = 0; tries < 100; tries++) {
			if (await done()) {
				return;
			}
			await new Promise((next) => setTimeout(next, 100));
		}
		throw new Error("it never came to that");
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
				colorScheme: process.env.KUROWIRE_DARK === "1" ? "dark" : "light",
			},
			context,
		);
		proven(page.browser);
		w = await world(page.server);
		await page.open(targetPath([w.pi, w.home], { kind: "thing", workspace: w.home, thing: w.grid }));
	});
	after(async () => {
		if (page !== undefined) {
			await closePage(page);
		}
		await w?.close();
		await rm(plugin, { recursive: true, force: true });
	});

	it("starts from a goal: an operator takes it, and its crew comes into view as it is spawned", async () => {
		await see(`${count("[data-kurowire-goal]")} === 1`);
		await shot("00-goal");
		await fill("[data-kurowire-goal]", "Ship passwordless login");
		await page.browser.enter();
		await see(`${count("[data-kurowire-card][data-operator]")} === 1`);
		const [operator] = await w.agents();
		assert.deepEqual([operator!.role, operator!.operator], ["Operator", true]);
		await comes(async () => (await w.said(operator!.id)).some((one) => /Ship passwordless login/.test(one.text)));
		// Its crew comes: every card of it is on the screen, though nobody moved the view.
		await w.as(async ({ edit }, ctx) => {
			for (const name of ["Ada", "Bea", "Cid"]) {
				await edit.addAgent({ name, linkTo: [operator!.id] }, ctx);
			}
		});
		await see(`${count("[data-kurowire-card]")} === 4`);
		await see(`(() => {
			const stage = document.querySelector("[data-kurowire-stage]").getBoundingClientRect();
			return [...document.querySelectorAll("[data-kurowire-card]")].every((card) => {
				const box = card.getBoundingClientRect();
				return box.left >= stage.left && box.right <= stage.right && box.top >= stage.top && box.bottom <= stage.bottom;
			});
		})()`);
		await shot("00-crew");
		const all = (await w.agents()).map(({ id }) => id);
		await w.as(({ edit }, ctx) => edit.remove({ ids: all, archive: true }, ctx));
	});

	it("starts from a protocol on an empty grid", async () => {
		if (process.env.KUROWIRE_NEON === "1") {
			await see(`${count("[data-kurowire-stage]")} === 1`);
			await key("N", "KeyN", 8, 78);
		}
		await see(`${count("[data-kurowire-start]")} === 4`);
		await shot("01-empty");
		await click('[data-kurowire-start="Build and review"]');
		await see(`${count("[data-kurowire-card]")} === 3 && ${count("[data-kurowire-link]")} === 3`);
		await see(`${count("[data-kurowire-card] [data-composer-field]")} === 3`);
		await shot("02-cell");
	});

	it("shows a job going round, and who waits on whom", { timeout: 60_000 }, async () => {
		const id = async (name: string) => (await w.agent(name)).id;
		await w.scripted(await id("Nova"), [
			assign([{ to: "Kaito", title: "Write slugify", details: "Write slugify(text) and have it reviewed." }]),
			"Kaito is on it.",
			"slugify is written and reviewed:\n\n- one function\n- seven tests",
		]);
		await w.scripted(await id("Kaito"), [
			call("report_status", { text: "Writing slugify", state: "working", progress: 0.4 }),
			assign([{ to: "Iris", title: "Review slugify", details: "Look at slugify." }]),
			"Waiting for the review.",
			"slugify is done. The review found nothing.",
		]);
		await w.scripted(await id("Iris"), [call("bash", { command: "sleep 3" }), "No findings."]);
		await tell("Nova", "Build a slugify function");
		await see(`${count("[data-kurowire-flow]")} === 2`);
		// Every line with work on it moves, all on one beat; none glows but in neon.
		await see(`(() => {
			const all = [...document.querySelectorAll("svg g[data-flowing]")].flatMap((each) => each.getAnimations({ subtree: true }));
			return all.length === 2 && all.every((each) => each.playState === "running" && each.startTime === 0);
		})()`);
		await new Promise((next) => setTimeout(next, 700));
		await shot("03-working");
		assert.match(await text(`${card("Kaito")} header`), /Waiting on Iris/);
		assert.match(await text('[data-kurowire-show-sector="Core"]'), /Writing slugify.*40%/);
		await see(`${count("[data-kurowire-flow]")} === 0`);
		await see(`document.querySelector(${q(card("Nova"))}).textContent.includes("seven tests")`);
		// What a card hosts keeps its own look: its lists have their marks.
		const marks = `getComputedStyle(document.querySelector(${q(`${card("Nova")} ul:has(> li)`)})).listStyleType`;
		await see(`document.querySelector(${q(`${card("Nova")} ul:has(> li)`)}) !== null`);
		assert.equal(await page.browser.evaluate(marks), "disc");
		await click("[data-kurowire-activity]");
		await see(`${count("[data-kurowire-task]")} === 2`);
		await shot("04-activity");
		await click("[data-kurowire-activity]");
	});

	it("moves a card, snapping, and takes it back", async () => {
		const before = await w.agent("Iris");
		const at = await middle(`${card("Iris")} header strong`);
		await page.browser.drag(`${card("Iris")} header strong`, at.x + 170, at.y + 40);
		const [moved] = (await agents((all) => all.find((each) => each.name === "Iris")!.x !== before.x)).filter(
			(each) => each.name === "Iris",
		);
		assert.equal(moved!.x % 10, 0);
		await key("z", "KeyZ", 4, 90);
		await agents((all) => all.find((each) => each.name === "Iris")!.x === before.x);
	});

	it("removes a link and draws it again from a port", async () => {
		const [operator, reviewer] = [(await w.agent("Nova")).id, (await w.agent("Iris")).id];
		const wire = [operator, reviewer].sort().join(" ");
		await page.browser.evaluate(
			`document.querySelector('[data-kurowire-link="${wire}"]').dispatchEvent(new MouseEvent("click", { bubbles: true }))`,
		);
		await see(`${count("[data-kurowire-cut]")} === 1`);
		await shot("05-link");
		await click("[data-kurowire-cut]");
		await links(2);
		const to = await middle(`${card("Iris")} header`);
		await page.browser.evaluate(
			`document.querySelector(${q(`${card("Nova")} [data-kurowire-port="right"]`)}).style.opacity = 1`,
		);
		await page.browser.drag(`${card("Nova")} [data-kurowire-port="right"]`, to.x, to.y + 60, () =>
			shot("06-linking"),
		);
		await links(3);
	});

	it("groups agents into a cell, and the menu offers what one can do", async () => {
		await click(`${card("Kaito")} header strong`);
		await page.browser.evaluate(
			`document.querySelector(${q(`${card("Iris")} header`)}).dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, shiftKey: true, button: 0, pointerId: 1 }))`,
		);
		await see(`${count("[data-kurowire-card][data-selected]")} === 2`);
		await key("g", "KeyG", 4, 71);
		await see(`${count("[data-kurowire-cell]")} === 1`);
		await key("Escape", "Escape", 0, 27);
		await see(`${count("[data-kurowire-member]")} === 2`);
		await page.browser.evaluate(`document.querySelector("[data-kurowire-cell-menu]").click()`);
		await see(`${count('[role="menuitem"]')} > 4`);
		await shot("07-cell-menu");
		await page.browser.escape();
		await see(`${count('[role="menuitem"]')} === 0`);
		// Each back in its own card, where it was.
		await page.browser.evaluate(`document.querySelector("[data-kurowire-stage]").focus()`);
		await key("z", "KeyZ", 4, 90);
		await see(`${count("[data-kurowire-cell]")} === 0 && ${count("[data-kurowire-card]")} === 3`);
	});

	it("opens a sector on a branch of its own, works there, and merges it", { timeout: 60_000 }, async () => {
		await key("t", "KeyT", 0, 84);
		await see(`${count('[data-kurowire-dialog="sector"]')} === 1`);
		await fill('[data-kurowire-field="sector"]', "Fix login");
		await shot("08-sector");
		await page.browser.enter();
		await see(
			`${count('[data-kurowire-show-sector="Fix login"]')} === 1 && ${count("[data-kurowire-sector-bar]")} === 1`,
		);
		await shot("09-sector-empty");
		await click("[data-kurowire-add-agent]");
		await see(`${count('[data-kurowire-dialog="agent"]')} === 1`);
		await click('[data-kurowire-role="Builder"]');
		await fill('[data-kurowire-field="name"]', "Fixer");
		await shot("10-agent");
		await click('[data-kurowire-dialog="agent"] [data-kurowire-submit]');
		await see(`${count(card("Fixer"))} === 1`);
		const fixer = await w.agent("Fixer");
		await w.scripted(fixer.id, [
			call("bash", { command: "echo fixed > a.txt && echo new > b.txt" }),
			call("report_status", { text: "Login redirect fixed", state: "review", progress: 1 }),
			"The redirect is fixed.",
		]);
		await tell("Fixer", "Fix the login redirect");
		await see(`document.querySelector("[data-kurowire-sector-bar]").textContent.includes("2 uncommitted")`);
		await shot("11-sector-working");
		await click("[data-kurowire-merge]");
		await see(`${count("[data-kurowire-commit]")} === 1`);
		await shot("12-merge");
		await click("[data-kurowire-commit]");
		await see(`${count("[data-kurowire-commit]")} === 0`);
		await see(`!document.querySelector('[data-kurowire-dialog="merge"] [data-kurowire-submit]').disabled`);
		await click('[data-kurowire-dialog="merge"] [data-kurowire-submit]');
		await see(`${count('[data-kurowire-show-sector="Fix login"]')} === 0`);
		assert.equal(await readFile(join(w.folder, "a.txt"), "utf8"), "fixed\n");
		assert.ok(existsSync(join(w.folder, "b.txt")));
		await see(`${count("[data-kurowire-card]")} === 3`);
	});

	it("says who is who from far away, and tidies up", async () => {
		await key("T", "KeyT", 8, 84);
		await new Promise((next) => setTimeout(next, 600));
		await shot("13-tidy");
		for (let n = 0; n < 5; n++) {
			await key("-", "Minus", 0, 189);
		}
		await see(`${count("[data-kurowire-card][data-far]")} === 3`);
		await new Promise((next) => setTimeout(next, 300));
		await shot("14-far");
		await key("!", "Digit1", 8, 49);
		await see(`${count("[data-kurowire-card][data-far]")} === 0`);
	});

	it("takes an agent off, and puts it back as it was", async () => {
		await click(`${card("Iris")} header strong`);
		await key("Backspace", "Backspace", 0, 8);
		const undo = `[...document.querySelectorAll("[data-kurowire-toast] button")].find((each) => each.textContent === "Undo")`;
		await see(`${count("[data-kurowire-card]")} === 2 && ${undo} !== undefined`);
		await shot("15-removed");
		await page.browser.evaluate(`${undo}.click()`);
		await see(`${count("[data-kurowire-card]")} === 3`);
		await links(3);
	});

	it("opens an agent large, and adds a note both can write in", async () => {
		await click(`${card("Nova")} header strong`);
		await key("f", "KeyF", 0, 70);
		await see(`${count("[data-kurowire-large] [data-composer-field]")} === 1`);
		await shot("16-large");
		await key("Escape", "Escape", 0, 27);
		await see(`${count("[data-kurowire-large]")} === 0`);
		await key("n", "KeyN", 0, 78);
		await see(`${count('[data-kurowire-dialog="note"]')} === 1`);
		await page.browser.enter();
		await see(`${count('[data-kurowire-card][data-kind="pin"]')} === 1`);
		await new Promise((next) => setTimeout(next, 700));
		await shot("17-note");
		assert.equal((await state((read) => read.pins.value)).length, 1);
	});

	it("offers protocols, daemons and settings", async () => {
		await key("b", "KeyB", 0, 66);
		await see(`${count("[data-kurowire-protocol]")} === 8`);
		await shot("18-protocols");
		await page.browser.escape();
		await see(`${count("[data-kurowire-dialog]")} === 0`);
		await click("[data-kurowire-more]");
		await item("Daemons");
		await see(`${count('[data-kurowire-dialog="daemons"]')} === 1`);
		await shot("19-daemons");
		await page.browser.escape();
		await see(`${count("[data-kurowire-dialog]")} === 0`);
		await click("[data-kurowire-more]");
		await item("Grid settings");
		await see(`${count('[data-kurowire-toggle="operators-merge"]')} === 1`);
		await shot("20-settings");
		await click('[data-kurowire-toggle="operators-merge"]');
		await w.as(async ({ read }, ctx) =>
			until(read.settings, ({ operatorsMerge }) => operatorsMerge, within("the setting", ctx)),
		);
	});

	it("wears the neon theme when asked, and takes it off", async () => {
		await page.browser.escape();
		await see(`${count("[data-kurowire-dialog]")} === 0`);
		const ground = `getComputedStyle(document.querySelector("[data-kurowire-stage]")).backgroundColor`;
		const before = await page.browser.evaluate<string>(ground);
		await key("N", "KeyN", 8, 78);
		await see(`document.documentElement.hasAttribute("data-kurowire-neon")`);
		assert.equal(await page.browser.evaluate(ground), "rgb(5, 7, 11)");
		// What the grid hosts wears it too.
		const words = `getComputedStyle(document.querySelector("[data-kurowire-card] [data-composer-field]")).color`;
		assert.equal(await page.browser.evaluate(words), "rgb(220, 236, 247)");
		await new Promise((next) => setTimeout(next, 400));
		await shot("21-neon");
		await click("[data-kurowire-more]");
		await see(`${count("[data-kurowire-neon-toggle]")} === 1`);
		await shot("22-neon-menu");
		await click("[data-kurowire-neon-toggle]");
		await see(`!document.documentElement.hasAttribute("data-kurowire-neon")`);
		assert.equal(await page.browser.evaluate(ground), before);
	});

	it("keeps the caret where the person writes while many other agents arrive", { timeout: 60_000 }, async () => {
		await page.browser.escape();
		await see(`${count("[data-kurowire-dialog]")} === 0`);
		const field = `${card("Nova")} [data-composer-field] [contenteditable]`;
		await key("!", "Digit1", 8, 49);
		// The dialog gives the focus back as it goes; the person presses after that.
		await new Promise((next) => setTimeout(next, 500));
		await click(field);
		const writing = `document.querySelector(${q(field)}).contains(document.activeElement)`;
		await see(writing);
		await page.browser.call("Input.insertText", { text: "Half a sent" });
		// The press that put it there is long past: what comes now is not the person's doing.
		await new Promise((next) => setTimeout(next, 900));
		const operator = await w.agent("Nova");
		await w.as(async ({ edit }, ctx) => {
			for (let n = 0; n < 12; n++) {
				await edit.addAgent(
					{ name: `Extra ${n}`, x: operator.x + (n % 4) * 460, y: operator.y + 560 + Math.floor(n / 4) * 560 },
					ctx,
				);
			}
		});
		await see(`${count("[data-kurowire-card]")} >= 15`);
		await new Promise((next) => setTimeout(next, 1500));
		assert.ok(await page.browser.evaluate(writing), "the caret left the field");
		await page.browser.call("Input.insertText", { text: "ence" });
		assert.equal((await text(field)).trim(), "Half a sentence");
	});

	it("wrote no error to the page", () => assert.deepEqual(page.browser.errors, []));
});
