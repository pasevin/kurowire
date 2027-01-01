// The sheets of a phone: how they come and go, and what each lets one do with a thumb. Runs with the browser tests:
// PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { after, afterEach, before, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { sure } from "../sure.ts";
import { type Desk, desk } from "./desk.ts";
import { text, type What } from "./elements.ts";
import { type Hands, noErrors } from "./hands.ts";
import { call, run, type World } from "./kit.ts";

const SHEET = "[data-kurowire-sheet][data-kurowire-dialog]";
const sheet = (name: string) => `[data-kurowire-sheet][data-kurowire-dialog="${name}"]`;
const HERE = "[data-kurowire-page]:not([inert])";
const NAME = '[data-kurowire-bar] [data-place="0"] strong';
const onMap = (name: string) => `[data-kurowire-stage] [data-kurowire-name="${name}"]`;
/** A phone's screen, and what is left of it over a keyboard. */
const [WIDE, HIGH, OVER_KEYS] = [390, 844, 508];

const ASKS = call("ask_person", {
	about: "How a late boat looks",
	questions: [
		{ question: "How should a late boat look?", choices: ["Amber", "Red"], suggested: ["Amber"] },
		{ question: "How large is the clock?", choices: ["Large", "Small"], suggested: ["Large"] },
	],
} as never);

