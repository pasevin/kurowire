// Cards that somebody else put elsewhere: on the page they go there, with what is joined to them, and are never in the way of a person.
// Runs with the browser tests: PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test.
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { UNIT } from "../geometry.ts";
import { sure } from "../sure.ts";
import { addressOf, type Desk, desk } from "./desk.ts";
import { CELL, card, STAGE } from "./elements.ts";
import { type Hands, noErrors, type Point } from "./hands.ts";
import type { World } from "./kit.ts";
import { named } from "./lists.ts";
import { STEPS, stepsIn } from "./steps.ts";

interface Seen {
	readonly x: number;
	readonly y: number;
	/** Where it stands on the grid, as its style has it: the view may move as well. */
	readonly spot: string;
	/** How far the nearest end of its uplink is from its edge. */
	readonly off: number;
}
const GROUP = "[data-kurowire-group]";
/** Has whatever the page sends the server go off so many milliseconds late, `late`, one after the other. */
const LATE = `(() => {
	const { send } = WebSocket.prototype;
	let line = Promise.resolve();
	globalThis.late = 0;
	WebSocket.prototype.send = function (data) {
		const ms = globalThis.late;
		line = line.then(() => new Promise((done) => setTimeout(() => { send.call(this, data); done(); }, ms)));
	};
})()`;
/** So long a way takes, and what comes after it. */
const WAY = 900;

