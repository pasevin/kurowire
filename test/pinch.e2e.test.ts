// Two fingers on the grid, on a screen and on a trackpad. Runs with the browser tests: PI_ROAM_BROWSER_TESTS=1
// CHROMIUM_BIN=<chromium> npm test. What WebKit says of a trackpad is in `verify webkit`.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import { BoardKind } from "@earendil-works/pi-roam/v1/canvas";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { type Desk, desk } from "./desk.ts";
import { CELL, card, composer, dialog, fileChip, head, NOTE, SELECTED, sectorRow, talk } from "./elements.ts";
import { type Hands, noErrors, type Point } from "./hands.ts";
import type { World } from "./kit.ts";
import { named } from "./lists.ts";

const LONG = Array.from({ length: 60 }, (_, n) => `Line ${n}.`).join("\n\n");
/** Longer than a finger is held before it lifts something. */
const HELD = 480;
const SCROLLER = `document.querySelector(${JSON.stringify(talk("Ann"))})`;

describe("two fingers on the grid's page", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	/** How near the grid is, and what of it is under `at`. */
	const under = (at: Point) =>
		h.js<{ zoom: number; x: number; y: number }>(`(() => {
			const { a: zoom, e, f } = new DOMMatrix(getComputedStyle(document.querySelector("[data-kurowire-stage] > div")).transform);
			const { left, top } = document.querySelector("[data-kurowire-stage]").getBoundingClientRect();
			return { zoom, x: (${at.x} - left - e) / zoom, y: (${at.y} - top - f) / zoom };
		})()`);
	/** The fingers `half` to the left and the right of `at`. */
	const around = ({ x, y }: Point, half: number) =>
		[
			{ x: x - half, y },
			{ x: x + half, y },
		] as const;
	/** Puts two fingers down one after the other, moves them, and lifts them. */
	const pinch = async (from: readonly [Point, Point], to: readonly [Point, Point]) => {
		await h.fingers("touchStart", from[0]);
		await h.fingers("touchStart", ...from);
		await h.spread(from, to);
		await h.fingers("touchEnd", to[0]);
		await h.fingers("touchEnd");
		await nap(60);
	};
	const isAt = (now: Point, was: Point, what: string) =>
		assert.ok(
			Math.hypot(now.x - was.x, now.y - was.y) < 3,
			`${what}: ${JSON.stringify(was)} is at ${JSON.stringify(now)}`,
		);

	before(async () => {
		d = await desk();
		({ h, w } = d);
		await writeFile(join(w.folder, "plan.md"), LONG);
		const ann = await w.add("Ann", [`${LONG}\n\nSee \`plan.md\`.`], { x: 0, y: 0 });
		await w.tell(ann, "Go");
		await w.heard(ann, /plan/u);
		await w.as(async ({ edit }, ctx) => {
			const { id } = await edit.makeCell({ name: "Pair", members: [], x: 520, y: 0 }, ctx);
			await edit.addAgent({ name: "Bob", cell: id }, ctx);
			await edit.addNote({ name: "Long", text: LONG, x: 1040, y: 0 }, ctx);
		});
		const thing = await w.asServer(async (ctx) => {
			const by = { kind: "person", person: w.owner.person } as const;
			const things = await ctx.get(Things, {});
			return (await makeThing(things, BoardKind, { workspace: w.home, name: "Sketch", input: {}, by }, ctx)).thing;
		});
		const board = { thing, kind: BoardKind.name, name: "Sketch", sector: "core", x: 520, y: 620, w: 480, h: 480 };
		await w.as(({ edit }, ctx) => edit.pin(board, ctx));
		await h.there("[data-canvas-surface]");
		await h.there(NOTE);
		await h.there(CELL);
	});
	beforeEach(() => h.calm());
	after(() => d?.close());

	it("zoom in and out about the point between them", async () => {
		const bare = await h.bare();
		// With room for both on the grid.
		const at = { x: bare.x + 60, y: bare.y };
		const was = await under(at);
		await pinch(around(at, 40), around(at, 60));
		const near = await under(at);
		assert.ok(Math.abs(near.zoom / was.zoom - 1.5) < 0.02, `${was.zoom} became ${near.zoom}`);
		isAt(near, was, "nearer");
		await pinch(around(at, 60), around(at, 30));
		const far = await under(at);
		assert.ok(Math.abs(far.zoom / near.zoom - 0.5) < 0.02, `${near.zoom} became ${far.zoom}`);
		isAt(far, was, "further");
		assert.equal(await h.js("visualViewport.scale"), 1, "the page was zoomed");
	});
	it("move it at the same time: what is under them stays there", async () => {
		const at = await h.bare();
		const [from, to] = [around(at, 40), around({ x: at.x - 90, y: at.y - 120 }, 55)];
		const [one, other] = [await under(from[0]), await under(from[1])];
		await pinch(from, to);
		isAt(await under(to[0]), one, "the first");
		isAt(await under(to[1]), other, "the second");
	});
	it("do so over a card's text, a cell and a note, which scroll and select nothing", async () => {
		const spots = [talk("Ann"), CELL, NOTE];
		for (const what of spots) {
			await h.calm();
			const { left, top, width, height } = await h.box(what);
			const at = { x: left + width / 2, y: top + height / 2 };
			const [was, scrolled] = [await under(at), await h.js(`${SCROLLER}.scrollTop`)];
			await pinch(around(at, 40), around(at, 60));
			const now = await under(at);
			assert.ok(Math.abs(now.zoom / was.zoom - 1.5) < 0.02, `${what}: ${was.zoom} became ${now.zoom}`);
			isAt(now, was, what);
			assert.equal(await h.js(`${SCROLLER}.scrollTop`), scrolled, `${what} scrolled`);
			assert.equal(await h.count(SELECTED), 0, `${what} was selected`);
		}
	});
	it("zoom the grid over a board too, which neither draws nor zooms by them", async () => {
		const at = await h.at("[data-canvas-surface]");
		const inside = () => h.js(`document.querySelector("[data-canvas-surface] > g").outerHTML`);
		const [was, drawn] = [await under(at), await inside()];
		await pinch(around(at, 40), around(at, 60));
		for (let n = 0; n < 4; n++) {
			await h.wheel(at, { down: 10 }, { ctrl: true });
		}
		await nap(150);
		const now = await under(at);
		assert.ok(Math.abs(now.zoom / was.zoom - 1.5 * Math.exp(-0.4)) < 0.03, `${was.zoom} became ${now.zoom}`);
		assert.equal(await inside(), drawn);
	});
	it("leave scrolling a card to one finger", async () => {
		await h.select("Ann");
		await h.gridKey("@", { shift: true });
		await nap(450);
		const [view, was] = [await h.view(), await h.js<number>(`${SCROLLER}.scrollTop`)];
		const { left, top, width, height } = await h.box(talk("Ann"));
		const at = { x: left + width / 2, y: top + height / 2 };
		await h.fingers("touchStart", at);
		for (let step = 1; step <= 10; step++) {
			await h.fingers("touchMove", { x: at.x, y: at.y + step * 12 });
			await nap(16);
		}
		await h.fingers("touchEnd");
		await h.see(`${SCROLLER}.scrollTop < ${was - 40}`);
		assert.equal(await h.view(), view);
	});
	it("drop what the first began: a card stands where it stood, with nothing to undo", async () => {
		await h.select("Ann");
		const was = await w.agent("Ann");
		const at = await h.at(head("Ann"));
		const moved = { x: at.x + 60, y: at.y + 90 };
		await h.fingers("touchStart", at);
		// Held for so long, it lifts the card.
		await nap(HELD);
		for (let step = 1; step <= 5; step++) {
			await h.fingers("touchMove", { x: at.x + step * 12, y: at.y + step * 18 });
		}
		const dragged = await h.box(card("Ann"));
		const other = { x: moved.x + 100, y: moved.y };
		await h.fingers("touchStart", moved, other);
		const back = await h.box(card("Ann"));
		assert.ok(dragged.top - back.top > 40, "it wasn't dragged, or stayed where it was dragged to");
		await h.spread([moved, other], [moved, { x: other.x + 50, y: other.y }]);
		// One lifted, the other does nothing.
		await h.fingers("touchEnd", moved);
		const view = await h.view();
		for (let step = 1; step <= 5; step++) {
			await h.fingers("touchMove", { x: moved.x, y: moved.y + step * 20 });
		}
		await h.fingers("touchEnd");
		await nap(150);
		assert.equal(await h.view(), view);
		const now = await w.agent("Ann");
		assert.deepEqual([now.x, now.y], [was.x, was.y]);
		assert.equal(await h.count(`${SELECTED}${card("Ann")}`), 1, "what was selected isn't any more");
		await h.gridKey("z", { meta: true });
		await nap(300);
		assert.equal(await h.count(card("Ann")), 1);
		assert.equal(named(await w.settled("agents"), "Ann").x, was.x);
	});
	it("drop it too where the second comes down beside the grid, and one finger is a press again after that", async () => {
		const was = await w.agent("Ann");
		const at = await h.at(head("Ann"));
		const stood = await h.box(card("Ann"));
		await h.fingers("touchStart", at);
		const moved = { x: at.x + 60, y: at.y + 90 };
		for (let step = 1; step <= 5; step++) {
			await h.fingers("touchMove", { x: at.x + step * 12, y: at.y + step * 18 });
		}
		assert.ok((await h.box(card("Ann"))).top - stood.top > 40, "it wasn't dragged");
		await h.fingers("touchStart", moved, await h.at(sectorRow("Core")));
		await h.fingers("touchEnd");
		await nap(200);
		const now = await w.agent("Ann");
		assert.deepEqual([now.x, now.y], [was.x, was.y]);
		await h.calm();
		const again = await h.at(head("Ann"));
		await h.fingers("touchStart", again);
		await h.fingers("touchEnd");
		await h.there(`${SELECTED}${card("Ann")}`);
	});
	it("leave what lies beside the grid to one finger after that", async () => {
		const at = await h.bare();
		await pinch(around(at, 30), around(at, 50));
		const { zoom } = await under(at);
		await h.tap(
			await h.at('js:[...document.querySelectorAll("button")].find((each) => each.ariaLabel === "Zoom in")'),
		);
		await nap(400);
		assert.ok((await under(at)).zoom > zoom * 1.1, "the button was pressed in vain");
	});
	it("drop a frame that selects, and what was selected is again", async () => {
		await h.select("Long");
		const at = await h.bare();
		const { left, top, width, height } = await h.box(card("Ann"));
		const up = { x: left + width / 2, y: top + height / 2 };
		await h.fingers("touchStart", at);
		await nap(HELD);
		await h.fingers("touchMove", { x: (at.x + up.x) / 2, y: (at.y + up.y) / 2 });
		await h.fingers("touchMove", up);
		await h.there(`${SELECTED}${card("Ann")}`);
		await h.fingers("touchStart", up, { x: up.x + 90, y: up.y });
		await h.spread([up, { x: up.x + 90, y: up.y }], [up, { x: up.x + 120, y: up.y }]);
		await h.fingers("touchEnd");
		await nap(100);
		assert.equal(await h.count('[class*="marquee"]'), 0);
		assert.equal(
			await h.js(`[...document.querySelectorAll('${SELECTED}')].map((e) => e.dataset.kurowireName).join()`),
			"Long",
		);
		// One finger is a press again.
		await h.tap(at);
		await h.thereAre(0, SELECTED);
	});
	it("do nothing to it from a file that is open over it", async () => {
		const chip = fileChip("plan.md", card("Ann"));
		await h.reach(chip);
		await h.click(chip);
		await h.there(`${dialog("shown")} [data-files-pane-file]`);
		await nap(300);
		const view = await h.view();
		const at = await h.at(dialog("shown"));
		await pinch(around(at, 60), around(at, 120));
		for (let n = 0; n < 4; n++) {
			await h.wheel(at, { down: -8 }, { ctrl: true });
		}
		assert.equal(await h.view(), view);
		// Beside it, the same.
		const { left, top } = await h.box(dialog("shown"));
		await pinch(around({ x: left - 90, y: top + 300 }, 20), around({ x: left - 90, y: top + 300 }, 60));
		assert.equal(await h.js("visualViewport.scale"), 1, "the page was zoomed");
		assert.equal(await h.view(), view);
		if (await h.has(dialog("shown"))) {
			await h.key("Escape");
		}
		await h.gone(dialog("shown"));
	});
	it("zoom by a trackpad too, about the pointer, and what rolls on after it moves nothing", async () => {
		const at = await h.at(composer("Ann"));
		const was = await under(at);
		await h.js(`(() => {
			const hear = ({ deltaY }) => { globalThis.turned += deltaY; };
			if (globalThis.turned === undefined) addEventListener("wheel", hear, { capture: true, passive: true });
			globalThis.turned = 0;
		})()`);
		/** Until so much was turned in all. A page that draws slowly gets fewer of them and late, but all of what they add up to. */
		const comes = async (down: number) => {
			await h.see(`Math.abs(globalThis.turned - ${down}) < 0.5`);
			await nap(60);
		};
		// As close on each other as they come: no wait for the page in between.
		await Promise.all([
			...Array.from({ length: 10 }, () => h.wheel(at, { down: -4 }, { ctrl: true })),
			...[30, 24, 16, 10, 6, 2].map((down) => h.wheel(at, { down })),
		]);
		await comes(48);
		const now = await under(at);
		assert.ok(Math.abs(now.zoom / was.zoom - Math.exp(0.4)) < 0.03, `${was.zoom} became ${now.zoom}`);
		isAt(now, was, "under the pointer");
		// A swipe of its own right after a pinch does, though nothing was still in between.
		await Promise.all([
			...Array.from({ length: 4 }, () => h.wheel(at, { down: -4 }, { ctrl: true })),
			...[3, 2, 9, 18, 26].map((down) => h.wheel(at, { down })),
		]);
		await comes(90);
		const moved = await under(at);
		assert.ok(moved.y > now.y + 10, `it swallowed a swipe: ${JSON.stringify([now, moved])}`);
		await nap(300);
		await h.wheel(await h.bare(), { down: 30 });
		await comes(120);
		assert.ok((await under(at)).y > moved.y + 5);
	});
	it("wrote no error to the page", () => noErrors(h));
});
