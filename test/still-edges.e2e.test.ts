// The end of a conversation on a card where it isn't as usual: on a very large card, at its beginning, before anything of it is
// known, where it can't be had at all, and as its agent is stopped from there. Runs with the browser tests:
// PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { EndStore } from "../ends/store.ts";
import { addressOf, type Desk, desk } from "./desk.ts";
import { card, LARGE, STAGE, talk, text } from "./elements.ts";
import { type Hands, noErrors } from "./hands.ts";
import { call, type World } from "./kit.ts";
import { stepsIn } from "./steps.ts";

const way = (name: string, which: "alive" | "still") => `${card(name)} [data-way="${which}"]:not([data-behind])`;
const lines = (what: string, many: number) =>
	Array.from({ length: many }, (_, n) => `- ${what} ${n} of all`).join("\n");

describe("the end of a conversation, at its edges", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	const { atWork, isAtWork } = stepsIn(() => w);
	const adds = async (name: string, script: readonly string[], more: Parameters<World["add"]>[2], last: RegExp) => {
		const id = await w.add(name, script, more);
		await w.tell(id, "Go");
		await w.heard(id, last);
		return id;
	};
	const open = async () => {
		await h.page.open(addressOf(w));
		await h.there(STAGE);
		await h.fit();
	};
	/** Forgets what the server keeps of the end of session `id`. */
	const forget = (session: SessionId) =>
		w.asServer(async (ctx) => (await ctx.get(EndStore, {})).forget({ session }, ctx));

	before(async () => {
		d = await desk();
		({ h, w } = d);
	});
	after(() => d?.close());

	it("fills a card however large it is, and no more than that", async () => {
		// So long that what fills a usual card is a few lines here.
		const long = Array.from(
			{ length: 55 },
			(_, n) => `- Point ${n} of all, ${"and what there is to say ".repeat(5)}`,
		);
		const ann = await adds("Ann", [long.join("\n")], { x: 0, y: 0, w: 1400, h: 700 }, /Point 54 of/u);
		await open();
		await h.there(text(`${way("Ann", "still")} li`, "Point 54"));
		const scroller = `document.querySelector('${talk("Ann")}')`;
		await h.see(`${scroller}.scrollHeight > ${scroller}.clientHeight`);
		const drawn = await h.js<number>(`document.querySelectorAll('${way("Ann", "still")} li').length`);
		assert.ok(drawn < 50, `${drawn} of 55 are drawn`);
		await w.as(({ edit }, ctx) => edit.remove({ ids: [ann], archive: true }, ctx));
		await noErrors(h);
	});
	it("leads from its beginning to all that was said before", async () => {
		const long = (what: string) => lines(what, 260);
		const bob = await w.add("Bob", [long("First"), long("Second"), long("Third")], { x: 0, y: 0 });
		for (const what of ["First", "Second", "Third"]) {
			await w.tell(bob, `Say the ${what}`);
			await w.heard(bob, new RegExp(`${what} 259 of`, "u"));
		}
		await open();
		await h.there(text(`${way("Bob", "still")} li`, "Third 259"));
		// All that is kept is drawn once one scrolls.
		await h.wheel(await h.at(talk("Bob")), { down: -100 });
		await nap(500);
		const earlier = `${way("Bob", "still")} [data-kurowire-earlier]`;
		await h.reach(earlier);
		assert.equal(await h.has(text(`${card("Bob")} li`, "First 0")), false);
		await h.click(earlier);
		await h.there(way("Bob", "alive"));
		await w.as(({ edit }, ctx) => edit.remove({ ids: [bob], archive: true }, ctx));
		await noErrors(h);
	});
	it("leaves what one reads where it is, though its agent was told something and is done before one hears of it", async () => {
		const ann = await w.add("Ida", [lines("Line", 60), "Yes.", "No."], { x: 0, y: 0 });
		await w.tell(ann, "Go");
		await w.heard(ann, /Line 59 of/u);
		await open();
		const still = way("Ida", "still");
		await h.there(text(`${still} li`, "Line 59"));
		await h.wheel(await h.at(talk("Ida")), { down: -400 });
		await nap(800);
		const line = text(`${still} li`, "Line 45");
		const was = (await h.box(line)).top;
		const scroller = `document.querySelector('${still} [data-kurowire-still]')`;
		await h.js(`(() => { globalThis.stood = ${scroller}; })()`);
		// On a slow page the run is over before what it does is there.
		await h.page.browser.call("Emulation.setCPUThrottlingRate", { rate: 4 });
		await w.tell(ann, "Is that all?");
		await h.there(text(`${still} p`, "Yes."));
		await nap(500);
		await h.page.browser.call("Emulation.setCPUThrottlingRate", { rate: 1 });
		assert.equal(await h.js<boolean>(`${scroller} === stood`), true, "it was made anew");
		const is = (await h.box(line)).top;
		assert.ok(Math.abs(is - was) < 2, `it went from ${was} to ${is}`);
		await w.as(({ edit }, ctx) => edit.remove({ ids: [ann], archive: true }, ctx));
		await noErrors(h);
	});
	it("stops its agent by the button in its box, and nobody else", async () => {
		const busy = [call("bash", { command: "sleep 300" }), "Never."];
		const [cid, dan] = [await w.add("Cid", busy, { x: 0, y: 0 }), await w.add("Dan", busy, { x: 520, y: 0 })];
		for (const id of [cid, dan]) {
			await w.tell(id, "Go");
			await atWork(id);
		}
		await open();
		await h.click(`${way("Cid", "still")} [data-composer-stop]`);
		await h.there(`${card("Cid")}[data-tone="stopped"]`);
		assert.deepEqual([await isAtWork(cid), await isAtWork(dan)], [false, true]);
		await w.as(({ edit }, ctx) => edit.stop({ ids: [dan] }, ctx));
		await w.as(({ edit }, ctx) => edit.remove({ ids: [cid, dan], archive: true }, ctx));
		await noErrors(h);
	});
	it("lets one take the card by its middle while nothing is known of what was said", async () => {
		const eve = await adds("Eve", ["The lamp is lit."], { x: 0, y: 0 }, /lit/u);
		await h.page.browser.call("Page.navigate", { url: "about:blank" });
		await forget(eve);
		await h.page.open(addressOf(w));
		const unsaid = `${card("Eve")} [data-kurowire-unsaid]`;
		await h.there(unsaid);
		const { left, top, width, height } = await h.box(unsaid);
		const at = { x: left + width / 2, y: top + height / 2 };
		await h.drag(at, [{ x: at.x + 120, y: at.y + 90 }]);
		await w.settled("agents", (all) => all.some(({ name, x, y }) => name === "Eve" && x > 40 && y > 30));
		// It is there a moment later all the same.
		await h.says(way("Eve", "still"), "The lamp is lit.");
		await w.as(({ edit }, ctx) => edit.remove({ ids: [eve], archive: true }, ctx));
		await noErrors(h);
	});
	it("has the conversation itself come where its end can't be had", async () => {
		const fay = await adds("Fay", ["The rope holds."], { x: 0, y: 0 }, /holds/u);
		await h.page.browser.call("Page.navigate", { url: "about:blank" });
		// Whatever is kept of it is gone again at once.
		const over = new AbortController();
		const loses = (async () => {
			while (!over.signal.aborted) {
				await forget(fay);
				await nap(5);
			}
		})();
		try {
			await h.page.open(addressOf(w));
			await h.there(way("Fay", "alive"));
			await h.says(way("Fay", "alive"), "The rope holds.");
		} finally {
			over.abort();
			await loses;
		}
		await w.as(({ edit }, ctx) => edit.remove({ ids: [fay], archive: true }, ctx));
		await noErrors(h);
	});
	it("says what an agent opened in a line of its own, beside the steps it took", async () => {
		const opens = call("pi__terminals__tools__open", { command: "true" });
		const gus = await adds("Gus", [call("bash", { command: "true" }), opens, "Opened."], { x: 0, y: 0 }, /Opened/u);
		await open();
		await h.says(way("Gus", "still"), "Opened.");
		const still = way("Gus", "still");
		await h.there(`${still} [data-kurowire-onward="made"]`);
		// The one that has its own line isn't counted among the others.
		assert.match(await h.words(`${still} [data-kurowire-onward="steps"]`), /1 step(?!s)/u);
		await w.as(({ edit }, ctx) => edit.remove({ ids: [gus], archive: true }, ctx));
		await noErrors(h);
	});
	it("goes on with a note that is open large while its card goes into a group", async () => {
		const notes = await w.as(async ({ edit }, ctx) => [
			(await edit.addNote({ name: "Plan", text: "Words of Plan.", x: 0, y: 0 }, ctx)).id,
			(await edit.addNote({ name: "Draft", text: "Words of Draft.", x: 520, y: 0 }, ctx)).id,
		]);
		await open();
		await h.twice(`${card("Plan")} header strong`);
		await h.says(LARGE, "Words of Plan.");
		await w.as(({ edit }, ctx) => edit.groupNotes({ notes, name: "Work" }, ctx));
		await h.there("[data-kurowire-group]");
		await nap(300);
		await h.says(LARGE, "Words of Plan.");
		await h.key("Escape");
		await h.gone(LARGE);
		await h.click('[data-kurowire-note-row="Plan"] button');
		await h.says("[data-kurowire-open-note]", "Words of Plan.");
		await noErrors(h);
	});
});