for (const phone of [false, true]) {
	describe(`cards an operator puts elsewhere, ${phone ? "on a phone" : "at a desk"}`, { skip: BROWSER_SKIP }, () => {
		let d: Desk;
		let h: Hands;
		let w: World;
		let boss: SessionId;
		const steps = stepsIn(() => w);
		const on = (what: string) => `${STAGE} ${what}`;
		const ids = new Map<string, string>();
		const put = (name: string, x: number, y: number) =>
			steps.asAgent(boss, (use, ctx) =>
				use.arrange({ kind: "place", items: [{ id: sure(ids.get(name)), x, y }] }, ctx),
			);
		/** Notes where `what` is in each picture until `seen` is called; there is a first one by the time it returns. */
		const watch = (what: string) =>
			h.js(`(() => {
				const all = []; let isOn = true;
				const card = () => document.querySelector(${JSON.stringify(what)});
				const ends = () => [...document.querySelectorAll("${STAGE} svg path")].flatMap((path) => {
					const to = path.getScreenCTM();
					// A phone has all of them in one path: each begins with an M.
					return (path.getAttribute("d") ?? "").split("M").filter(Boolean).flatMap((one) => {
						const n = one.match(/-?[\\d.]+/g).map(Number);
						return [new DOMPoint(n[0], n[1]), new DOMPoint(n.at(-2), n.at(-1))].map((point) => point.matrixTransform(to));
					});
				});
				const far = ({ left, right, top, bottom }, { x, y }) => {
					const [dx, dy] = [Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom)];
					const inside = Math.min(x - left, right - x, y - top, bottom - y);
					return dx + dy > 0 ? Math.hypot(dx, dy) : Math.max(0, inside);
				};
				const look = () => {
					const at = card()?.getBoundingClientRect();
					const spot = card()?.closest("[data-kurowire-stand]").style.translate;
					if (at !== undefined) all.push({ x: at.x, y: at.y, spot, off: Math.min(...ends().map((end) => far(at, end))) });
					if (isOn) requestAnimationFrame(look);
				};
				globalThis.seen = () => { isOn = false; return all; };
				return new Promise((done) => requestAnimationFrame(() => { look(); done(); }));
			})()`);
		const seen = () => h.js<readonly Seen[]>("globalThis.seen()");
		/** In how many places `all` of them are that are neither the first nor the last. */
		const between = (all: readonly Seen[]) => {
			const ends = new Set([sure(all[0]).spot, sure(all.at(-1)).spot]);
			return all.filter(({ spot }) => !ends.has(spot)).length;
		};
		const moved = (all: readonly Seen[]) =>
			Math.hypot(sure(all.at(-1)).x - sure(all[0]).x, sure(all.at(-1)).y - sure(all[0]).y);

		before(async () => {
			d = await desk({ phone });
			({ h, w } = d);
			boss = await w.add("Boss", STEPS, { role: "Operator", operator: true, x: 0, y: 0 });
			const ann = await w.add("Ann", ["ok"], { x: 520, y: 0 });
			await w.add("Bob", ["ok"], { x: 1040, y: 0 });
			await w.as(async ({ edit }, ctx) => {
				await edit.link({ a: boss, b: ann }, ctx);
				await edit.makeCell({ name: "Web", members: [], x: 1560, y: 0, goal: "x" }, ctx);
				for (const [n, name] of ["Plan", "Ideas", "Log"].entries()) {
					await edit.addNote({ name, text: `# ${name}`, x: n * 520, y: 700, w: 300, h: 300 }, ctx);
				}
			});
			for (const { id, name } of [
				...(await w.settled("agents")),
				...(await w.settled("pins")),
				...(await w.settled("cells")),
			]) {
				ids.set(name, id);
			}
			// Far away, so that the view stays as it is whatever is moved.
			await w.as(({ edit }, ctx) =>
				edit.addNote({ name: "Edge", text: "x", x: 2400, y: 2000, w: 300, h: 300 }, ctx),
			);
			await h.there(on(card("Edge")));
			await h.fit();
			await nap(700);
		});
		beforeEach(async () => {
			await put("Ann", 520, 0);
			await put("Bob", 1040, 0);
			await nap(WAY);
		});
		after(() => d?.close());

		it("go there, and their uplinks stay at them", async () => {
			await watch(on(card("Ann")));
			await put("Ann", 520, 1300);
			await nap(WAY);
			const all = await seen();
			assert.ok(moved(all) > 20, "it is where it was");
			assert.ok(between(all) >= 5, `it was seen in ${between(all)} places on its way`);
			const off = Math.max(...all.map((one) => one.off));
			assert.ok(off < 2, `its uplink was ${off} pixels away from it`);
			assert.equal(named(await w.agents(), "Ann").y, 1300);
		});
		it("go there as cells, and from where they are as they are put elsewhere on their way", async () => {
			await watch(on(CELL));
			await put("Web", 1560, 1300);
			await nap(200);
			await put("Web", 1560, 0);
			await nap(WAY);
			const all = await seen();
			assert.ok(moved(all) < 1, "it isn't back");
			const ways = all.slice(1).map(({ y }, n) => Math.abs(y - sure(all[n]).y));
			const furthest = Math.max(...all.map(({ y }) => y)) - sure(all[0]).y;
			assert.ok(furthest > 10, "it never went");
			assert.ok(Math.max(...ways) < furthest, `it jumped by ${Math.max(...ways)} of ${furthest}`);
		});
		it("are there at once for who asks for less motion", async () => {
			const ask = (value: string) =>
				h.page.browser.call("Emulation.setEmulatedMedia", {
					features: [{ name: "prefers-reduced-motion", value }],
				});
			await ask("reduce");
			await watch(on(card("Ann")));
			await put("Ann", 520, 1300);
			await nap(WAY);
			const all = await seen();
			await ask("");
			assert.ok(moved(all) > 20, "it is where it was");
			assert.equal(between(all), 0);
		});
		it("go into the group they are put in, and out of it", async () => {
			const notes = ["Plan", "Ideas"].map((name) => sure(ids.get(name)));
			await h.js(`(() => {
				globalThis.left = 0;
				new MutationObserver(() => { globalThis.left = Math.max(globalThis.left, document.querySelectorAll("[data-kurowire-leaves]").length); })
					.observe(document.querySelector("${STAGE}"), { childList: true, subtree: true });
			})()`);
			const { id } = await steps.asAgent(boss, (use, ctx) => use.groupNotes({ notes, name: "Work" }, ctx));
			await h.there(on(GROUP));
			await nap(WAY);
			assert.equal(await h.js("globalThis.left"), phone ? 0 : 2);
			assert.equal(await h.count("[data-kurowire-leaves]"), 0);
			const group = await h.box(on(GROUP));
			await watch(on(card("Ideas")));
			await steps.asAgent(boss, (use, ctx) => use.ungroupNotes({ id }, ctx));
			await h.there(on(card("Ideas")));
			await nap(WAY);
			const all = await seen();
			const first = sure(all[0]);
			assert.ok(first.x >= group.left - 1 && first.y <= group.bottom, `it began at ${first.x}, ${first.y}`);
			assert.ok(between(all) >= 5, `it was seen in ${between(all)} places on its way`);
		});
		it("stand where a second call puts them, those that have only just come", async () => {
			await watch(on(card("Newt")));
			await w.as(async ({ edit }, ctx) => {
				const { id } = await edit.addNote({ name: "Newt", text: "x", x: 0, y: 1300, w: 300, h: 300 }, ctx);
				await nap(120);
				await edit.place({ boxes: [{ id, x: 1560, y: 1300 }] }, ctx);
			});
			await nap(WAY);
			const all = await seen();
			assert.ok(all.length > 10 && between(all) === 0, `it was seen in ${between(all)} places on its way`);
			await w.as(async ({ edit }, ctx) => {
				await edit.remove({ ids: [named(await w.settled("pins"), "Newt").id], archive: true }, ctx);
			});
		});
		it("go there as the person tidies up, too", async () => {
			await put("Ann", 520, 1300);
			await nap(WAY);
			await watch(on(card("Ann")));
			await h.gridKey("T", { shift: true });
			await nap(2 * WAY);
			const all = await seen();
			assert.notEqual(sure(all[0]).spot, sure(all.at(-1)).spot, "it is where it was");
			assert.ok(between(all) >= 5, `it was seen in ${between(all)} places on its way`);
			const off = Math.max(...all.map((one) => one.off));
			assert.ok(off < 2, `its uplink was ${off} pixels away from it`);
			await h.gridKey("z", { meta: true });
			await w.settled("agents", (agents) => named(agents, "Ann").y === 1300);
			// It had moved the view.
			await h.fit();
			await nap(WAY);
		});
		it("wrote no error to the page", () => noErrors(h));

		if (phone) {
			return;
		}
		it("go back as the person takes it back, and there again", async () => {
			await put("Ann", 520, 1300);
			await nap(WAY);
			for (const shift of [false, true]) {
				await watch(on(card("Ann")));
				await h.gridKey("z", { meta: true, shift });
				await nap(WAY);
				const all = await seen();
				assert.ok(moved(all) > 20 && between(all) >= 5, `${between(all)} places`);
			}
		});
		it("are there at once where the person nudges them, however fast", async () => {
			await h.select("Ann");
			await h.focus(STAGE);
			await nap(80);
			await watch(on(card("Ann")));
			// As from a key held down: the next before the grid has the last.
			await Promise.all(Array.from({ length: 6 }, () => h.key("ArrowRight")));
			await nap(WAY);
			const all = await seen();
			const places = all.filter(({ x }, n) => n === 0 || Math.abs(x - sure(all[n - 1]).x) > 0.5);
			assert.ok(moved(all) > 20 && places.length <= 7, `${places.length} places`);
			assert.deepEqual(
				places.filter(({ x }, n) => n > 0 && x < sure(places[n - 1]).x),
				[],
				"it went back",
			);
			assert.equal(named(await w.agents(), "Ann").x, 520 + 6 * UNIT, "one was lost");
		});
		it("are nudged from where they were tidied to, though the server answers late", async () => {
			await put("Ann", 520, 1300);
			await nap(WAY);
			await h.select("Ann");
			await h.gridKey("T", { shift: true });
			await nap(WAY);
			const tidied = named(await w.agents(), "Ann");
			await h.gridKey("z", { meta: true });
			await nap(WAY);
			await h.js(LATE);
			await h.js("globalThis.late = 200");
			await h.gridKey("T", { shift: true });
			await h.key("ArrowRight");
			const all = (of: readonly { readonly name: string; readonly x: number; readonly y: number }[]) =>
				[named(of, "Ann").x, named(of, "Ann").y].join();
			await w.settled("agents", (agents) => all(agents) === [tidied.x + UNIT, tidied.y].join());
			await h.js("globalThis.late = 0");
			// Each is a step of its own.
			await h.gridKey("z", { meta: true });
			await w.settled("agents", (agents) => all(agents) === [tidied.x, tidied.y].join());
			await h.gridKey("z", { meta: true });
			await w.settled("agents", (agents) => all(agents) === "520,1300");
			await h.fit();
			await nap(WAY);
		});
		it("go into their group where that is by then, as a script puts it", async () => {
			await h.js(`(() => {
				globalThis.sheets = [];
				const look = () => {
					const sheet = document.querySelector("[data-kurowire-leaves]")?.getBoundingClientRect();
					if (sheet !== undefined) globalThis.sheets.push({ x: sheet.x + sheet.width / 2, y: sheet.y + sheet.height / 2 });
					if (globalThis.sheets !== undefined) requestAnimationFrame(look);
				};
				requestAnimationFrame(look);
			})()`);
			const notes = ["Plan", "Ideas"].map((name) => sure(ids.get(name)));
			const id = await steps.asAgent(boss, async (use, ctx) => {
				const made = await use.groupNotes({ notes, name: "Work" }, ctx);
				await use.arrange({ kind: "place", items: [{ id: made.id, x: 1560, y: 1300 }] }, ctx);
				return made.id;
			});
			await h.there(on(GROUP));
			await nap(WAY);
			const sheets = await h.js<readonly Point[]>("globalThis.sheets");
			await h.js("globalThis.sheets = undefined");
			const [last, group] = [sheets.at(-1), await h.box(on(GROUP))];
			assert.ok(sheets.length > 5 && last !== undefined, `seen in ${sheets.length} pictures`);
			assert.ok(
				last.x > group.left && last.x < group.right && last.y > group.top && last.y < group.bottom,
				`gone at ${JSON.stringify(last)}, and the group is at ${JSON.stringify(group)}`,
			);
			await steps.asAgent(boss, (use, ctx) => use.ungroupNotes({ id }, ctx));
			await nap(WAY);
		});
		it("are pressed where they are on their way, and go on", async () => {
			await h.gridKey("Escape");
			// Not further than it is high: wherever it is by then, the pointer is on it.
			await put("Bob", 1040, 400);
			await nap(150);
			const at = await h.js<{ x: number; y: number }>(`(() => {
				const box = document.querySelector(${JSON.stringify(on(card("Bob")))}).getBoundingClientRect();
				return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
			})()`);
			await watch(on(card("Bob")));
			await h.point(at);
			await h.there(`${card("Bob")}[data-selected]`);
			await nap(WAY);
			assert.ok(moved(await seen()) > 5, "it stayed where it was pressed");
			assert.equal(named(await w.agents(), "Bob").y, 400);
		});
		it("are there at once while the person moves one, which stays in their hand", async () => {
			const from = await h.at(card("Bob"));
			const to = { x: from.x + 30, y: from.y + 30 };
			await h.grab(from);
			await h.carry(from, to);
			await nap(60);
			const held = await h.box(card("Bob"));
			await watch(card("Ann"));
			const { top } = await h.box(card("Ann"));
			await put("Ann", 520, 1300);
			await put("Bob", 1040, 1300);
			await h.see(
				`document.querySelector(${JSON.stringify(card("Ann"))}).getBoundingClientRect().top > ${top + 20}`,
			);
			await nap(300);
			const all = await seen();
			assert.equal(between(all), 0, "she went there");
			assert.ok(sure(all.at(-1)).off < 2, "her uplink stayed behind");
			const now = await h.box(card("Bob"));
			assert.deepEqual([now.left, now.top], [held.left, held.top]);
			await h.drop(to);
			await nap(WAY);
			const stays = await h.box(card("Bob"));
			assert.ok(Math.hypot(stays.left - held.left, stays.top - held.top) < 1, "it went from where it was let go");
		});
	});
}