describe("the sheets of a phone", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	const tap = async (what: What) => h.tap(await h.at(what));
	const row = (name: string, words: string) => text(`${sheet(name)} button`, words);
	const size = (height: number) => h.page.browser.size({ width: WIDE, height, phone: true });
	const more = async () => {
		await tap('[aria-label="Everything else"]');
		await h.there(sheet("more"));
	};
	const anew = async (part?: string) => {
		await tap('[aria-label="Something new"]');
		await h.there(sheet("new"));
		if (part !== undefined) {
			await tap(`[data-kurowire-new-part="${part}"]`);
		}
	};
	/** Goes inside by the list of who is here: that is there wherever the map is. */
	const enters = async (name: string) => {
		// Who has just come back to the map isn't heard there: it may be the second tap on the arrow.
		await nap(550);
		await tap("[data-kurowire-sector-name]");
		await tap('[data-kurowire-where="here"]');
		const its = `${sheet("where")} [data-kurowire-here="${name}"]`;
		await h.reach(its);
		await tap(its);
		await h.says(NAME, name);
		await nap(420);
	};
	const edges = async (name: string) => {
		const { left, top, right, bottom } = await h.box(sheet(name));
		return [left, top, right, bottom].map(Math.round);
	};
	const about = async () => {
		await tap("[data-kurowire-about]");
		await h.there(sheet("card"));
	};
	const goesBack = () => h.js("history.back()");
	/** Whether `what` is seen whole. */
	const isSeen = (what: What) =>
		h.js<boolean>(`(() => {
			const element = ${what.startsWith("js:") ? what.slice(3) : `document.querySelector(${JSON.stringify(what)})`};
			const { top, bottom, left, width, height } = element.getBoundingClientRect();
			const at = (y) => document.elementFromPoint(left + width / 2, y);
			return top >= 0 && bottom <= innerHeight && [top + 2, bottom - 2].every((y) => element.contains(at(y)) || at(y)?.contains(element)) && height > 0;
		})()`);

	before(async () => {
		d = await desk({ phone: true });
		({ h, w } = d);
		await w.add("Ann", ["All of it is built."], { x: 0, y: 0, role: "Builder", brief: "Build it." });
		await w.add("Bob", ["Read it twice."], { x: 520, y: 0, role: "Reader" });
		await w.add("Cid", [ASKS, "It is amber, then."], { x: 1040, y: 0 });
		await w.as(({ edit }, ctx) => edit.addNote({ name: "Plan", text: "# Plan", x: 0, y: 600 }, ctx));
		await h.there(onMap("Plan"));
		await nap(300);
	});
	afterEach(async () => {
		await size(HIGH);
		for (let tries = 0; (await h.has(SHEET)) && tries < 4; tries++) {
			await goesBack();
			await nap(350);
		}
		if (await h.has(HERE)) {
			await goesBack();
			await h.gone("[data-kurowire-page]");
		}
	});
	after(() => d?.close());

	it("come up from below as wide as the screen, and go by Close, by a pull and by the phone's own way back", async () => {
		await anew();
		await h.at("[data-kurowire-close]");
		assert.deepEqual(await edges("new"), [0, 0, WIDE, HIGH]);
		assert.equal(await h.js("document.activeElement?.matches('input, textarea')"), false, "it brings no keyboard");
		await tap("[data-kurowire-close]");
		await h.gone(SHEET);
		await more();
		const low = await h.at(`${sheet("more")} header`);
		const [left, top = 0, ...ends] = await edges("more");
		assert.deepEqual([left, ...ends], [0, WIDE, HIGH]);
		assert.ok(top > 60, "it is as high as what is in it");
		await h.swipe(low, { y: 420 }, 8, true);
		await h.gone(SHEET);
		await more();
		await goesBack();
		await h.gone(SHEET);
		await h.there("[data-kurowire-thumb]");
		await noErrors(h);
	});
	it("go by the phone's own way back, one after the other, after one that was open over them, too", async () => {
		const bob = (await w.agent("Bob")).id;
		await w.as(({ edit }, ctx) =>
			edit.putDaemon({ name: "Rounds", prompt: "Go round.", to: bob, rule: { kind: "every", minutes: 600 } }, ctx),
		);
		await more();
		await tap(row("more", "Daemons"));
		const daemon = `${sheet("daemons")} [data-kurowire-daemon="Rounds"]`;
		// Gone by the way back itself, and by a press in it.
		await tap(daemon);
		await h.there(sheet("daemon"));
		await nap(300);
		await goesBack();
		await h.gone(sheet("daemon"));
		await h.there(sheet("daemons"));
		await tap(daemon);
		await tap(row("daemon", "Delete…"));
		await tap(row("delete", "Cancel"));
		await h.gone(sheet("delete"));
		await nap(300);
		await goesBack();
		await h.gone(SHEET);
		await nap(300);
		assert.equal(await h.has(SHEET), false, "it came back");
		await h.there("[data-kurowire-thumb]");
		await noErrors(h);
	});
	it("take no second tap of the one that opened them", async () => {
		const many = (await w.agents()).length;
		for (const pause of [40, 200, 350]) {
			const plus = await h.at('[aria-label="Something new"]');
			await h.tap(plus);
			await nap(pause);
			await h.tap(plus);
			await nap(700);
			await h.there(sheet("new"));
			assert.equal(
				await h.js("document.activeElement?.matches('input, textarea')"),
				false,
				`${pause} ms: the keyboard`,
			);
			await tap("[data-kurowire-close]");
			await h.gone(SHEET);
			const dots = await h.at('[aria-label="Everything else"]');
			await h.tap(dots);
			await nap(pause);
			await h.tap(dots);
			await nap(700);
			await h.there(sheet("more"));
			await goesBack();
			await h.gone(SHEET);
		}
		assert.equal((await w.agents()).length, many);
		await noErrors(h);
	});
	it("has what one writes and the button that sends it over the keyboard, both", async () => {
		await anew();
		await tap('[data-kurowire-field="first"]');
		await size(OVER_KEYS);
		await nap(300);
		await h.write("Look after the piers");
		assert.ok(await isSeen('[data-kurowire-field="first"]'), "what one writes");
		assert.ok(await isSeen(`${sheet("new")} [data-kurowire-foot] button`), "what sends it");
		await h.shot("phone-new-keys");
		// One further down goes up as the keyboard comes.
		await size(HIGH);
		await tap('[data-kurowire-field="name"]');
		await size(OVER_KEYS);
		await nap(300);
		assert.ok(await isSeen('[data-kurowire-field="name"]'), "a field that was behind it");
		await size(HIGH);
		await h.js("document.activeElement.blur()");
		await tap(`${sheet("new")} [data-kurowire-role="Tester"]`);
		await tap(`${sheet("new")} [data-kurowire-submit]`);
		await h.gone(SHEET);
		const made = (await w.settled("agents", (all) => all.some(({ role }) => role === "Tester"))).at(-1);
		await w.heard(sure(made).id, /Look after the piers/u);
		await noErrors(h);
	});
	it("keeps what was begun in New, from part to part and until it is sent", async () => {
		const name = `${sheet("new")} [data-kurowire-dialog="note"] input`;
		await anew("note");
		await tap(name);
		await h.over("What a boat needs");
		await tap('[data-kurowire-new-part="cell"]');
		await h.see(`!document.querySelector('${name}').checkVisibility()`);
		await tap('[data-kurowire-new-part="note"]');
		const words = () => h.js<string>(`document.querySelector('${name}').value`);
		assert.equal(await words(), "What a boat needs");
		await goesBack();
		await h.gone(SHEET);
		await anew("note");
		assert.equal(await words(), "What a boat needs", "after a finger that closed it");
		await tap(text(`${sheet("new")} [data-kurowire-foot] button`, "Add note"));
		await h.gone(SHEET);
		await h.there(onMap("What a boat needs"));
		await anew("note");
		assert.notEqual(await words(), "What a boat needs", "once it was sent");
		await noErrors(h);
	});
	it("lists who is here and who asks something, finds them by name, and goes inside at a tap", async () => {
		await w.tell((await w.agent("Cid")).id, "Draw it");
		await h.says("[data-kurowire-thumb]", "for you");
		await enters("Ann");
		await tap("[data-kurowire-names]");
		await h.there(sheet("where"));
		await h.says(`${sheet("where")} [data-kurowire-here="Cid"]`, "How a late boat looks");
		assert.equal(await h.count(`${sheet("where")} [data-kurowire-here="Cid"]`), 2, "among those for one, and here");
		await tap('[data-kurowire-field="where"]');
		await size(OVER_KEYS);
		await h.write("read");
		await h.gone(`${sheet("where")} [data-kurowire-here="Ann"]`);
		await tap(`${sheet("where")} [data-kurowire-here="Bob"]`);
		await h.gone(SHEET);
		await size(HIGH);
		await h.says(NAME, "Bob");
		await noErrors(h);
	});
	it("puts the answers under a thumb, and sends them from where the box was", async () => {
		await enters("Cid");
		await h.says(HERE, "How should a late boat look?");
		await h.shot("phone-question");
		await tap(text(`${HERE} button`, "All as suggested"));
		await tap(`${HERE} [data-kurowire-send]`);
		await h.says(HERE, "It is amber, then.");
		await noErrors(h);
	});
	it("leaves the box to who writes as a question comes, and has the answers in its place once they are through", async () => {
		const box = `${HERE} [data-way]:not([data-behind]) [data-composer-field] [contenteditable]`;
		const answers = text(`${HERE} button`, "All as suggested");
		const writes = (words: string) => h.page.browser.call("Input.insertText", { text: words });
		// Its conversation comes alive for this and rests again: whichever of the two is there last, the answers are.
		for (const [n, name] of ["Uma", "Udo", "Una"].entries()) {
			const id = await w.add(name, ["Ready.", ASKS, "I have asked.", "Then so.", "Half of what?"], {
				x: n * 520,
				y: 1200,
			});
			await w.tell(id, "Hello");
			await w.heard(id, /Ready/u);
			await enters(name);
			await tap(box);
			await writes("Half a ");
			await w.tell(id, "Ask me");
			await h.says(HERE, "How should a late boat look?");
			await w.heard(id, /I have asked/u);
			await nap(1200);
			await writes("message");
			await h.says(box, "Half a message");
			await h.js("document.activeElement.blur()");
			await h.there(answers);
			await nap(100);
			assert.ok(await isSeen(answers), `${name}'s answers are in the place of the box`);
			await tap(answers);
			// The box comes where Send was, with half a message in it: that isn't sent by a second tap.
			const { right, top, bottom } = await h.box(`${HERE} [data-kurowire-send]`);
			const send = { x: right - 14, y: (top + bottom) / 2 };
			await h.tap(send);
			await nap(120);
			await h.tap(send);
			await w.heard(id, /Then so/u);
			await h.says(box, "Half a message");
			await goesBack();
			await h.gone("[data-kurowire-page]");
		}
		await noErrors(h);
	});
	it("says what one can do with a card, and links it by a tick", async () => {
		await enters("Ann");
		await about();
		await h.shot("phone-card");
		await tap(row("card", "Uplinks…"));
		await h.there(sheet("uplinks"));
		const bob = `${sheet("uplinks")} [data-kurowire-uplink="Bob"]`;
		await h.at(bob);
		const at = await h.box(bob);
		await tap(bob);
		await h.there(`${bob}[aria-pressed="true"]`);
		await w.settled("links", (all) => all.length === 1);
		const now = await h.box(bob);
		assert.equal(Math.round(now.top), Math.round(at.top), "it stays under the finger");
		await tap(bob);
		await w.settled("links", (all) => all.length === 0);
		await noErrors(h);
	});
	it("asks before somebody goes, and whether the session stays", async () => {
		await w.add("Eve", [], { x: 1040, y: 600 });
		await enters("Eve");
		await about();
		await tap(row("card", "Remove Eve…"));
		await h.there(sheet("remove"));
		await tap('[data-kurowire-toggle="keep-session"]');
		await h.says(sheet("remove"), "Take Eve off the grid?");
		await tap(`${sheet("remove")} [data-kurowire-foot] button:last-child`);
		await h.gone(SHEET);
		await w.settled("agents", (all) => all.every(({ name }) => name !== "Eve"));
		await h.gone("[data-kurowire-page]");
		await noErrors(h);
	});
	it("goes from the list of settings into one and back, and asks before what one wrote is lost", async () => {
		await more();
		await tap(row("more", "Settings"));
		await h.there(sheet("settings"));
		await tap(`${sheet("settings")} [data-kurowire-section="roles"]`);
		await tap(`${sheet("settings")} [data-kurowire-role="Builder"]`);
		await tap('[data-kurowire-field="role-text"]');
		await h.write("Small steps. ");
		await size(OVER_KEYS);
		await nap(300);
		assert.ok(await isSeen("[data-kurowire-save-role]"), "what saves it");
		await size(HIGH);
		await goesBack();
		await h.says(`${sheet("settings")} [data-kurowire-role="Builder"]`, "Not saved");
		await tap("[data-kurowire-close]");
		await h.there(sheet("leave"));
		// Back leads to the one below, not out of both.
		await goesBack();
		await h.gone(sheet("leave"));
		await nap(500);
		await tap(`${sheet("settings")} [data-kurowire-role="Builder"]`);
		await tap("[data-kurowire-role-discard]");
		await tap(`${sheet("settings")} header button[aria-label^="Back"]`);
		await goesBack();
		await h.there(`${sheet("settings")} [data-kurowire-section="look"]`);
		await noErrors(h);
	});
	it("merges a sector from the list of them", async () => {
		const { folder } = await w.as(({ edit }, ctx) => edit.openSector({ name: "Night boats" }, ctx));
		await writeFile(join(folder, "night.ts"), "export const night = 1;\n");
		await run(folder, "git", "add", "-A");
		await run(folder, "git", "commit", "-qm", "Night");
		await writeFile(join(folder, "day.ts"), "export const day = 1;\n");
		await tap("[data-kurowire-sector-name]");
		await tap('[data-kurowire-merge="Night boats"]');
		await h.there(sheet("merge"));
		await h.says(sheet("merge"), "1 file not committed yet");
		// The sheet gets higher as the rest is known, and the button goes along.
		await h.says(sheet("merge"), "no conflicts");
		await h.shot("phone-merge");
		await tap("[data-kurowire-commit]");
		await h.gone("[data-kurowire-commit]");
		await h.says(sheet("merge"), "2 commits");
		await tap(`${sheet("merge")} [data-kurowire-submit]`);
		await h.gone(SHEET);
		await w.settled("sectors", (all) => all.length === 1);
		await noErrors(h);
	});
	it("shows a plan by its line, holds what goes on and ends it", async () => {
		const says = (args: object) => call("report_status", args as never);
		const steps = ["Read the code", "Write it", "Test it"];
		const ida = await w.add(
			"Ida",
			[says({ steps }), says({ done: 1 }), call("bash", { command: "sleep 120" }), "Tested."],
			{ x: 520, y: 600 },
		);
		await w.tell(ida, "Mend the clock");
		await enters("Ida");
		await tap(`${HERE} [data-kurowire-plan="goes"]`);
		await h.there(`${sheet("plan")} li[aria-current]`);
		assert.match(await h.words(`${sheet("plan")} li[aria-current]`), /^Write it/u);
		assert.equal(await h.count(`${sheet("plan")} li`), steps.length);
		await h.says(sheet("plan"), "Mend the clock");
		await goesBack();
		await h.gone(SHEET);
		await goesBack();
		await h.gone("[data-kurowire-page]");
		const working = `${sheet("more")} [data-kurowire-working]`;
		await more();
		await tap(working);
		await h.says(sheet("running"), "Ida");
		await tap("[data-kurowire-freeze]");
		await h.gone(SHEET);
		await w.settled("settings", ({ frozen }) => frozen);
		await more();
		await h.says(`${sheet("more")} [data-kurowire-frozen]`, "Frozen");
		await tap(`${sheet("more")} [data-kurowire-unfreeze]`);
		await h.gone(SHEET);
		await w.settled("settings", ({ frozen }) => !frozen);
		await more();
		await tap(working);
		await tap("[data-kurowire-kill]");
		await h.gone(SHEET);
		await more();
		await h.there(`${sheet("more")} [data-kurowire-working="0"]`);
		await noErrors(h);
	});
});

