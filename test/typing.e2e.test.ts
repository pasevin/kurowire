// What one types where one writes is the field's, whichever of the grid's keys it is. Runs with the browser tests:
// PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { type Desk, desk } from "./desk.ts";
import { card, composer, head, LARGE, NOTE, text } from "./elements.ts";
import { type Hands, noErrors } from "./hands.ts";
import type { World } from "./kit.ts";

const OPEN = "[data-kurowire-open-note]";
const NAMED = `document.querySelector("[data-kurowire-rename]")`;

/** What a key writes, and the place it lies on: of a US layout, of a German one, and of the number block. */
const TYPED = [
	["-", "Minus"],
	["=", "Equal"],
	["0", "Digit0"],
	["ß", "Minus"],
	["-", "Slash"],
	["+", "NumpadAdd"],
	["-", "NumpadSubtract"],
	["n", "KeyN"],
	["1", "Digit1"],
] as const;
const ALL = TYPED.map(([key]) => key).join("");

/** Where one writes in the note that is shown in `within`. */
const editorIn = (within: string) =>
	`[...document.querySelectorAll('${within} *')].find((each) => each.shadowRoot !== null)?.shadowRoot.querySelector("[contenteditable]")`;

describe("the grid's single keys where one writes", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	before(async () => {
		d = await desk();
		({ h, w } = d);
		await w.add("Ann", [], { x: -480, y: 0 });
		await w.as(async ({ edit }, ctx) => {
			const notes: string[] = [];
			for (const [at, name] of ["Plan", "Draft", "Log"].entries()) {
				const note = { name, text: `Words of ${name}.`, x: at * 480, y: 0, w: 380, h: 420 };
				notes.push((await edit.addNote(note, ctx)).id);
			}
			await edit.groupNotes({ notes: notes.slice(1), name: "Work" }, ctx);
		});
		await h.thereAre(1, "[data-kurowire-group]");
		await h.fit();
	});
	after(async () => {
		noErrors(h);
		await d.close();
	});

	/** Opens the note shown in `within` to be written in, and puts the caret in its first line. */
	const opens = async (within: string) => {
		await h.click(text(`${within} button`, "Edit"));
		await h.there(`js:${editorIn(within)}`);
		const { left, top } = await h.box(`js:${editorIn(within)}`);
		await h.point({ x: left + 60, y: top + 12 });
	};
	/** Types every key where the focus is: all of it is in `field`, and the grid is where it was. */
	const types = async (field: string) => {
		await nap(500);
		const view = await h.view();
		for (const [key, code] of TYPED) {
			await h.page.browser.call("Input.dispatchKeyEvent", { type: "keyDown", key, code, text: key });
			await h.page.browser.call("Input.dispatchKeyEvent", { type: "keyUp", key, code });
			await nap(60);
		}
		// A German ´, which begins a letter.
		await h.page.browser.call("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "Dead", code: "Equal" });
		await h.page.browser.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Dead", code: "Equal" });
		await nap(500);
		assert.equal(await h.view(), view, "the grid moved");
		const words = await h.js<string>(`((field) => field.value ?? field.textContent)(${field})`);
		assert.ok(words.includes(ALL), `${JSON.stringify(ALL)} was typed, and there is ${JSON.stringify(words)}`);
		assert.equal(await h.count("[data-kurowire-dialog]"), 0);
	};
	/** Ends the writing in the note shown in `within`: it is to be read again. */
	const done = (within: string) => h.click(text(`${within} button`, "Done"));
	/** Leaves what is open and shows all of the sector again. */
	const leave = async () => {
		await h.gridKey("Escape");
		await h.gridKey("Escape");
		await h.fit();
	};

	it("are the message box's, and the name's that is being changed", async () => {
		await h.click(composer("Ann"));
		await types(`document.querySelector(${JSON.stringify(composer("Ann"))})`);
		await leave();
		await h.twice(`[data-kurowire-group] button[title="Double-click to rename"]`);
		await h.there("[data-kurowire-rename]");
		await h.js(`(${NAMED}).setSelectionRange(${NAMED}.value.length, ${NAMED}.value.length)`);
		await types(NAMED);
		await h.key("Escape");
		await h.gone("[data-kurowire-rename]");
	});

	it("are the note's in a note on the grid, where ⌘ and Ctrl still zoom", async () => {
		const note = `${NOTE}${card("Plan")}`;
		await opens(note);
		await types(editorIn(note));
		const view = await h.view();
		await h.key("-", { meta: true });
		await h.see(`document.querySelector("[data-kurowire-stage] > div").style.transform !== ${JSON.stringify(view)}`);
		await h.fit();
		await done(note);
		await leave();
	});

	it("are the note's in a note of a group", async () => {
		await h.click('[data-kurowire-note-row="Draft"] button');
		await opens(OPEN);
		await types(editorIn(OPEN));
		await done(OPEN);
		await leave();
	});

	it("are the note's in a note opened large", async () => {
		await h.click(head("Plan"));
		await h.gridKey("f");
		await opens(LARGE);
		await types(editorIn(LARGE));
		await done(LARGE);
		await leave();
	});
});