it("comes in its place, a new card far from the grid's middle", { skip: BROWSER_SKIP }, async () => {
	const d = await desk();
	try {
		const { h, w } = d;
		await w.as(({ edit }, ctx) =>
			edit.addNote({ name: "First", text: "x", x: 20_000, y: 12_000, w: 300, h: 300 }, ctx),
		);
		await h.there(card("First"));
		await h.fit();
		await nap(600);
		const at = `((name) => { const { x, y, width, height } = document.querySelector('[data-kurowire-name="' + name + '"]').getBoundingClientRect(); return { x: x + width / 2, y: y + height / 2 }; })`;
		await h.js(`(() => {
			const look = new MutationObserver(() => {
				const card = document.querySelector('[data-kurowire-name="Second"]');
				if (card === null) return;
				look.disconnect();
				for (const each of card.getAnimations()) { each.pause(); each.currentTime = 0; }
				globalThis.came = ${at}("Second");
			});
			look.observe(document.querySelector("${STAGE}"), { childList: true, subtree: true });
		})()`);
		await w.as(({ edit }, ctx) =>
			edit.addNote({ name: "Second", text: "x", x: 20_400, y: 12_000, w: 300, h: 300 }, ctx),
		);
		await h.see("globalThis.came !== undefined");
		const [came, first] = await Promise.all([
			h.js<{ x: number; y: number }>("globalThis.came"),
			h.js<{ x: number; y: number }>(`${at}("First")`),
		]);
		const scale = await h.js<number>(
			`document.querySelector('[data-kurowire-name="First"]').getBoundingClientRect().width / 300`,
		);
		assert.ok(
			Math.abs(came.x - first.x - 400 * scale) < 1 && Math.abs(came.y - first.y) < 1,
			JSON.stringify({ came, first, scale }),
		);
	} finally {
		await d.close();
	}
});

