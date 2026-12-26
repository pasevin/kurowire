// Everything on the grid by hand: each control pressed, dragged and typed into as a person does. Runs with the browser
// tests: PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { card, type Desk, desk, dialog, type Hands, item, noErrors, settled, text } from "./hands.ts";
import { assign, call, run, type World } from "./kit.ts";

const field = (name: string) => `[data-kurowire-field="${name}"]`;
const submit = (name: string) => `${dialog(name)} [data-kurowire-submit]`;
const head = (name: string) => `${card(name)} header strong`;
const composer = (name: string) => `${card(name)} [data-composer-field] [contenteditable]`;

describe("by hand", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	/** The grid with `names` on it, side by side, seen whole. */
	const crew = async (...names: string[]) => {
		for (const [index, name] of names.entries()) {
			await w.add(name, ["Done."], { x: index * 520, y: 0, ...(index === 0 ? { operator: true } : {}) });
		}
		await h.see(
			`document.querySelectorAll("[data-kurowire-card] [data-composer-field]").length >= ${Math.min(3, names.length)}`,
		);
		await h.gridKey("!", { shift: true });
		await h.nap(450);
	};
	/** Lets go of what is open and selected, and shows the whole sector. */
	const calm = async () => {
		await h.key("Escape");
		await h.gridKey("Escape");
		await h.gridKey("!", { shift: true });
		await h.nap(420);
	};
	const empty = () => h.at(`js:document.querySelector("[data-kurowire-stage]")`);
	/** Says it to an agent as a person does in its own session. */
	const tell = (id: SessionId, words = "Go") =>
		w.asServer(async (root) =>
			(await root.get(SessionControl, { session: id })).send(
				{
					text: words,
					author: { kind: "person", person: w.owner.person, name: "Ghost" },
					requestId: `${Math.random()}`,
				},
				root,
			),
		);
	/** A point of the grid with nothing on it, right under the cards. */
	const bare = async () => {
		const points = await h.js<{ x: number; y: number } | null>(`(() => {
			const stage = document.querySelector("[data-kurowire-stage]");
			const box = stage.getBoundingClientRect();
			for (let y = box.bottom - 130; y > box.top + 90; y -= 30) for (let x = box.left + 40; x < box.right - 260; x += 40)
				if (document.elementFromPoint(x, y) === stage && document.elementFromPoint(x + 25, y + 20) === stage) return { x, y };
			return null;
		})()`);
		assert.ok(points, "no bare spot");
		return points;
	};

	describe("a card", () => {
		before(async () => {
			d = await desk();
			({ h, w } = d);
			await crew("Ann", "Bob");
		});
		after(() => d?.close());
		beforeEach(() => calm());

		const model = `js:[...document.querySelectorAll(${JSON.stringify(`${card("Ann")} [data-providers-model-trigger]`)})][0]`;
		/** Points at Ann's card: what it runs on shows then. */
		const pointed = async () =>
			h.page.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...(await h.at(head("Ann"))) });
		it("changes its agent's model, and nothing else opens", async () => {
			await pointed();
			await h.click(model);
			await h.twice(text('[role="option"]', "faux-thinking"));
			await h.see(`document.querySelector(${JSON.stringify(card("Ann"))}).textContent.includes("faux-thinking")`);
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
			await h.see(`/high/i.test(document.querySelector(${JSON.stringify(card("Ann"))}).textContent)`);
			assert.equal(await h.count("[data-kurowire-dialog]"), 0);
		});
		it("does the same zoomed out, where it is drawn smaller", async () => {
			for (let n = 0; n < 2; n++) {
				await h.gridKey("-");
			}
			await h.nap(300);
			await pointed();
			await h.click(model);
			// Open, it stays, wherever the pointer went.
			await h.see(`getComputedStyle(${model.slice(3)}).visibility === "visible"`);
			await h.click(text('[role="option"]', "faux-1"));
			await h.see(`document.querySelector(${JSON.stringify(card("Ann"))}).textContent.includes("faux-1")`);
			await h.gridKey("!", { shift: true });
			await h.nap(450);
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
			await settled(w, "agents", (agents) => agents.find((each) => each.name === "Bob")!.x > x);
			await h.click(composer("Ann"));
			await h.write("Half a word");
			await h.key("z", { meta: true });
			await h.key("a", { meta: true });
			await h.key("g", { meta: true });
			await h.nap(300);
			assert.ok((await w.agent("Bob")).x > x, "undo in a message moved a card back");
			assert.equal(await h.count("[data-kurowire-card][data-selected]"), 1);
			assert.equal(await h.count("[data-kurowire-cell]"), 0);
			await h.js(`document.querySelector("[data-kurowire-stage]").focus()`);
			await h.gridKey("z", { meta: true });
			await settled(w, "agents", (agents) => agents.find((each) => each.name === "Bob")!.x === x);
		});
		it("opens large by a double click on its head, and closes by Escape", async () => {
			await h.twice(head("Bob"));
			await h.there("[data-kurowire-large] [data-composer-field]");
			assert.equal(await h.count("[data-kurowire-dialog]"), 0);
			await h.gridKey("Escape");
			await h.gone("[data-kurowire-large]");
		});
		it("offers its model in large too, and a press beside it closes", async () => {
			await h.twice(head("Bob"));
			await h.click("[data-kurowire-large] [data-providers-model-trigger]");
			await h.click(text('[role="option"]', "faux-thinking"));
			await h.see(`document.querySelector("[data-kurowire-large]").textContent.includes("faux-thinking")`);
			const { x, y } = await h.js<{ x: number; y: number }>(
				`(() => { const r = document.querySelector("[data-kurowire-large]").getBoundingClientRect(); return { x: r.x + 8, y: r.y + r.height / 2 }; })()`,
			);
			await h.point({ x, y });
			await h.gone("[data-kurowire-large]");
		});
		it("edits its role and brief", async () => {
			await h.click(`${card("Bob")} [data-kurowire-menu]`);
			await h.choose("Edit role and brief");
			await h.click('[data-kurowire-role="Tester"]');
			await h.fill(field("name"), "Bobby");
			await h.click(submit("agent"));
			await h.gone(dialog("agent"));
			const bob = await w.agent("Bobby");
			assert.deepEqual([bob.role, bob.brief.startsWith("Try to break")], ["Tester", true]);
			await h.there(card("Bobby"));
			await h.click(`${card("Bobby")} [data-kurowire-menu]`);
			await h.choose("Edit role and brief");
			await h.fill(field("name"), "Bob");
			await h.key("Enter");
			await h.there(card("Bob"));
		});
		it("selects the words of a conversation without moving the card", async () => {
			await h.click(composer("Bob"));
			await h.write("Say done");
			await h.key("Enter");
			await h.see(`document.querySelector(${JSON.stringify(card("Bob"))}).textContent.includes("Done.")`);
			const { x } = await w.agent("Bob");
			const at = await h.at(
				`js:[...document.querySelectorAll(${JSON.stringify(`${card("Bob")} p`)})].find((each) => each.textContent.startsWith("Done."))`,
			);
			const left = await h.js<number>(
				`(() => { const words = document.createRange(); words.selectNodeContents([...document.querySelectorAll(${JSON.stringify(`${card("Bob")} p`)})].find((each) => each.textContent.startsWith("Done."))); return words.getBoundingClientRect().left; })()`,
			);
			await h.point({ x: left + 12, y: at.y }, 2);
			assert.match(await h.js<string>("getSelection().toString()"), /Done/);
			assert.equal((await w.agent("Bob")).x, x);
			assert.equal(await h.count("[data-kurowire-large]"), 0);
		});
		it("says what it runs on and costs only while it is pointed at or written in", async () => {
			const shown = `getComputedStyle(document.querySelector(${JSON.stringify(`${card("Ann")} [data-providers-model-trigger]`)})).visibility`;
			const move = (to: { x: number; y: number }) =>
				h.page.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...to });
			await move(await bare());
			await h.see(`${shown} === "hidden"`);
			await move(await h.at(head("Ann")));
			await h.see(`${shown} === "visible"`);
			await move(await bare());
			await h.see(`${shown} === "hidden"`);
			// In the composer's own row: nothing of it hangs below, and it lies on none of its buttons.
			const inside = await h.js<boolean>(`(() => {
				const of = (what) => document.querySelector(${JSON.stringify(card("Ann"))} + " " + what).getBoundingClientRect();
				const [foot, field, add, send] = ["[data-composer-footer]", "[data-composer-field]", "[data-composer-attach]", "[data-composer-send]"].map(of);
				return foot.bottom <= field.bottom + 1 && foot.left >= add.right - 1 && foot.right <= send.left + 1;
			})()`);
			assert.ok(inside);
			await h.click(composer("Ann"));
			await move(await bare());
			await h.see(`${shown} === "visible"`);
		});
		it("takes the caret wherever in its box one presses, and keeps its tint", async () => {
			const box = await h.js<{ x: number; y: number; w: number; h: number }>(
				`(() => { const b = document.querySelector(${JSON.stringify(`${card("Ann")} [data-composer-field]`)}).getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; })()`,
			);
			const writes = `document.querySelector(${JSON.stringify(composer("Ann"))}) === document.activeElement`;
			for (const [x, y] of [
				[0.4, 0.2],
				[0.4, 0.6],
				[0.45, 0.85],
				[0.05, 0.96],
			] as const) {
				await h.gridKey("Escape");
				await h.see(`!(${writes})`);
				await h.point({ x: box.x + box.w * x, y: box.y + box.h * y });
				await h.see(writes);
			}
			// Ann leads: her box is in her card's colour, pointed at and written in too, not the grey of Bob's.
			const colour = (name: string) =>
				h.js<string>(
					`getComputedStyle(document.querySelector(${JSON.stringify(card(name))} + " [data-composer-field]")).backgroundColor`,
				);
			await h.nap(300);
			const ann = await colour("Ann");
			await h.click(composer("Bob"));
			await h.nap(300);
			assert.notEqual(ann, await colour("Bob"));
		});
		it("keeps every key inside its menu", async () => {
			for (const open of [() => h.menuOn(head("Ann")), () => h.click("[data-kurowire-more]")]) {
				await calm();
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
			const box = await h.js<{ r: number; b: number }>(
				`(() => { const r = document.querySelector(${JSON.stringify(card("Bob"))}).getBoundingClientRect(); return { r: r.right, b: r.bottom }; })()`,
			);
			await h.drag({ x: box.r - 1, y: box.b - 1 }, [{ x: box.r + 60, y: box.b + 40 }]);
			const all = await settled(w, "agents", (agents) => agents.find((each) => each.name === "Bob")!.w > was.w);
			assert.ok(all.find((each) => each.name === "Bob")!.h > was.h);
			await h.click(head("Bob"));
			await h.gridKey("ArrowRight");
			await settled(w, "agents", (agents) => agents.find((each) => each.name === "Bob")!.x > was.x);
			await h.gridKey("z", { meta: true });
			await h.gridKey("z", { meta: true });
			await settled(w, "agents", (agents) => agents.find((each) => each.name === "Bob")!.w === was.w);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("cells and sectors", () => {
		before(async () => {
			d = await desk();
			({ h, w } = d);
			await crew("Ann", "Bob", "Cy");
		});
		after(() => d?.close());
		beforeEach(() => calm());
		const frame = "[data-kurowire-cell]";

		it("makes one card of the agents a marquee takes in, led by the operator among them, and renames it", async () => {
			const box = await h.js<{ x: number; y: number; x2: number; y2: number }>(`(() => {
				const [a, b] = ["Ann", "Bob"].map((name) => document.querySelector('[data-kurowire-name="' + name + '"]').getBoundingClientRect());
				return { x: a.left - 14, y: a.top - 14, x2: b.right - 40, y2: b.bottom + 14 };
			})()`);
			await h.drag({ x: box.x, y: box.y }, [{ x: box.x2, y: box.y2 }]);
			await h.see(`document.querySelectorAll("[data-kurowire-card][data-selected]").length === 2`);
			await h.gridKey("g", { meta: true });
			await h.there(`${frame} [data-kurowire-member="Bob"]`);
			await h.gone(card("Bob"));
			await h.there(card("Ann"));
			const ann = (await w.agent("Ann")).id;
			await settled(w, "cells", ([cell]) => cell?.spawner === ann);
			await calm();
			await h.twice(`${frame} header button`);
			await h.there(`${frame} header input`);
			await h.over("Pair");
			await h.key("Enter");
			await settled(w, "cells", ([cell]) => cell?.name === "Pair");
			assert.equal(await h.count("[data-kurowire-dialog]"), 0);
		});
		it("forgets a new name on Escape", async () => {
			await h.twice(`${frame} header button`);
			await h.there(`${frame} header input`);
			await h.write("Nope");
			await h.key("Escape");
			await h.gone(`${frame} header input`);
			await h.nap(300);
			await settled(w, "cells", ([cell]) => cell?.name === "Pair");
		});
		it("takes an agent in by dropping it there, and lets one out by its row", async () => {
			const before = await w.agent("Cy");
			await h.drag(await h.at(head("Cy")), [await h.at(`${frame} header`)], { hold: 120 });
			await settled(w, "agents", (agents) => agents.find((each) => each.name === "Cy")!.cell !== null);
			await h.gone(card("Cy"));
			await h.gridKey("z", { meta: true });
			await settled(w, "agents", (agents) => {
				const cy = agents.find((each) => each.name === "Cy")!;
				return cy.cell === null && cy.x === before.x && cy.y === before.y;
			});
			await h.gridKey("z", { meta: true, shift: true });
			await h.there(`${frame} [data-kurowire-member="Cy"]`);
			await calm();
			const down = await bare();
			await h.drag(await h.at(`${frame} [data-kurowire-member="Cy"] button`), [down], { hold: 120 });
			await settled(w, "agents", (agents) => agents.find((each) => each.name === "Cy")!.cell === null);
			await h.there(card("Cy"));
			// It was let go of, not pressed: nobody's conversation came up in the cell.
			assert.equal(await h.count("[data-kurowire-reader]"), 0);
			await h.gridKey("T", { shift: true });
			await h.nap(500);
		});
		it("lets an operator dropped on it lead it instead, from where it was", async () => {
			await calm();
			const before = await w.agent("Ann");
			await h.drag(await h.at(head("Ann")), [await h.at(`${frame} header`)], { hold: 120 });
			await h.see(
				`[...document.querySelectorAll("[data-kurowire-toast]")].some((each) => each.textContent.includes("it leads Pair"))`,
			);
			const after = await w.agent("Ann");
			assert.deepEqual([after.cell, after.x, after.y], [null, before.x, before.y]);
		});
		it("opens one of it beside the others, to be read and written to there, and closes it", async () => {
			await calm();
			await h.click(`${frame} [data-kurowire-member="Bob"] button`);
			await h.there(`${frame} [data-kurowire-reader] [data-composer-field]`);
			await h.gridKey("Enter");
			await h.see(`document.activeElement?.closest("[data-kurowire-reader]") != null`);
			await h.write("Hello Bob");
			await h.key("Enter");
			await h.see(`document.querySelector("[data-kurowire-reader]").textContent.includes("Done.")`);
			await h.shot("cell-reader");
			await h.click("[data-kurowire-reader-close]");
			await h.gone("[data-kurowire-reader]");
			await h.click(`${frame} [data-kurowire-member="Bob"] button`);
			await h.there("[data-kurowire-reader]");
			await h.gridKey("c");
			await h.gone("[data-kurowire-reader]");
		});
		it("gives the cell something to do as one, or tells all of it", async () => {
			const { id: cell } = (await settled(w, "cells", () => true))[0]!;
			await w.add("Dee", ["Heard."], { cell });
			await h.there(`${frame} [data-kurowire-member="Dee"]`);
			const said = (name: string) =>
				h.js<string>(
					`(() => { const card = document.querySelector("[data-kurowire-reader]"); return card?.dataset.kurowireName === ${JSON.stringify(name)} ? card.textContent : ""; })()`,
				);
			const opened = async (name: string, words: string) => {
				await calm();
				if ((await h.count(`[data-kurowire-reader][data-kurowire-name="${name}"]`)) === 0) {
					await h.click(`${frame} [data-kurowire-member="${name}"] button`);
				}
				await h.there(`[data-kurowire-reader][data-kurowire-name="${name}"] [data-composer-field]`);
				await h.see(
					`document.querySelector("[data-kurowire-reader]").textContent.includes(${JSON.stringify(words)})`,
				);
				return said(name);
			};
			await calm();
			await h.menuOn(`${frame} header`);
			await h.shot("cell-menu");
			await h.choose("Give it something to do");
			await h.click(field("write"));
			await h.write("Settle the lunch order");
			await h.click(submit("write"));
			await h.gone(dialog("write"));
			assert.match(await opened("Bob", "Settle the lunch order"), /You answer for all of it \(you and Dee\)/);
			await calm();
			await h.click(`${frame} [data-kurowire-cell-write]`);
			await h.click(text("button", "Tell everyone"));
			await h.click(field("write"));
			await h.write("Hello both");
			await h.click(submit("write"));
			await h.gone(dialog("write"));
			for (const name of ["Bob", "Dee"]) {
				assert.doesNotMatch(await opened(name, "Hello both"), /both.*answer for all/);
			}
			await h.gridKey("c");
			await h.gone("[data-kurowire-reader]");
		});
		it("opens a sector by hand, renames it, and moves an agent there by dropping it on it", async () => {
			await h.click("[data-kurowire-new-sector]");
			await h.click(field("sector"));
			await h.write("Side");
			await h.click(submit("sector"));
			await h.gone(dialog("sector"));
			await h.there('[data-kurowire-show-sector="Side"]');
			await h.click('[data-kurowire-show-sector="Core"]');
			await h.there(card("Cy"));
			await calm();
			const cy = await w.agent("Cy");
			await h.drag(await h.at(head("Cy")), [await h.at('[data-kurowire-show-sector="Side"]')], { hold: 200 });
			const all = await settled(
				w,
				"agents",
				(agents) => agents.find((each) => each.name === "Cy")!.sector !== cy.sector,
			);
			assert.equal(all.length, 4);
			await h.gone(card("Cy"));
			await h.twice('[data-kurowire-show-sector="Side"]');
			await h.there("[data-kurowire-rail] input");
			await h.over("Aside");
			await h.key("Enter");
			await settled(w, "sectors", (sectors) => sectors.some((each) => each.name === "Aside"));
		});
		it("draws an uplink into another sector by holding it over that sector", async () => {
			await h.click('[data-kurowire-show-sector="Core"]');
			await h.there(card("Ann"));
			await calm();
			await h.click(head("Ann"));
			const port = await h.at(`${card("Ann")} [data-kurowire-port="left"]`);
			const row = await h.at('[data-kurowire-show-sector="Aside"]');
			const modifiers = { button: "left", buttons: 1 };
			const mouse = (type: string, at: { x: number; y: number }, more: object = modifiers) =>
				h.page.browser.call("Input.dispatchMouseEvent", { type, ...at, ...more });
			await mouse("mousePressed", port, { button: "left", buttons: 1, clickCount: 1 });
			for (let n = 1; n <= 8; n++) {
				await mouse("mouseMoved", {
					x: port.x + ((row.x - port.x) * n) / 8,
					y: port.y + ((row.y - port.y) * n) / 8,
				});
			}
			await h.there(card("Cy"));
			await h.nap(400);
			const to = await h.at(head("Cy"));
			for (let n = 1; n <= 8; n++) {
				await mouse("mouseMoved", { x: row.x + ((to.x - row.x) * n) / 8, y: row.y + ((to.y - row.y) * n) / 8 });
			}
			await mouse("mouseReleased", to, { button: "left", buttons: 0, clickCount: 1 });
			const [ann, cy] = [(await w.agent("Ann")).id, (await w.agent("Cy")).id];
			await settled(w, "links", (links) => links.some(({ a, b }) => [a, b].includes(ann) && [a, b].includes(cy)));
			await h.there(`${card("Cy")} [data-kurowire-stub="Ann"]`);
			await h.click(`${card("Cy")} [data-kurowire-stub="Ann"]`);
			await h.there(card("Ann"));
		});
		it("moves an agent back from its menu, and closes the sector", async () => {
			await h.click('[data-kurowire-show-sector="Aside"]');
			await h.click(`${card("Cy")} [data-kurowire-menu]`);
			await h.shot("agent-menu");
			await h.choose("Core");
			await settled(w, "agents", (agents) => agents.every((each) => each.sector === "core"));
			await h.js(`document.querySelector('[data-kurowire-sector-menu="Aside"]').parentElement.style.opacity = 1`);
			await h.click('[data-kurowire-sector-menu="Aside"]');
			await h.choose("Close sector");
			await h.click(submit("close"));
			await settled(w, "sectors", (sectors) => sectors.length === 1);
			await h.there(card("Ann"));
		});
		it("dissolves the cell with a right click, its agents beside it, and has it back whole", async () => {
			await calm();
			const [was] = await settled(w, "cells", (cells) => cells.length === 1);
			await h.menuOn(`${frame} header button`);
			await h.choose("Dissolve it");
			await settled(w, "cells", (cells) => cells.length === 0);
			for (const name of ["Bob", "Dee"]) {
				await h.there(card(name));
			}
			await h.gridKey("z", { meta: true });
			const [now] = await settled(w, "cells", (cells) => cells.length === 1);
			assert.deepEqual(now, was);
			await h.there(`${frame} [data-kurowire-member="Dee"]`);
			await settled(w, "links", (links) => links.some(({ a, b }) => [a, b].includes(was!.id)));
		});
		it("is removed with its agents by Delete, and put back by undo", async () => {
			await calm();
			await h.click(`${frame} header`);
			await h.key("Backspace");
			await settled(w, "cells", (cells) => cells.length === 0);
			await settled(w, "agents", (agents) => agents.length === 2);
			await h.gridKey("z", { meta: true });
			await settled(w, "agents", (agents) => agents.filter((each) => each.cell !== null).length === 2);
			await h.there(`${frame} [data-kurowire-member="Dee"]`);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("the rest", () => {
		before(async () => {
			d = await desk();
			({ h, w } = d);
			await crew("Ann", "Bob");
		});
		after(() => d?.close());
		beforeEach(() => calm());

		it("spawns an agent by a double click on the bare grid, with a model of its own", async () => {
			await h.point(await bare(), 2);
			await h.there(dialog("agent"));
			await h.click(`${dialog("agent")} [data-providers-model-trigger], ${dialog("agent")} [aria-label="Model"]`);
			await h.shot("spawn-model");
			await h.click(text('[role="option"]', "faux-thinking"));
			await h.see(
				`document.querySelector(${JSON.stringify(dialog("agent"))}).textContent.includes("faux-thinking")`,
			);
			await h.fill(field("name"), "Dee");
			await h.click(submit("agent"));
			await h.gone(dialog("agent"));
			await h.see(`document.querySelector(${JSON.stringify(card("Dee"))})?.textContent.includes("faux-thinking")`);
		});
		it("offers the grid's own menu on the bare grid, and the card's on a card", async () => {
			await h.point(await bare(), 1, {}, "right");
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
			await h.there('[data-kurowire-card][data-kind="pin"]');
			await h.nap(700);
			await h.shot("note");
			await h.click(
				`js:[...document.querySelectorAll('[data-kurowire-card][data-kind="pin"] button')].find((each) => each.textContent === "Edit")`,
			);
			// Pi's editor of a document is in a tree of its own: seen from outside it is one element.
			const source = `js:[...document.querySelectorAll('[data-kurowire-card][data-kind="pin"] *')].find((each) => each.shadowRoot !== null)`;
			await h.there(`${source}?.shadowRoot.querySelector("[contenteditable]")`);
			await h.point(
				await h.js(
					`(() => { const text = ${source.slice(3)}.shadowRoot.querySelector("[contenteditable]").getBoundingClientRect(); return { x: text.x + 60, y: text.y + 12 }; })()`,
				),
			);
			await h.write("Written by hand");
			await h.see(`${source.slice(3)}.shadowRoot.textContent.includes("Written by hand")`);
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
			await h.see(`document.querySelector(${JSON.stringify(card("Bob"))}).hasAttribute("data-selected")`);
		});
		it("takes an agent off, and puts its session back on from what is here", async () => {
			await h.click(`${card("Dee")} [data-kurowire-menu]`);
			await h.choose("Take off the grid");
			await h.gone(card("Dee"));
			await h.click("[data-kurowire-more]");
			await h.choose("Add something already here");
			await h.shot("existing");
			await h.click(text(`${dialog("existing")} button`, "Dee"));
			await h.gone(dialog("existing"));
			await h.there(card("Dee"));
		});
		it("uplinks what is selected, shows what went over it, and cuts it", async () => {
			await h.click(head("Ann"));
			await h.click(head("Bob"), { shift: true });
			await h.see(`document.querySelectorAll("[data-kurowire-card][data-selected]").length === 2`);
			await h.click('[aria-label="Uplink what is selected"]');
			await settled(w, "links", (links) => links.length === 1);
			await h.gridKey("Escape");
			const at = await h.js<{ x: number; y: number }>(
				`(() => { const p = document.querySelector("[data-kurowire-link]"); const m = p.getPointAtLength(p.getTotalLength() / 2); const to = p.getScreenCTM(); return { x: m.x * to.a + to.e, y: m.y * to.d + to.f }; })()`,
			);
			await h.point(at);
			await h.click("[data-kurowire-cut]");
			await settled(w, "links", (links) => links.length === 0);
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
			const before = (await w.agents()).length;
			await h.click('[data-kurowire-protocol="My crew"]');
			await settled(w, "agents", (agents) => agents.length > before);
			await h.gone(dialog("protocols"));
			await h.gridKey("b");
			await h.click(
				`js:[...document.querySelectorAll(${JSON.stringify(`${dialog("protocols")} article`)})].find((each) => each.textContent.includes("My crew")).querySelector("button:last-child")`,
			);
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
			await settled(w, "daemons", ([daemon]) => daemon?.rule.kind === "every" && daemon.rule.minutes === 30);
			await h.click(text(`${dialog("daemons")} button`, "Run now"));
			await settled(w, "daemons", ([daemon]) => daemon?.outcome === "sent");
			await h.click(`${dialog("daemons")} [aria-label="Tick on"]`);
			await settled(w, "daemons", ([daemon]) => daemon?.on === false);
			await h.click(text(`${dialog("daemons")} button`, "Delete"));
			await settled(w, "daemons", (daemons) => daemons.length === 0);
		});
		it("freezes the grid and unfreezes it, and the kill switch stops who works", async () => {
			const work = call("bash", { command: "sleep 60" });
			await w.scripted((await w.agent("Ann")).id, [work, work, work, work]);
			await h.click("[data-kurowire-find]");
			await h.write("Ann");
			await h.key("Enter");
			await h.gone(dialog("find"));
			await h.gridKey("Enter");
			await h.see(`document.querySelector(${JSON.stringify(composer("Ann"))}).contains(document.activeElement)`);
			await h.write("Work");
			await h.key("Enter");
			await h.there("[data-kurowire-working]");
			await h.click("[data-kurowire-working]");
			await h.click(text("button", "Freeze"));
			await settled(w, "settings", ({ frozen }) => frozen);
			await h.click("[data-kurowire-unfreeze]");
			await settled(w, "settings", ({ frozen }) => !frozen);
			await h.click("[data-kurowire-working]");
			await h.click(text("button", "Kill switch"));
			await h.gone("[data-kurowire-working]");
		});
		it("keeps the limits one types in", async () => {
			await h.click("[data-kurowire-more]");
			await h.choose("Grid settings");
			await h.fill(`${dialog("settings")} [data-kurowire-limit="hourly"] input`, "12");
			await h.fill(`${dialog("settings")} [data-kurowire-limit="agents"] input`, "40");
			await h.click(text(`${dialog("settings")} button`, "Done"));
			await settled(w, "settings", ({ hourly, maxAgents }) => hourly === 12 && maxAgents === 40);
			await h.gone(dialog("settings"));
		});
		it("moves about by the map, the wheel and the hand", async () => {
			const view = () => h.js<string>(`document.querySelector("[data-kurowire-stage] > div").style.transform`);
			const first = await view();
			const map = await h.at(
				`js:document.querySelector("[data-kurowire-fit]").closest("[data-kurowire-solid]").querySelector("svg")`,
			);
			await h.point({ x: map.x + 40, y: map.y + 20 });
			const second = await view();
			assert.notEqual(second, first);
			await h.page.browser.call("Input.dispatchMouseEvent", {
				type: "mouseWheel",
				...(await bare()),
				deltaX: 0,
				deltaY: 120,
			});
			await h.nap(100);
			const third = await view();
			assert.notEqual(third, second);
			await h.click('[data-kurowire-tool="hand"]');
			const at = await empty();
			await h.drag(at, [{ x: at.x + 120, y: at.y + 60 }]);
			assert.notEqual(await view(), third);
			assert.equal((await w.agents()).length > 0, true);
			await h.click('[data-kurowire-tool="select"]');
			await h.click("[data-kurowire-fit]");
			await h.nap(400);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("sectors on git", () => {
		before(async () => {
			d = await desk();
			({ h, w } = d);
			await crew("Ann");
		});
		after(() => d?.close());
		beforeEach(() => calm());
		const open = async (name: string, more?: () => Promise<void>) => {
			await h.gridKey("t");
			await h.click(field("sector"));
			await h.write(name);
			await more?.();
			await h.click(submit("sector"));
			await h.gone(dialog("sector"));
			await h.there(`[data-kurowire-show-sector="${name}"]`);
			return w.as(async ({ read }) => read.sectors.value.find((each) => each.name === name)!);
		};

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
			await settled(w, "agents", (agents) => agents.filter((each) => each.sector === sector.id).length === 2);
			await h.there(card("Vex"));
			await h.there('[data-kurowire-card][data-kind="pin"]');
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
			await h.there(dialog("merge"));
			await h.see(
				`document.querySelector(${JSON.stringify(dialog("merge"))}).textContent.includes("would conflict")`,
			);
			await h.shot("conflict");
			assert.match(await h.words(dialog("merge")), /a\.txt/);
			assert.equal(await h.js(`document.querySelector(${JSON.stringify(submit("merge"))}).disabled`), true);
		});
		it("merges as a single commit and keeps the sector when asked", async () => {
			const sector = await open("Tidy");
			await run(
				sector.folder,
				"sh",
				"-c",
				"echo 1 > one.txt && git add -A && git commit -qm one && echo 2 > two.txt && git add -A && git commit -qm two",
			);
			const before = Number(await run(w.folder, "git", "rev-list", "--count", "HEAD"));
			await h.click("[data-kurowire-merge]");
			await h.see(`document.querySelector(${JSON.stringify(dialog("merge"))}).textContent.includes("2 commits")`);
			await h.click(text(`${dialog("merge")} label`, "As a single commit"));
			await h.click('[data-kurowire-toggle="close"]');
			await h.click(submit("merge"));
			await h.gone(dialog("merge"));
			assert.equal(Number(await run(w.folder, "git", "rev-list", "--count", "HEAD")), before + 1);
			await h.there('[data-kurowire-show-sector="Tidy"]');
		});
		it("goes through the sectors by the keys, and folds their list", async () => {
			await h.gridKey("]");
			await h.gridKey("[");
			await h.click('[aria-label="Fold the sectors"]');
			await h.click('[aria-label="Show the sectors"]');
			await h.there('[data-kurowire-show-sector="Tidy"]');
		});
		it("shows what goes round in the activity, and takes a task back", async () => {
			await h.click('[data-kurowire-show-sector="Core"]');
			await w.add("Bob", [call("bash", { command: "sleep 60" }), "Never."], { x: 520, y: 0 });
			const [ann, bob] = [await w.agent("Ann"), await w.agent("Bob")];
			await w.as(({ edit }, ctx) => edit.link({ a: ann.id, b: bob.id }, ctx));
			await w.scripted(ann.id, [assign([{ to: "Bob", title: "Long job", details: "x" }]), "Asked.", "Never mind."]);
			await calm();
			await h.click(composer("Ann"));
			await h.write("Go");
			await h.key("Enter");
			await h.there("[data-kurowire-flow]");
			await h.gridKey("i");
			await h.there('[data-kurowire-task="Long job"]');
			await h.click(text("[data-kurowire-activity-panel] button", "Long job"));
			await h.click(text("[data-kurowire-activity-panel] button", "Take back"));
			await settled(w, "tasks", ([task]) => task?.state === "cancelled");
			await h.gone("[data-kurowire-flow]");
			await h.see(`document.querySelector(${JSON.stringify(card("Ann"))}).textContent.includes("Never mind.")`);
			await h.click(text("[data-kurowire-activity-panel] button", "Everything"));
			await h.shot("activity");
			await h.gridKey("i");
			await h.gone("[data-kurowire-activity-panel]");
			await h.click(`${card("Bob")} [data-kurowire-menu]`);
			await h.choose("Stop Bob");
			await h.gone("[data-kurowire-working]");
		});
		it("is as it was after the page is loaded again", async () => {
			await h.gridKey("-");
			await h.nap(500);
			const view = () => h.js<string>(`document.querySelector("[data-kurowire-stage] > div").style.transform`);
			const before = await view();
			await h.page.browser.reload();
			await h.there(card("Ann"));
			await h.nap(400);
			assert.equal(await view(), before);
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
			const other = await w.asServer(async (ctx) => {
				const { makeThing, Things } = await import("@earendil-works/pi-roam/v1/server");
				const { GridKind } = await import("../contract.ts");
				const by = { kind: "person", person: w.owner.person } as const;
				return (
					await makeThing(
						await ctx.get(Things, {}),
						GridKind,
						{ workspace: w.home, name: "Second", input: {}, by },
						ctx,
					)
				).thing;
			});
			await h.click(text("a", "Second"));
			await h.see(
				`[...document.querySelectorAll("[data-kurowire-start]")].filter((each) => each.checkVisibility()).length === 4`,
			);
			await h.click(
				`js:[...document.querySelectorAll('[data-kurowire-start="Two attempts"]')].find((each) => each.checkVisibility())`,
			);
			await h.see(
				`[...document.querySelectorAll('[data-kurowire-name="Rook"]')].some((each) => each.checkVisibility())`,
			);
			const shown = `js:[...document.querySelectorAll("[data-kurowire-stage]")].find((each) => each.checkVisibility())`;
			await h.nap(500);
			await h.js(`${shown.slice(3)}.focus()`);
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
			await h.see(`document.querySelector(${JSON.stringify(card("Ann"))}).checkVisibility()`);
			await h.nap(300);
			await h.js(
				`[...document.querySelectorAll("[data-kurowire-stage]")].find((each) => each.checkVisibility()).focus()`,
			);
			await h.key("!", { shift: true });
			await h.nap(400);
			await h.point(
				await h.at(
					`js:[...document.querySelectorAll(${JSON.stringify(head("Ann"))})].find((each) => each.checkVisibility())`,
				),
				1,
			);
			await h.nap(500);
			assert.equal(await h.count("[data-kurowire-large]"), 0, "one press counted twice");
			void other;
		});
		it("opens the library, and lists what comes with it", async () => {
			await h.click(text("a", "Kurowire library"));
			await h.there("[data-kurowire-library]");
			assert.match(await h.words("[data-kurowire-library]"), /Research desk/);
			await h.shot("library");
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("a card collapsed", () => {
		const collapsed = (name: string) => `${card(name)}[data-collapsed]`;
		const job = (name: string, words: string) =>
			h.see(
				`document.querySelector(${JSON.stringify(`${card(name)} [data-kurowire-job]`)})?.textContent.includes(${JSON.stringify(words)})`,
			);
		const sizeOf = (name: string) =>
			h.js<{ w: number; h: number }>(
				`(() => { const { offsetWidth: w, offsetHeight: h } = document.querySelector(${JSON.stringify(card(name))}); return { w, h }; })()`,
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
			await calm();
		});
		after(() => d?.close());

		it("shrinks by the button on its head to what its agent was asked, and opens again as it was", async () => {
			await tell(ann, "Fix the **date** helper by Friday");
			await h.see(`document.querySelector(${JSON.stringify(card("Ann"))}).textContent.includes("14 tests")`);
			await h.gridKey("0");
			await h.nap(300);
			await h.gridKey("!", { shift: true });
			await h.nap(600);
			await h.click(`${card("Ann")} [data-kurowire-collapse]`);
			await h.there(collapsed("Ann"));
			await job("Ann", "Fix the date helper by Friday");
			await h.there(pill("Ann", "Done"));
			assert.ok(!(await h.words(card("Ann"))).includes("14 tests"), "it shows what its agent said");
			assert.match(await h.words(`${card("Ann")} [data-kurowire-time]`), /^\d+s$/);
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
			await h.see(`document.querySelectorAll("[data-kurowire-card][data-collapsed]").length === 4`);
			await h.shot("collapsed");
			await h.gridKey("c");
			await h.see(`document.querySelectorAll("[data-kurowire-card][data-collapsed]").length === 0`);
			// Their conversations come one after the other, and none takes the keys as it does.
			await h.see(`document.querySelectorAll("[data-kurowire-card] [data-composer-field]").length === 3`);
			await h.nap(400);
			assert.equal(await h.js(`document.activeElement === document.querySelector("[data-kurowire-stage]")`), true);
			await calm();
		});
		it("says how its agent does as it goes: ready, running with what it uses and for how long, done", async () => {
			await h.click(head("Bob"));
			await h.gridKey("c");
			await h.there(collapsed("Bob"));
			await h.there(pill("Bob", "Ready"));
			await tell((await w.agent("Bob")).id, "Build it");
			await h.there(`${collapsed("Bob")}[data-tone="working"]`);
			await h.there(pill("Bob", "Running"));
			await job("Bob", "Build it");
			await h.there(`${card("Bob")} [data-using="run"][data-on]`);
			await h.see(
				`document.querySelector(${JSON.stringify(pill("Bob", "Running"))}).title.includes("sleep 4 && echo built")`,
			);
			await h.see(
				`/^[2-9]s$/.test(document.querySelector(${JSON.stringify(`${card("Bob")} [data-kurowire-time]`)}).textContent)`,
			);
			await h.shot("collapsed-working");
			// Counted from when it was asked, not from when the page came.
			await h.page.browser.reload();
			await h.there(collapsed("Bob"));
			await h.there(pill("Bob", "Done"));
			await h.see(
				`/^[45]s$/.test(document.querySelector(${JSON.stringify(`${card("Bob")} [data-kurowire-time]`)}).textContent)`,
			);
			await job("Bob", "Build it");
			await h.there(`${card("Bob")} [data-using="run"]:not([data-on])`);
			await h.there("[data-kurowire-stage]");
			await calm();
		});
		it("says so when its agent was stopped", async () => {
			await h.click(head("Cy"));
			await h.gridKey("c");
			const { id } = await w.agent("Cy");
			await tell(id, "Read it all");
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
			await settled(w, "agents", (all) => all.some((each) => each.name === "Bob" && each.y > 100));
			const bob = await w.agent("Bob");
			assert.deepEqual([bob.w, bob.h], [420, 520]);
			await h.gridKey("z", { meta: true });
			await settled(w, "agents", (all) => all.some((each) => each.name === "Bob" && each.y === 0));
			assert.equal(await h.count(collapsed("Bob")), 1);
		});
		it("opens large by a double click, and to be written to by Enter", async () => {
			await h.twice(`${card("Bob")} [data-kurowire-job]`);
			await h.there("[data-kurowire-large]");
			await h.key("Escape");
			await h.gridKey("Escape");
			await h.gone("[data-kurowire-large]");
			await h.click(head("Bob"));
			await h.gridKey("Enter");
			await h.there("[data-kurowire-large] [data-composer-field]");
			await h.gridKey("Escape");
			await h.gone("[data-kurowire-large]");
			await h.click(`${card("Bob")} [data-kurowire-collapse]`);
			await h.gone(collapsed("Bob"));
		});
		it("is how every agent starts once one says so, new ones too, and stays so over a reload", async () => {
			await calm();
			await h.click("[data-kurowire-all]");
			await h.see(`document.querySelectorAll('[data-kind="agent"][data-collapsed]').length === 3`);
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
			await calm();
			await h.click("[data-kurowire-more]");
			await h.choose("Grid settings");
			await h.click(`${dialog("settings")} [data-kurowire-toggle="collapsed"] [role="switch"]`);
			await h.see(`document.querySelectorAll('[data-kind="agent"][data-collapsed]').length === 0`);
			await h.key("Escape");
			await h.gone(dialog("settings"));
		});
		it("offers to tidy up when opened cards lie over each other", async () => {
			await calm();
			await h.gridKey("c", { shift: true });
			await h.see(`document.querySelectorAll('[data-kind="agent"][data-collapsed]').length === 4`);
			await h.gridKey("t", { shift: true });
			await h.nap(700);
			await h.gridKey("c", { shift: true });
			await h.there(text("[data-kurowire-toast]", "Cards lie over each other"));
			await h.click(text("[data-kurowire-toast] button", "Tidy up"));
			await h.nap(800);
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
		const point = async (at: { x: number; y: number }) =>
			h.page.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...at });
		before(async () => {
			d = await desk({ models: { "claude-demo": "Claude Demo" } });
			({ h, w } = d);
		});
		after(() => d?.close());

		it("waits on an empty grid: it looks at the pointer and at what one writes, and sleeps when left alone", async () => {
			const kuro = "[data-kurowire-welcome] [data-kurowire-kuro]";
			const awake = `${kuro} [data-kurowire-mood="awake"]`;
			/** Where it looks: from its left and top, -1, to its right and foot, 1. */
			const looks = async () => {
				const all = `getComputedStyle(document.querySelector(${JSON.stringify(awake)}))`;
				return h.js<number[]>(`["--x", "--y"].map((each) => Number(${all}.getPropertyValue(each)))`);
			};
			await h.there(awake);
			const { x, y } = await h.js<{ x: number; y: number }>(
				`(() => { const { x, y } = document.querySelector(${JSON.stringify(kuro)}).getBoundingClientRect(); return { x, y }; })()`,
			);
			await point({ x: x - 500, y: y + 20 });
			const [left] = await looks();
			await point({ x: x + 30, y: y + 400 });
			const [, down] = await looks();
			assert.ok(left! < -0.9 && down! > 0.9, `it looks ${left} and ${down}`);
			await h.click("[data-kurowire-goal]");
			await h.write("Read");
			const [begins, below] = await looks();
			await h.write(" this project, and tell me what you would do first");
			const [goes] = await looks();
			assert.ok(begins! < -0.9 && goes! > begins! + 0.5 && below === 1, `it reads ${begins} to ${goes}`);
			await h.shot("kuro-waits");
			// As if nobody had moved for a while.
			await h.js(
				"void ((now) => { window.setTimeout = (run, ms, ...more) => now(run, ms === 25_000 ? 80 : ms, ...more); })(window.setTimeout)",
			);
			await point({ x: x - 200, y });
			await h.there(`${kuro} [data-kurowire-mood="asleep"]`);
			await point({ x: x - 100, y });
			await h.there(awake);
			await h.page.browser.reload();
		});
		it("keeps what an empty grid says in reach where the window is small", async () => {
			const size = { width: 390, height: 844, deviceScaleFactor: 1, mobile: false };
			await h.page.browser.call("Emulation.setDeviceMetricsOverride", size);
			try {
				await h.page.browser.reload();
				// The sectors leave the room to the grid there, until somebody wants to see them.
				await h.there("[data-kurowire-rail][data-folded]");
				const at = await h.at("[data-kurowire-goal]");
				await h.shot("kuro-small");
				await h.page.browser.call("Input.dispatchMouseEvent", {
					...{ type: "mouseWheel", ...at, deltaX: 0, deltaY: 3000 },
				});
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
			await calm();
			await h.gridKey("c", { shift: true });
			await tell(boss, "Have it looked at");
			await tell(cy);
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
			const open = () =>
				h.js<string>(
					`getComputedStyle(document.querySelector(${JSON.stringify(`${face("Cy", "asleep")} > svg + svg`)})).transform`,
				);
			await point(await bare());
			await h.nap(300);
			assert.equal(await open(), "none");
			await point(await h.at(head("Cy")));
			await h.nap(300);
			assert.equal(await open(), "matrix(1, 0, 0, 3.3, 0, 0)");
		});
		it("has the mark of who makes its model beside the name, near and far, and none where nobody knows", async () => {
			assert.equal(await h.count(maker(card("Ann"))), 0);
			const mark = maker(card("Cy"));
			assert.equal(await h.js(`document.querySelector(${JSON.stringify(mark)}).dataset.kurowireMaker`), "anthropic");
			assert.equal(await h.js(`document.querySelector(${JSON.stringify(mark)}).title`), "Demo, by Anthropic");
			assert.ok(await h.js(`document.querySelector(${JSON.stringify(`${mark} svg`)}).checkVisibility()`));
			for (let n = 0; n < 8; n++) {
				await h.gridKey("-");
			}
			await h.there(`${card("Cy")}[data-far] [data-kurowire-maker="anthropic"]`);
			await h.shot("kuro-far");
			await calm();
			const cy = await w.agent("Cy");
			await w.as(({ edit }, ctx) => edit.makeCell({ name: "Team", members: [cy.id], x: 1040, y: 700 }, ctx));
			await h.there('[data-kurowire-member="Cy"] [data-kurowire-maker="anthropic"]');
			await h.there('[data-kurowire-member="Cy"] [data-kurowire-mood="asleep"]');
		});
		it("stands by each name one can go to, too", async () => {
			await h.gridKey("/");
			await h.there(`${dialog("find")} [data-kurowire-mood]`);
			assert.equal(await h.count(`${dialog("find")} [data-kurowire-mood]`), 3);
			await h.key("Escape");
			await h.gone(dialog("find"));
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("an operator's crew", () => {
		const fold = `${card("Boss")} [data-kurowire-crew]`;
		const shown = (name: string) => h.js<boolean>(`document.querySelector(${JSON.stringify(card(name))}) !== null`);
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
			await calm();
		});
		after(() => d?.close());

		it("lights up whom it would fold away, and their uplinks, while its button is pointed at", async () => {
			await calm();
			const lit = `[...document.querySelectorAll("[data-kurowire-card][data-hint]")].map((each) => each.dataset.kurowireName).sort().join()`;
			const at = await h.at("[data-kurowire-crew]");
			const move = (to: { x: number; y: number }) =>
				h.page.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...to });
			await move(at);
			await h.see(`${lit} !== ""`);
			assert.ok(
				!(await h.js<string>(lit)).includes(
					await h.js<string>(
						`document.querySelector("[data-kurowire-crew]").closest("[data-kurowire-card]").dataset.kurowireName`,
					),
				),
			);
			await h.see(`document.querySelectorAll("svg g[data-hint]").length > 0`);
			await h.shot("crew-hint");
			await move(await bare());
			await h.see(`document.querySelectorAll("[data-hint]").length === 0`);
		});
		it("is counted on its card, and folds away behind it with its uplinks", async () => {
			assert.equal(await h.words(fold), "2");
			assert.equal(await h.count("[data-kurowire-link]"), 2);
			await h.click(fold);
			await h.gone(card("Ann"));
			assert.deepEqual([await shown("Bob"), await shown("Cy"), await h.words(fold)], [false, true, "+2"]);
			assert.equal(await h.count("[data-kurowire-link]"), 0);
			assert.equal((await w.agents()).length, 4, "it is only out of sight");
			await h.shot("crew-folded");
		});
		it("says while it is folded that one of it runs, and stays folded over a reload", async () => {
			const { id } = await w.agent("Ann");
			await w.asServer(async (root) =>
				(await root.get(SessionControl, { session: id })).send(
					{ text: "Go", author: { kind: "person", person: w.owner.person, name: "Ghost" }, requestId: "crew" },
					root,
				),
			);
			await h.there(`${fold}[data-tone="working"]`);
			await h.there(`${fold}[data-tone=""]`);
			await h.page.browser.reload();
			await h.there(`${fold}[aria-expanded="false"]`);
			assert.equal(await shown("Ann"), false);
		});
		it("comes back when one of it is asked for, and by its menu", async () => {
			await calm();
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
			await calm();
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
			const colour = (what: string, of: string) =>
				h.js<string>(`getComputedStyle(document.querySelector(${JSON.stringify(what)})).${of}`);
			// The conversations come in one after the other.
			await h.there(`${card("Ann")} [data-composer-field]`);
			assert.notEqual(
				await colour(`${boss} [data-composer-field]`, "backgroundColor"),
				await colour(`${card("Ann")} [data-composer-field]`, "backgroundColor"),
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
			await calm();
			const fold = `${boss} [data-kurowire-crew]`;
			await h.page.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...(await h.at(fold)) });
			await h.see(`document.querySelectorAll('${boss} [data-kurowire-stub][data-hint]').length === 2`);
			await h.click(fold);
			await h.see(`document.querySelectorAll('${boss} [data-kurowire-stub][data-folded]').length === 2`);
			const marks = await h.js<{ text: string; round: boolean }[]>(
				`[...document.querySelectorAll('${boss} [data-kurowire-stub]')].map((each) => ({ text: each.textContent, round: each.offsetWidth === each.offsetHeight }))`,
			);
			assert.deepEqual(marks.map(({ text: letter }) => letter).sort(), ["M", "S"]);
			assert.ok(marks.every(({ round }) => round));
			// A press on one goes there, and brings the crew back.
			await h.click(`${boss} [data-kurowire-stub="Snake builder"]`);
			await h.there(card("Snake builder"));
			await h.click('[data-kurowire-show-sector="Core"]');
			await h.there(`${boss} [data-kurowire-stub="Snake builder"]:not([data-folded])`);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("a cell nobody is in", () => {
		const cells = "[data-kurowire-cell]";
		before(async () => {
			d = await desk();
			({ h, w } = d);
			await crew("Ann", "Bob");
			await h.gridKey("0");
			await calm();
		});
		after(() => d?.close());

		it("is made by a right click on the bare grid, where it was pressed", async () => {
			/** Where a point of the page is, from Ann's card, on the grid. */
			const from = (x: string, y: string) =>
				h.js<number[]>(`(() => {
					const ann = document.querySelector(${JSON.stringify(card("Ann"))});
					const box = ann.getBoundingClientRect();
					const zoom = box.width / ann.offsetWidth;
					return [(${x} - box.left) / zoom, (${y} - box.top) / zoom];
				})()`);
			const at = await bare();
			const pressed = await from(`${at.x}`, `${at.y}`);
			await h.point(at, 1, {}, "right");
			await h.choose("New cell");
			await h.there(dialog("cell"));
			await h.fill(field("cell"), "Desk");
			await h.click(field("goal"));
			await h.write("Tonight's paper");
			await h.click(submit("cell"));
			await h.gone(dialog("cell"));
			await h.there(`${cells}[data-empty]`);
			assert.equal(await h.words("[data-kurowire-goal]"), "Tonight's paper");
			await h.nap(400);
			const box = `document.querySelector("${cells}").getBoundingClientRect()`;
			const stands = await from(`${box}.left`, `${box}.top`);
			assert.ok(
				Math.hypot(stands[0]! - pressed[0]!, stands[1]! - pressed[1]!) < 30,
				JSON.stringify({ stands, pressed }),
			);
			await h.shot("cell-empty");
		});
		it("moves by its head, and is put back by undo", async () => {
			const [before] = await settled(w, "cells", (all) => all.length === 1);
			const at = await h.at(`${cells} header`);
			await h.drag(at, [{ x: at.x + 80, y: at.y - 30 }]);
			await settled(w, "cells", ([one]) => one!.x > before!.x + 40);
			await h.gridKey("z", { meta: true });
			await settled(w, "cells", ([one]) => one!.x === before!.x);
		});
		it("takes an agent dropped in it, and stays when that one is taken out", async () => {
			await calm();
			const from = await h.at(head("Bob"));
			const to = await h.at(cells);
			await h.drag(from, [{ x: from.x + 20, y: from.y + 20 }, to], { hold: 80 });
			await settled(w, "agents", (all) => all.some((each) => each.name === "Bob" && each.cell !== null));
			await h.see(`document.querySelector("${cells}[data-empty]") === null`);
			await calm();
			await h.menuOn(`[data-kurowire-member="Bob"]`);
			await h.choose("Take out of its cell");
			await h.there(card("Bob"));
			await h.there(`${cells}[data-empty]`);
			assert.equal((await settled(w, "cells", () => true)).length, 1);
		});
		it("spawns one in it by its button", async () => {
			await calm();
			await h.click("[data-kurowire-spawn-in]");
			await h.there(dialog("agent"));
			// Nobody in a cell spawns: no operator is on offer.
			assert.equal(await h.count('[data-kurowire-role="Operator"], [data-kurowire-toggle="operator"]'), 0);
			await h.fill(field("name"), "Cy");
			await h.click(submit("agent"));
			await h.gone(dialog("agent"));
			await settled(w, "agents", (all) => all.some((each) => each.name === "Cy" && each.cell !== null));
			await w.as(async ({ edit }, ctx) => edit.remove({ ids: [(await w.agent("Cy")).id], archive: true }, ctx));
			await h.there(`${cells}[data-empty]`);
		});
		it("is given a note by dropping it on it, and reads it no more by its notes' menu", async () => {
			const note = await w.as(({ edit }, ctx) => edit.addNote({ name: "Style", text: "Short words." }, ctx));
			await h.there(card("Style"));
			await calm();
			await h.drag(await h.at(head("Style")), [await h.at(`${cells} header`)], { hold: 120 });
			await h.there('[data-kurowire-cell-note="Style"]');
			await settled(w, "links", (links) => links.some(({ a, b }) => [a, b].includes(note.id)));
			await h.click("[data-kurowire-cell-notes]");
			await h.choose("Style");
			await h.gone('[data-kurowire-cell-note="Style"]');
			await calm();
			await h.menuOn(`${cells} header`);
			await h.choose("Edit goal");
			await h.click('[data-kurowire-cell-pin="Style"]');
			await h.click(submit("cell"));
			await h.there('[data-kurowire-cell-note="Style"]');
			await w.as(({ edit }, ctx) => edit.remove({ ids: [note.id], archive: false }, ctx));
			await h.gone('[data-kurowire-cell-note="Style"]');
		});
		it("is made of roles, and one from the grid, with a note and who leads it", async () => {
			const note = await w.as(({ edit }, ctx) => edit.addNote({ name: "Plan", text: "One, two." }, ctx));
			await calm();
			await h.point(await bare(), 1, {}, "right");
			await h.choose("New cell");
			await h.fill(field("cell"), "Crew");
			await h.click('[data-kurowire-cell-role="Tester"]');
			await h.click('[data-kurowire-cell-role="Tester"]');
			await h.click('[data-kurowire-cell-joins="Bob"]');
			await h.click('[data-kurowire-cell-pin="Plan"]');
			await h.shot("cell-new");
			assert.equal(await h.words(submit("cell")), "Make a cell of 3");
			await h.click(submit("cell"));
			await h.gone(dialog("cell"));
			await h.there('[data-kurowire-member="Bob"]');
			// Two testers, each with a name of its own.
			const testers = (
				await settled(w, "agents", (all) => all.filter((each) => each.role === "Tester").length === 2)
			)
				.filter((each) => each.role === "Tester")
				.map(({ name }) => name);
			for (const name of testers) {
				await h.there(`[data-kurowire-member="${name}"]`);
			}
			assert.ok(new Set(testers).size === 2 && !testers.some((name) => /tester/i.test(name)));
			const crewed = (await settled(w, "cells", (all) => all.length === 2)).find((each) => each.name === "Crew")!;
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
			await w.add("Row one", ["Done."], { cell: (await settled(w, "cells", () => true))[0]!.id });
			await w.as(({ edit }, ctx) => edit.addNote({ name: "Tinted", text: "x" }, ctx));
			await h.there(card("Tinted"));
			await calm();
			await h.gridKey("0");
			await h.nap(500);
			/** The paper each kind of card is on: what it shows from afar where it does, else its own. */
			const papers = () =>
				h.js<Record<string, string>>(`Object.fromEntries(["Ann", "Bob", "Tinted"].map((name) => {
					const card = document.querySelector('[data-kurowire-name="' + name + '"]');
					const far = card.querySelector('[class*="glance_far"]');
					return [name, getComputedStyle(far ?? card).backgroundColor];
				}))`);
			const near = await papers();
			assert.equal(new Set(Object.values(near)).size, 3, "an operator, an agent and a note each have their own");
			await h.gridKey("!", { shift: true });
			for (let n = 0; n < 4; n++) {
				await h.page.browser.call("Input.dispatchMouseEvent", {
					type: "mouseWheel",
					x: 1000,
					y: 450,
					deltaX: 0,
					deltaY: 40,
					modifiers: 2,
				});
			}
			await h.there(`${cells}[data-far]`);
			await h.there(`${card("Ann")}[data-far]`);
			assert.deepEqual(await papers(), near);
			await h.shot("cell-far");
			const through = await h.js<string[]>(`(() => {
				const cell = document.querySelector("${cells}");
				const box = cell.getBoundingClientRect();
				const far = cell.querySelector('[class*="cells_far"]').getBoundingClientRect();
				const out = [...cell.querySelectorAll('[class*="cells_far"] [class*="cells_faces"] > *')].filter((each) => each.checkVisibility() && each.getBoundingClientRect().bottom > far.bottom).map(() => "a face sticks out");
				const drawn = [...cell.querySelectorAll("[data-kurowire-member]")].filter((each) => each.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true })).map((each) => each.textContent);
				return box.width > 0 ? [...out, ...drawn] : ["no cell"];
			})()`);
			assert.deepEqual(through, []);
			await w.as(async ({ edit, read }, ctx) => {
				void read;
				const [one, note] = [(await w.agent("Row one")).id, (await settled(w, "pins", () => true))[0]!.id];
				await edit.remove({ ids: [one, note], archive: true }, ctx);
			});
			await h.gone(card("Tinted"));
		});
		it("goes when it is dissolved, and comes back by undo", async () => {
			await calm();
			await h.menuOn(cells);
			await h.choose("Dissolve it");
			await settled(w, "cells", (all) => all.length === 0);
			await h.gridKey("z", { meta: true });
			await settled(w, "cells", (all) => all.length === 1);
			await h.there(`${cells}[data-empty]`);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("who may only look", () => {
		before(async () => {
			d = await desk({ looksOnly: true });
			({ h, w } = d);
			await w.add("Ann", ["Done."], { x: 0, y: 0 });
			await h.there(card("Ann"));
			await h.nap(500);
		});
		after(() => d?.close());

		it("sees the grid, and is offered nothing that would change it", async () => {
			assert.equal(await h.count("[data-kurowire-add-agent], [data-kurowire-port], [data-kurowire-menu]"), 0);
			await h.gridKey("a");
			await h.gridKey("n");
			await h.point(await bare(), 2);
			await h.point(await bare(), 1, {}, "right");
			await h.nap(300);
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
			assert.equal(await h.js(`document.querySelector(${JSON.stringify(mark)}).tagName`), "SPAN");
			await h.click(mark);
			await h.nap(200);
			assert.equal(await h.count("[data-kurowire-scope-of]"), 0);
		});
		it("collapses a card for itself alone", async () => {
			await h.click(`${card("Ann")} [data-kurowire-collapse]`);
			await h.there(`${card("Ann")}[data-collapsed]`);
			await h.gridKey("c");
			await h.gone(`${card("Ann")}[data-collapsed]`);
		});
		it("moves about, and opens an agent large", async () => {
			await h.gridKey("!", { shift: true });
			await h.nap(420);
			await h.twice(head("Ann"));
			await h.there("[data-kurowire-large]");
			await h.key("Escape");
			await h.gridKey("Escape");
			await h.gone("[data-kurowire-large]");
		});
		it("wrote no error to the page", () => noErrors(h));
	});
});
