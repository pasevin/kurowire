// The grid on a phone: a map, and a card is a place one steps into. Runs with the browser tests:
// PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { addressOf, type Desk, desk } from "./desk.ts";
import { dialog, text, type What } from "./elements.ts";
import { type Hands, noErrors, type Point } from "./hands.ts";
import type { World } from "./kit.ts";

const onMap = (name: string) => `[data-kurowire-stage] [data-kurowire-name="${name}"]`;
/** The page one is on, inside. */
const HERE = "[data-kurowire-page]:not([inert])";
const FIELD = `${HERE} [data-way]:not([data-behind]) [data-composer-field] [contenteditable]`;
const BAR = "[data-kurowire-bar]";
const NAME = `${BAR} [data-place="0"] strong`;
const BACK = `${BAR} [data-kurowire-back]`;
/** As long as a page grows, and a little. */
const GROWS = 420;
const GROUP = "[data-kurowire-stage] [data-kurowire-group]";
/** What a note is written in, and what stands in it: that is in a tree of its own. */
const NOTE_EDITOR = `${HERE} [data-text-editor]`;
const WRITTEN: What = `js:document.querySelector('${NOTE_EDITOR}')?.shadowRoot.querySelector("[contenteditable]")`;

describe("the grid on a phone", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	const middle = async (what: string): Promise<Point> => {
		const { left, top, width, height } = await h.box(what);
		return { x: left + width / 2, y: top + height / 2 };
	};
	const tap = async (what: What) => h.tap(await h.at(what));
	const enters = async (name: string) => {
		await tap(onMap(name));
		await h.says(NAME, name);
		await nap(GROWS);
	};
	const leaves = async () => {
		await tap(BACK);
		await h.gone("[data-kurowire-page]");
	};
	const address = () => h.js<string>("location.pathname");
	/** Holds card `name` near its corner, and carries it until its middle is on that of `over`. The finger stays down. */
	const carries = async (name: string, over: string) => {
		// Put back by an undo they may be on their way still.
		await h.at(onMap(name));
		await h.at(onMap(over));
		const [box, to] = [await h.box(onMap(name)), await middle(onMap(over))];
		const from = { x: box.right - 8, y: box.bottom - 8 };
		const by = { x: to.x - box.left - box.width / 2, y: to.y - box.top - box.height / 2 };
		await h.fingers("touchStart", from);
		await nap(520);
		await h.there(`${onMap(name)}[data-held]`);
		const steps = 12;
		for (let step = 1; step <= steps; step++) {
			await h.fingers("touchMove", { x: from.x + (by.x * step) / steps, y: from.y + (by.y * step) / steps });
			await nap(16);
		}
	};
	/** Where card `name` stands beside Ann's: at the edge the map itself goes along with what is in the hand. */
	const besideAnn = async (name: string): Promise<Point> => {
		await h.at(onMap(name));
		const [one, ann] = [await middle(onMap(name)), await middle(onMap("Ann"))];
		return { x: one.x - ann.x, y: one.y - ann.y };
	};
	const stands = async (name: string, at: Point) => {
		const now = await besideAnn(name);
		assert.ok(Math.hypot(now.x - at.x, now.y - at.y) < 1, JSON.stringify([now, at]));
	};
	/** What comes of letting go of the card in the hand, said over the other one. */
	const SAID = "[data-kurowire-in-hand][data-on]";

	before(async () => {
		d = await desk({ phone: true });
		({ h, w } = d);
		const ann = await w.add("Ann", ["All of it is built."], { x: 0, y: 0 });
		await w.tell(ann, "Build it");
		await w.heard(ann, /built/u);
		await w.add("Bob", ["Read it twice."], { x: 520, y: 0 });
		await w.as(async ({ edit }, ctx) => {
			await edit.addNote({ name: "Plan", text: "# Plan\n\nFirst this.", x: 0, y: 600 }, ctx);
			await edit.addNote({ name: "Ideas", text: "# Ideas\n\nLater that.", x: 520, y: 600 }, ctx);
			const cell = await edit.makeCell({ name: "Pair", members: [], x: 1040, y: 0, goal: "Keep it green" }, ctx);
			await edit.addAgent({ name: "Cy", cell: cell.id, role: "Builder", brief: "Small steps that each work." }, ctx);
		});
		await h.there(onMap("Plan"));
		// As one comes to it: the page was open before anybody was there.
		await h.js(
			`for (const key of Object.keys(localStorage)) if (key.includes(".camera.")) localStorage.removeItem(key)`,
		);
		await h.page.open(addressOf(w));
		await h.there(onMap("Plan"));
		await nap(300);
	});
	const upright = () => h.page.browser.size({ width: 390, height: 844, phone: true });
	/** All of the sector on the screen. */
	const showAll = async () => {
		await h.js(`document.querySelector('[data-kurowire-stage]').focus()`);
		await h.gridKey("!", { shift: true });
		await nap(600);
	};
	beforeEach(async () => {
		await h.fingers("touchEnd").catch(() => undefined);
		await upright();
		if (await h.has(HERE)) {
			await leaves();
		}
	});
	after(() => d?.close());

	it("shows the sector as a map, with its name in Pi's bar and one line for the thumb", async () => {
		await h.there(`${BAR} [data-kurowire-sector-name]`);
		await h.there("[data-kurowire-thumb]");
		assert.equal(await h.has("[data-kurowire-rail]"), false, "the sectors at the side");
		const [ann, bob] = [await h.box(onMap("Ann")), await h.box(onMap("Bob"))];
		assert.ok(ann.left >= 0 && bob.right <= 390, JSON.stringify([ann, bob]));
		await h.shot("phone-map");
		await noErrors(h);
	});
	it("moves the map by one finger, and opens nothing by that", async () => {
		const was = await middle(onMap("Ann"));
		await h.swipe({ x: 200, y: 560 }, { x: 40, y: -120 }, 10);
		await nap(120);
		await h.fingers("touchEnd");
		await nap(500);
		const now = await middle(onMap("Ann"));
		assert.ok(now.x > was.x + 20 && now.y < was.y - 80, JSON.stringify([was, now]));
		assert.equal(await h.has(HERE), false);
		await h.swipe({ x: 240, y: 440 }, { x: -40, y: 120 }, 10);
		await nap(120);
		await h.fingers("touchEnd");
		await nap(500);
	});
	it("steps into a card by a tap, says so in the address, and is there again once the page is loaded anew", async () => {
		const map = await address();
		await enters("Ann");
		assert.notEqual(await address(), map);
		await h.says(HERE, "All of it is built.");
		await h.shot("phone-inside");
		await h.page.open(await address());
		await h.says(NAME, "Ann");
		await h.says(HERE, "All of it is built.");
		await leaves();
		await h.there(`${BAR} [data-kurowire-sector-name]`);
		assert.equal(await address(), map);
	});
	it("writes to who is inside, and goes on with it after a look at the next", async () => {
		await enters("Bob");
		await tap(FIELD);
		await h.write("Read it, please");
		const { left, width, top } = await h.box(HERE);
		const from = { x: left + width - 40, y: top + 200 };
		await h.swipe({ x: 60, y: from.y }, { x: 280 }, 14, true);
		await h.says(NAME, "Ann");
		await h.swipe(from, { x: -280 }, 14, true);
		await h.says(NAME, "Bob");
		await h.says(FIELD, "Read it, please");
		await tap(`${HERE} [data-way]:not([data-behind]) button[type="submit"]`);
		await h.says(HERE, "Read it twice.");
		await h.shot("phone-written");
		// Its conversation is Pi's own by now, whose list scrolls: a swipe that begins on it goes to the next all the same.
		await h.there(`${HERE} [data-way]:not([data-behind]) [data-transcript-scroller]`);
		await h.swipe({ x: 60, y: from.y }, { x: 280 }, 14, true);
		await h.says(NAME, "Ann");
		await noErrors(h);
	});
	it("has all of the next talk in its place before one is there: as the finger is lifted nothing moves down", async () => {
		await enters("Bob");
		// Until the pages beside it are drawn.
		await h.there("[data-kurowire-page][inert] [data-kurowire-rows]");
		/** Where on the screen stands what Ann was asked first. */
		const asked = () =>
			h.js<number>(`(() => {
				const rows = [...document.querySelectorAll("[data-kurowire-page] [data-kurowire-rows]")];
				return rows.find((each) => each.textContent.includes("Build it")).children[1].getBoundingClientRect().top;
			})()`);
		const { top } = await h.box(HERE);
		await h.swipe({ x: 50, y: top + 260 }, { x: 250 }, 14);
		await h.see(`document.querySelector("[data-kurowire-pager]").scrollLeft < 200`);
		const was = await asked();
		await h.fingers("touchEnd");
		await h.says(NAME, "Ann");
		await nap(500);
		assert.equal(await asked(), was);
		await noErrors(h);
	});
	it("has the box stand clear of a keyboard, and at the foot again once that is gone", async () => {
		await enters("Bob");
		const box = `${HERE} [data-way]:not([data-behind]) [data-composer-field]`;
		const foot = async () => (await h.box(box)).bottom;
		const was = await foot();
		const sized = async (heights: readonly number[]) => {
			for (const height of heights) {
				await h.page.browser.size({ width: 390, height, phone: true });
				await nap(16);
			}
		};
		await tap(FIELD);
		await nap(100);
		// As a phone tells it: in many steps.
		await sized([800, 740, 690, 640, 600, 570, 550, 530, 518, 510, 508]);
		await nap(700);
		const up = await foot();
		assert.ok(up <= 508 - 8 && up > 508 - 60, `the box ends at ${up} of 508`);
		await h.says(NAME, "Bob");
		await h.shot("phone-keyboard");
		await h.js("document.activeElement.blur()");
		await sized([520, 560, 620, 700, 780, 844]);
		await nap(700);
		assert.equal(await foot(), was);
	});
	it("leaves the page to a phone that has it come up by itself, and puts back what that scrolls too far", async () => {
		const kept = `Object.entries(localStorage).find(([key]) => key.endsWith(".keyboard.390"))?.[1]`;
		await enters("Bob");
		await tap(FIELD);
		await nap(100);
		// As Safari does: all of it lower at once, and then scrolled by as much as its own bar over the keyboard is high.
		await h.page.browser.size({ width: 390, height: 508, phone: true });
		await h.js(`document.body.style.cssText = "block-size: 606px"; document.documentElement.style.overflow = "auto"`);
		await h.js("scrollTo(0, 98)");
		await h.see(`scrollY === 0 && ${kept} === "-1"`);
		await h.js(`document.body.style.cssText = ""; document.documentElement.style.overflow = ""`);
		const box = async () => (await h.box(`${HERE} [data-way]:not([data-behind]) [data-composer-field]`)).bottom;
		const up = await box();
		assert.ok(up <= 508 - 8 && up > 508 - 60, `the box ends at ${up} of 508`);
		await h.js("document.activeElement.blur()");
		await upright();
		await nap(300);
		// The second time nothing of ours moves before the phone does.
		const was = await box();
		await tap(FIELD);
		await nap(200);
		const now = await box();
		assert.ok(Math.abs(now - was) < 1, `${was} to ${now}`);
		await h.js(
			`for (const key of Object.keys(localStorage)) if (key.endsWith(".keyboard.390")) localStorage.removeItem(key)`,
		);
		await noErrors(h);
	});
	it("goes to whom one picks in the list, however far away, and back to the map from there", async () => {
		await enters("Ann");
		await tap(`${BAR} [data-kurowire-names]`);
		await h.there(dialog("where"));
		await h.click(`${dialog("where")} [data-kurowire-here="Cy"]`);
		await h.says(NAME, "Cy");
		// The sheet's own step back is over only then.
		await nap(1200);
		await h.says(NAME, "Cy");
		await h.js("history.back()");
		await h.gone("[data-kurowire-page]");
		await noErrors(h);
	});
	it("goes back to the map by the phone's own way, wherever one swiped", async () => {
		await enters("Ann");
		await h.swipe({ x: 330, y: 400 }, { x: -280 }, 14, true);
		await h.says(NAME, "Bob");
		await nap(400);
		await h.js("history.back()");
		await h.gone("[data-kurowire-page]");
		await h.there(`${BAR} [data-kurowire-sector-name]`);
		await noErrors(h);
	});
	it("goes one card further by a swipe, however long the finger rests on the way", async () => {
		const swipes = async () => {
			await enters("Ann");
			const { left, width, top } = await h.box(HERE);
			const where = () => h.js<number>(`document.querySelector("[data-kurowire-pager]").scrollLeft`);
			const at = { x: left + width - 30, y: top + 200 };
			const goes = async (by: number, steps = 12) => {
				for (let step = 0; step < steps; step++) {
					at.x += by / steps;
					await h.fingers("touchMove", at);
					await nap(12);
				}
			};
			await h.fingers("touchStart", at);
			await goes(-230);
			await nap(100);
			const was = await where();
			await nap(500);
			assert.equal(await where(), was, "it went on under a finger that rests");
			await goes(-100);
			await h.fingers("touchEnd");
			await nap(1000);
			await h.says(NAME, "Bob");
			await leaves();
		};
		await swipes();
		// And where the browser doesn't say that a scroller is through: Safari before 26.2.
		await h.js("(() => { delete globalThis.onscrollend; })()");
		assert.equal(await h.js(`"onscrollend" in globalThis`), false);
		await swipes();
		await h.page.open(addressOf(w));
		await h.there(onMap("Ann"));
	});
	it("zooms by two fingers about what is between them, and goes near by two taps where nothing is", async () => {
		const wide = async () => (await h.box(onMap("Ann"))).width;
		const was = await wide();
		await h.fingers("touchStart", { x: 170, y: 620 }, { x: 220, y: 620 });
		await h.spread(
			[
				{ x: 170, y: 620 },
				{ x: 220, y: 620 },
			],
			[
				{ x: 120, y: 620 },
				{ x: 270, y: 620 },
			],
		);
		await h.fingers("touchEnd");
		await nap(600);
		const near = await wide();
		assert.ok(near > was * 2, `${was} to ${near}`);
		await h.tap({ x: 200, y: 690 });
		await nap(120);
		await h.tap({ x: 200, y: 690 });
		await nap(700);
		const now = await wide();
		assert.ok(Math.abs(now - 374) < 2 || Math.abs(now - was) < 6, `${now} is neither to read nor from afar`);
		assert.equal(await h.has(HERE), false);
	});
	it("lifts a card that is held, and asks what to do with one let go where it was", async () => {
		await showAll();
		const from = await middle(onMap("Bob"));
		const stood = await w.agent("Bob");
		await h.fingers("touchStart", from);
		await nap(520);
		await h.there(`${onMap("Bob")}[data-held]`);
		for (let step = 1; step <= 8; step++) {
			await h.fingers("touchMove", { x: from.x, y: from.y + step * 12 });
			await nap(16);
		}
		await h.fingers("touchEnd");
		const agents = await w.settled("agents", (all) => all.some(({ name, y }) => name === "Bob" && y > stood.y));
		assert.ok(agents.some(({ name, y }) => name === "Bob" && y >= stood.y + 100));
		await h.gone("[data-held]");
		await h.fingers("touchStart", await middle(onMap("Ann")));
		await nap(520);
		await h.fingers("touchEnd");
		await h.there(dialog("card"));
		assert.equal(await h.has(HERE), false);
		await h.js("history.back()");
		await h.gone(dialog("card"));
	});
	it("opens a cell with who is in it, and a note with its button where the thumb is", async () => {
		await enters("Pair");
		await h.says(HERE, "Keep it green");
		const row = `${HERE} [data-kurowire-here="Cy"]`;
		assert.equal((await h.box(row)).left, 0, "its row begins at the edge");
		assert.equal(await h.words(`${row} small`), "Builder", "what it is, not all it is to do");
		await tap(row);
		await h.says(NAME, "Cy");
		await nap(GROWS);
		await leaves();
		await enters("Plan");
		await h.says(HERE, "First this.");
		const { bottom, right } = await h.box(`${HERE} [data-markdown-documents-edit]`);
		assert.ok(bottom > 760 && right > 340, JSON.stringify([bottom, right]));
		await h.shot("phone-note");
	});
	it("reads a note in its group, and comes back to the list first, then to the map", async () => {
		await carries("Ideas", "Plan");
		await h.fingers("touchEnd");
		await h.there(GROUP);
		await nap(500);
		await tap(GROUP);
		await h.there(HERE);
		await nap(GROWS);
		const row = text(`${HERE} button`, "Ideas");
		await h.click(row);
		await h.says(`${HERE} [data-kurowire-trail]`, "Ideas");
		await h.says(HERE, "Later that.");
		await h.js("history.back()");
		await h.there(row);
		await h.click(row);
		await h.there(`${HERE} [data-kurowire-trail]`);
		// From the note to who stands before the group: back leads to the map from there, too.
		await h.swipe({ x: 60, y: 420 }, { x: 280 }, 14, true);
		await h.gone(`${HERE} [data-kurowire-trail]`);
		await nap(500);
		await h.js("history.back()");
		await h.gone("[data-kurowire-page]");
		await tap(GROUP);
		await nap(GROWS);
		await tap(BACK);
		await h.gone("[data-kurowire-page]");
		await h.js(`document.querySelector('[data-kurowire-stage]').focus()`);
		await h.gridKey("z", { meta: true });
		await h.gone(GROUP);
		await noErrors(h);
	});
	it("makes one of two notes by laying one on the other, says so over that, and takes it back", async () => {
		await carries("Ideas", "Plan");
		await h.says(SAID, "Group with Plan");
		await h.there(`${onMap("Plan")}[data-takes]`);
		const [said, plan] = [await h.box(SAID), await h.box(onMap("Plan"))];
		assert.ok(said.bottom <= plan.top || said.top <= 60, JSON.stringify([said, plan]));
		assert.equal(
			await h.js(`getComputedStyle(document.querySelector("[data-kurowire-thumb]")).pointerEvents`),
			"none",
		);
		await h.shot("phone-in-hand");
		await h.fingers("touchEnd");
		await h.there(GROUP);
		await h.gone(onMap("Plan"));
		// Inside a card the message stands over the box there.
		await enters("Ann");
		await h.there(`${HERE} [data-main-foot]`);
		await nap(100);
		const [message, box] = [await h.box("[data-kurowire-toast]"), await h.box(`${HERE} [data-main-foot]`)];
		assert.ok(message.bottom <= box.top && message.bottom > box.top - 16, JSON.stringify([message, box]));
		await leaves();
		await h.click(text("[data-kurowire-toast] button", "Undo"));
		await h.there(onMap("Plan"));
		await h.there(onMap("Ideas"));
		await h.gone(GROUP);
	});
	it("gives a note to a cell by laying it there, and it stays where it stood", async () => {
		const was = await besideAnn("Plan");
		await carries("Plan", "Pair");
		await h.says(SAID, "Give to Pair");
		// A second finger puts it back.
		await h.fingers("touchStart", await middle(onMap("Pair")), { x: 40, y: 700 });
		await h.gone("[data-held]");
		await h.gone(SAID);
		await h.fingers("touchEnd");
		await stands("Plan", was);
		await carries("Plan", "Pair");
		await h.says(SAID, "Give to Pair");
		await h.fingers("touchEnd");
		await h.there("[data-kurowire-toast]");
		await nap(400);
		await stands("Plan", was);
	});
	it("writes in a note, with Done over the keyboard", async () => {
		await enters("Plan");
		await tap(`${HERE} [data-markdown-documents-edit]`);
		await h.there(NOTE_EDITOR);
		await tap(NOTE_EDITOR);
		await h.write("Then all of it. ");
		await h.says(WRITTEN, "Then all of it.");
		await h.page.browser.size({ width: 390, height: 508, phone: true });
		await nap(700);
		const { top, bottom, height } = await h.box(`${HERE} [data-markdown-documents-done]`);
		assert.ok(height >= 44 && top > 380 && bottom <= 508 - 16, JSON.stringify([top, bottom, height]));
		await h.shot("phone-note-written");
		await tap(`${HERE} [data-markdown-documents-done]`);
		await upright();
		await h.there(`${HERE} [data-markdown-documents-edit]`);
		await h.says(HERE, "Then all of it.");
		await noErrors(h);
	});
	it("picks several by tapping them, and puts two notes on one card", async () => {
		await tap('[data-kurowire-thumb] button[aria-label="Everything else"]');
		await h.there(dialog("more"));
		await h.click(text(`${dialog("more")} button`, "Pick several"));
		await h.gone(dialog("more"));
		await h.there('[data-kurowire-picked="0"]');
		await tap(onMap("Plan"));
		await tap(onMap("Ideas"));
		await h.there('[data-kurowire-picked="2"]');
		await h.shot("phone-picked");
		await tap('[data-kurowire-picked] button[aria-label="Put them on one card"]');
		await h.there(GROUP);
		await h.there("[data-kurowire-thumb]");
		assert.equal(await h.has(HERE), false);
		await h.click(text("[data-kurowire-toast] button", "Undo"));
		await h.gone(GROUP);
	});
	it("says what became of the one somebody else takes off the grid while one is with it", async () => {
		const id = await w.add("Eda", ["Here."], { x: 520, y: 900 });
		await h.there(onMap("Eda"));
		await enters("Eda");
		await w.as(({ edit }, ctx) => edit.remove({ ids: [id], archive: false }, ctx));
		await h.gone("[data-kurowire-page]");
		await h.says("[data-kurowire-toast]", "Eda was taken off the grid");
	});
	it("has the box at the foot where nobody is yet, and the way to all the rest in the bar", async () => {
		// Right after the way back a tap on the name is taken for a second one on that.
		await nap(600);
		await tap(`${BAR} [data-kurowire-sector-name]`);
		await h.there(dialog("where"));
		await h.click("[data-kurowire-new-sector]");
		await h.there(dialog("sector"));
		await h.click(`${dialog("sector")} input`);
		await h.write("Lights");
		await h.click(text(`${dialog("sector")} button`, "Open the first sector"));
		await h.there("[data-kurowire-goal]");
		await nap(600);
		const { bottom } = await h.box("[data-kurowire-welcome] form");
		assert.ok(bottom > 800 && bottom <= 844, `the box ends at ${bottom}`);
		assert.equal(await h.has("[data-kurowire-thumb]"), false);
		await h.shot("phone-nobody");
		await tap(`${BAR} [data-kurowire-about]`);
		await h.there(dialog("more"));
		await nap(600);
		await h.js("history.back()");
		await h.gone(dialog("more"));
		await noErrors(h);
		await tap(`${BAR} [data-kurowire-sector-name]`);
		await h.there(dialog("where"));
		await h.click('[data-kurowire-show-sector="Core"]');
		await h.there(onMap("Ann"));
	});
	it("is the same turned on its side, with its names in a line of its own", async () => {
		await h.page.browser.size({ width: 844, height: 390, phone: true });
		await h.there("[data-kurowire-thumb]");
		await h.there("[data-kurowire-stage] ~ * [data-kurowire-sector-name]");
		assert.equal(await h.has("[data-kurowire-rail]"), false, "the sectors at the side");
		await showAll();
		await h.shot("phone-turned");
		await tap(onMap("Ann"));
		await h.says(`${HERE}`, "All of it is built.");
		await nap(GROWS);
		await upright();
		await h.says(NAME, "Ann");
		await noErrors(h);
	});
});
