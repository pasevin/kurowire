// What an operator does with the grid while a person looks at it: what it arranged is theirs to take back, and what it shows
// them never takes them from what they do. Runs with the browser tests: PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import { type SessionId, SIGN_IN_STORAGE } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP, Browser } from "@earendil-works/pi-roam/v1/testing";
import type { Show } from "../shapes.ts";
import { addressOf, type Desk, desk } from "./desk.ts";
import { CELL, card, composer, dialog, head, item, LARGE, STAGE, sectorRow, text } from "./elements.ts";
import { Hands, noErrors } from "./hands.ts";
import type { World } from "./kit.ts";
import { named } from "./lists.ts";
import { STEPS, stepsIn } from "./steps.ts";

const TOAST = "[data-kurowire-toast]";
/** Where the card of `name` stands on the stage. */
const stand = (name: string) => `[data-kurowire-stand]:has(> ${card(name)})`;
interface Shown {
	readonly person: string;
	readonly moved: boolean;
	readonly why: string;
}

describe("an operator beside a person", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	let boss: SessionId;
	const steps = stepsIn(() => w);
	const runs = <T>(body: string) => steps.runs<T>(boss, body);
	/** Has the operator show the cards `names`, or what `more` says; whom it reached, and how. */
	const show = async (names: readonly string[], more: Partial<Show> = {}) => {
		const ids = await Promise.all(names.map(async (name) => (await w.agent(name)).id));
		const looks = await steps.asAgent(boss, (use, ctx) => use.look({ show: { ids, ...more } }, ctx));
		return looks.map(({ moved, why }) => [moved, why.replace(" It was offered to them.", "")]);
	};
	const MOVED = [[true, ""]];
	const ELSEWHERE = [[false, "They are looking at something else."]];
	const OPEN = [[false, "They have something open or selected."]];
	/** Where the cards `names` stand. */
	const spots = async (...names: string[]) => {
		const all = await w.agents();
		return names.map((name) => [named(all, name).x, named(all, name).y]);
	};
	const at = (...wanted: number[][]) =>
		w.settled("agents", (all) =>
			["Ann", "Bob"].every(
				(name, n) => named(all, name).x === wanted[n]?.[0] && named(all, name).y === wanted[n]?.[1],
			),
		);
	/** Waits until the grid says `words`. */
	const says = (words: string) => h.there(text(TOAST, words));
	/** The person's hands rest on the operator's card: they wait for it. */
	const wait = async () => {
		await h.click(head("Boss"));
		await nap(1300);
	};
	/** They look at all of Core, with nothing open and nothing said of a view. */
	const home = async () => {
		await h.key("Escape");
		if (!(await h.has(`${sectorRow("Core")}[aria-current="true"]`))) {
			await h.click(sectorRow("Core"));
		}
		await h.there(card("Ann"));
		await h.fit();
	};
	const inSector = (name: string) => h.there(`${sectorRow(name)}[aria-current="true"]`);
	/** Whose field the caret is in. */
	const caret = () =>
		h.js<string>(
			`document.activeElement.isContentEditable ? document.activeElement.closest("[data-kurowire-card]")?.dataset.kurowireName ?? "" : ""`,
		);
	/** Empties the field one writes in. */
	const empty = async () => {
		await h.js(`document.execCommand("selectAll")`);
		await h.key("Backspace");
	};
	const button = (words: string) => text(`${TOAST} button`, words);
	/** Has Ann in the operator's crew, which is folded away behind its card, or not any more. */
	const fold = async (folded: boolean) => {
		const { id } = await w.agent("Ann");
		await w.as(({ edit }, ctx) => (folded ? edit.link : edit.unlink)({ a: boss, b: id }, ctx));
	};

	before(async () => {
		d = await desk({ dark: process.env.KUROWIRE_DARK === "1" });
		({ h, w } = d);
		boss = await w.add("Boss", STEPS, { role: "Operator", operator: true, x: 0, y: 0 });
		await w.add("Ann", ["ok"], { x: 520, y: 0 });
		await w.add("Bob", ["ok"], { x: 1040, y: 0 });
		const { id } = await w.as(({ edit }, ctx) => edit.openSector({ name: "Side", kind: "shared" }, ctx));
		await w.as(async ({ edit }, ctx) => {
			await edit.addAgent({ name: "Cy", sector: id, x: 4000, y: 4000 }, ctx);
			const { id: dee } = await edit.addAgent({ name: "Dee", sector: id }, ctx);
			await edit.makeCell({ name: "Web", members: [dee], x: 4600, y: 4000 }, ctx);
		});
		await h.thereAre(3, "[data-kurowire-card]");
		if (process.env.KUROWIRE_NEON === "1") {
			await h.gridKey("N", { shift: true });
		}
		await h.fit();
	});
	after(() => d?.close());

	it("says that it arranged something, which one takes back and does again as one's own", async () => {
		const was = await spots("Ann", "Bob");
		await runs(
			`await grid.place({ items: [{ name: "Ann", at: { beside: "Boss", side: "below" } }] }); await grid.place({ items: [{ name: "Bob", at: { beside: "Ann" } }] });`,
		);
		await says("Boss arranged");
		await h.shot("operator-arranged");
		const put = await spots("Ann", "Bob");
		assert.deepEqual(put, [
			[0, 580],
			[520, 580],
		]);
		// Both at one go: one step.
		await h.gridKey("z", { meta: true });
		await at(...was);
		await says("Undone: Boss's arrangement");
		await h.gridKey("z", { meta: true, shift: true });
		await at(...put);
		await h.gridKey("z", { meta: true });
		await at(...was);
		// It goes on at once with another card: that is another step, said and taken back by itself.
		await runs(`await grid.place({ items: [{ name: "Ann", at: { x: 520, y: 900 } }] });`);
		await h.see(`document.querySelector(${JSON.stringify(stand("Ann"))}).style.translate.endsWith(" 900px")`);
		await h.gridKey("z", { meta: true });
		await at(...was);
		await h.gone(text(TOAST, "Boss arranged"));
		await runs(`await grid.place({ items: [{ name: "Bob", at: { x: 1040, y: 900 } }] });`);
		await says("Boss arranged");
		await h.gridKey("z", { meta: true });
		await at(...was);
		// Its own message takes back what it did, though one moved something else since.
		await runs(`await grid.place({ items: [{ name: "Ann", at: { x: 520, y: 900 } }] });`);
		await says("Boss arranged");
		await h.click(head("Bob"));
		await h.gridKey("ArrowRight");
		await at([520, 900], [1060, 0]);
		await h.click(button("Undo"));
		await at([520, 0], [1060, 0]);
		await h.gridKey("z", { meta: true });
		await at(...was);
		// One of which nothing stands any more is passed over.
		await runs(`await grid.place({ items: [{ name: "Bob", at: { x: 1040, y: 1800 } }] });`);
		await says("Boss arranged");
		const { id } = await w.agent("Bob");
		await w.as(({ edit }, ctx) => edit.place({ boxes: [{ id, x: 1040, y: 0 }] }, ctx));
		await h.see(`document.querySelector(${JSON.stringify(stand("Bob"))}).style.translate === "1040px"`);
		await nap(200);
		await h.gridKey("z", { meta: true });
		await says("Nothing to undo");
	});
	it("says so of what it arranged while nobody looked, once somebody does", async () => {
		const was = await spots("Ann", "Bob");
		await h.page.open("/");
		await h.gone(STAGE);
		await runs(`await grid.line_up({ names: ["Ann", "Bob"], as: "column", x: 3000, y: 200 });`);
		await h.page.open(addressOf(w));
		await says("Boss arranged cards in Core");
		await h.click(text(`${TOAST} button`, "Undo"));
		await at(...was);
		await h.page.open(addressOf(w));
		await h.there(card("Ann"));
		await nap(500);
		assert.equal(await h.has(text(TOAST, "Boss arranged")), false, "it says so again");
	});
	it("knows what one sees, and shows something else in another sector, and one goes back", async () => {
		await home();
		await wait();
		const was = await h.view();
		const [seen] =
			await runs<{ person: string; sector: string; zoom: number; width: number; sees: string[] }[]>(
				"return grid.views();",
			);
		assert.deepEqual([seen?.sector, seen?.sees], ["Core", ["Boss", "Ann", "Bob"]]);
		assert.ok(seen !== undefined && seen.person !== "" && Number.isInteger(seen.width));
		assert.ok(Math.abs(Number(/scale\((?<zoom>[^)]+)/u.exec(was)?.groups?.zoom) - seen.zoom) < 0.01);
		await wait();
		const shown = await runs<Shown[]>(`return grid.show({ names: ["Cy"] });`);
		assert.deepEqual(
			shown.map(({ moved, why }) => [moved, why]),
			MOVED,
		);
		await inSector("Side");
		await says("Boss moved your view to Cy");
		await nap(400);
		const [cy, stage] = [await h.box(card("Cy")), await h.box(STAGE)];
		assert.ok(cy.left > stage.left && cy.right < stage.right && cy.top > stage.top && cy.bottom < stage.bottom);
		await h.shot("operator-moved");
		// Moved on before one touched anything, one still goes back to where one was.
		assert.deepEqual(await show([], { sector: "core", spot: { x: 0, y: 0 }, zoom: 1.5 }), MOVED);
		await h.there(card("Boss"));
		await h.see(`document.querySelector("[data-kurowire-zoom]").dataset.kurowireZoom === "150"`);
		assert.equal(await h.count(TOAST), 1, "each says it anew");
		await h.click(button("Back"));
		await nap(600);
		assert.equal(await h.view(), was);
	});
	it("shows a whole sector, and one of a cell where that is", async () => {
		await home();
		await wait();
		const { sector } = await w.agent("Cy");
		assert.deepEqual(await show([], { sector }), MOVED);
		await says("Boss moved your view to Side");
		assert.deepEqual(await show(["Dee"], { zoom: 1 }), MOVED);
		await says("Boss moved your view to Web");
		await nap(400);
		const [web, stage] = [await h.box(CELL), await h.box(STAGE)];
		assert.ok(Math.abs((web.left + web.right - stage.left - stage.right) / 2) < 5, "it isn't in the middle");
		await h.gridKey("B", { shift: true });
		await inSector("Core");
	});
	it("only offers it to somebody who writes, whose words and caret stay", async () => {
		await home();
		await h.click(composer("Bob"));
		await h.write("Half a th");
		const was = await h.view();
		// So near that who one writes to is out of view there.
		assert.deepEqual(await show(["Ann"], { zoom: 2 }), [[false, "They are writing."]]);
		assert.equal(await h.view(), was);
		await says("Boss wants to show you Ann");
		await h.shot("operator-offers");
		await h.write("ought");
		await h.click(button("Show"));
		await h.see(`document.querySelector("[data-kurowire-zoom]").dataset.kurowireZoom === "200"`);
		assert.equal(await caret(), "Bob", "the press on it took the caret");
		await nap(400);
		// What one writes next is still of that thought, and one is back where it stands.
		await h.write(" more");
		await nap(700);
		assert.match(await h.words(composer("Bob")), /Half a thought more/u);
		assert.equal(await h.view(), was);
		await empty();
	});
	it("only offers it to somebody who looks at anything else, or has something open", async () => {
		await home();
		await h.page.open(addressOf(w));
		await h.there(card("Ann"));
		await nap(300);
		assert.deepEqual(await show(["Cy"]), ELSEWHERE, "the page was only just opened");
		await h.click(head("Bob"));
		await nap(1300);
		assert.deepEqual(await show(["Cy"]), ELSEWHERE);
		await wait();
		await h.hover(await h.at(card("Bob")));
		await h.hover({ x: (await h.at(card("Bob"))).x + 20, y: (await h.at(card("Bob"))).y });
		assert.deepEqual(await show(["Cy"]), ELSEWHERE, "one pointed at another card");
		await wait();
		await h.menuOn(head("Boss"));
		await h.there(item("Edit"));
		await nap(1300);
		assert.deepEqual(await show(["Cy"]), OPEN);
		await h.key("Escape");
		await h.gone(item("Edit"));
		await h.gridKey("n");
		await h.there(dialog("note"));
		assert.deepEqual(await show(["Cy"]), OPEN);
		await h.key("Escape");
		await h.gone(dialog("note"));
		await h.key("k", { meta: true });
		await h.there("[data-command-menu]");
		assert.deepEqual(await show(["Cy"]), OPEN);
		await h.key("Escape");
		await h.gone("[data-command-menu]");
		// The operator's own card, large.
		await h.twice(head("Boss"));
		await h.there(LARGE);
		await nap(1300);
		assert.deepEqual(await show(["Cy"]), OPEN);
		await h.gridKey("Escape");
		await h.gone(LARGE);
		// The words of the operator's own card, being read.
		await wait();
		const words = await h.box(text(`${card("Boss")} p`, "Step"));
		await h.drag({ x: words.left + 1, y: words.top + 6 }, [{ x: words.right - 2, y: words.top + 6 }]);
		await nap(1300);
		assert.deepEqual(await show(["Cy"]), OPEN);
		await inSector("Core");
	});
	it("only offers it to somebody who drags its card", async () => {
		await home();
		const from = await h.at(head("Boss"));
		await h.hover(from);
		await h.grab(from);
		await h.carry(from, { x: from.x + 60, y: from.y + 60 });
		await nap(1300);
		assert.deepEqual(await show(["Cy"]), [[false, "They are moving something."]]);
		await h.drop({ x: from.x + 60, y: from.y + 60 });
		await inSector("Core");
		await h.gridKey("z", { meta: true });
	});
	it("moves the view of who wrote to it, whose next words go to it as well, and take one back there", async () => {
		await home();
		await h.click(composer("Boss"));
		await nap(1300);
		const [was, agents] = [await h.view(), (await w.agents()).length];
		assert.deepEqual(await show(["Cy"]), MOVED);
		await inSector("Side");
		await nap(500);
		assert.equal(await caret(), "Boss");
		for (const key of "and note") {
			await h.key(key);
		}
		await inSector("Core");
		await nap(600);
		assert.equal(await h.view(), was);
		assert.match(await h.words(composer("Boss")), /and note/u);
		assert.equal(await h.count("[data-kurowire-dialog]"), 0);
		await empty();
		await nap(1300);
		assert.deepEqual(await show(["Cy"]), MOVED);
		await inSector("Side");
		await nap(500);
		// All of a field is all of that field, wherever one looks.
		await h.key("a", { meta: true });
		await h.key("Backspace");
		await nap(500);
		assert.equal((await w.agents()).length, agents, "it took an agent off");
		assert.equal(await caret(), "Boss");
		// The same in one sector, from so far away that the card isn't drawn as it is read.
		await home();
		await h.click(composer("Boss"));
		await nap(1300);
		assert.deepEqual(await show([], { spot: { x: 9000, y: 9000 }, zoom: 0.2 }), MOVED);
		await nap(700);
		assert.equal(await caret(), "Boss");
		await h.write("hello");
		await nap(700);
		assert.match(await h.words(composer("Boss")), /hello/u);
		assert.equal(await h.view(), was);
		await empty();
	});
	it("closes the card one had open large for what one presses Show for, and one writes on in the card itself", async () => {
		await home();
		await h.twice(head("Bob"));
		await h.there(LARGE);
		const field = `${LARGE} [data-composer-field] [contenteditable]`;
		await h.click(field);
		await h.write("In large");
		assert.equal((await show(["Cy"]))[0]?.[0], false);
		await h.click(button("Show"));
		await h.gone(LARGE);
		await inSector("Side");
		await h.see(`document.activeElement.closest("[data-kurowire-card]")?.dataset.kurowireName === "Bob"`);
		await h.write(" and on");
		await inSector("Core");
		await h.says(composer("Bob"), " and on");
		await empty();
	});
	it("brings one back as it was: its crew folded, not from a sector one went to oneself, nor to one that is closed", async () => {
		await home();
		await fold(true);
		await h.click(`${card("Boss")} [data-kurowire-crew]`);
		await h.gone(card("Ann"));
		await wait();
		assert.deepEqual(await show(["Ann"]), MOVED);
		await h.there(card("Ann"));
		await h.click(button("Back"));
		await h.gone(card("Ann"));
		await h.click(`${card("Boss")} [data-kurowire-crew]`);
		await h.there(card("Ann"));
		await fold(false);

		await wait();
		assert.deepEqual(await show(["Cy"]), MOVED);
		await inSector("Side");
		await h.click(sectorRow("Core"));
		await h.there(card("Ann"));
		await h.click(sectorRow("Side"));
		await h.there(card("Cy"));
		await h.gridKey("B", { shift: true });
		await nap(500);
		await inSector("Side");

		const { id } = await w.as(({ edit }, ctx) => edit.openSector({ name: "Gone", kind: "shared" }, ctx));
		await w.as(({ edit }, ctx) => edit.updateAgent({ id: boss, name: "Boss" }, ctx));
		await h.click(sectorRow("Gone"));
		await inSector("Gone");
		assert.equal((await show(["Cy"]))[0]?.[0], false);
		await h.click(button("Show"));
		await h.there(card("Cy"));
		await w.as(({ edit }, ctx) => edit.closeSector({ id }, ctx));
		await h.gone(sectorRow("Gone"));
		await h.click(button("Back"));
		await says("The sector you came from is closed now");
		await inSector("Side");
	});
	it("reaches each page that has the grid open, and moves only the one where it is waited for", async () => {
		await home();
		const other = await Browser.start();
		try {
			await other.size({ width: 1200, height: 800, phone: false });
			await other.open(`${h.page.origin}/_pi-roam/signed-in`);
			const key = JSON.stringify(SIGN_IN_STORAGE);
			const token = await h.js<string>(`localStorage.getItem(${key})`);
			await other.evaluate(`localStorage.setItem(${key}, ${JSON.stringify(token)})`);
			await other.open(`${h.page.origin}${addressOf(w)}`);
			const second = new Hands({ ...h.page, browser: other });
			await second.there(card("Ann"));
			const was = await second.view();
			await wait();
			const looks = await steps.asAgent(boss, (use, ctx) => use.look({}, ctx));
			assert.deepEqual(
				looks.map(({ view }) => view.w > 0).concat(looks[0]?.view.w !== looks[1]?.view.w),
				[true, true, true],
				"it isn't told of both",
			);
			const shown = await show(["Cy"]);
			assert.deepEqual(shown.map(([moved]) => moved).toSorted(), [false, true]);
			await inSector("Side");
			await second.there(text(TOAST, "Boss wants to show you Cy"));
			assert.equal(await second.view(), was);
			// What it arranged is said on both, and taken back once: there is nothing left of it on the other.
			await runs(`await grid.place({ items: [{ name: "Bob", at: { x: 1040, y: 900 } }] });`);
			await second.there(text(TOAST, "Boss arranged"));
			await second.gridKey("z", { meta: true });
			await w.settled("agents", (all) => named(all, "Bob").y === 0);
			await nap(300);
			await h.gridKey("z", { meta: true });
			await nap(500);
			assert.equal((await w.agent("Bob")).y, 0);
			assert.deepEqual(other.errors, []);
		} finally {
			await other.close();
		}
	});
	it("wrote no error to the page", () => noErrors(h));
});
