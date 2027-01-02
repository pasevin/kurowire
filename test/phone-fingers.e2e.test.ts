// What a finger, a trackpad and the keys do to the map of a phone and to the page inside a card, where that ends in another way
// than it began: taken away by the phone, thrown, pulled back. Runs with the browser tests:
// PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import type { Show } from "../shapes.ts";
import { type Desk, desk } from "./desk.ts";
import { STAGE, text } from "./elements.ts";
import { type Hands, noErrors, type Point } from "./hands.ts";
import type { World } from "./kit.ts";
import { stepsIn } from "./steps.ts";
import { HERE, onMap, SHEET, sheet, TOAST, thumbOf, WHO } from "./thumb.ts";

/** Under the cards, where nothing is. */
const BARE: Point = { x: 200, y: 700 };
/** As long as the map glides, and a little. */
const GLIDES = 450;

describe("the fingers on a phone", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	let boss: SessionId;
	const { asAgent } = stepsIn(() => w);
	const { tap, enters, leaves } = thumbOf(() => h);
	const box = (name: string) => h.box(onMap(name));
	const middle = async (what: string): Promise<Point> => {
		const { left, top, width, height } = await h.box(what);
		return { x: left + width / 2, y: top + height / 2 };
	};
	/** Where the map is once it stands still. */
	const rests = async () => {
		let was = "";
		for (let now = await h.view(); now !== was; now = await h.view()) {
			was = now;
			await nap(150);
		}
		return box("Ann");
	};
	/** Shows all of the sector. */
	const showAll = async () => {
		await h.gridKey("!", { shift: true });
		await nap(GLIDES);
		await rests();
	};
	const cancel = () => h.page.browser.call("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
	/** Whether the middle of the map is on card `name`. */
	const isInMiddle = async (name: string) => {
		const [{ left, top, right, bottom }, { x, y }] = [await box(name), await middle(STAGE)];
		return left < x && x < right && top < y && y < bottom;
	};
	const inSight = (name: string) =>
		h.see(`(() => {
			const { left, top, right, bottom } = document.querySelector('${onMap(name)}').getBoundingClientRect();
			return left >= -1 && top >= 0 && right <= innerWidth + 1 && bottom <= innerHeight;
		})()`);

	before(async () => {
		d = await desk({ phone: true });
		({ h, w } = d);
		await w.add("Ann", [], { x: 0, y: 0 });
		await w.add("Bob", [], { x: 520, y: 0 });
		await w.add("Cid", [], { x: 1040, y: 0 });
		boss = await w.add("Boss", [], { x: 0, y: 600, operator: true });
		await h.there(onMap("Boss"));
		await nap(300);
	});
	afterEach(async () => {
		await h.fingers("touchEnd").catch(() => undefined);
		await leaves();
	});
	after(() => d?.close());

	it("put back what they hold where the phone takes them away, and the map hears the next one", async () => {
		await showAll();
		const stood = await w.agent("Bob");
		const from = await middle(onMap("Bob"));
		const was = await box("Bob");
		await h.fingers("touchStart", from);
		await h.there(`${onMap("Bob")}[data-held]`);
		for (let step = 1; step <= 6; step++) {
			await h.fingers("touchMove", { x: from.x, y: from.y + step * 15 });
			await nap(16);
		}
		await h.see(`document.querySelector('${onMap("Bob")}').getBoundingClientRect().top > ${was.top + 40}`);
		await cancel();
		await h.gone("[data-held]");
		await h.see(`Math.abs(document.querySelector('${onMap("Bob")}').getBoundingClientRect().top - ${was.top}) < 1`);
		const now = await w.agent("Bob");
		assert.deepEqual([now.x, now.y], [stood.x, stood.y]);
		assert.equal(await h.has(SHEET), false, "it was taken for let go");
		// One that moved the map stops there, and the next finger is the first again.
		await h.swipe(BARE, { y: -60 }, 6);
		await cancel();
		await rests();
		await tap(onMap("Ann"));
		await h.says(`${WHO} strong`, "Ann");
		await noErrors(h);
	});
	it("zoom by two taps of which the second slides, about where that is", async () => {
		await showAll();
		const { width } = await box("Ann");
		await h.tap(BARE);
		await nap(90);
		await h.swipe(BARE, { y: 110 }, 8);
		await nap(60);
		const slid = (await box("Ann")).width;
		assert.ok(slid > width * 1.5, `${width} to ${slid}`);
		assert.equal(await h.has(HERE), false);
		await h.fingers("touchEnd");
		await rests();
		await showAll();
		await noErrors(h);
	});
	it("have a trackpad beside them: it moves the map, and its pinch zooms about the pointer, never the page", async () => {
		await showAll();
		const was = await box("Ann");
		await h.wheel(BARE, { right: 30 });
		await h.see(`document.querySelector('${onMap("Ann")}').getBoundingClientRect().left < ${was.left - 5}`);
		const at = await middle(onMap("Bob"));
		const stood = await box("Bob");
		const part = ({ left, width }: typeof stood) => (at.x - left) / width;
		await h.wheel(at, { down: -60 }, { ctrl: true });
		await h.see(`document.querySelector('${onMap("Bob")}').getBoundingClientRect().width > ${stood.width * 1.5}`);
		assert.ok(Math.abs(part(await box("Bob")) - part(stood)) < 0.02, "another place came under the pointer");
		assert.equal(await h.js("visualViewport.scale"), 1);
		await showAll();
		await noErrors(h);
	});
	it("bring up no menu of the browser's", async () => {
		await h.js(`addEventListener("contextmenu", (event) => { globalThis.menu = event.defaultPrevented; })`);
		await h.menuAt(BARE);
		await h.see("globalThis.menu === true");
	});
	it("aren't needed to open a card: Enter and the space bar do, and a screen reader's press", async () => {
		for (const key of ["Enter", " "]) {
			await h.focus(onMap("Bob"));
			await h.key("a");
			assert.equal(await h.has(HERE), false, "any key opens it");
			await leaves();
			await h.focus(onMap("Bob"));
			await h.key(key);
			await h.says(`${WHO} strong`, "Bob");
			await leaves();
		}
		// It comes as a click no finger made.
		await h.js(`document.querySelector('${onMap("Cid")}').click()`);
		await h.says(`${WHO} strong`, "Cid");
		await noErrors(h);
	});
	it("pull a page away by its name, or let it go again, and that opens nothing", async () => {
		await showAll();
		await enters("Ann");
		const stood = (await h.box(HERE)).top;
		const name = await h.at("[data-kurowire-names]");
		await h.swipe(name, { y: 60 }, 8);
		await h.see(`document.querySelector('${HERE}').getBoundingClientRect().top > ${stood + 20}`);
		// So slowly that it isn't thrown.
		await nap(400);
		await h.fingers("touchEnd");
		await h.see(`Math.abs(document.querySelector('${HERE}').getBoundingClientRect().top - ${stood}) < 1`);
		await nap(500);
		assert.ok(Math.abs((await h.box(HERE)).top - stood) < 1, "it went back, and not for good");
		assert.equal(await h.has(SHEET), false, "the end of a pull was taken for a tap");
		await h.says(`${WHO} strong`, "Ann");
		await h.swipe(name, { y: 200 }, 8);
		await h.fingers("touchEnd");
		await h.gone("[data-kurowire-page]");
		await noErrors(h);
	});
	it("close on a page to leave it, and one that only closed a little stays", async () => {
		await showAll();
		await enters("Ann");
		const closes = async (to: number) => {
			const two = (by: number): readonly [Point, Point] => [
				{ x: 195 - by, y: 360 },
				{ x: 195 + by, y: 360 },
			];
			await h.fingers("touchStart", ...two(120));
			await h.spread(two(120), two(to));
			await h.fingers("touchEnd");
		};
		await closes(105);
		await nap(500);
		await h.says(`${WHO} strong`, "Ann");
		await closes(50);
		await h.gone("[data-kurowire-page]");
		await noErrors(h);
	});
	it("find a page whole that one steps into again while it was on its way back", async () => {
		await showAll();
		await enters("Ann");
		await h.js("history.back()");
		await h.there("[data-kurowire-bar] [data-kurowire-sector-name]");
		await h.js("history.forward()");
		await h.says(`${WHO} strong`, "Ann");
		await nap(600);
		const { left, top, width } = await h.box(HERE);
		assert.deepEqual([left, width], [0, 390], `at ${top}`);
		await h.see(`document.elementFromPoint(195, 300)?.closest('${HERE}') !== null`);
		await noErrors(h);
	});
	it("go somewhere by the small map, to all of it at once, and tidy up, which is taken back", async () => {
		const opens = async () => {
			await tap('[aria-label="Everything else"]');
			await h.there(sheet("more"));
		};
		await opens();
		const { w: wide, h: high } = await w.agent("Cid");
		await h.at("[data-kurowire-map]");
		const at = await h.js<Point>(`(() => {
			const svg = document.querySelector("[data-kurowire-map] svg");
			const { x, y } = new DOMPoint(${1040 + wide / 2}, ${high / 2}).matrixTransform(svg.getScreenCTM());
			return { x, y };
		})()`);
		await h.tap(at);
		await h.gone(SHEET);
		await nap(GLIDES);
		assert.ok(await isInMiddle("Cid"), JSON.stringify(await box("Cid")));
		await opens();
		await tap("[data-kurowire-fit]");
		await h.gone(SHEET);
		for (const name of ["Ann", "Cid", "Boss"]) {
			await inSight(name);
		}
		const places = async () => (await w.agents()).map(({ name, x, y }) => [name, x, y]);
		const bob = (await w.agent("Bob")).id;
		await w.as(({ edit }, ctx) => edit.place({ boxes: [{ id: bob, x: 60, y: 40 }] }, ctx));
		const was = await places();
		const isBobAt = (x: number, y: number) => (all: readonly { name: string; x: number; y: number }[]) =>
			all.some((one) => one.name === "Bob" && one.x === x && one.y === y);
		await opens();
		await tap("[data-kurowire-tidy]");
		await h.gone(SHEET);
		const now = await w.settled("agents", (all) => !isBobAt(60, 40)(all));
		const over = now.flatMap((a, n) =>
			now
				.slice(n + 1)
				.filter((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h)
				.map((b) => `${a.name} and ${b.name}`),
		);
		assert.deepEqual(over, []);
		await tap(text(`${TOAST} button`, "Undo"));
		await w.settled("agents", isBobAt(60, 40));
		assert.deepEqual(await places(), was);
		await w.as(({ edit }, ctx) => edit.place({ boxes: [{ id: bob, x: 520, y: 0 }] }, ctx));
		await noErrors(h);
	});
	it("throw the map: it rolls on, slows down, and never ends where no card is", async () => {
		// So far away that it is never in sight with the others near.
		await w.add("Far", [], { x: 5200, y: 0 });
		await h.there(onMap("Far"));
		await h.gridKey("0");
		const was = await rests();
		await h.swipe({ x: 330, y: BARE.y }, { x: -180 }, 6, true);
		const now = await rests();
		assert.ok(was.left - now.left > 260, `it went ${was.left - now.left} for 180`);
		// Far past the last one it comes back to it.
		await showAll();
		for (let n = 0; n < 4; n++) {
			await h.swipe({ x: 360, y: BARE.y }, { x: -330 }, 5, true);
			await nap(120);
		}
		await rests();
		const far = await box("Far");
		assert.ok(far.right > 0 && far.left < 390, `the last card is at ${far.left}`);
		await showAll();
		await noErrors(h);
	});
	it("go where an operator shows them: to one card, to several, and to a spot", async () => {
		const show = async (names: readonly string[], more: Partial<Show> = {}) => {
			const ids = await Promise.all(names.map(async (name) => (await w.agent(name)).id));
			await asAgent(boss, (use, ctx) => use.look({ show: { ids, ...more } }, ctx));
			const offers = text(`${TOAST} button`, "Show");
			if (await h.has(offers)) {
				await tap(offers);
			}
			await nap(GLIDES);
		};
		await showAll();
		await show(["Far"]);
		await inSight("Far");
		await show(["Ann", "Cid"]);
		await inSight("Ann");
		await inSight("Cid");
		const ann = await box("Ann");
		assert.ok(ann.width > 46, `${ann.width} is no size to hit`);
		const { w: wide, h: high } = await w.agent("Bob");
		await show([], { sector: "core", spot: { x: 520 + wide / 2, y: high / 2 } });
		assert.ok(await isInMiddle("Bob"), JSON.stringify(await box("Bob")));
		await noErrors(h);
	});
});