describe("a sheet with many in it", { skip: BROWSER_SKIP }, () => {
	/** More than a list has each of listen for itself. */
	const MANY = 46;
	const LIST = `${sheet("where")} [data-kurowire-long]`;
	const boat = (n: number) => `${LIST} [data-kurowire-here="Boat ${n}"]`;
	/** What scrolls in it, and how far. */
	const SCROLLS = `document.querySelector('${LIST}').closest("[data-bare], [class*=body]")`;

	let d: Desk;
	before(async () => {
		d = await desk({ phone: true });
	});
	after(() => d?.close());

	it("has each in its place however far one scrolls, says what they are at, and finds them", async () => {
		const { h, w } = d;
		const tap = async (what: What) => h.tap(await h.at(what));
		const opens = async () => {
			await tap("[data-kurowire-sector-name]");
			await tap('[data-kurowire-where="here"]');
			await h.there(LIST);
		};
		for (let n = 1; n <= MANY; n++) {
			const at = { x: (n % 5) * 520, y: Math.floor(n / 5) * 420 };
			await w.as(({ edit }, ctx) => edit.addAgent({ name: `Boat ${n}`, ...at }, ctx));
		}
		await h.says("[data-kurowire-sector-name]", "Core");
		await opens();
		await h.thereAre(MANY, `${LIST} > li`);
		const heights = await h.js<number[]>(
			`[...new Set([...document.querySelectorAll('${LIST} > li')].map((row) => row.getBoundingClientRect().height))]`,
		);
		assert.equal(heights.length, 1, `they are all as high, not ${heights}`);
		const changes = await h.js<number>(`(async () => {
			const scroller = ${SCROLLS};
			let changes = 0;
			const watch = new MutationObserver((all) => { changes += all.length; });
			watch.observe(scroller, { childList: true, subtree: true });
			for (let n = 0; n < 40; n++) {
				scroller.scrollTop += 120;
				await new Promise(requestAnimationFrame);
			}
			watch.disconnect();
			return changes;
		})()`);
		assert.equal(changes, 0, "nothing is put in or taken out by scrolling");
		// Whose card is in view behind it is asked for something and is through: the list was open all the while.
		const paints = (await w.agent("Boat 1")).id;
		await w.scripted(paints, ["It is blue."]);
		await w.tell(paints, "Paint it");
		await w.heard(paints, /blue/u);
		await h.says(boat(1), "Paint it");
		await h.shot("phone-many");
		await tap(boat(MANY));
		await h.gone(SHEET);
		await h.says(NAME, `Boat ${MANY}`);
		await tap("[data-kurowire-names]");
		await h.there(`${boat(MANY)}[aria-current]`);
		await tap(boat(MANY));
		await h.gone(SHEET);
		await tap("[data-kurowire-names]");
		await h.thereAre(MANY, `${LIST} > li`);
		// It says what an agent does now, though it doesn't listen to each.
		const asks = (await w.agent("Boat 45")).id;
		await w.scripted(asks, [ASKS, "I have asked."]);
		await w.tell(asks, "Draw it");
		await h.says(boat(45), "How a late boat looks");
		await tap('[data-kurowire-field="where"]');
		await h.write("boat 12");
		await h.gone(LIST);
		await h.thereAre(1, `${sheet("where")} [data-kurowire-here]`);
		await tap(`${sheet("where")} [data-kurowire-here="Boat 12"]`);
		await h.gone(SHEET);
		await h.says(NAME, "Boat 12");
		await noErrors(h);
	});
});