it("has each uplink go around the cards in the end, however few are looked for in a picture", {
	skip: BROWSER_SKIP,
}, async () => {
	const d = await desk();
	try {
		const { h, w } = d;
		const boss = await w.add("Boss", ["ok"], { operator: true, x: 0, y: 1200 });
		for (let n = 0; n < 6; n++) {
			await w.add(`Agent ${n}`, ["ok"], { x: 1800, y: n * 600, linkTo: [boss] });
			await w.as(({ edit }, ctx) =>
				edit.addNote({ name: `Note ${n}`, text: "x", x: 900, y: n * 600 + 100, w: 300, h: 380 }, ctx),
			);
		}
		const lines = `[...document.querySelectorAll("${STAGE} [data-kurowire-link]")].map((line) => line.getAttribute("d"))`;
		await h.see(`${lines}.length === 6`);
		await h.fit();
		// A clock that goes on by itself with each look at it: there is time for one of them in a picture.
		await h.js(`(() => {
			const { now } = performance;
			let more = 0;
			performance.now = () => now.call(performance) + (more += 5);
			globalThis.states = [];
			const look = () => {
				const state = ${lines}.join("|");
				if (globalThis.states.at(-1) !== state) globalThis.states.push(state);
				requestAnimationFrame(look);
			};
			requestAnimationFrame(look);
		})()`);
		await w.as(({ edit }, ctx) => edit.place({ boxes: [{ id: boss, x: 0, y: 1700 }] }, ctx));
		await nap(2 * WAY);
		const [states, found] = [
			await h.js<readonly string[]>("globalThis.states"),
			await h.js<readonly string[]>(lines),
		];
		await h.page.open(addressOf(w));
		await h.see(`${lines}.length === 6`);
		await nap(WAY);
		assert.deepEqual(
			found.toSorted(),
			(await h.js<readonly string[]>(lines)).toSorted(),
			"as a page that is opened anew",
		);
		// Straight at first, as it arrives, and then one more around the cards in each picture.
		const last = new Set(sure(states.at(-1)).split("|"));
		const around = states.map((state) => state.split("|").filter((line) => last.has(line)).length);
		assert.ok(new Set(around).size >= 4, `so many were as in the end, one picture after the other: ${around.join()}`);
		await noErrors(h);
	} finally {
		await d.close();
	}
});
