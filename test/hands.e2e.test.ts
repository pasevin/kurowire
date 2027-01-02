// Everything on the grid by hand: each control pressed, dragged and typed into as a person does. Runs with the browser
// tests: PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import type { Agent } from "../shapes.ts";
import { sure } from "../sure.ts";
import { type Desk, desk } from "./desk.ts";
import {
	CARD,
	CELL,
	card,
	collapsed,
	composer,
	countOf,
	dialog,
	EDITOR,
	field,
	found,
	head,
	item,
	LARGE,
	member,
	NOTE,
	panel,
	READER,
	SELECTED,
	STAGE,
	section,
	sectorRow,
	submit,
	text,
} from "./elements.ts";
import { type Hands, noErrors } from "./hands.ts";
import { assign, call, run, type World } from "./kit.ts";
import { named, sorted } from "./lists.ts";

describe("by hand", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	/** The grid with `names` on it, side by side, seen whole. */
	const crew = async (...names: string[]) => {
		for (const [index, name] of names.entries()) {
			await w.add(name, ["Done."], { x: index * 520, y: 0, ...(index === 0 ? { operator: true } : {}) });
		}
		await h.see(`${countOf(`${CARD} [data-composer-field]`)} >= ${Math.min(3, names.length)}`);
		await h.fit();
	};

	describe("a card", () => {
		before(async () => {
			d = await desk();
			({ h, w } = d);
			await crew("Ann", "Bob");
		});
		beforeEach(() => h.calm());
		after(() => d?.close());

		const model = `${card("Ann")} [data-providers-model-trigger]`;
		/** Points at Ann's card: what it runs on shows then. */
		const pointed = async () => h.hover(await h.at(head("Ann")));
		it("changes its agent's model, and nothing else opens", async () => {
			await pointed();
			await h.click(model);
			await h.twice(text('[role="option"]', "faux-thinking"));
			await h.says(card("Ann"), "faux-thinking");
			await h.gone('[role="listbox"]');
			assert.equal(await h.words("[data-kurowire-dialog]"), "");
		});
		it("changes its agent's effort", async () => {
			await pointed();
			await h.click(`${card("Ann")} [data-providers-thinking-trigger], ${card("Ann")} [aria-label*="hinking" i]`);
			await h.shot("effort");
			await h.click(
				`js:[...document.querySelectorAll('[role="option"], [role="menuitemradio"], [role="radio"], [role="menuitem"]')].find((each) => /high/i.test(each.textContent))`,
			);
			await h.see(`/high/i.test(${found(card("Ann"))}.textContent)`);
			assert.equal(await h.count("[data-kurowire-dialog]"), 0);
		});
		it("does the same zoomed out, where it is drawn smaller", async () => {
			// The one that is pressed shows what it holds from there, too.
			await h.click(head("Ann"));
			for (let n = 0; n < 2; n++) {
				await h.gridKey("-");
			}
			await nap(300);
			await pointed();
			await h.click(model);
			// Open, it stays, wherever the pointer went.
			await h.see(`getComputedStyle(${found(model)}).visibility === "visible"`);
			await h.click(text('[role="option"]', "faux-1"));
			await h.says(card("Ann"), "faux-1");
			await h.fit();
		});
		it("shows its figures when asked", async () => {
			await pointed();
			await h.click(`${card("Ann")} [aria-label^="Cost of this"], ${card("Ann")} [aria-label^="Context:"]`);
			await h.see(`[...document.querySelectorAll('[role="dialog"]')].some((each) => each.checkVisibility())`);
			await h.key("Escape");
			await h.see(`![...document.querySelectorAll('[role="dialog"]')].some((each) => each.checkVisibility())`);
		});
		it("keeps the grid's keys out of an open menu and of its search", async () => {
			await h.click(`${card("Ann")} [data-kurowire-menu]`);
			await h.there(item("Open large"));
			for (const letter of ["a", "n", "t", "b"]) {
				await h.key(letter);
			}
			assert.equal(await h.count("[data-kurowire-dialog]"), 0, "a letter typed in a menu opened something");
			await h.key("Escape");
			await h.gone(item("Open large"));
			await h.click(model);
			await h.write("think");
			await h.key("Escape");
			assert.equal(await h.count("[data-kurowire-dialog]"), 0);
		});
		it("leaves Select all and Undo to the field one writes in", async () => {
			const { x } = await w.agent("Bob");
			await h.click(head("Bob"));
			await h.gridKey("ArrowRight");
			await w.settled("agents", (agents) => named(agents, "Bob").x > x);
			await h.click(composer("Ann"));
			await h.write("Half a word");
			await h.key("z", { meta: true });
			await h.key("a", { meta: true });
			await h.key("g", { meta: true });
			await nap(300);
			assert.ok((await w.agent("Bob")).x > x, "undo in a message moved a card back");
			assert.equal(await h.count(SELECTED), 1);
			assert.equal(await h.count(CELL), 0);
			await h.gridKey("z", { meta: true });
			await w.settled("agents", (agents) => named(agents, "Bob").x === x);
		});
		it("opens large by a double click on its head, and closes by Escape", async () => {
			await h.twice(head("Bob"));
			await h.there(`${LARGE} [data-composer-field]`);
			assert.equal(await h.count("[data-kurowire-dialog]"), 0);
			await h.gridKey("Escape");
			await h.gone(LARGE);
		});
		it("offers its model in large too, and a press beside it closes", async () => {
			await h.twice(head("Bob"));
			await h.click(`${LARGE} [data-providers-model-trigger]`);
			await h.click(text('[role="option"]', "faux-thinking"));
			await h.says(LARGE, "faux-thinking");
			const { left, top, height } = await h.box(LARGE);
			await h.point({ x: left + 8, y: top + height / 2 });
			await h.gone(LARGE);
		});
		it("edits its role and brief", async () => {
			await h.click(`${card("Bob")} [data-kurowire-menu]`);
			await h.choose("Edit role and name");
			await h.role("Tester");
			await h.fill(field("name"), "Bobby");
			await h.click(submit("agent"));
			await h.gone(dialog("agent"));
			const bob = await w.agent("Bobby");
			assert.deepEqual([bob.role, bob.brief.startsWith("Try to break")], ["Tester", true]);
			await h.there(card("Bobby"));
			await h.click(`${card("Bobby")} [data-kurowire-menu]`);
			await h.choose("Edit role and name");
			await h.fill(field("name"), "Bob");
			await h.key("Enter");
			await h.there(card("Bob"));
		});
		it("selects the words of a conversation without moving the card", async () => {
			await h.click(composer("Bob"));
			await h.write("Say done");
			await h.key("Enter");
			await h.says(card("Bob"), "Done.");
			const { x } = await w.agent("Bob");
			const answer = `js:[...document.querySelectorAll(${JSON.stringify(`${card("Bob")} p`)})].find((each) => each.textContent.startsWith("Done."))`;
			const { y } = await h.at(answer);
			// Its line is as wide as the card, its words are not.
			const left = await h.js<number>(`(() => {
				const words = document.createRange();
				words.selectNodeContents(${found(answer)});
				return words.getBoundingClientRect().left;
			})()`);
			await h.point({ x: left + 12, y }, 2);
			assert.match(await h.js<string>("getSelection().toString()"), /Done/u);
			assert.equal((await w.agent("Bob")).x, x);
			assert.equal(await h.count(LARGE), 0);
		});
		it("says what it runs on and costs only while it is pointed at or written in", async () => {
			const shown = `getComputedStyle(${found(model)}).visibility`;
			await h.hover(await h.bare());
			await h.see(`${shown} === "hidden"`);
			await pointed();
			await h.see(`${shown} === "visible"`);
			await h.hover(await h.bare());
			await h.see(`${shown} === "hidden"`);
			// In the composer's own row: nothing of it hangs below, and it lies on none of its buttons.
			const inside = await h.js<boolean>(`(() => {
				const of = (what) => ${found(card("Ann"))}.querySelector(what).getBoundingClientRect();
				const [foot, field, add, send] = ["[data-composer-footer]", "[data-composer-field]", "[data-composer-attach]", "[data-composer-send]"].map(of);
				return foot.bottom <= field.bottom + 1 && foot.left >= add.right - 1 && foot.right <= send.left + 1;
			})()`);
			assert.ok(inside);
			await h.click(composer("Ann"));
			await h.hover(await h.bare());
			await h.see(`${shown} === "visible"`);
		});
		it("takes the caret wherever in its box one presses, and keeps its tint", async () => {
			await h.gridKey("0");
			await nap(500);
			const box = await h.box(`${card("Ann")} [data-composer-field]`);
			const isWriting = `${found(composer("Ann"))} === document.activeElement`;
			for (const [x, y] of [
				[0.4, 0.2],
				[0.4, 0.6],
				[0.45, 0.85],
				[0.05, 0.96],
			] as const) {
				await h.gridKey("Escape");
				await h.see(`!(${isWriting})`);
				await h.point({ x: box.left + box.width * x, y: box.top + box.height * y });
				await h.see(isWriting);
			}
			// Ann leads: her box is in her card's colour, pointed at and written in too, not the grey of Bob's.
			const colour = (name: string) =>
				h.js<string>(`getComputedStyle(${found(`${card(name)} [data-composer-field]`)}).backgroundColor`);
			await nap(300);
			const ann = await colour("Ann");
			await h.click(composer("Bob"));
			await nap(300);
			assert.notEqual(ann, await colour("Bob"));
			await h.fit();
		});
		it("keeps every key inside its menu", async () => {
			for (const open of [() => h.menuOn(head("Ann")), () => h.click("[data-kurowire-more]")]) {
				await h.calm();
				await open();
				await h.there('[role="menuitem"] kbd');
				const out = await h.js<string[]>(`[...document.querySelectorAll('[role="menuitem"]')].flatMap((item) => {
					const [box, menu] = [item.getBoundingClientRect(), item.closest('[role="menu"]').getBoundingClientRect()];
					const keys = item.querySelector("kbd")?.getBoundingClientRect();
					const fine = item.scrollWidth <= item.clientWidth && (keys === undefined || (keys.right <= box.right - 4 && box.right <= menu.right));
					return fine ? [] : [item.textContent + " " + item.scrollWidth + " of " + item.clientWidth];
				})`);
				assert.deepEqual(out, []);
				await h.key("Escape");
			}
		});
		it("is resized from its corner, and moved by the arrows", async () => {
			const was = await w.agent("Bob");
			const { right, bottom } = await h.box(card("Bob"));
			// A press there that goes nowhere changes nothing.
			await h.point({ x: right - 1, y: bottom - 1 });
			const { x, y, w: wide, h: high } = await w.agent("Bob");
			assert.deepEqual([x, y, wide, high], [was.x, was.y, was.w, was.h]);
			await h.drag({ x: right - 1, y: bottom - 1 }, [{ x: right + 60, y: bottom + 40 }]);
			const all = await w.settled("agents", (agents) => named(agents, "Bob").w > was.w);
			assert.ok(named(all, "Bob").h > was.h);
			await h.click(head("Bob"));
			await h.gridKey("ArrowRight");
			await w.settled("agents", (agents) => named(agents, "Bob").x > was.x);
			await h.gridKey("z", { meta: true });
			await h.gridKey("z", { meta: true });
			await w.settled("agents", (agents) => named(agents, "Bob").w === was.w);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("cells and sectors", () => {
		before(async () => {
			d = await desk();
			({ h, w } = d);
			await crew("Ann", "Bob", "Cy");
		});
		beforeEach(() => h.calm());
		after(() => d?.close());

		it("makes one card of the agents a marquee takes in, led by the operator among them, and renames it", async () => {
			const [first, last] = [await h.box(card("Ann")), await h.box(card("Bob"))];
			await h.drag({ x: first.left - 14, y: first.top - 14 }, [{ x: last.right - 40, y: last.bottom + 14 }]);
			await h.thereAre(2, SELECTED);
			await h.gridKey("g", { meta: true });
			await h.there(`${CELL} ${member("Bob")}`);
			await h.gone(card("Bob"));
			await h.there(card("Ann"));
			const ann = (await w.agent("Ann")).id;
			await w.settled("cells", ([cell]) => cell?.spawner === ann);
			await h.calm();
			await h.twice(`${CELL} header button`);
			await h.there(`${CELL} header input`);
			await h.over("Pair");
			await h.key("Enter");
			await w.settled("cells", ([cell]) => cell?.name === "Pair");
			assert.equal(await h.count("[data-kurowire-dialog]"), 0);
		});
		it("forgets a new name on Escape", async () => {
			await h.twice(`${CELL} header button`);
			await h.there(`${CELL} header input`);
			await h.write("Nope");
			await h.key("Escape");
			await h.gone(`${CELL} header input`);
			await nap(300);
			await w.settled("cells", ([cell]) => cell?.name === "Pair");
		});
		it("takes an agent in by dropping it there, and lets one out by its row", async () => {
			const { x, y } = await w.agent("Cy");
			await h.drag(await h.at(head("Cy")), [await h.at(`${CELL} header`)], { hold: 120 });
			await w.settled("agents", (agents) => named(agents, "Cy").cell !== null);
			await h.gone(card("Cy"));
			await h.gridKey("z", { meta: true });
			await w.settled("agents", (agents) => {
				const cy = named(agents, "Cy");
				return cy.cell === null && cy.x === x && cy.y === y;
			});
			await h.gridKey("z", { meta: true, shift: true });
			await h.there(`${CELL} ${member("Cy")}`);
			await h.calm();
			const down = await h.bare();
			await h.drag(await h.at(`${CELL} ${member("Cy")} button`), [down], { hold: 120 });
			await w.settled("agents", (agents) => named(agents, "Cy").cell === null);
			await h.there(card("Cy"));
			// It was let go of, not pressed: nobody's conversation came up in the cell.
			assert.equal(await h.count(READER), 0);
			await h.gridKey("T", { shift: true });
			await nap(500);
		});
		it("lets an operator dropped on it lead it instead, from where it was", async () => {
			await h.calm();
			const { x, y } = await w.agent("Ann");
			await h.drag(await h.at(head("Ann")), [await h.at(`${CELL} header`)], { hold: 120 });
			await h.see(
				`[...document.querySelectorAll("[data-kurowire-toast]")].some((each) => each.textContent.includes("it leads Pair"))`,
			);
			const ann = await w.agent("Ann");
			assert.deepEqual([ann.cell, ann.x, ann.y], [null, x, y]);
		});
		it("opens one of it beside the others, to be read and written to there, and closes it", async () => {
			await h.calm();
			await h.click(`${CELL} ${member("Bob")} button`);
			await h.there(`${CELL} ${READER} [data-composer-field]`);
			await h.gridKey("Enter");
			await h.see(`document.activeElement?.closest("${READER}") != null`);
			await h.write("Hello Bob");
			await h.key("Enter");
			await h.says(READER, "Done.");
			await h.shot("cell-reader");
			await h.click("[data-kurowire-reader-close]");
			await h.gone(READER);
			await h.click(`${CELL} ${member("Bob")} button`);
			await h.there(READER);
			await h.gridKey("c");
			await h.gone(READER);
		});
		it("gives the cell something to do as one, or tells all of it", async () => {
			const { id: cell } = sure((await w.settled("cells"))[0]);
			await w.add("Dee", ["Heard."], { cell });
			await h.there(`${CELL} ${member("Dee")}`);
			/** What is said to and by an agent of the cell, read beside its row, once `words` are in it. */
			const opened = async (name: string, words: string) => {
				const reader = `${READER}${card(name)}`;
				await h.calm();
				if ((await h.count(reader)) === 0) {
					await h.click(`${CELL} ${member(name)} button`);
				}
				await h.there(`${reader} [data-composer-field]`);
				await h.says(READER, words);
				return h.words(reader);
			};
			await h.calm();
			await h.menuOn(`${CELL} header`);
			await h.shot("cell-menu");
			await h.choose("Give it something to do");
			await h.click(field("write"));
			await h.write("Settle the lunch order");
			await h.click(submit("write"));
			await h.gone(dialog("write"));
			assert.match(await opened("Bob", "Settle the lunch order"), /You answer for all of it \(you and Dee\)/u);
			await h.calm();
			await h.click(`${CELL} [data-kurowire-cell-write]`);
			await h.click(text("button", "Tell everyone"));
			await h.click(field("write"));
			await h.write("Hello both");
			await h.click(submit("write"));
			await h.gone(dialog("write"));
			for (const name of ["Bob", "Dee"]) {
				assert.doesNotMatch(await opened(name, "Hello both"), /both.*answer for all/u);
			}
			await h.gridKey("c");
			await h.gone(READER);
		});
		it("opens a sector by hand, renames it, and moves an agent there by dropping it on it", async () => {
			await h.click("[data-kurowire-new-sector]");
			await h.click(field("sector"));
			await h.write("Side");
			await h.click(submit("sector"));
			await h.gone(dialog("sector"));
			await h.there(sectorRow("Side"));
			await h.click(sectorRow("Core"));
			await h.there(card("Cy"));
			await h.calm();
			const cy = await w.agent("Cy");
			await h.drag(await h.at(head("Cy")), [await h.at(sectorRow("Side"))], { hold: 200 });
			const all = await w.settled("agents", (agents) => named(agents, "Cy").sector !== cy.sector);
			assert.equal(all.length, 4);
			await h.gone(card("Cy"));
			await h.twice(sectorRow("Side"));
			await h.there("[data-kurowire-rail] input");
			await h.over("Aside");
			await h.key("Enter");
			await w.settled("sectors", (sectors) => sectors.some((each) => each.name === "Aside"));
		});
		it("draws an uplink into another sector by holding it over that sector", async () => {
			await h.click(sectorRow("Core"));
			await h.there(card("Ann"));
			await h.calm();
			await h.click(head("Ann"));
			const port = await h.at(`${card("Ann")} [data-kurowire-port="left"]`);
			const row = await h.at(sectorRow("Aside"));
			await h.grab(port);
			await h.carry(port, row, 8);
			await h.there(card("Cy"));
			await nap(400);
			const to = await h.at(head("Cy"));
			await h.carry(row, to, 8);
			await h.drop(to);
			const [ann, cy] = [(await w.agent("Ann")).id, (await w.agent("Cy")).id];
			await w.settled("links", (links) => links.some(({ a, b }) => [a, b].includes(ann) && [a, b].includes(cy)));
			await h.there(`${card("Cy")} [data-kurowire-stub="Ann"]`);
			await h.click(`${card("Cy")} [data-kurowire-stub="Ann"]`);
			await h.there(card("Ann"));
		});
		it("moves an agent back from its menu, and closes the sector", async () => {
			await h.click(sectorRow("Aside"));
			await h.click(`${card("Cy")} [data-kurowire-menu]`);
			await h.shot("agent-menu");
			await h.choose("Core");
			await w.settled("agents", (agents) => agents.every((each) => each.sector === "core"));
			await h.js(`document.querySelector('[data-kurowire-sector-menu="Aside"]').parentElement.style.opacity = 1`);
			await h.click('[data-kurowire-sector-menu="Aside"]');
			await h.choose("Close sector");
			await h.click(submit("close"));
			await w.settled("sectors", (sectors) => sectors.length === 1);
			await h.there(card("Ann"));
		});
		it("dissolves the cell with a right click, its agents beside it, and has it back whole", async () => {
			await h.calm();
			const [was] = await w.settled("cells", (cells) => cells.length === 1);
			await h.menuOn(`${CELL} header button`);
			await h.choose("Dissolve it");
			await h.agree("dissolve");
			await w.settled("cells", (cells) => cells.length === 0);
			for (const name of ["Bob", "Dee"]) {
				await h.there(card(name));
			}
			await h.gridKey("z", { meta: true });
			const [now] = await w.settled("cells", (cells) => cells.length === 1);
			assert.deepEqual(now, was);
			await h.there(`${CELL} ${member("Dee")}`);
			await w.settled("links", (links) => links.some(({ a, b }) => [a, b].includes(sure(was).id)));
		});
		it("is removed with its agents by Delete, and put back by undo", async () => {
			await h.calm();
			await h.click(`${CELL} header`);
			await h.key("Backspace");
			await h.agree("remove");
			await w.settled("cells", (cells) => cells.length === 0);
			await w.settled("agents", (agents) => agents.length === 2);
			await h.gridKey("z", { meta: true });
			await w.settled("agents", (agents) => agents.filter((each) => each.cell !== null).length === 2);
			await h.there(`${CELL} ${member("Dee")}`);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("the rest", () => {
		before(async () => {
			d = await desk();
			({ h, w } = d);
			await crew("Ann", "Bob");
		});
		beforeEach(() => h.calm());
		after(() => d?.close());

		it("spawns an agent by a double click on the bare grid, with a model of its own", async () => {
			await h.point(await h.bare(), 2);
			await h.there(dialog("agent"));
			await h.click(`${dialog("agent")} [data-providers-model-trigger], ${dialog("agent")} [aria-label="Model"]`);
			await h.shot("spawn-model");
			await h.click(text('[role="option"]', "faux-thinking"));
			await h.says(dialog("agent"), "faux-thinking");
			await h.fill(field("name"), "Dee");
			await h.click(submit("agent"));
			await h.gone(dialog("agent"));
			await h.says(card("Dee"), "faux-thinking");
		});
		it("offers the grid's own menu on the bare grid, and the card's on a card", async () => {
			await h.menuAt(await h.bare());
			await h.there(item("Spawn agent"));
			await h.choose("Add note");
			await h.there(dialog("note"));
			await h.key("Escape");
			await h.gone(dialog("note"));
			await h.menuOn(head("Ann"));
			await h.there(item("Open large"));
			await h.key("Escape");
			await h.gone(item("Open large"));
		});
		it("adds a note, and one writes in it", async () => {
			await h.gridKey("n");
			await h.there(dialog("note"));
			await h.key("Enter");
			await h.there(NOTE);
			await nap(700);
			await h.shot("note");
			await h.editNote();
			await h.write("Written by hand");
			await h.says(EDITOR, "Written by hand");
			for (const letter of ["a", "t"]) {
				await h.key(letter);
			}
			assert.equal(await h.count("[data-kurowire-dialog]"), 0);
		});
		it("finds an agent by its name", async () => {
			await h.gridKey("/");
			await h.there(dialog("find"));
			await h.write("bo");
			await h.shot("find");
			await h.key("Enter");
			await h.gone(dialog("find"));
			await h.there(`${card("Bob")}[data-selected]`);
		});
		it("takes an agent off, and puts its session back on from what is here", async () => {
			await h.click(`${card("Dee")} [data-kurowire-menu]`);
			await h.choose("Take off the grid");
			await h.agree("remove");
			await h.gone(card("Dee"));
			await h.click("[data-kurowire-more]");
			await h.choose("Add something already here");
			await h.shot("existing");
			await h.click(text(`${dialog("existing")} button`, "Dee"));
			await h.gone(dialog("existing"));
			await h.click(submit("put-on"));
			await h.gone(dialog("put-on"));
			await h.there(card("Dee"));
		});
		it("uplinks what is selected, shows what went over it, and cuts it", async () => {
			await h.select("Ann", "Bob");
			await h.click('[aria-label="Uplink what is selected"]');
			await w.settled("links", (links) => links.length === 1);
			await h.gridKey("Escape");
			await h.point(await h.onUplink());
			await h.click("[data-kurowire-cut]");
			await w.settled("links", (links) => links.length === 0);
		});
		it("saves the sector as a protocol, puts it on again, and deletes it", async () => {
			await h.click("[data-kurowire-more]");
			await h.choose("Save as protocol");
			await h.there(dialog("save-protocol"));
			await h.write("My crew");
			await h.key("Enter");
			await h.gone(dialog("save-protocol"));
			await h.click("[data-kurowire-protocols]");
			await h.there('[data-kurowire-protocol="My crew"]');
			await h.shot("protocols");
			const { length } = await w.agents();
			await h.click('[data-kurowire-protocol="My crew"]');
			await w.settled("agents", (agents) => agents.length > length);
			await h.gone(panel("protocols"));
			await h.gridKey("b");
			await h.click(
				`js:[...document.querySelectorAll(${JSON.stringify(`${panel("protocols")} article`)})].find((each) => each.textContent.includes("My crew")).querySelector("button:last-child")`,
			);
			await h.says(dialog("delete"), "No grid offers it any more, in any project");
			await h.key("Escape");
			await h.gone(dialog("delete"));
			await h.click(`${panel("protocols")} [data-kurowire-protocol-way="delete"]`);
			await h.click(submit("delete"));
			await h.gone('[data-kurowire-protocol="My crew"]');
		});
		it("starts a daemon, runs it, holds it and deletes it", async () => {
			await h.click("[data-kurowire-more]");
			await h.choose("Daemons");
			await h.click(`${dialog("daemons")} textarea`);
			await h.write("Tick");
			await h.click(text(`${dialog("daemons")} button`, "Every so often"));
			await h.fill(`${dialog("daemons")} [aria-label="Minutes"]`, "30");
			await h.click(submit("daemons"));
			await w.settled("daemons", ([daemon]) => daemon?.rule.kind === "every" && daemon.rule.minutes === 30);
			await h.click(`${dialog("daemons")} [aria-label^="Run now"]`);
			await w.settled("daemons", ([daemon]) => daemon?.outcome === "sent");
			await h.click(`${dialog("daemons")} [aria-label="Tick on"]`);
			await w.settled("daemons", ([daemon]) => daemon?.on === false);
			await h.click(`${dialog("daemons")} [aria-label^="Delete"]`);
			await h.says(dialog("delete"), "Tick");
			await h.key("Escape");
			await h.gone(dialog("delete"));
			assert.equal((await w.settled("daemons")).length, 1);
			await h.click(`${dialog("daemons")} [aria-label^="Delete"]`);
			await h.click(submit("delete"));
			await w.settled("daemons", (daemons) => daemons.length === 0);
		});
		it("freezes the grid and unfreezes it, and the kill switch stops who works", async () => {
			const work = call("bash", { command: "sleep 60" });
			await w.scripted((await w.agent("Ann")).id, [work, work, work, work]);
			await h.click("[data-kurowire-find]");
			await h.write("Ann");
			await h.key("Enter");
			await h.gone(dialog("find"));
			await h.gridKey("Enter");
			await h.see(`${found(composer("Ann"))}.contains(document.activeElement)`);
			await h.write("Work");
			await h.key("Enter");
			await h.there("[data-kurowire-working]");
			await h.click("[data-kurowire-working]");
			await h.click(text("button", "Freeze"));
			await w.settled("settings", ({ frozen }) => frozen);
			await h.click("[data-kurowire-unfreeze]");
			await w.settled("settings", ({ frozen }) => !frozen);
			await h.click("[data-kurowire-working]");
			await h.there(text("li", "Ann is at work. Its run ends"));
			await h.click(text("button", "Kill switch"));
			await h.gone("[data-kurowire-working]");
		});
		it("keeps the limits one types in", async () => {
			await h.click("[data-kurowire-more]");
			await h.choose("Settings");
			await h.fill(`${dialog("settings")} [data-kurowire-limit="hourly"] input`, "12");
			await h.fill(`${dialog("settings")} [data-kurowire-limit="agents"] input`, "40");
			await h.click(text(`${dialog("settings")} button`, "Done"));
			await w.settled("settings", ({ hourly, maxAgents }) => hourly === 12 && maxAgents === 40);
			await h.gone(dialog("settings"));
		});
		it("moves about by the map, the wheel and the hand", async () => {
			const first = await h.view();
			const map = await h.at(
				`js:document.querySelector("[data-kurowire-fit]").closest("[data-kurowire-solid]").querySelector("svg")`,
			);
			await h.point({ x: map.x + 40, y: map.y + 20 });
			const second = await h.view();
			assert.notEqual(second, first);
			await h.wheel(await h.bare(), { down: 120 });
			await nap(100);
			const third = await h.view();
			assert.notEqual(third, second);
			await h.click('[data-kurowire-tool="hand"]');
			const at = await h.at(STAGE);
			await h.drag(at, [{ x: at.x + 120, y: at.y + 60 }]);
			assert.notEqual(await h.view(), third);
			assert.equal((await w.agents()).length > 0, true);
			await h.click('[data-kurowire-tool="select"]');
			await h.click("[data-kurowire-fit]");
			await nap(400);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("sectors on git", () => {
		before(async () => {
			d = await desk();
			({ h, w } = d);
			await crew("Ann");
		});
		beforeEach(() => h.calm());
		after(() => d?.close());
		const open = async (name: string, more?: () => Promise<void>) => {
			await h.gridKey("t");
			await h.click(field("sector"));
			await h.write(name);
			await more?.();
			await h.click(submit("sector"));
			await h.gone(dialog("sector"));
			await h.there(sectorRow(name));
			return named(await w.settled("sectors"), name);
		};

		it("merges by a press made while the commit before it goes on, once that is through", async () => {
			const { folder } = await open("Slow");
			await writeFile(join(folder, "slow.txt"), "slow\n");
			// Git takes its time: all that while the button is busy, and a press on it does nothing.
			const hook = join(w.folder, ".git/hooks/pre-commit");
			await mkdir(dirname(hook), { recursive: true });
			await writeFile(hook, "#!/bin/sh\nsleep 1\n", { mode: 0o755 });
			await h.there('[data-kurowire-sector-bar] [aria-label^="1 changed file"]');
			await h.click("[data-kurowire-merge]");
			await h.click("[data-kurowire-commit]");
			await h.there(`${submit("merge")}[aria-busy="true"]`);
			await h.click(submit("merge"));
			await h.gone(sectorRow("Slow"));
			await rm(hook);
			assert.equal(await readFile(join(w.folder, "slow.txt"), "utf8"), "slow\n");
		});
		it("leaves the next window open, though one went out of the first while its sector was still being made", async () => {
			const hook = join(w.folder, ".git/hooks/post-checkout");
			await mkdir(dirname(hook), { recursive: true });
			await writeFile(hook, "#!/bin/sh\nsleep 1.5\n", { mode: 0o755 });
			await h.gridKey("t");
			await h.click(field("sector"));
			await h.write("Late");
			await h.click(submit("sector"));
			await h.there(`${submit("sector")}[aria-busy="true"]`);
			await h.click(text(`${dialog("sector")} button`, "Cancel"));
			await h.gone(dialog("sector"));
			await h.gridKey("a");
			await h.fill(field("name"), "Otto");
			// Now it is made, and shown.
			await h.there(`${sectorRow("Late")}[aria-current="true"]`);
			await rm(hook);
			assert.equal(await h.js(`document.querySelector('${field("name")}')?.value`), "Otto");
		});
		it("opens one that shares the project's folder", async () => {
			const sector = await open("Shared", () => h.click(text(`${dialog("sector")} button`, "The project's folder")));
			assert.deepEqual([sector.kind, sector.folder], ["shared", ""]);
			assert.equal(await h.count("[data-kurowire-sector-bar]"), 0);
		});
		it("opens one with a protocol on it", async () => {
			const sector = await open("Hunt", async () => {
				// Each crew is there to be seen, those that open sectors themselves left out.
				assert.equal(await h.count("[data-kurowire-start-with]"), 7);
				await h.click('[data-kurowire-start-with="Bug hunt"]');
				await h.there('[data-kurowire-start-with="Bug hunt"][data-picked]');
				await h.shot("sector-crews");
			});
			await w.settled("agents", (agents) => agents.filter((each) => each.sector === sector.id).length === 2);
			await h.there(card("Vex"));
			await h.there(NOTE);
		});
		it("names the files a merge would conflict in, and refuses it", async () => {
			const sector = await open("Clash");
			for (const [folder, words] of [
				[sector.folder, "theirs"],
				[w.folder, "ours"],
			] as const) {
				await run(folder, "sh", "-c", `echo ${words} > a.txt`);
				await run(folder, "git", "commit", "-qam", words);
			}
			await h.click("[data-kurowire-merge]");
			await h.says(dialog("merge"), "would conflict");
			await h.shot("conflict");
			assert.match(await h.words(dialog("merge")), /a\.txt/u);
			assert.equal(await h.js(`${found(submit("merge"))}.disabled`), true);
		});
		it("merges as a single commit and keeps the sector when asked", async () => {
			const sector = await open("Tidy");
			await run(
				sector.folder,
				"sh",
				"-c",
				"echo 1 > one.txt && git add -A && git commit -qm one && echo 2 > two.txt && git add -A && git commit -qm two",
			);
			const commits = async () => Number(await run(w.folder, "git", "rev-list", "--count", "HEAD"));
			const had = await commits();
			await h.click("[data-kurowire-merge]");
			await h.says(dialog("merge"), "2 commits");
			await h.click(text(`${dialog("merge")} label`, "As a single commit"));
			await h.click('[data-kurowire-toggle="close"]');
			await h.click(submit("merge"));
			await h.gone(dialog("merge"));
			assert.equal(await commits(), had + 1);
			// As one commit its own are in no history: it is known all the same, until there is more.
			const MERGED = 'li[data-kurowire-mark="merged"]:has([data-kurowire-show-sector="Tidy"])';
			await h.there(MERGED);
			await h.says(sectorRow("Tidy"), "Merged into main");
			assert.equal(await h.count(`${sectorRow("Tidy")} [data-kurowire-git]`), 0);
			await h.shot("sector-merged");
			await h.click('[data-kurowire-sector-menu="Tidy"]');
			await h.choose("Close sector");
			await h.see(`!${found(submit("close"))}.disabled`);
			assert.doesNotMatch(await h.words(dialog("close")), /isn't merged/u);
			await h.key("Escape");
			await run(sector.folder, "sh", "-c", "echo 3 > three.txt");
			await h.there(`${sectorRow("Tidy")} [data-kurowire-git="dirty"]`);
			await h.gone(MERGED);
			await run(sector.folder, "rm", "three.txt");
		});
		it("does nothing on an old look at git, and keeps what one presses in its place as the new one comes", async () => {
			// Has git take its time to say what changed.
			const slow = join(w.folder, ".git", "slow.sh");
			await writeFile(slow, "#!/bin/sh\nsleep 0.6\nexit 1\n", { mode: 0o755 });
			const isSlow = (is: boolean) =>
				run(w.folder, "git", "config", ...(is ? ["core.fsmonitor", slow] : ["--unset", "core.fsmonitor"]));
			const isOff = (name: string) => h.js<boolean>(`${found(submit(name))}.disabled`);
			const boxes = (...all: readonly string[]) => Promise.all(all.map((each) => h.box(each)));
			const wayOut = (name: string) => text(`${dialog(name)} button`, "Cancel");
			const still = () => h.see(`document.querySelector("[data-kurowire-dialog]").getAnimations().length === 0`);
			const sector = await open("Slow");
			await run(sector.folder, "sh", "-c", "for n in 1 2 3 4 5; do echo $n > new-$n.txt; done");
			await h.click('[data-kurowire-sector-menu="Slow"]');
			await h.choose("Merge…");
			await h.says(dialog("merge"), "5 files not committed yet");
			await h.key("Escape");
			await h.gone(dialog("merge"));
			await run(sector.folder, "sh", "-c", "git add -A && git commit -qm five");
			await isSlow(true);
			const bar = await h.box("[data-kurowire-merge]");
			await h.click("[data-kurowire-merge]");
			await h.says(dialog("merge"), "Looking…");
			await still();
			assert.ok(await isOff("merge"));
			assert.ok(await h.js(`${found("[data-kurowire-commit]")}.disabled`));
			const pressed = [submit("merge"), wayOut("merge"), '[data-kurowire-toggle="close"]'];
			const had = await boxes(...pressed);
			await h.shot("merge-looking");
			await h.says(dialog("merge"), "1 commit");
			await h.gone("[data-kurowire-commit]");
			assert.deepEqual(await boxes(...pressed), had);
			await h.shot("merge-known");
			await h.see(`!${found(submit("merge"))}.disabled`);
			await h.key("Escape");
			await h.gone(dialog("merge"));
			await h.there('[data-kurowire-sector-bar] [aria-label^="1 commit to merge"]');
			assert.equal((await h.box("[data-kurowire-merge]")).left, bar.left);
			// Closed, it says what goes only once that is known.
			await isSlow(false);
			const other = await open("Sleepy");
			await run(other.folder, "sh", "-c", "echo z > sleepy.txt && git add -A && git commit -qm sleepy");
			await isSlow(true);
			await h.click('[data-kurowire-sector-menu="Sleepy"]');
			await h.choose("Close sector…");
			await h.says(dialog("close"), "Looking for work that isn't merged");
			await still();
			assert.ok(await isOff("close"));
			const stood = await boxes(submit("close"), wayOut("close"));
			await h.says(dialog("close"), "1 commit");
			assert.equal(await h.words(submit("close")), "Close without merging");
			assert.deepEqual(await boxes(submit("close"), wayOut("close")), stood);
			await h.key("Escape");
			await h.gone(dialog("close"));
			await isSlow(false);
		});
		it("goes through the sectors by the keys, and folds their list", async () => {
			await h.gridKey("]");
			await h.gridKey("[");
			await h.click('[aria-label="Fold the sectors"]');
			await h.click('[aria-label="Show the sectors"]');
			await h.there(sectorRow("Tidy"));
		});
		it("shows what goes round in the activity, and takes a task back", async () => {
			await h.click(sectorRow("Core"));
			await w.add("Bob", [call("bash", { command: "sleep 60" }), "Never."], { x: 520, y: 0 });
			const [ann, bob] = [await w.agent("Ann"), await w.agent("Bob")];
			await w.as(({ edit }, ctx) => edit.link({ a: ann.id, b: bob.id }, ctx));
			await w.scripted(ann.id, [
				assign([{ to: "Bob", title: "**Long** `job`", details: "Count **all** of it." }]),
				"Asked.",
				"Never mind.",
			]);
			await h.calm();
			await h.click(composer("Ann"));
			await h.write("Go");
			await h.key("Enter");
			await h.there("[data-kurowire-flow]");
			await h.gridKey("i");
			await h.there('[data-kurowire-task="**Long** `job`"]');
			await h.click(text("[data-kurowire-activity-panel] button", "Long job"));
			// Its words are read as it is unfolded, as its agent wrote them.
			await h.says('[data-kurowire-task="**Long** `job`"]', "Count **all** of it.");
			const takeBack = '[data-kurowire-activity-panel] [aria-label^="Take back"]';
			// Every way out leaves the task as it is: Enter too, which stands on Cancel.
			for (const key of ["Escape", "Enter"]) {
				await h.click(takeBack);
				await h.says(dialog("takeBack"), "Ann gave this task to Bob");
				await h.says(dialog("takeBack"), "What Bob changed so far stays as it is");
				await h.key(key);
				await h.gone(dialog("takeBack"));
			}
			assert.deepEqual(
				(await w.settled("tasks")).map(({ state }) => state),
				["open"],
			);
			await h.click(takeBack);
			await h.says(dialog("takeBack"), "Ann is told that the task was taken back");
			await h.shot("take-back");
			await h.click(submit("takeBack"));
			await h.gone(dialog("takeBack"));
			await w.settled("tasks", ([task]) => task?.state === "cancelled");
			await h.says('[data-kurowire-task="**Long** `job`"]', "It was taken back before it was answered.");
			await h.gone("[data-kurowire-flow]");
			await h.says(card("Ann"), "Never mind.");
			await h.click(text("[data-kurowire-activity-panel] button", "Everything"));
			await h.shot("activity");
			await h.gridKey("i");
			await h.gone("[data-kurowire-activity-panel]");
			await h.click(`${card("Bob")} [data-kurowire-menu]`);
			await h.choose("Stop Bob");
			await h.click(submit("stop"));
			await h.gone("[data-kurowire-working]");
		});
		it("is as it was after the page is loaded again", async () => {
			await h.gridKey("-");
			await nap(500);
			const was = await h.view();
			await h.page.browser.reload();
			await h.there(card("Ann"));
			await nap(400);
			assert.equal(await h.view(), was);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("two grids, and who may only look", () => {
		before(async () => {
			d = await desk();
			({ h, w } = d);
			await crew("Ann");
		});
		after(() => d?.close());

		it("acts on the grid that is shown, with another behind it", async () => {
			/** With two grids on the page: what is of the one that shows. */
			const shown = (selector: string) =>
				`js:[...document.querySelectorAll(${JSON.stringify(selector)})].find((each) => each.checkVisibility())`;
			await w.makeGrid("Second");
			await h.click(text("a", "Second"));
			await h.see(
				`[...document.querySelectorAll("[data-kurowire-start]")].filter((each) => each.checkVisibility()).length === 4`,
			);
			await h.click(shown('[data-kurowire-start="Two attempts"]'));
			await h.there(shown(card("Rook")));
			await nap(500);
			await h.focus(shown(STAGE));
			await h.key("a");
			await h.there(dialog("agent"));
			assert.equal(await h.count("[data-kurowire-dialog]"), 1, "a key reached the grid behind too");
			await h.click(submit("agent"));
			await h.gone(dialog("agent"));
			const mine = await w.agents();
			assert.deepEqual(
				mine.map(({ name }) => name),
				["Ann"],
				"it went on the grid behind",
			);
			await h.click(text("a", "Kurowire"));
			await h.see(`${found(card("Ann"))}.checkVisibility()`);
			await nap(300);
			await h.focus(shown(STAGE));
			await h.key("!", { shift: true });
			await nap(400);
			await h.click(shown(head("Ann")));
			await nap(500);
			assert.equal(await h.count(LARGE), 0, "one press counted twice");
		});
		it("opens the library, and lists what comes with it", async () => {
			await h.click(text("a", "Kurowire library"));
			await h.there("[data-kurowire-library]");
			assert.match(await h.words("[data-kurowire-library]"), /Research desk/u);
			await h.shot("library");
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("a card collapsed", () => {
		/** As long as the view takes to go one step away. */
		const GLIDES = 350;
		const job = (name: string, words: string) => h.says(`${card(name)} [data-kurowire-job]`, words);
		const timeOf = (name: string) => `${card(name)} [data-kurowire-time]`;
		const sizeOf = (name: string) =>
			h.js<{ w: number; h: number }>(
				`(({ offsetWidth, offsetHeight }) => ({ w: offsetWidth, h: offsetHeight }))(${found(card(name))})`,
			);
		const pill = (name: string, word: string) => `${card(name)} [data-kurowire-pill="${word}"]`;
		let ann: SessionId;
		before(async () => {
			d = await desk();
			({ h, w } = d);
			ann = await w.add("Ann", ["## Result\n\nAdded **14 tests**, see `date.ts`.", "Second answer."], {
				x: 0,
				y: 0,
			});
			await w.add("Bob", [call("bash", { command: "sleep 4 && echo built" }), "Built it."], { x: 520, y: 0 });
			await w.add("Cy", [call("bash", { command: "sleep 30" }), "ok"], { x: 1040, y: 0, brief: "Reads the web." });
			await w.as(({ edit }, ctx) => edit.addNote({ name: "Plan", text: "Friday.", x: 1560, y: 0 }, ctx));
			await h.there(card("Plan"));
			await h.calm();
		});
		after(() => d?.close());

		it("shrinks by the button on its head to what its agent was asked, and opens again as it was", async () => {
			await w.tell(ann, "Fix the **date** helper by Friday");
			await h.says(card("Ann"), "14 tests");
			await h.gridKey("0");
			await nap(300);
			await h.gridKey("!", { shift: true });
			await nap(600);
			await h.click(`${card("Ann")} [data-kurowire-collapse]`);
			await h.there(collapsed("Ann"));
			await job("Ann", "Fix the date helper by Friday");
			await h.there(pill("Ann", "Done"));
			assert.ok(!(await h.words(card("Ann"))).includes("14 tests"), "it shows what its agent said");
			assert.match(await h.words(timeOf("Ann")), /^\d+s$/u);
			assert.deepEqual(await sizeOf("Ann"), { w: 300, h: 140 });
			assert.equal(await h.count(`${card("Ann")} [data-composer-field]`), 0, "its conversation is still there");
			assert.equal(await h.count("[data-collapsed]"), 1);
			await h.click(`${card("Ann")} [data-kurowire-collapse]`);
			await h.gone(collapsed("Ann"));
			assert.deepEqual(await sizeOf("Ann"), { w: 420, h: 520 });
			await h.there(composer("Ann"));
		});
		it("does so to all that is selected by C, a note too, and back", async () => {
			await h.gridKey("a", { meta: true });
			await h.gridKey("c");
			await h.thereAre(4, `${CARD}[data-collapsed]`);
			await h.shot("collapsed");
			await h.gridKey("c");
			await h.thereAre(0, `${CARD}[data-collapsed]`);
			// Their conversations come one after the other, and none takes the keys as it does.
			await h.thereAre(3, `${CARD} [data-composer-field]`);
			await nap(400);
			assert.equal(await h.js(`document.activeElement === ${found(STAGE)}`), true);
			await h.calm();
		});
		it("has its name whole from every distance", async () => {
			/** Of which names how many pixels lie beyond their card, by the letters themselves and not by the line they stand in. */
			const beyond = `(() => {
				const draws = new OffscreenCanvas(1, 1).getContext("2d");
				return [...document.querySelectorAll("${CARD}[data-collapsed]")].flatMap((each) => {
					const { top, bottom } = each.getBoundingClientRect();
					return [...each.querySelectorAll("strong")].filter((name) => name.checkVisibility()).flatMap((name) => {
						const range = document.createRange();
						range.selectNodeContents(name);
						const line = range.getClientRects()[0];
						const { fontStyle, fontWeight, fontSize, fontFamily } = getComputedStyle(name);
						draws.font = [fontStyle, fontWeight, fontSize, fontFamily].join(" ");
						const is = draws.measureText(name.textContent);
						const zoom = line.height / (is.fontBoundingBoxAscent + is.fontBoundingBoxDescent);
						const foot = line.top + is.fontBoundingBoxAscent * zoom;
						const much = Math.max(
							top - (foot - is.actualBoundingBoxAscent * zoom),
							foot + is.actualBoundingBoxDescent * zoom - bottom,
						);
						return much > 1 ? [name.textContent + ": " + much.toFixed(1)] : [];
					});
				});
			})()`;
			await h.gridKey("a", { meta: true });
			await h.gridKey("c");
			await h.thereAre(4, `${CARD}[data-collapsed]`);
			await h.gridKey("Escape");
			await h.fit();
			const cut: string[] = [];
			for (let steps = 0; steps < 12; steps++) {
				await nap(GLIDES);
				cut.push(...(await h.js<readonly string[]>(beyond)).map((each) => `${each} after ${steps} steps away`));
				await h.gridKey("-");
			}
			await h.fit();
			await h.gridKey("a", { meta: true });
			await h.gridKey("c");
			await h.thereAre(0, `${CARD}[data-collapsed]`);
			await h.gridKey("Escape");
			assert.deepEqual(cut, []);
		});
		it("says how its agent does as it goes: ready, running with what it uses and for how long, done", async () => {
			await h.click(head("Bob"));
			await h.gridKey("c");
			await h.there(collapsed("Bob"));
			await h.there(pill("Bob", "Ready"));
			await w.tell((await w.agent("Bob")).id, "Build it");
			await h.there(`${collapsed("Bob")}[data-tone="working"]`);
			await h.there(pill("Bob", "Running"));
			await job("Bob", "Build it");
			await h.there(`${card("Bob")} [data-using="run"][data-on]`);
			await h.see(`${found(pill("Bob", "Running"))}.title.includes("sleep 4 && echo built")`);
			await h.see(`/^[2-9]s$/.test(${found(timeOf("Bob"))}.textContent)`);
			await h.shot("collapsed-working");
			// Counted from when it was asked, not from when the page came.
			await h.page.browser.reload();
			await h.there(collapsed("Bob"));
			await h.there(pill("Bob", "Done"));
			await h.see(`/^[45]s$/.test(${found(timeOf("Bob"))}.textContent)`);
			await job("Bob", "Build it");
			await h.there(`${card("Bob")} [data-using="run"]:not([data-on])`);
			await h.there(STAGE);
			await h.calm();
		});
		it("says so when its agent was stopped", async () => {
			await h.click(head("Cy"));
			await h.gridKey("c");
			const { id } = await w.agent("Cy");
			await w.tell(id, "Read it all");
			await h.there(pill("Cy", "Running"));
			await w.as(({ edit }, ctx) => edit.stop({ ids: [id] }, ctx));
			await h.there(pill("Cy", "Stopped"));
			await job("Cy", "Read it all");
			await h.gridKey("c");
			await h.gone(collapsed("Cy"));
		});
		it("moves without forgetting the size it opens at, and is put back by undo", async () => {
			const at = await h.at(head("Bob"));
			await h.drag(at, [{ x: at.x + 40, y: at.y + 160 }]);
			await w.settled("agents", (all) => all.some((each) => each.name === "Bob" && each.y > 100));
			const bob = await w.agent("Bob");
			assert.deepEqual([bob.w, bob.h], [420, 520]);
			await h.gridKey("z", { meta: true });
			await w.settled("agents", (all) => all.some((each) => each.name === "Bob" && each.y === 0));
			assert.equal(await h.count(collapsed("Bob")), 1);
		});
		it("opens large by a double click, and to be written to by Enter", async () => {
			await h.twice(`${card("Bob")} [data-kurowire-job]`);
			await h.there(LARGE);
			await h.key("Escape");
			await h.gridKey("Escape");
			await h.gone(LARGE);
			await h.click(head("Bob"));
			await h.gridKey("Enter");
			await h.there(`${LARGE} [data-composer-field]`);
			await h.gridKey("Escape");
			await h.gone(LARGE);
			await h.click(`${card("Bob")} [data-kurowire-collapse]`);
			await h.gone(collapsed("Bob"));
		});
		it("is how every agent starts once one says so, new ones too, and stays so over a reload", async () => {
			await h.calm();
			await h.click("[data-kurowire-all]");
			await h.thereAre(3, '[data-kind="agent"][data-collapsed]');
			assert.equal(await h.count('[data-kind="pin"][data-collapsed]'), 0);
			await w.add("Dot", ["Hi."], { x: 0, y: 700 });
			await h.there(collapsed("Dot"));
			// One opened by itself stays open.
			await h.click(`${card("Cy")} [data-kurowire-collapse]`);
			await h.gone(collapsed("Cy"));
			await h.page.browser.reload();
			await h.there(collapsed("Ann"));
			await h.there(collapsed("Dot"));
			assert.equal(await h.count(collapsed("Cy")), 0);
			await job("Ann", "Fix the date helper");
			await h.shot("collapsed-all");
		});
		it("is set in the grid's settings too", async () => {
			await h.calm();
			await h.click("[data-kurowire-more]");
			await h.choose("Settings");
			await h.click(section("look"));
			await h.click(`${panel("look")} [data-kurowire-toggle="collapsed"] [role="switch"]`);
			await h.thereAre(0, '[data-kind="agent"][data-collapsed]');
			await h.key("Escape");
			await h.gone(dialog("settings"));
		});
		it("offers to tidy up when opened cards lie over each other", async () => {
			await h.calm();
			await h.gridKey("c", { shift: true });
			await h.thereAre(4, '[data-kind="agent"][data-collapsed]');
			await h.gridKey("t", { shift: true });
			await nap(700);
			await h.gridKey("c", { shift: true });
			await h.there(text("[data-kurowire-toast]", "Cards lie over each other"));
			await h.click(text("[data-kurowire-toast] button", "Tidy up"));
			await nap(800);
			const agents = await w.agents();
			for (const a of agents) {
				for (const b of agents) {
					assert.ok(a.id === b.id || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
				}
			}
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("Kuro, an agent's face", () => {
		const face = (name: string, mood: string) => `${card(name)} [data-kurowire-mood="${mood}"]`;
		const maker = (inside: string) => `${inside} [data-kurowire-maker]`;
		before(async () => {
			d = await desk({ models: { "claude-demo": "Claude Demo" } });
			({ h, w } = d);
		});
		after(() => d?.close());

		it("waits on an empty grid: it looks at the pointer and at what one writes, and sleeps when left alone", async () => {
			const kuro = "[data-kurowire-welcome] [data-kurowire-kuro]";
			const awake = `${kuro} [data-kurowire-mood="awake"]`;
			/** Where it looks: from its left and top, -1, to its right and foot, 1. */
			const looks = () =>
				h.js<number[]>(
					`["--x", "--y"].map((each) => Number(getComputedStyle(${found(awake)}).getPropertyValue(each)))`,
				);
			await h.there(awake);
			const { left: x, top: y } = await h.box(kuro);
			await h.hover({ x: x - 500, y: y + 20 });
			const [aside] = await looks();
			await h.hover({ x: x + 30, y: y + 400 });
			const [, down] = await looks();
			assert.ok(sure(aside) < -0.9 && sure(down) > 0.9, `it looks ${aside} and ${down}`);
			await h.click("[data-kurowire-goal]");
			await h.write("Read");
			const [begins, below] = await looks();
			await h.write(" this project, and tell me what you would do first");
			const [goes] = await looks();
			assert.ok(
				sure(begins) < -0.9 && sure(goes) > sure(begins) + 0.5 && below === 1,
				`it reads ${begins} to ${goes}`,
			);
			await h.shot("kuro-waits");
			// As if nobody had moved for a while.
			await h.js(
				"void ((now) => { window.setTimeout = (run, ms, ...more) => now(run, ms === 25_000 ? 80 : ms, ...more); })(window.setTimeout)",
			);
			await h.hover({ x: x - 200, y });
			await h.there(`${kuro} [data-kurowire-mood="asleep"]`);
			await h.hover({ x: x - 100, y });
			await h.there(awake);
			await h.page.browser.reload();
		});
		it("keeps what an empty grid says in reach where the window is small", async () => {
			const size = { width: 390, height: 844, deviceScaleFactor: 1, mobile: false };
			await h.page.browser.call("Emulation.setDeviceMetricsOverride", size);
			try {
				await h.page.browser.reload();
				// It has a phone's form there, without the list of sectors.
				await h.there("[data-kurowire-goal]");
				await h.gone("[data-kurowire-rail]");
				const at = await h.at("[data-kurowire-goal]");
				await h.shot("kuro-small");
				await h.wheel(at, { down: 3000 });
				await h.at(`js:document.querySelector("[data-kurowire-welcome]").lastElementChild.lastElementChild`);
			} finally {
				await h.page.browser.call("Emulation.clearDeviceMetricsOverride", {});
				await h.page.browser.reload();
				await h.there("[data-kurowire-rail]:not([data-folded])");
			}
		});
		it("says by its look how each agent does", async () => {
			const boss = await w.add(
				"Boss",
				[assign([{ to: "Ann", title: "Look", details: "x" }]), "Asked.", "All good."],
				{ x: 0, y: 0, operator: true },
			);
			const ann = await w.add("Ann", [call("bash", { command: "sleep 4" }), "Looked."], { x: 520, y: 0 });
			const cy = await w.add("Cy", [call("bash", { command: "sleep 60" }), "ok"], { x: 1040, y: 0 }, "claude-demo");
			await w.as(({ edit }, ctx) => edit.link({ a: boss, b: ann }, ctx));
			await h.there(face("Cy", "awake"));
			await h.calm();
			await h.gridKey("c", { shift: true });
			await w.tell(boss, "Have it looked at");
			await w.tell(cy, "Go");
			await h.there(face("Ann", "works"));
			await h.there(face("Boss", "waits"));
			await h.there(face("Cy", "works"));
			await h.shot("kuro-works");
			await w.as(({ edit }, ctx) => edit.stop({ ids: [cy] }, ctx));
			await h.there(face("Cy", "asleep"));
			// Collapsed, nobody has seen what it answered.
			await h.there(face("Boss", "glad"));
			await h.shot("kuro-glad");
			await h.click(`${card("Boss")} [data-kurowire-collapse]`);
			await h.there(face("Boss", "asleep"));
		});
		it("opens its eyes while the card of one that sleeps is pointed at", async () => {
			const open = () => h.js<string>(`getComputedStyle(${found(`${face("Cy", "asleep")} > svg + svg`)}).transform`);
			await h.hover(await h.bare());
			await nap(300);
			assert.equal(await open(), "none");
			await h.hover(await h.at(head("Cy")));
			await nap(300);
			assert.equal(await open(), "matrix(1, 0, 0, 3.3, 0, 0)");
		});
		it("has the mark of who makes its model beside the name, and none where nobody knows; from afar the model by its name", async () => {
			assert.equal(await h.count(maker(card("Ann"))), 0);
			const mark = maker(card("Cy"));
			assert.equal(await h.js(`${found(mark)}.dataset.kurowireMaker`), "anthropic");
			assert.equal(await h.js(`${found(mark)}.title`), "Demo, by Anthropic");
			assert.ok(await h.js(`${found(`${mark} svg`)}.checkVisibility()`));
			await h.away(card("Cy"), "glance");
			await h.says(`${card("Cy")}[data-far] [data-kurowire-role-of]`, "Demo");
			await h.shot("kuro-far");
			await h.calm();
			const cy = await w.agent("Cy");
			await w.as(({ edit }, ctx) => edit.makeCell({ name: "Team", members: [cy.id], x: 1040, y: 700 }, ctx));
			await h.there(`${member("Cy")} [data-kurowire-maker="anthropic"]`);
			await h.there(`${member("Cy")} [data-kurowire-mood="asleep"]`);
		});
		it("stands by each name one can go to, too", async () => {
			await h.gridKey("/");
			await h.there(`${dialog("find")} [data-kurowire-mood]`);
			assert.equal(await h.count(`${dialog("find")} [data-kurowire-mood]`), 3);
			await h.key("Escape");
			await h.gone(dialog("find"));
		});
		it("has the ring of one at work whole pixels wide, near and far, so that it turns without a wobble", async () => {
			await w.tell(await w.add("Dan", [call("bash", { command: "sleep 60" }), "ok"], { x: 0, y: 700 }), "Go");
			const ring = `${card("Dan")} [data-kurowire-pill="Running"] > span:first-child`;
			// From afar a card says it in larger letters, over those it has near.
			const widths = () =>
				h.js<number[]>(
					`[...document.querySelectorAll(${JSON.stringify(ring)})].map((each) => parseFloat(getComputedStyle(each).width))`,
				);
			await h.gridKey("0");
			await h.there(`${card("Dan")}:not([data-far])`);
			await h.there(ring);
			const near = await widths();
			for (let n = 0; n < 8; n++) {
				await h.gridKey("-");
			}
			await h.there(`${card("Dan")}[data-far]`);
			const far = await widths();
			assert.ok(near.length > 0 && Math.max(...far) > Math.max(...near), `${near} near, ${far} far`);
			assert.ok([...near, ...far].every(Number.isInteger), `${near} near, ${far} far`);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("an operator's crew", () => {
		const fold = `${card("Boss")} [data-kurowire-crew]`;
		before(async () => {
			d = await desk();
			({ h, w } = d);
			const boss = await w.add("Boss", ["Done."], { x: 0, y: 0, operator: true });
			for (const [at, name] of ["Ann", "Bob"].entries()) {
				const id = await w.add(name, [call("bash", { command: "sleep 3" }), "Done."], { x: 520, y: at * 600 });
				await w.as(({ edit }, ctx) => edit.link({ a: boss, b: id }, ctx));
			}
			await w.add("Cy", ["Done."], { x: 1040, y: 0 });
			await h.there(card("Cy"));
			await h.gridKey("c", { shift: true });
			await h.calm();
		});
		after(() => d?.close());

		it("lights up whom it would fold away, and their uplinks, while its button is pointed at", async () => {
			await h.calm();
			const lit = `[...document.querySelectorAll("[data-kurowire-card][data-hint]")].map((each) => each.dataset.kurowireName).sort().join()`;
			await h.hover(await h.at("[data-kurowire-crew]"));
			await h.see(`${lit} !== ""`);
			const leader = await h.js<string>(
				`document.querySelector("[data-kurowire-crew]").closest("[data-kurowire-card]").dataset.kurowireName`,
			);
			assert.ok(!(await h.js<string>(lit)).includes(leader));
			await h.see(`${countOf("svg g[data-hint]")} > 0`);
			await h.shot("crew-hint");
			await h.hover(await h.bare());
			await h.thereAre(0, "[data-hint]");
		});
		it("is counted on its card, and folds away behind it with its uplinks", async () => {
			assert.equal(await h.words(fold), "2");
			assert.equal(await h.count("[data-kurowire-link]"), 2);
			await h.click(fold);
			await h.gone(card("Ann"));
			assert.deepEqual(
				[await h.has(card("Bob")), await h.has(card("Cy")), await h.words(fold)],
				[false, true, "+2"],
			);
			assert.equal(await h.count("[data-kurowire-link]"), 0);
			assert.equal((await w.agents()).length, 4, "it is only out of sight");
			await h.shot("crew-folded");
		});
		it("says while it is folded that one of it runs, and stays folded over a reload", async () => {
			const { id } = await w.agent("Ann");
			await w.tell(id, "Go");
			await h.there(`${fold}[data-tone="working"]`);
			await h.there(`${fold}[data-tone=""]`);
			await h.page.browser.reload();
			await h.there(`${fold}[aria-expanded="false"]`);
			assert.equal(await h.has(card("Ann")), false);
		});
		it("comes back when one of it is asked for, and by its menu", async () => {
			await h.calm();
			await h.click("[data-kurowire-find]");
			await h.there(dialog("find"));
			await h.write("Ann");
			await h.key("Enter");
			await h.there(`${card("Ann")}[data-selected]`);
			await h.there(card("Bob"));
			await h.menuOn(head("Boss"));
			await h.choose("Fold the 2 agents it leads");
			await h.gone(card("Ann"));
			await h.click(fold);
			await h.there(card("Ann"));
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("an operator with agents in other sectors", () => {
		const boss = card("Editor");
		before(async () => {
			d = await desk();
			({ h, w } = d);
			const editor = await w.add("Editor", ["Done."], { x: 0, y: 0, operator: true, role: "Editor" });
			await w.add("Ann", ["Done."], { x: 520, y: 0, role: "Reviewer" });
			for (const name of ["Snake", "Memory"]) {
				const { id } = await w.as(({ edit }, ctx) => edit.openSector({ name, kind: "shared" }, ctx));
				const builder = await w.add(`${name} builder`, ["Done."], { sector: id, role: "Builder" });
				await w.as(({ edit }, ctx) => edit.link({ a: editor, b: builder }, ctx));
			}
			await h.there(`${boss} [data-kurowire-stub="Memory builder"]`);
			await h.calm();
		});
		after(() => d?.close());

		it("says its role in a tag beside its name, open and collapsed", async () => {
			const tags = () =>
				h.js<string[]>(`["Editor", "Ann"].map((name) => {
					const card = document.querySelector('[data-kurowire-name="' + name + '"]');
					const seen = [...card.querySelectorAll("[data-kurowire-role-of]")].filter((each) => each.checkVisibility());
					return card.querySelector("header strong").textContent + ": " + seen.at(-1)?.textContent;
				})`);
			assert.deepEqual(await tags(), ["Editor: Operator", "Ann: Reviewer"]);
			await h.gridKey("c", { shift: true });
			await h.there(`${boss}[data-collapsed]`);
			assert.deepEqual(await tags(), ["Editor: Operator", "Ann: Reviewer"]);
			await h.gridKey("c", { shift: true });
			await h.there(`${boss} [data-composer-field]`);
		});
		it("tints the field one writes in as its card, and its icon in the sidebar too", async () => {
			const background = (what: string) => h.js<string>(`getComputedStyle(${found(what)}).backgroundColor`);
			// The conversations come in one after the other.
			await h.there(`${card("Ann")} [data-composer-field]`);
			assert.notEqual(
				await background(`${boss} [data-composer-field]`),
				await background(`${card("Ann")} [data-composer-field]`),
			);
			await h.click('[data-kurowire-folder="Kurowire"]');
			await h.there("[data-kurowire-folder-item]");
			const icon = await h.js<string>(
				`getComputedStyle([...document.querySelectorAll("[data-kurowire-folder-item]")].find((each) => each.textContent.startsWith("Editor")).querySelector("svg")).color`,
			);
			const own = await h.js<string>(`(() => {
				const probe = document.body.appendChild(document.createElement("i"));
				probe.style.color = "var(--kurowire-operator)";
				const { color } = getComputedStyle(probe);
				probe.remove();
				return color;
			})()`);
			assert.equal(icon, own);
		});
		it("lights up the ways to them while its fold is pointed at, and leaves a round mark of each", async () => {
			await h.calm();
			const fold = `${boss} [data-kurowire-crew]`;
			await h.hover(await h.at(fold));
			await h.thereAre(2, `${boss} [data-kurowire-stub][data-hint]`);
			await h.click(fold);
			await h.thereAre(2, `${boss} [data-kurowire-stub][data-folded]`);
			const marks = await h.js<{ letter: string; round: boolean }[]>(
				`[...document.querySelectorAll('${boss} [data-kurowire-stub]')].map((each) => ({ letter: each.textContent, round: each.offsetWidth === each.offsetHeight }))`,
			);
			assert.deepEqual(sorted(marks.map(({ letter }) => letter)), ["M", "S"]);
			assert.ok(marks.every(({ round }) => round));
			// A press on one goes there, and brings the crew back.
			await h.click(`${boss} [data-kurowire-stub="Snake builder"]`);
			await h.there(card("Snake builder"));
			await h.click(sectorRow("Core"));
			await h.there(`${boss} [data-kurowire-stub="Snake builder"]:not([data-folded])`);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("an operator with many uplinks to other sectors", () => {
		const boss = card("Boss");
		const more = `${boss} [data-kurowire-stubs-more]`;
		const isOpen = (open: boolean) => h.there(`${more}[aria-expanded="${open}"]`);
		const shown = () => h.count(`${boss} [data-kurowire-stub]`);
		before(async () => {
			d = await desk();
			({ h, w } = d);
			const id = await w.add("Boss", ["Done."], { x: 0, y: 0, operator: true });
			await w.add("Ann", ["Done."], { x: 0, y: 620 });
			const side = await w.as(({ edit }, ctx) => edit.openSector({ name: "Side", kind: "shared" }, ctx));
			for (let n = 0; n < 40; n++) {
				const other = await w.as(({ edit }, ctx) => edit.addAgent({ name: `Agent ${n}`, sector: side.id }, ctx));
				await w.as(({ edit }, ctx) => edit.link({ a: id, b: other.id }, ctx));
			}
			await h.says(more, "+36");
			await h.gridKey("!", { shift: true });
			await h.calm();
		});
		after(() => d?.close());

		it("shows the rest of them by its +36, over the card below, and folds them again", async () => {
			const first = `${boss} [data-kurowire-stub="Agent 0"]`;
			const [was, below] = [await h.box(first), await h.box(card("Ann"))];
			assert.equal(await h.js(`${found(more)}.getAttribute("aria-label")`), "Show 36 more uplinks to other sectors");
			await h.click(more);
			await isOpen(true);
			assert.equal(await shown(), 40);
			assert.equal(await h.count("[data-selected]"), 0, "the press selected a card");
			// Nothing moves, and the last one is reached by scrolling.
			assert.deepEqual([await h.box(first), await h.box(card("Ann"))], [was, below]);
			const { bottom } = await h.box(`${boss} [data-kurowire-stubs]`);
			assert.ok(bottom > below.top && bottom < below.bottom, "it isn't over the card below, or hides all of it");
			for (const theme of ["dark", "light"]) {
				await h.page.browser.call("Emulation.setEmulatedMedia", {
					features: [{ name: "prefers-color-scheme", value: theme }],
				});
				// Its colours change slowly.
				await nap(400);
				await h.shot(`stubs-${theme}`);
			}
			await h.wheel(await h.at(first), { down: 5000 });
			await h.at(`${boss} [data-kurowire-stub="Agent 39"]`);
			await h.click(more);
			await isOpen(false);
			assert.equal(await shown(), 4);
			assert.equal(await h.count("[data-selected]"), 0);
		});
		it("folds them once one presses elsewhere, and by Escape, with the keys back on its button", async () => {
			const hasKeys = `document.activeElement === ${found(more)}`;
			await h.click(more);
			await isOpen(true);
			await h.click(composer("Ann"));
			await isOpen(false);
			await h.click(more);
			await isOpen(true);
			// Ann is selected: Enter opens her large, but not from a button.
			await h.key("Enter");
			await isOpen(false);
			await h.key("Enter");
			await isOpen(true);
			await h.key("Tab", { shift: true });
			assert.equal(await h.js(hasKeys), false);
			await h.key("Escape");
			await isOpen(false);
			assert.equal(await h.js(hasKeys), true);
			assert.equal(await h.has(LARGE), false);
			await h.there(`${card("Ann")}[data-selected]`);
		});
		it("shows all marks of those folded away with its crew, too, and goes to one", async () => {
			await h.click(`${boss} [data-kurowire-crew]`);
			await h.says(more, "+30");
			await h.click(more);
			await h.thereAre(40, `${boss} [data-kurowire-stub][data-folded]`);
			await h.shot("stubs-marks");
			await h.click(`${boss} [data-kurowire-stub="Agent 32"]`);
			await h.there(card("Agent 32"));
			await h.click(sectorRow("Core"));
			await isOpen(false);
		});
		it("shows them in neon", async () => {
			await h.gridKey("n", { shift: true });
			await h.click(more);
			await isOpen(true);
			await h.shot("stubs-neon");
			await h.gridKey("n", { shift: true });
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("a cell nobody is in", () => {
		before(async () => {
			d = await desk();
			({ h, w } = d);
			await crew("Ann", "Bob");
			await h.gridKey("0");
			await h.calm();
		});
		after(() => d?.close());

		it("is made by a right click on the bare grid, where it was pressed", async () => {
			/** Where a point of the page is, from Ann's card, on the grid. */
			const from = (x: string, y: string) =>
				h.js<number[]>(`(() => {
					const ann = ${found(card("Ann"))};
					const box = ann.getBoundingClientRect();
					const zoom = box.width / ann.offsetWidth;
					return [(${x} - box.left) / zoom, (${y} - box.top) / zoom];
				})()`);
			const at = await h.bare();
			const pressed = await from(`${at.x}`, `${at.y}`);
			await h.menuAt(at);
			await h.choose("New cell");
			await h.there(dialog("cell"));
			await h.fill(field("cell"), "Desk");
			await h.click(field("goal"));
			await h.write("Tonight's paper");
			await h.click(submit("cell"));
			await h.gone(dialog("cell"));
			await h.there(`${CELL}[data-empty]`);
			assert.equal(await h.words("[data-kurowire-goal]"), "Tonight's paper");
			await nap(400);
			const box = `document.querySelector("${CELL}").getBoundingClientRect()`;
			const stands = await from(`${box}.left`, `${box}.top`);
			assert.ok(
				Math.hypot(sure(stands[0]) - sure(pressed[0]), sure(stands[1]) - sure(pressed[1])) < 30,
				JSON.stringify({ stands, pressed }),
			);
			await h.shot("cell-empty");
		});
		it("moves by its head, and is put back by undo", async () => {
			const [was] = await w.settled("cells", (all) => all.length === 1);
			const at = await h.at(`${CELL} header`);
			await h.drag(at, [{ x: at.x + 80, y: at.y - 30 }]);
			await w.settled("cells", ([one]) => sure(one).x > sure(was).x + 40);
			await h.gridKey("z", { meta: true });
			await w.settled("cells", ([one]) => sure(one).x === sure(was).x);
		});
		it("takes an agent dropped in it, and stays when that one is taken out", async () => {
			await h.calm();
			const from = await h.at(head("Bob"));
			const to = await h.at(CELL);
			await h.drag(from, [{ x: from.x + 20, y: from.y + 20 }, to], { hold: 80 });
			await w.settled("agents", (all) => all.some((each) => each.name === "Bob" && each.cell !== null));
			await h.gone(`${CELL}[data-empty]`);
			await h.calm();
			await h.menuOn(member("Bob"));
			await h.choose("Take out of its cell");
			await h.there(card("Bob"));
			await h.there(`${CELL}[data-empty]`);
			assert.equal((await w.settled("cells")).length, 1);
		});
		it("spawns one in it by its button", async () => {
			await h.calm();
			await h.click("[data-kurowire-spawn-in]");
			await h.there(dialog("agent"));
			// Nobody in a cell spawns: no operator is on offer.
			await h.click(field("role"));
			await h.there('[data-kurowire-role="Builder"]');
			assert.equal(await h.count('[data-kurowire-role="Operator"], [data-kurowire-toggle="operator"]'), 0);
			await h.key("Escape");
			await h.fill(field("name"), "Cy");
			await h.click(submit("agent"));
			await h.gone(dialog("agent"));
			await w.settled("agents", (all) => all.some((each) => each.name === "Cy" && each.cell !== null));
			await w.as(async ({ edit }, ctx) => edit.remove({ ids: [(await w.agent("Cy")).id], archive: true }, ctx));
			await h.there(`${CELL}[data-empty]`);
		});
		it("is given a note by dropping it on it, and reads it no more by its notes' menu", async () => {
			const note = await w.as(({ edit }, ctx) => edit.addNote({ name: "Style", text: "Short words." }, ctx));
			await h.there(card("Style"));
			await h.calm();
			await h.drag(await h.at(head("Style")), [await h.at(`${CELL} header`)], { hold: 120 });
			await h.there('[data-kurowire-cell-note="Style"]');
			await w.settled("links", (links) => links.some(({ a, b }) => [a, b].includes(note.id)));
			await h.click("[data-kurowire-cell-notes]");
			await h.choose("Style");
			await h.gone('[data-kurowire-cell-note="Style"]');
			await h.calm();
			await h.menuOn(`${CELL} header`);
			await h.choose("Edit goal");
			await h.click('[data-kurowire-cell-pin="Style"]');
			await h.click(submit("cell"));
			await h.there('[data-kurowire-cell-note="Style"]');
			await w.as(({ edit }, ctx) => edit.remove({ ids: [note.id], archive: false }, ctx));
			await h.gone('[data-kurowire-cell-note="Style"]');
		});
		it("is made of roles, and one from the grid, with a note and who leads it", async () => {
			const note = await w.as(({ edit }, ctx) => edit.addNote({ name: "Plan", text: "One, two." }, ctx));
			await h.calm();
			await h.menuAt(await h.bare());
			await h.choose("New cell");
			await h.fill(field("cell"), "Crew");
			await h.click("[data-kurowire-cell-roles]");
			await h.click('[data-kurowire-role-menu] [data-kurowire-role="Tester"]');
			await h.click('[data-kurowire-cell-role="Tester"]');
			await h.click('[data-kurowire-cell-joins="Bob"]');
			await h.click('[data-kurowire-cell-pin="Plan"]');
			await h.shot("cell-new");
			assert.equal(await h.words(submit("cell")), "Make a cell of 3");
			await h.click(submit("cell"));
			await h.gone(dialog("cell"));
			await h.there(member("Bob"));
			// Two testers, each with a name of its own.
			const testersOf = (all: readonly Agent[]) => all.filter(({ role }) => role === "Tester");
			const agents = await w.settled("agents", (all) => testersOf(all).length === 2);
			const testers = testersOf(agents).map(({ name }) => name);
			for (const name of testers) {
				await h.there(member(name));
			}
			assert.ok(new Set(testers).size === 2 && !testers.some((name) => /tester/iu.test(name)));
			const crewed = named(await w.settled("cells", (all) => all.length === 2), "Crew");
			assert.equal(crewed.spawner, (await w.agent("Ann")).id);
			// Nothing sticks out of it, and there is no gap: a row a head, and its foot.
			const gaps = await h.js<number[]>(`(() => {
				const cell = document.querySelector('[data-kurowire-cell-name="Crew"]');
				const scale = cell.getBoundingClientRect().width / cell.offsetWidth;
				const last = [...cell.querySelectorAll("[data-kurowire-member]")].at(-1).getBoundingClientRect();
				const foot = cell.querySelector("[data-kurowire-cell-foot]").getBoundingClientRect();
				return [(foot.top - last.bottom) / scale, (cell.getBoundingClientRect().bottom - foot.bottom) / scale];
			})()`);
			assert.ok(
				gaps.every((gap) => Math.abs(gap) < 4),
				JSON.stringify(gaps),
			);
			await w.as(async ({ edit }, ctx) => {
				const ids = (await Promise.all(testers.map((name) => w.agent(name)))).map(({ id }) => id);
				await edit.dissolveCell({ id: crewed.id }, ctx);
				await edit.remove({ ids: [...ids, note.id], archive: true }, ctx);
			});
		});
		it("shows itself from afar with nothing of its rows through it, and no card changes its colour", async () => {
			await w.add("Row one", ["Done."], { cell: sure((await w.settled("cells"))[0]).id });
			await w.as(({ edit }, ctx) => edit.addNote({ name: "Tinted", text: "x" }, ctx));
			await h.there(card("Tinted"));
			await h.calm();
			await h.gridKey("0");
			await nap(500);
			/** The paper each kind of card is on: what it shows from afar where it does, else its own. */
			const papers = () =>
				h.js<Record<string, string>>(`Object.fromEntries(["Ann", "Bob", "Tinted"].map((name) => {
					const card = document.querySelector('[data-kurowire-name="' + name + '"]');
					const far = card.querySelector('[class*="far_far"]');
					return [name, getComputedStyle(far ?? card).backgroundColor];
				}))`);
			const near = await papers();
			assert.equal(new Set(Object.values(near)).size, 3, "an operator, an agent and a note each have their own");
			await h.gridKey("!", { shift: true });
			for (let n = 0; n < 4; n++) {
				await h.wheel({ x: 1000, y: 450 }, { down: 40 }, { ctrl: true });
			}
			// What they say from afar comes a picture after they are far away.
			await h.there(`${CELL}[data-far] [class*="cells_far"]`);
			await h.there(`${card("Ann")}[data-far] [class*="far_far"]`);
			assert.deepEqual(await papers(), near);
			await h.shot("cell-far");
			const through = await h.js<string[]>(`(() => {
				const cell = document.querySelector("${CELL}");
				const box = cell.getBoundingClientRect();
				const far = cell.querySelector('[class*="cells_far"]').getBoundingClientRect();
				const out = [...cell.querySelectorAll('[class*="cells_far"] li')].filter((each) => each.checkVisibility() && each.getBoundingClientRect().bottom > far.bottom).map(() => "a row sticks out");
				const drawn = [...cell.querySelectorAll("[data-kurowire-member]")].filter((each) => each.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true })).map((each) => each.textContent);
				return box.width > 0 ? [...out, ...drawn] : ["no cell"];
			})()`);
			assert.deepEqual(through, []);
			const [row, tinted] = [await w.agent("Row one"), named(await w.settled("pins"), "Tinted")];
			await w.as(({ edit }, ctx) => edit.remove({ ids: [row.id, tinted.id], archive: true }, ctx));
			await h.gone(card("Tinted"));
		});
		it("goes when it is dissolved, and comes back by undo", async () => {
			await h.calm();
			await h.menuOn(CELL);
			await h.choose("Dissolve it");
			await h.agree("dissolve");
			await w.settled("cells", (all) => all.length === 0);
			await h.gridKey("z", { meta: true });
			await w.settled("cells", (all) => all.length === 1);
			await h.there(`${CELL}[data-empty]`);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("who may only look", () => {
		before(async () => {
			d = await desk({ looksOnly: true });
			({ h, w } = d);
			await w.add("Ann", ["Done."], { x: 0, y: 0 });
			await h.there(card("Ann"));
			await nap(500);
		});
		after(() => d?.close());

		it("sees the grid, and is offered nothing that would change it", async () => {
			assert.equal(await h.count("[data-kurowire-add-agent], [data-kurowire-port], [data-kurowire-menu]"), 0);
			await h.gridKey("a");
			await h.gridKey("n");
			await h.point(await h.bare(), 2);
			await h.menuAt(await h.bare());
			await nap(300);
			assert.equal(await h.count("[data-kurowire-dialog], [data-kurowire-context-menu]"), 0);
			const at = await h.at(head("Ann"));
			await h.drag(at, [{ x: at.x + 90, y: at.y + 60 }]);
			assert.equal((await w.agent("Ann")).x, 0);
			await h.shot("looks-only");
		});
		it("sees who sees a note, and has no say in it", async () => {
			await w.as(({ edit }, ctx) => edit.addNote({ name: "Plan", x: 520, y: 0 }, ctx));
			const mark = `${card("Plan")} [data-kurowire-scope="grid"]`;
			await h.there(mark);
			assert.equal(await h.js(`${found(mark)}.tagName`), "SPAN");
			await h.click(mark);
			await nap(200);
			assert.equal(await h.count("[data-kurowire-scope-of]"), 0);
		});
		it("collapses a card for itself alone", async () => {
			await h.click(`${card("Ann")} [data-kurowire-collapse]`);
			await h.there(collapsed("Ann"));
			await h.gridKey("c");
			await h.gone(collapsed("Ann"));
		});
		it("moves about, and opens an agent large", async () => {
			await h.fit();
			await h.twice(head("Ann"));
			await h.there(LARGE);
			await h.key("Escape");
			await h.gridKey("Escape");
			await h.gone(LARGE);
		});
		it("wrote no error to the page", () => noErrors(h));
	});
});
