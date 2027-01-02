// One finger on the grid as a desk has it: on a tablet. A phone has its own form (`phone.e2e.test.ts`). Runs with the browser tests: PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { type Desk, desk } from "./desk.ts";
import { CELL, card, dialog, head, item, member, SELECTED, sectorRow, talk } from "./elements.ts";
import { type Hands, noErrors, type Point } from "./hands.ts";
import type { World } from "./kit.ts";
import { named } from "./lists.ts";

const LONG = Array.from({ length: 60 }, (_, n) => `Line ${n}.`).join("\n\n");
const TALK = talk("Ann");
/** Longer than a finger is held before it lifts something. */
const HELD = 480;
const MENU = "[data-kurowire-context-menu]";
const GROUP = "[data-kurowire-group]";

describe("one finger on the grid", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	/** Where the grid is moved to, on the screen. */
	const view = () =>
		h.js<Point>(`(() => {
			const { e, f } = new DOMMatrix(getComputedStyle(document.querySelector("[data-kurowire-stage] > div")).transform);
			return { x: e, y: f };
		})()`);
	/** Where it is once it stands still. A large page takes a while until the first move of a finger is seen. */
	const rests = async () => {
		await nap(200);
		for (let was = await view(), tries = 0; tries < 60; tries++) {
			await nap(120);
			const now = await view();
			if (now.x === was.x && now.y === was.y) {
				return now;
			}
			was = now;
		}
		throw new Error("the grid never stands still");
	};
	const middle = async (what: string) => {
		const { left, top, width, height } = await h.box(what);
		return { x: left + width / 2, y: top + height / 2 };
	};
	const selected = () =>
		h.js<string>(`[...document.querySelectorAll('${SELECTED}')].map((each) => each.dataset.kurowireName).join()`);
	/** Shows `what` so near that it can be read, clear of the controls; `right`: that much of its right side more. */
	const near = async (what: string, right = 0) => {
		// Told to the stage itself: under the pointer a text could scroll instead.
		await h.js(`(() => {
			const stage = document.querySelector("[data-kurowire-stage]");
			const [all, box] = [stage.getBoundingClientRect(), document.querySelector(${JSON.stringify(what)}).getBoundingClientRect()];
			const deltaX = box.left + box.width / 2 - all.left - all.width / 2 + ${right};
			stage.dispatchEvent(new WheelEvent("wheel", { deltaX, deltaY: box.top - all.top - 130, cancelable: true }));
		})()`);
		await nap(450);
	};
	const lifts = () => h.fingers("touchEnd");
	/** Puts a finger down and holds it still. */
	const holds = async (at: Point) => {
		await h.fingers("touchStart", at);
		await nap(HELD);
	};
	const goes = async (from: Point, by: Point, steps = 6) => {
		for (let step = 1; step <= steps; step++) {
			await h.fingers("touchMove", { x: from.x + (by.x * step) / steps, y: from.y + (by.y * step) / steps });
			await nap(16);
		}
	};

	before(async () => {
		d = await desk({ tablet: true });
		({ h, w } = d);
		const ann = await w.add("Ann", [LONG], { x: 0, y: 0, w: 380, h: 420 });
		await w.tell(ann, "Go");
		await w.heard(ann, /Line 59/u);
		await w.add("Bob", ["ok"], { x: 0, y: 560, w: 380, h: 420 });
		await w.as(async ({ edit }, ctx) => {
			const { id } = await edit.makeCell({ name: "Pair", members: [], x: 480, y: 0 }, ctx);
			await edit.addAgent({ name: "Cy", cell: id }, ctx);
			const one = await edit.addNote({ name: "Plan", text: "# Plan", x: 480, y: 560 }, ctx);
			const two = await edit.addNote({ name: "Ideas", text: "# Ideas", x: 960, y: 560 }, ctx);
			await edit.groupNotes({ notes: [one.id, two.id], name: "Work" }, ctx);
			await edit.openSector({ name: "Side", kind: "shared" }, ctx);
		});
		await h.there(CELL);
		await h.there(GROUP);
		await h.page.browser.reload();
		await h.there(CELL);
		await h.there(GROUP);
	});
	beforeEach(async () => {
		// One that failed may have left a finger down.
		await lifts().catch(() => undefined);
		await h.key("Escape");
		await h.gridKey("0");
		await nap(420);
	});
	after(() => d?.close());

	it("moves the grid by a swipe where nothing is, throws it on, and stops it by the next touch", async () => {
		await near(card("Ann"));
		const { left, bottom } = await h.box(card("Ann"));
		const at = { x: Math.max(left + 40, 100), y: bottom + 60 };
		const was = await view();
		const end = await h.swipe(at, { x: 60, y: -180 });
		const now = await rests();
		// But for the little it went before it was a swipe.
		assert.ok(Math.abs(now.x - was.x - 60) < 14 && Math.abs(now.y - was.y + 180) < 34, JSON.stringify([was, now]));
		// It rested before it was lifted, however short that seemed: nothing is thrown.
		await nap(150);
		await lifts();
		assert.deepEqual(await rests(), now);
		await h.swipe(end, { y: 180 }, 6, true);
		const from = await view();
		const thrown = await rests();
		assert.ok(thrown.y - now.y > 180 + 40, `it stopped at once: ${JSON.stringify([now, from, thrown])}`);
		// Thrown again, it stands still once one touches it, and nothing else comes of that.
		await near(card("Ann"));
		await h.click(card("Ann"));
		const names = await selected();
		await h.swipe(at, { y: -200 }, 6, true);
		await h.fingers("touchStart", at);
		const held = await view();
		await nap(150);
		await lifts();
		assert.deepEqual(await view(), held);
		assert.equal(await selected(), names);
	});
	it("throws nothing for who asked for less motion", async () => {
		await h.page.browser.call("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		});
		try {
			await near(card("Ann"));
			const was = await view();
			await h.swipe(await middle(head("Ann")), { y: 150 }, 6, true);
			const now = await rests();
			assert.ok(now.y - was.y > 116 && now.y - was.y <= 150, JSON.stringify([was, now]));
		} finally {
			await h.page.browser.call("Emulation.setEmulatedMedia", { features: [] });
		}
	});
	it("moves the grid by the head of a card, a cell and a group too, and none of them", async () => {
		const [ann, cells, groups] = [
			await w.agent("Ann"),
			await w.settled("cells"),
			await w.settled("groups" as "cells"),
		];
		for (const what of [
			head("Ann"),
			`${CELL} [data-kurowire-cell-head]`,
			`${GROUP} [data-kurowire-group-head]`,
			member("Cy"),
		]) {
			await near(what);
			await h.js("document.activeElement?.blur()");
			const [was, some] = [await view(), await h.count("[data-selected]")];
			await h.swipe(await middle(what), { x: -20, y: 160 });
			await lifts();
			const now = await rests();
			assert.ok(now.y - was.y > 120, `${what} held it: ${JSON.stringify([was, now])}`);
			assert.equal(await h.count("[data-selected]"), some, `${what} was selected`);
		}
		const now = await w.agent("Ann");
		assert.deepEqual([now.x, now.y], [ann.x, ann.y]);
		assert.deepEqual(await w.settled("cells"), cells);
		assert.deepEqual(await w.settled("groups" as "cells"), groups);
	});
	it("scrolls a card's text, and moves the grid where that doesn't scroll", async () => {
		await near(card("Ann"));
		const at = await middle(TALK);
		const scrolled = () => h.js<number>(`document.querySelector('${TALK}').scrollTop`);
		const [was, top] = [await view(), await scrolled()];
		await h.swipe(at, { y: 140 }, 10);
		await lifts();
		await nap(300);
		assert.ok((await scrolled()) < top - 60, "it didn't scroll");
		assert.deepEqual(await view(), was);
		// A text runs on for a moment after the finger.
		let now = await scrolled();
		for (let last = Number.NaN; last !== now; now = await scrolled()) {
			last = now;
			await nap(200);
		}
		await h.swipe(at, { x: -120 }, 10);
		await lifts();
		assert.ok((await rests()).x < was.x - 80, "the grid stood still");
		assert.equal(await scrolled(), now);
	});
	/** Selects Ann's card by a tap, or lets go of all. */
	const selects = async (isSelected: boolean) => {
		if ((await h.count(`${SELECTED}${card("Ann")}`)) !== Number(isSelected)) {
			await h.tap(isSelected ? await middle(head("Ann")) : await h.bare());
			await h.thereAre(Number(isSelected), `${SELECTED}${card("Ann")}`);
		}
	};
	/** Swipes in Ann's text at its end, on and back: only the text moves, as far as it can. */
	const readsOn = async (what: string) => {
		const scroller = `document.querySelector('${TALK}')`;
		await h.js(`${scroller}.scrollTop = ${scroller}.scrollHeight`);
		await nap(150);
		const [at, was, end] = [await middle(TALK), await view(), await h.js<number>(`${scroller}.scrollTop`)];
		await h.swipe(at, { y: -90 }, 10);
		await lifts();
		await nap(200);
		assert.deepEqual(await view(), was, `at its end the grid went on, ${what}`);
		await h.swipe(at, { y: 90 }, 10);
		await lifts();
		await nap(300);
		assert.ok((await h.js<number>(`${scroller}.scrollTop`)) < end - 40, `it didn't scroll, ${what}`);
		assert.deepEqual(await view(), was, `the grid moved, ${what}`);
	};
	it("scrolls the text it is on however near the card is, selected or not, at its end too, and moves the grid from afar", async () => {
		// 100% and 80%; at 64% and 51% it is there on the one that is selected.
		for (const [step, both] of [
			["0", true],
			["-", true],
			["-", false],
			["-", false],
		] as const) {
			await h.gridKey(step);
			await nap(420);
			for (const isSelected of both ? [false, true] : [true]) {
				await near(card("Ann"));
				await selects(isSelected);
				await readsOn(
					`at ${await h.words("[data-kurowire-stage] ~ * [class*='percent']")}, selected: ${isSelected}`,
				);
			}
		}
		await h.gridKey("-");
		await h.there(`${card("Ann")}[data-far]`);
		await nap(300);
		await near(card("Ann"));
		const [at, was] = [await middle(card("Ann")), await view()];
		await h.swipe(at, { y: 100 }, 6);
		await lifts();
		assert.ok((await rests()).y > was.y + 70, "from afar the grid stood still");
	});
	it("moves the grid from a card where all there is to read is seen", async () => {
		await near(card("Bob"));
		const was = await view();
		await h.swipe(await middle(card("Bob")), { y: 100 }, 6);
		await lifts();
		assert.ok((await rests()).y > was.y + 70);
	});
	it("has no tools to pick, and no hand that would keep a text from scrolling", async () => {
		assert.equal(
			await h.js(`[...document.querySelectorAll("[data-kurowire-tool]")].some((each) => each.checkVisibility())`),
			false,
		);
		await h.gridKey("h");
		await h.there('[data-kurowire-stage][data-tool="select"]');
		await near(card("Ann"));
		const top = await h.js<number>(`document.querySelector('${TALK}').scrollTop = 900`);
		await h.swipe(await middle(TALK), { y: 100 }, 10);
		await lifts();
		await h.see(`document.querySelector('${TALK}').scrollTop < ${top - 40}`);
	});
	it("selects by a tap, and lets go of it by one beside", async () => {
		await near(card("Ann"));
		await h.tap(await h.at(head("Ann")));
		await h.there(`${SELECTED}${card("Ann")}`);
		const { left, bottom } = await h.box(card("Ann"));
		await h.tap({ x: Math.max(left + 60, 110), y: bottom + 50 });
		await h.thereAre(0, SELECTED);
	});
	it("leaves nothing of what is for a mouse beside a card one tapped and let go of", async () => {
		await near(card("Ann"));
		await h.tap(await h.at(head("Ann")));
		await h.there(`${SELECTED}${card("Ann")}`);
		// Let go of by the keys, it is pointed at still, for the browser.
		await h.gridKey("Escape");
		await h.thereAre(0, SELECTED);
		const corner = `document.querySelector('${card("Ann")} [class*="corner"]')`;
		assert.equal(
			await h.js(`${corner}.matches(":hover *") && getComputedStyle(${corner}, "::after").content`),
			"none",
		);
	});
	it("lifts a card that is held, and moves that then", async () => {
		await near(card("Ann"));
		const [ann, was, at] = [await w.agent("Ann"), await view(), await middle(head("Ann"))];
		await holds(at);
		await h.there(`${card("Ann")}[data-held]`);
		assert.notEqual(
			await h.js(`getComputedStyle(document.querySelector('${card("Ann")}')).outlineStyle`),
			"none",
			"nothing shows it",
		);
		await h.shot("finger-lifted");
		await goes(at, { x: 40, y: 80 });
		await lifts();
		await w.settled("agents", (agents) => named(agents, "Ann").y > ann.y + 40);
		assert.deepEqual(await view(), was);
		assert.equal(await h.count("[data-held]"), 0);
		assert.equal(await h.count(MENU), 0);
		await h.gridKey("z", { meta: true });
		await w.settled("agents", (agents) => named(agents, "Ann").y === ann.y);
	});
	it("asks for its menu, held and let go where it was", async () => {
		await near(card("Ann"));
		const ann = await w.agent("Ann");
		await holds(await middle(head("Ann")));
		assert.equal(await h.count(MENU), 0);
		await lifts();
		await h.there(MENU);
		await h.there(item("Open large"));
		assert.ok((await h.box(item("Open large"))).height >= 44, "too small for a finger");
		await nap(300);
		await h.shot("finger-menu");
		assert.equal(await h.count(MENU), 1);
		await h.key("Escape");
		await h.gone(MENU);
		assert.deepEqual([(await w.agent("Ann")).x, (await w.agent("Ann")).y], [ann.x, ann.y]);
	});
	it("selects several by a frame, held where nothing is; let go there, it is the grid's menu", async () => {
		await near(card("Ann"));
		const { left, bottom } = await h.box(card("Ann"));
		const at = { x: Math.max(left + 40, 100), y: bottom + 60 };
		await holds(at);
		await h.there('[class*="marquee"]');
		await goes(at, { x: 60, y: -200 });
		await h.there(`${SELECTED}${card("Ann")}`);
		await lifts();
		assert.equal(await selected(), "Ann");
		assert.equal(await h.count(MENU), 0);
		await holds(at);
		await lifts();
		await h.there(item("Tidy up"));
		await h.key("Escape");
		await h.gone(MENU);
	});
	it("takes a note out of its group by its row, once that is held", async () => {
		const row = `${GROUP} [data-kurowire-list] [data-kurowire-note-id] > button`;
		await near(row);
		const at = await middle(row);
		await holds(at);
		await h.there("[data-kurowire-note-id][data-held]");
		const { bottom } = await h.box(GROUP);
		await goes(at, { x: 0, y: bottom - at.y + 40 });
		await lifts();
		await w.settled(
			"groups" as "cells",
			(groups) => groups.length === 0 || (groups[0] as unknown as { notes: string[] }).notes.length < 2,
		);
		await h.gridKey("z", { meta: true });
		await h.thereAre(2, `${GROUP} [data-kurowire-note-row]`);
		// What is said of it lies over what the next one presses.
		await h.thereAre(0, "[data-kurowire-toast]");
	});
	it("draws an uplink from a card's dot at once, which a second finger drops, in another sector too", async () => {
		await near(card("Ann"));
		await h.tap(await h.at(head("Ann")));
		await h.there(`${SELECTED}${card("Ann")}`);
		const loose = '[class*="links_loose"]';
		const { x, y } = await middle(`${card("Ann")} [data-kurowire-port="bottom"]`);
		const at = { x, y: y + 10 };
		await h.fingers("touchStart", at);
		await goes(at, { x: 20, y: 60 });
		await h.there(loose);
		// Over another sector's row that sector is shown, where its card isn't.
		const row = await middle(sectorRow("Side"));
		await goes({ x: at.x + 20, y: at.y + 60 }, { x: row.x - at.x - 20, y: row.y - at.y - 60 });
		await nap(700);
		await h.gone(card("Ann"));
		const to = { x: 220, y: 420 };
		await h.fingers("touchMove", to);
		await h.there(loose);
		await h.fingers("touchStart", to, { x: 300, y: 420 });
		await h.gone(loose);
		await lifts();
		await nap(150);
		assert.equal(await h.count(dialog("agent")), 0);
		assert.equal((await w.settled("links")).length, 0);
		await h.tap(await middle(sectorRow("Core")));
		await h.there(card("Ann"));
	});
	it("asks for an uplink's menu, held on it", async () => {
		const [ann, bob] = [await w.agent("Ann"), await w.agent("Bob")];
		await w.as(({ edit }, ctx) => edit.link({ a: ann.id, b: bob.id }, ctx));
		await h.there("[data-kurowire-link]");
		await near(card("Ann"));
		await holds(await h.onUplink());
		await lifts();
		await h.there(item("Cut the uplink"));
		await h.key("Escape");
		await w.as(({ edit }, ctx) => edit.unlink({ a: ann.id, b: bob.id }, ctx));
	});
	it("puts down what it had lifted as a second one comes", async () => {
		await near(card("Ann"));
		const [ann, at] = [await w.agent("Ann"), await middle(head("Ann"))];
		await holds(at);
		await goes(at, { x: 0, y: 90 });
		await h.fingers("touchStart", { x: at.x, y: at.y + 90 }, { x: at.x + 60, y: at.y + 90 });
		await h.gone("[data-held]");
		await lifts();
		await nap(150);
		assert.equal((await w.agent("Ann")).y, ann.y);
	});
	it("doesn't scroll the text two fingers are on, which move the grid", async () => {
		await near(card("Ann"));
		const at = await middle(TALK);
		const two = (y: number) =>
			[
				{ x: at.x - 40, y },
				{ x: at.x + 40, y },
			] as const;
		const top = await h.js(`document.querySelector('${TALK}').scrollTop`);
		const was = await view();
		await h.fingers("touchStart", two(at.y)[0]);
		await h.fingers("touchStart", ...two(at.y));
		await h.spread(two(at.y), two(at.y + 120), 12);
		await nap(100);
		assert.ok((await view()).y > was.y + 100, "the browser took them for itself");
		assert.equal(await h.js(`document.querySelector('${TALK}').scrollTop`), top);
	});
	it("keeps the field one writes in to one who sleeps until it is sent, and then has its own conversation", async () => {
		const [bob, field] = [await w.agent("Bob"), `${card("Bob")} [data-composer-field]`];
		const front = () => h.js<string>(`document.activeElement.closest("[data-way]")?.dataset.way ?? "none"`);
		// Between the lists of a tablet there is less room than a card is wide: its field and Send are to be seen.
		await near(card("Bob"), 80);
		await h.tap(await h.at(field));
		await h.write("Are you ");
		await h.there(`${card("Bob")} [data-way="alive"][data-behind] [data-composer-field]`);
		// Longer than it is waited for otherwise.
		await nap(1400);
		await h.write("there?");
		assert.equal(await front(), "still", "the keys went down while one wrote");
		await h.tap(await h.at(`${card("Bob")} [data-way="still"] [data-composer-send]`));
		await h.there(`${card("Bob")} [data-way="alive"]:not([data-behind])`);
		await h.says(`${card("Bob")} [data-way="alive"]`, "Are you there?");
		assert.equal(await front(), "none", "the keys stayed");
		await w.heard(bob.id, /^ok$/mu);
	});
	it("finds what floats over the grid, and a card's dots and menu, as large as it is", async () => {
		await h.calm();
		await h.click(card("Ann"));
		await h.gridKey("@", { shift: true });
		await nap(450);
		const small = await h.js<string[]>(`[...document.querySelectorAll(
			"[role=toolbar] button, [data-kurowire-fit], [data-kurowire-settings], [data-kurowire-rail] button, ${`${card("Ann")} [data-kurowire-port]`.replaceAll('"', "'")}"
		)].filter((each) => each.checkVisibility()).flatMap((each) => {
			const { width, height } = each.getBoundingClientRect();
			return Math.min(width, height) < 43 ? [each.outerHTML.slice(0, 120) + width + "x" + height] : [];
		})`);
		assert.deepEqual(small, []);
		// What is around the three dots takes it as well.
		const { left, top, width } = await h.box(`${card("Ann")} [data-kurowire-menu]`);
		assert.equal(
			await h.js(
				`document.elementFromPoint(${left + width / 2}, ${top - 6})?.closest("[data-kurowire-menu]") != null`,
			),
			true,
		);
	});
	it("wrote no error to the page", () => noErrors(h));
	it("leaves a link under a finger that is held to the grid, and to a mouse the browser's own way with it", async () => {
		// The browser would carry it, and take the finger for that. No browser here begins such a drag by a touch.
		const isKept = () =>
			h.js<boolean>(
				`!document.querySelector('${card("Ann")}').dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true }))`,
			);
		const at = await middle(head("Ann"));
		await h.fingers("touchStart", at);
		assert.equal(await isKept(), true);
		await lifts();
		await h.point(at);
		assert.equal(await isKept(), false);
	});
});
