// The grid in a browser, on a Pi of its own with a scripted model: what a person does, start to end. Runs when asked:
// PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import { BROWSER_SKIP, SHOTS } from "@earendil-works/pi-roam/v1/testing";
import { sure } from "../sure.ts";
import { type Desk, desk } from "./desk.ts";
import {
	CARD,
	CELL,
	card,
	composer,
	countOf,
	dialog,
	field,
	found,
	head,
	item,
	LARGE,
	STAGE,
	sectorRow,
	submit,
	text,
} from "./elements.ts";
import { type Hands, noErrors } from "./hands.ts";
import { assign, call, type World } from "./kit.ts";
import { named, sorted } from "./lists.ts";

const LINK = "[data-kurowire-link]";

describe("the grid", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	const shot = (name: string) => h.page.browser.screenshot(join(SHOTS, `kurowire-${name}.png`));
	/** Writes to an agent in its card, and sends it. */
	const tell = async (name: string, words: string) => {
		await h.click(composer(name));
		await h.write(words);
		await h.key("Enter");
	};

	before(async () => {
		d = await desk({ dark: process.env.KUROWIRE_DARK === "1" });
		({ h, w } = d);
	});
	after(() => d?.close());

	it("starts from a goal: an operator takes it, and its crew comes into view as it is spawned", async () => {
		await h.thereAre(1, "[data-kurowire-goal]");
		await shot("00-goal");
		await h.fill("[data-kurowire-goal]", "Ship passwordless login");
		await h.key("Enter");
		await h.thereAre(1, `${CARD}[data-operator]`);
		const operator = sure((await w.agents())[0]);
		assert.deepEqual([operator.role, operator.operator], ["Operator", true]);
		await w.heard(operator.id, /Ship passwordless login/u);
		// Its crew comes: every card of it is on the screen, though nobody moved the view.
		await w.as(async ({ edit }, ctx) => {
			for (const name of ["Ada", "Bea", "Cid"]) {
				await edit.addAgent({ name, linkTo: [operator.id] }, ctx);
			}
		});
		await h.thereAre(4, CARD);
		await h.see(`(() => {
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
			await h.gridKey("N", { shift: true });
		}
		await h.thereAre(4, "[data-kurowire-start]");
		await shot("01-empty");
		await h.click('[data-kurowire-start="Build and review"]');
		await h.see(`${countOf(CARD)} === 3 && ${countOf(LINK)} === 3`);
		await h.thereAre(3, `${CARD} [data-composer-field]`);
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
		await h.thereAre(2, "[data-kurowire-flow]");
		// Every line with work on it moves, all on one beat; none glows but in neon.
		await h.see(`(() => {
			const all = [...document.querySelectorAll("svg g[data-flowing]")].flatMap((each) => each.getAnimations({ subtree: true }));
			return all.length === 2 && all.every((each) => each.playState === "running" && each.startTime === 0);
		})()`);
		await nap(700);
		await shot("03-working");
		assert.match(await h.words(`${card("Kaito")} header`), /Waiting on Iris/u);
		assert.match(await h.words(sectorRow("Core")), /Writing slugify.*40%/u);
		await h.thereAre(0, "[data-kurowire-flow]");
		await h.says(card("Nova"), "seven tests");
		// What a card hosts keeps its own look: its lists have their marks.
		const list = `${card("Nova")} ul:has(> li)`;
		await h.there(list);
		assert.equal(await h.js(`getComputedStyle(${found(list)}).listStyleType`), "disc");
		await h.click("[data-kurowire-activity]");
		await h.thereAre(2, "[data-kurowire-task]");
		await shot("04-activity");
		await h.click("[data-kurowire-activity]");
	});

	it("moves a card, snapping, and takes it back", async () => {
		const { x } = await w.agent("Iris");
		const at = await h.at(head("Iris"));
		await h.drag(at, [{ x: at.x + 170, y: at.y + 40 }]);
		const moved = named(await w.settled("agents", (all) => named(all, "Iris").x !== x), "Iris");
		assert.equal(moved.x % 10, 0);
		await h.gridKey("z", { meta: true });
		await w.settled("agents", (all) => named(all, "Iris").x === x);
	});

	it("removes a link and draws it again from a port", async () => {
		const wire = sorted([(await w.agent("Nova")).id, (await w.agent("Iris")).id]).join(" ");
		await h.js(
			`document.querySelector('[data-kurowire-link="${wire}"]').dispatchEvent(new MouseEvent("click", { bubbles: true }))`,
		);
		await h.thereAre(1, "[data-kurowire-cut]");
		await shot("05-link");
		await h.click("[data-kurowire-cut]");
		await w.settled("links", (all) => all.length === 2);
		const port = `${card("Nova")} [data-kurowire-port="right"]`;
		await h.js(`${found(port)}.style.opacity = 1`);
		const from = await h.at(port);
		const to = await h.at(`${card("Iris")} header`);
		await h.grab(from);
		await h.carry(from, { x: to.x, y: to.y + 60 });
		await shot("06-linking");
		await h.drop({ x: to.x, y: to.y + 60 });
		await w.settled("links", (all) => all.length === 3);
	});

	it("groups agents into a cell, and the menu offers what one can do", async () => {
		await h.select("Kaito", "Iris");
		await h.gridKey("g", { meta: true });
		await h.thereAre(1, CELL);
		await h.gridKey("Escape");
		await h.thereAre(2, "[data-kurowire-member]");
		await h.click("[data-kurowire-cell-menu]");
		await h.see(`${countOf('[role="menuitem"]')} > 4`);
		await shot("07-cell-menu");
		await h.key("Escape");
		await h.thereAre(0, '[role="menuitem"]');
		// Each back in its own card, where it was.
		await h.gridKey("z", { meta: true });
		await h.see(`${countOf(CELL)} === 0 && ${countOf(CARD)} === 3`);
	});

	it("opens a sector on a branch of its own, works there, and merges it", { timeout: 60_000 }, async () => {
		await h.gridKey("t");
		await h.thereAre(1, dialog("sector"));
		await h.fill(field("sector"), "Fix login");
		await shot("08-sector");
		await h.key("Enter");
		const row = sectorRow("Fix login");
		await h.see(`${countOf(row)} === 1 && ${countOf("[data-kurowire-sector-bar]")} === 1`);
		await shot("09-sector-empty");
		await h.click("[data-kurowire-add-agent]");
		await h.thereAre(1, dialog("agent"));
		await h.click('[data-kurowire-role="Builder"]');
		await h.fill(field("name"), "Fixer");
		await shot("10-agent");
		await h.click(submit("agent"));
		await h.thereAre(1, card("Fixer"));
		const fixer = await w.agent("Fixer");
		await w.scripted(fixer.id, [
			call("bash", { command: "echo fixed > a.txt && echo new > b.txt" }),
			call("report_status", { text: "Login redirect fixed", state: "review", progress: 1 }),
			"The redirect is fixed.",
		]);
		await tell("Fixer", "Fix the login redirect");
		await h.says("[data-kurowire-sector-bar]", "2 uncommitted");
		await shot("11-sector-working");
		await h.click("[data-kurowire-merge]");
		await h.thereAre(1, "[data-kurowire-commit]");
		await shot("12-merge");
		await h.click("[data-kurowire-commit]");
		await h.thereAre(0, "[data-kurowire-commit]");
		await h.see(`!${found(submit("merge"))}.disabled`);
		await h.click(submit("merge"));
		await h.thereAre(0, row);
		assert.equal(await readFile(join(w.folder, "a.txt"), "utf8"), "fixed\n");
		assert.ok(existsSync(join(w.folder, "b.txt")));
		await h.thereAre(3, CARD);
	});

	it("says who is who from far away, and tidies up", async () => {
		await h.gridKey("T", { shift: true });
		await nap(600);
		await shot("13-tidy");
		for (let n = 0; n < 5; n++) {
			await h.gridKey("-");
		}
		await h.thereAre(3, `${CARD}[data-far]`);
		await nap(300);
		await shot("14-far");
		await h.gridKey("!", { shift: true });
		await h.thereAre(0, `${CARD}[data-far]`);
	});

	it("takes an agent off, and puts it back as it was", async () => {
		await h.click(head("Iris"));
		await h.gridKey("Backspace");
		const undo = text("[data-kurowire-toast] button", "Undo");
		await h.see(`${countOf(CARD)} === 2 && ${found(undo)} !== undefined`);
		await shot("15-removed");
		await h.click(undo);
		await h.thereAre(3, CARD);
		await w.settled("links", (all) => all.length === 3);
	});

	it("opens an agent large, and adds a note both can write in", async () => {
		await h.click(head("Nova"));
		await h.gridKey("f");
		await h.thereAre(1, `${LARGE} [data-composer-field]`);
		await shot("16-large");
		await h.gridKey("Escape");
		await h.thereAre(0, LARGE);
		await h.gridKey("n");
		await h.thereAre(1, dialog("note"));
		await h.key("Enter");
		await h.thereAre(1, `${CARD}[data-kind="pin"]`);
		await nap(700);
		await shot("17-note");
		assert.equal((await w.settled("pins")).length, 1);
	});

	it("offers protocols, daemons and settings", async () => {
		await h.gridKey("b");
		await h.thereAre(8, "[data-kurowire-protocol]");
		await shot("18-protocols");
		await h.key("Escape");
		await h.thereAre(0, "[data-kurowire-dialog]");
		await h.click("[data-kurowire-more]");
		await h.click(item("Daemons"));
		await h.thereAre(1, dialog("daemons"));
		await shot("19-daemons");
		await h.key("Escape");
		await h.thereAre(0, "[data-kurowire-dialog]");
		await h.click("[data-kurowire-more]");
		await h.click(item("Grid settings"));
		await h.thereAre(1, '[data-kurowire-toggle="operators-merge"]');
		await shot("20-settings");
		await h.click('[data-kurowire-toggle="operators-merge"]');
		await w.settled("settings", ({ operatorsMerge }) => operatorsMerge);
	});

	it("wears the neon theme when asked, and takes it off", async () => {
		await h.key("Escape");
		await h.thereAre(0, "[data-kurowire-dialog]");
		const ground = `getComputedStyle(${found(STAGE)}).backgroundColor`;
		const calm = await h.js<string>(ground);
		await h.gridKey("N", { shift: true });
		await h.there("html[data-kurowire-neon]");
		assert.equal(await h.js(ground), "rgb(5, 7, 11)");
		// What the grid hosts wears it too.
		const words = `getComputedStyle(${found(`${CARD} [data-composer-field]`)}).color`;
		assert.equal(await h.js(words), "rgb(220, 236, 247)");
		await nap(400);
		await shot("21-neon");
		await h.click("[data-kurowire-more]");
		await h.thereAre(1, "[data-kurowire-neon-toggle]");
		await shot("22-neon-menu");
		await h.click("[data-kurowire-neon-toggle]");
		await h.gone("html[data-kurowire-neon]");
		assert.equal(await h.js(ground), calm);
	});

	it("keeps the caret where the person writes while many other agents arrive", { timeout: 60_000 }, async () => {
		await h.key("Escape");
		await h.thereAre(0, "[data-kurowire-dialog]");
		await h.gridKey("!", { shift: true });
		// The dialog gives the focus back as it goes; the person presses after that.
		await nap(500);
		await h.click(composer("Nova"));
		const isWriting = `${found(composer("Nova"))}.contains(document.activeElement)`;
		await h.see(isWriting);
		await h.write("Half a sent");
		// The press that put it there is long past: what comes now is not the person's doing.
		await nap(900);
		const operator = await w.agent("Nova");
		await w.as(async ({ edit }, ctx) => {
			for (let n = 0; n < 12; n++) {
				await edit.addAgent(
					{ name: `Extra ${n}`, x: operator.x + (n % 4) * 460, y: operator.y + 560 + Math.floor(n / 4) * 560 },
					ctx,
				);
			}
		});
		await h.see(`${countOf(CARD)} >= 15`);
		await nap(1500);
		assert.ok(await h.js(isWriting), "the caret left the field");
		await h.write("ence");
		assert.equal((await h.words(composer("Nova"))).trim(), "Half a sentence");
	});

	it("wrote no error to the page", () => noErrors(h));
});
