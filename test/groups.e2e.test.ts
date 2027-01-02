// Notes put on one card and out of it by hand: dragged, by menus and by keys alone, each taken back in one step; tinted;
// and written out as files.
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import type { ThingId } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { textOf } from "../ops/notes.ts";
import type { Root } from "../root.ts";
import { sure } from "../sure.ts";
import { type Desk, desk, secondPerson } from "./desk.ts";
import { card, dialog, EDITOR, head, item, LARGE, NOTE, onMessage, sectorRow, submit, text } from "./elements.ts";
import { type Hands, noErrors, type Point } from "./hands.ts";
import type { GridRef, World } from "./kit.ts";

const GROUP = "[data-kurowire-group]";
const OPEN = "[data-kurowire-open-note]";
const JOINS = "[data-kurowire-joins]";
const row = (name: string) => `[data-kurowire-note-row="${name}"]`;
const press = (name: string) => `${row(name)} button`;

describe("notes on one card, by hand", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	before(async () => {
		d = await desk();
		({ h, w } = d);
	});
	after(async () => {
		noErrors(h);
		await d.close();
	});
	/** The notes afresh, each on a card of its own, side by side. */
	beforeEach(async () => {
		await h.key("Escape");
		await w.as(async ({ edit, read }, ctx) => {
			const ids = read.pins.value.map(({ id }) => id);
			if (ids.length > 0) {
				await edit.remove({ ids, archive: true }, ctx);
			}
			for (const [at, name] of ["Plan", "Draft", "Log"].entries()) {
				const scope = name === "Draft" ? "linked" : "grid";
				await edit.addNote(
					{ name, text: `# ${name}\n\nWords of ${name}.`, scope, x: at * 480, y: 0, w: 380, h: 420 },
					ctx,
				);
			}
		});
		await h.thereAre(3, NOTE);
		await h.fit();
	});
	const groups = (count: number) => w.settled("groups", ({ length }) => length === count);
	/** The names in the only group, in their order. */
	const names = async (...wanted: string[]) => {
		const pins = await w.settled("pins");
		const nameOf = (id: string) => pins.find((pin) => pin.id === id)?.name ?? "";
		const [group] = await w.settled("groups", ([one]) => one?.notes.map(nameOf).join() === wanted.join());
		return sure(group);
	};
	/** A spot in the middle of card `name`. */
	const on = async (name: string): Promise<Point> => {
		const { left, top, width, height } = await h.box(card(name));
		return { x: left + width / 2, y: top + height * 0.6 };
	};
	const grouped = async (...of: string[]) => {
		const pins = await w.settled("pins");
		const notes = of.map((name) => sure(pins.find((pin) => pin.name === name)).id);
		await w.as(({ edit }, ctx) => edit.groupNotes({ notes, name: "Work" }, ctx));
		await h.there(GROUP);
		await h.fit();
	};

	it("groups a note with the one it is held over, which it says before one lets go, and one undo brings all back", async () => {
		const at = (await w.settled("pins")).map(({ name: of, x, y }) => [of, x, y]);
		const [from, to] = [await h.at(head("Draft")), await on("Plan")];
		await h.hover(from);
		await h.grab(from);
		await h.carry(from, to);
		await h.there(JOINS);
		assert.equal(await h.words(JOINS), "Group with Plan");
		await h.drop(to);
		const { scope, name } = await names("Plan", "Draft");
		assert.deepEqual([scope, name], ["grid", "Plan and more"]);
		await h.there(onMessage("Draft grouped with Plan. Every agent on this grid now sees Draft"));
		await h.there(row("Draft"));
		await h.gone(JOINS);
		await h.gone(`${card("Draft")} header [data-kurowire-scope]`);
		await h.gridKey("z", { meta: true });
		await groups(0);
		assert.deepEqual(
			(await w.settled("pins")).map(({ name: of, x, y }) => [of, x, y]),
			at,
		);
		await h.gridKey("z", { meta: true, shift: true });
		await names("Plan", "Draft");
	});
	it("groups nothing that is only moved past a note, laid beside it, or let go after Escape", async () => {
		const draftAt = (is: (x: number) => boolean) =>
			w.settled("pins", (all) => all.some(({ name, x }) => name === "Draft" && is(x)));
		const undo = async () => {
			await h.gridKey("z", { meta: true });
			await draftAt((x) => x === 480);
			await h.fit();
		};
		const isAlone = async () => {
			await nap(300);
			assert.equal((await w.settled("groups")).length, 0);
		};
		// Across all of it and on: the ring comes, and goes again.
		const [from, over] = [await h.at(head("Draft")), await on("Plan")];
		const { left, bottom } = await h.box(card("Plan"));
		const past = { x: left + 60, y: bottom + 60 };
		await h.hover(from);
		await h.grab(from);
		await h.carry(from, over, 12);
		await h.there(JOINS);
		await h.carry(over, past, 12);
		await h.gone(JOINS);
		await h.drop(past);
		await draftAt((x) => x < 400);
		await isAlone();
		await undo();
		// Side by side, edge over edge; and a corner over a corner.
		for (const [dx, dy] of [
			[-90, 0],
			[-190, 190],
		] as const) {
			const at = await h.at(head("Draft"));
			await h.drag(at, [{ x: at.x + dx, y: at.y + dy }]);
			await draftAt((x) => x < 480);
			await isAlone();
			await undo();
		}
		const again = await h.at(head("Draft"));
		const plan = await on("Plan");
		await h.hover(again);
		await h.grab(again);
		await h.carry(again, plan);
		await h.there(JOINS);
		await h.key("Escape");
		await h.gone(JOINS);
		await h.drop(plan);
		await isAlone();
		await draftAt((x) => x === 480);
	});
	it("groups by how the cards lie, as one does it the first time: taken by the head, moved over in half a second, let go", async () => {
		// One small and one tall, beside each other.
		await w.as(async ({ edit, read }, ctx) => {
			await edit.remove({ ids: read.pins.value.map(({ id }) => id), archive: true }, ctx);
			await edit.addNote({ name: "Tall", text: "# Tall", x: 0, y: 0, w: 340, h: 700 }, ctx);
			await edit.addNote({ name: "Small", text: "# Small", x: 420, y: 100, w: 300, h: 220 }, ctx);
		});
		await h.there(card("Small"));
		await h.fit();
		const zoom = async () => Number(/scale\((?<by>[\d.]+)/u.exec(await h.view())?.groups?.by);
		for (const wanted of [1, 0.5, 0.3]) {
			await h.gridKey("0");
			await nap(400);
			while ((await zoom()) > wanted * 1.12) {
				await h.gridKey("-");
				await nap(250);
			}
			for (const [held, onto] of [
				["Small", "Tall"],
				["Tall", "Small"],
			] as const) {
				const by = await zoom();
				const [mine, other] = [await h.box(card(held)), await h.box(card(onto))];
				const from = { x: mine.left + mine.width * 0.65, y: mine.top + 18 * by };
				// Head on head, a little lower and to the side, as a hand gets it.
				const to = {
					x: from.x + other.left - mine.left + 24 * by,
					y: from.y + other.top - mine.top + 14 * by,
				};
				await h.hover(from);
				await h.grab(from);
				let at = from;
				for (let step = 1; step <= 15; step++) {
					const next = { x: from.x + ((to.x - from.x) * step) / 15, y: from.y + ((to.y - from.y) * step) / 15 };
					await h.carry(at, next, 1);
					at = next;
					await nap(33);
				}
				await h.drop(to);
				await w.settled("groups", ([one]) => one?.notes.length === 2);
				await h.there(GROUP);
				await h.gridKey("z", { meta: true });
				await groups(0);
				await h.there(card(held));
				await nap(300);
			}
		}
		await h.fit();
	});
	it("groups by the one that is held where several are, and by what it covers where the pointer is beside", async () => {
		await h.select("Draft", "Log");
		const [draft, plan] = [await h.box(card("Draft")), await h.box(card("Plan"))];
		// Taken at its right end, and laid over so far that the hand is still beside the other.
		const from = { x: draft.left + 175, y: draft.top + 12 };
		const half = draft.left - plan.left - plan.width * 0.5;
		const to = { x: from.x - half, y: from.y };
		await h.hover(from);
		await h.grab(from);
		await h.carry(from, to);
		await h.there(JOINS);
		assert.equal(await h.words(JOINS), "Group with Plan");
		await h.drop(to);
		await names("Plan", "Draft", "Log");
	});
	it("takes a note into a group at once, orders it there, and lets it out where it is dropped", async () => {
		await grouped("Plan", "Draft");
		const list = await h.at(press("Draft"));
		await h.drag(await h.at(head("Log")), [{ x: list.x, y: list.y - 6 }]);
		await names("Plan", "Log", "Draft");
		await h.there(onMessage("Log put into Work"));
		await h.there(`[data-kurowire-open-note="Log"]`);
		await h.gone(JOINS);
		// Up in the list.
		const first = await h.at(press("Plan"));
		await h.drag(await h.at(press("Draft")), [{ x: first.x, y: first.y - 8 }]);
		await names("Draft", "Plan", "Log");
		// A press after a drag is still one.
		await h.click(press("Plan"));
		await h.says(OPEN, "Words of Plan");
		const { left, bottom } = await h.box(GROUP);
		const out = { x: left + 160, y: bottom + 60 };
		const log = await h.at(press("Log"));
		await h.hover(log);
		await h.grab(log);
		await h.carry(log, out);
		await h.there("[data-kurowire-landing]");
		await h.drop(out);
		await names("Draft", "Plan");
		await h.there(`${card("Log")} header`);
		const dropped = await h.box(`${card("Log")} header`);
		assert.ok(
			Math.abs(dropped.left + 40 - out.x) < 60 && Math.abs(dropped.top + 12 - out.y) < 40,
			"where it was let go",
		);
		// The last but one out: there is no group any more.
		await h.drag(await h.at(press("Draft")), [{ x: out.x + 420, y: out.y }]);
		await groups(0);
		assert.equal((await w.settled("pins")).find(({ name }) => name === "Draft")?.scope, "linked");
		await h.gridKey("z", { meta: true });
		await names("Draft", "Plan");
	});
	it("does all of it by the keys alone: with a note, up and down, open, out and apart", async () => {
		// The menu of Draft, from its button.
		await h.focus(`${card("Draft")} [data-kurowire-menu]`);
		await h.key("Enter");
		await h.there(item("Add to a group"));
		await h.key("a");
		await h.key("Enter");
		await h.there(dialog("group-with"));
		await nap(150);
		await h.write("nobody");
		await h.says(dialog("group-with"), "None by that name in this sector");
		await h.over("pla");
		await h.key("Enter");
		await names("Plan", "Draft");
		await h.there(press("Draft"));
		await h.focus(press("Draft"));
		await h.key("ArrowUp");
		assert.equal(await h.js("document.activeElement.textContent"), "Plan");
		await h.key("Enter");
		await h.says(OPEN, "Words of Plan");
		await h.key("ArrowDown", { alt: true });
		await names("Draft", "Plan");
		await h.gridKey("G", { meta: true, shift: true });
		await groups(0);
		// Several that are selected, by the key cells have.
		await h.select("Plan", "Log");
		await h.gridKey("g", { meta: true });
		await names("Plan", "Log");
		await h.gridKey("z", { meta: true });
		await groups(0);
	});
	it("is renamed and seen as one, by its menu, and goes off the grid only once one says so, and back whole", async () => {
		await grouped("Plan", "Draft");
		await h.menuOn("[data-kurowire-group-head]");
		await h.choose("Rename");
		await h.there(dialog("rename-group"));
		await h.over("Week 1");
		await h.click(submit("rename-group"));
		await w.settled("groups", ([one]) => one?.name === "Week 1");
		await h.click(`${GROUP} [data-kurowire-scope]`);
		await h.gone(item("Global"));
		await h.choose("Linked");
		await w.settled("groups", ([one]) => one?.scope === "linked");
		await h.click(`${GROUP} [data-kurowire-group-head] strong, ${GROUP} [data-kurowire-group-head]`);
		await h.gridKey("Backspace");
		await h.there(dialog("remove"));
		await h.says(dialog("remove"), "Week 1 and its 2 notes");
		await h.agree("remove");
		await groups(0);
		assert.equal((await w.settled("pins", ({ length }) => length === 1)).length, 1);
		await h.gridKey("z", { meta: true });
		const group = await names("Plan", "Draft");
		assert.deepEqual([group.name, group.scope], ["Week 1", "linked"]);
		// A note's own menu, on its row.
		await h.menuOn(press("Draft"));
		await h.choose("Take out of the group");
		await groups(0);
		await h.gridKey("z", { meta: true });
		await names("Plan", "Draft");
		await h.menuOn("[data-kurowire-group-head]");
		await h.choose("Delete 2 notes");
		await h.says(dialog("delete-notes"), "Plan and Draft");
		await h.key("Escape");
	});
	it("shows its list alone where it is narrow, and a note over it with a way back", async () => {
		await grouped("Plan", "Draft");
		const corner = await h.at("[data-kurowire-group-corner]");
		await h.there(OPEN);
		await h.drag(corner, [{ x: corner.x - 260, y: corner.y }]);
		await w.settled("groups", ([one]) => (one?.w ?? 0) < 520);
		await h.gone(OPEN);
		await h.click(press("Draft"));
		await h.says(OPEN, "Words of Draft");
		await h.gone(row("Plan"));
		await h.click("[data-kurowire-group-back]");
		await h.there(row("Plan"));
	});
	it("has its notes in rows from afar, and its name alone from further away; pressed twice, a note opens large", async () => {
		await grouped("Plan", "Draft");
		await h.away(GROUP, "glance");
		// What is open in it stays there, though it isn't seen.
		await h.says(`${GROUP} [data-of="notes"]`, "PlanWords of Plan.DraftWords of Draft.");
		await h.twice(text(`${GROUP} [data-row] strong`, "Draft"));
		await h.says(LARGE, "Words of Draft");
		await h.key("Escape");
		await h.gone(LARGE);
		// Further out a press brings nothing near, and two do the same.
		await h.gridKey("Escape");
		for (const key of ["-", "-"]) {
			await h.gridKey(key);
			await nap(420);
		}
		await h.there(`${GROUP}[data-far="glance"] [data-row]`);
		await h.twice(text(`${GROUP} [data-row] strong`, "Draft"));
		await h.says(LARGE, "Words of Draft");
		await h.key("Escape");
		await h.gone(LARGE);
		await h.away(GROUP, "name");
		assert.equal(await h.has(`${GROUP} [data-of="notes"]`), false);
		await h.fit();
	});
	it("keeps what one writes in it while a note is put beside it", async () => {
		await grouped("Plan", "Draft");
		await h.click(press("Plan"));
		await h.click(text(`${OPEN} button`, "Edit"));
		const words = EDITOR.replace(NOTE, OPEN).replace(`'${NOTE} *'`, `'${OPEN} *'`);
		await h.there(`${words}?.querySelector("[contenteditable]")`);
		const { left, top } = await h.box(`${words}?.querySelector("[contenteditable]")`);
		await h.point({ x: left + 60, y: top + 12 });
		await h.write("First ");
		const pins = await w.settled("pins");
		await w.as(({ edit, read }, ctx) =>
			edit.groupNotes(
				{ notes: [sure(pins.find(({ name }) => name === "Log")).id], into: sure(read.groups.value[0]).id },
				ctx,
			),
		);
		await h.there(row("Log"));
		await h.write("second");
		await h.see(`${words.slice(3)}?.textContent.includes("First second")`);
		// Through with it: the next one takes the notes off, and one that is written in would stay.
		await h.gridKey("Escape");
	});
	it("tints one, several and a group by a row of dots, with a name for each, and takes it back", async () => {
		await h.select("Plan", "Log");
		await h.menuOn(head("Log"));
		const dot = '[data-kurowire-tint="teal"]';
		await h.hover(await h.at(dot));
		await h.see(
			`getComputedStyle(document.querySelector('${dot}').querySelector("span span:last-child")).visibility === "visible"`,
		);
		await h.click(dot);
		await h.gone(dot);
		const tints = async (...wanted: (string | undefined)[]) =>
			w.settled(
				"pins",
				(all) => all.map(({ tint }) => tint ?? "").join() === wanted.map((each) => each ?? "").join(),
			);
		await tints("teal", undefined, "teal");
		const paper = (name: string) =>
			h.js<string>(`getComputedStyle(document.querySelector('${card(name)}')).backgroundColor`);
		assert.notEqual(await paper("Plan"), await paper("Draft"));
		assert.equal(await paper("Plan"), await paper("Log"));
		await h.gridKey("z", { meta: true });
		await tints(undefined, undefined, undefined);
		// All that is selected is meant by the rest of that menu, too, and it says how many.
		await h.menuOn(head("Log"));
		await h.choose("Take 2 notes off the grid");
		await h.says(dialog("remove"), "2 notes");
		await h.key("Escape");
		await h.gone(dialog("remove"));
		await grouped("Plan", "Draft");
		await h.menuOn("[data-kurowire-group-head]");
		await h.click('[data-kurowire-tint="red"]');
		await w.settled("groups", ([one]) => one?.tint === "red");
		await h.there(`${GROUP}[data-tint="red"]`);
	});
	it("goes to another sector by a drag on its row, with all in it, and an undo brings it back where it stood", async () => {
		const { id } = await w.as(({ edit }, ctx) =>
			edit.openSector({ name: `Side ${Date.now()}`, kind: "shared" }, ctx),
		);
		await grouped("Plan", "Draft");
		const [was] = await groups(1);
		await h.drag(await h.at("[data-kurowire-group-head]"), [await h.at(`[data-kurowire-to-sector="${id}"]`)], {
			hold: 200,
		});
		await w.settled("groups", ([one]) => one?.sector === id);
		assert.equal((await w.settled("pins")).filter(({ sector }) => sector === id).length, 2);
		await h.gridKey("z", { meta: true });
		const [now] = await w.settled("groups", ([one]) => one?.sector === "core" && one.x === sure(was).x);
		assert.deepEqual(now, was);
		// Once it is gone with that sector, there is nothing of it to take back, and nobody says there was.
		await h.gridKey("Z", { meta: true, shift: true });
		await w.settled("groups", ([one]) => one?.sector === id);
		await w.as(({ edit }, ctx) => edit.closeSector({ id }, ctx));
		await h.gone(GROUP);
		await h.gridKey("z", { meta: true });
		await h.there(text("[data-kurowire-toast]", "Nothing to undo"));
	});
	it("writes a group out as a folder of files, and names what is there before that is replaced", async () => {
		await grouped("Plan", "Draft");
		const out = async () => {
			await h.menuOn("[data-kurowire-group-head]");
			await h.choose("Export");
			await h.there(dialog("export"));
			await h.says(dialog("export"), "Work/Plan.md and Work/Draft.md");
			await h.click(`${dialog("export")} [data-kurowire-files]`);
			await nap(300);
			assert.equal(await h.count('[role="dialog"]'), 1, "a press beside the folder opened the picker for it");
		};
		await out();
		await h.click(submit("export"));
		await h.gone(dialog("export"));
		await h.there(onMessage("2 notes exported to").replace('?.querySelector("button:not([aria-label])")', ""));
		const file = join(w.folder, "Work", "Plan.md");
		assert.equal(await readFile(file, "utf8"), "# Plan\n\nWords of Plan.");
		await writeFile(file, "Mine");
		await out();
		await h.there("[data-kurowire-replaces]");
		await h.says(dialog("export"), "Replace 2 files");
		await h.key("Escape");
		await h.gone(dialog("export"));
		assert.equal(await readFile(file, "utf8"), "Mine");
		await out();
		await h.click(submit("export"));
		await h.gone(dialog("export"));
		assert.match(await readFile(file, "utf8"), /Words of Plan/u);
	});
});

describe("notes on one card, for who only looks", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	before(async () => {
		d = await desk({ looksOnly: true });
	});
	after(() => d.close());
	it("are opened one by one, and neither moved nor changed", async () => {
		const { h, w } = d;
		await w.as(async ({ edit }, ctx) => {
			const ids: string[] = [];
			for (const name of ["Plan", "Draft"]) {
				ids.push((await edit.addNote({ name, text: `Words of ${name}.` }, ctx)).id);
			}
			await edit.groupNotes({ notes: ids }, ctx);
		});
		await h.there(GROUP);
		await h.fit();
		await h.click(press("Draft"));
		await h.says(OPEN, "Words of Draft");
		await h.gone("[data-kurowire-group-menu]");
		const from = await h.at(press("Draft"));
		await h.drag(from, [{ x: from.x, y: from.y + 400 }]);
		await nap(300);
		assert.equal((await w.settled("groups"))[0]?.notes.length, 2);
		noErrors(h);
	});
});

describe("a note one writes in, while somebody else moves it", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	before(async () => {
		d = await desk();
		({ h, w } = d);
	});
	after(async () => {
		noErrors(h);
		await d.close();
	});
	const LINES = Array.from({ length: 60 }, (_, at) => `Line ${at + 1}.`).join("\n");
	const idOf = async (name: string) => sure((await w.settled("pins")).find((pin) => pin.name === name)).id;
	/** What note `name` says, as the server has it. */
	const says = async (name: string, words: string) => {
		const { thing } = sure((await w.settled("pins")).find((pin) => pin.name === name) ?? things.get(name));
		const textNow = () => w.asServer((root) => textOf(thing, w.home, root));
		for (let tries = 0; tries < 60; tries++) {
			if ((await textNow()).includes(words)) {
				return;
			}
			await nap(100);
		}
		assert.fail(`${name} never said ${words}: ${await textNow()}`);
	};
	const things = new Map<string, { thing: ThingId }>();
	/** The notes afresh, and the caret after "Line 3" in Plan. */
	beforeEach(async () => {
		await h.key("Escape");
		await h.gridKey("Escape");
		await h.click(sectorRow("Core"));
		await w.as(async ({ edit, read }, ctx) => {
			const ids = read.pins.value.map(({ id }) => id);
			if (ids.length > 0) {
				await edit.remove({ ids, archive: true }, ctx);
			}
			for (const [at, name] of ["Plan", "Draft", "Log"].entries()) {
				const { thing } = await edit.addNote({ name, text: LINES, x: at * 480, y: 0, w: 380, h: 420 }, ctx);
				things.set(name, { thing });
			}
		});
		await h.there(`${card("Plan")} [data-markdown-documents-edit]`);
		await h.fit();
		await h.click(`${card("Plan")} [data-markdown-documents-edit]`);
		await h.there(`js:${line(3)}`);
		await h.point(
			await h.js(
				`(() => { const { right, top, height } = ${line(3)}.firstChild.parentElement.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(${line(3)}); const end = range.getBoundingClientRect(); return { x: end.right + 1, y: top + height / 2 }; })()`,
			),
		);
		await h.write(" One");
	});
	/** The line of the open editor that begins with `Line n`. */
	const line = (n: number) =>
		`[...[...document.querySelectorAll("[data-kurowire-note] [data-text-editor]")].at(-1)?.shadowRoot.querySelectorAll(".cm-line") ?? []].find((each) => each.textContent.startsWith("Line ${n}."))`;
	/** Types on, key by key as a hand does, with the letters that are the grid's own keys among them. */
	const types = async (words: string) => {
		for (const letter of words) {
			await h.key(letter);
		}
	};
	const wrote = async (words: string) => {
		await h.see(`${line(3)}?.textContent === ${JSON.stringify(words)}`);
		await says("Plan", words);
		assert.equal(await h.has("[data-kurowire-dialog]"), false, "no letter was a key of the grid");
	};

	it("goes on at the same place as it is put into a group, into another, out of it and ungrouped", async () => {
		const [plan, draft, log] = [await idOf("Plan"), await idOf("Draft"), await idOf("Log")];
		const does = (fn: (edit: GridRef["edit"], ctx: Root) => Promise<unknown>) =>
			w.as(({ edit }, ctx) => fn(edit, ctx));
		await does((edit, ctx) => edit.groupNotes({ notes: [plan], into: draft }, ctx));
		await h.there(`[data-kurowire-open-note="Plan"]`);
		await types(" nab");
		await wrote("Line 3. One nab");
		await does((edit, ctx) => edit.takeOutNotes({ notes: [plan], x: 0, y: 700 }, ctx));
		await h.gone(OPEN);
		await types(" t");
		await wrote("Line 3. One nab t");
		// Far away, the view goes along.
		await does((edit, ctx) => edit.groupNotes({ notes: [draft, log, plan], x: 9000, y: 9000 }, ctx));
		await h.there(`[data-kurowire-open-note="Plan"]`);
		await types("vh");
		await wrote("Line 3. One nab tvh");
		await h.at(`[data-kurowire-open-note="Plan"] strong`);
		const [group] = await w.settled("groups");
		await does((edit, ctx) => edit.ungroupNotes({ id: sure(group).id }, ctx));
		await h.gone(OPEN);
		await types("i!");
		await wrote("Line 3. One nab tvhi!");
		// What one wrote before is there to take back still.
		await h.key("z", { meta: true });
		await h.see(`${line(3)}?.textContent.endsWith("i!") === false`);
	});
	it("loses no letter of one who types on without a pause while it happens", async () => {
		const [plan, draft] = [await idOf("Plan"), await idOf("Draft")];
		const typing = types(" abcdefghijklmnopqrstuvwxyz abcdefghijklmnopqrstuvwxyz");
		for (let turn = 0; turn < 4; turn++) {
			await w.as(({ edit }, ctx) =>
				turn % 2 === 0
					? edit.groupNotes({ notes: [plan], into: draft }, ctx)
					: edit.takeOutNotes({ notes: [plan] }, ctx),
			);
			await nap(350);
		}
		await typing;
		await wrote("Line 3. One abcdefghijklmnopqrstuvwxyz abcdefghijklmnopqrstuvwxyz");
	});
	it("goes along to another sector, and says so", async () => {
		const { id } = await w.as(({ edit }, ctx) => edit.openSector({ name: "Side", kind: "shared" }, ctx));
		const plan = await idOf("Plan");
		await w.as(({ edit }, ctx) => edit.moveNotes({ ids: [plan], sector: id }, ctx));
		await h.there(
			onMessage("Somebody moved Plan to Side").replace('?.querySelector("button:not([aria-label])")', ""),
		);
		await types(" na");
		await wrote("Line 3. One na");
		await h.at(head("Plan"));
	});
	it("stays until one is through when it is taken off the grid, with a word on where its text is", async () => {
		const plan = await idOf("Plan");
		await w.as(({ edit }, ctx) => edit.remove({ ids: [plan], archive: true }, ctx));
		await w.settled("pins", (all) => all.length === 2);
		await types(" na");
		await h.see(`${line(3)}?.textContent === "Line 3. One na"`);
		await says("Plan", "Line 3. One na");
		await h.there(text("[data-kurowire-toast]", "Somebody took Plan off the grid. Its text stays in the project"));
		await h.there(`${card("Plan")} [data-kurowire-off]`);
		await h.point(await h.bare());
		await h.gone(card("Plan"));
		assert.equal(await h.has("[data-kurowire-dialog]"), false);
	});
	it("hands no letter to the grid when it is deleted under one's hands, and says that", async () => {
		const plan = await idOf("Plan");
		const typing = types(" nabnabnabnabnabnabnab");
		await w.as(({ edit }, ctx) => edit.deleteNotes({ ids: [plan], everywhere: true }, ctx));
		await typing;
		await h.there(text("[data-kurowire-toast]", "Somebody deleted Plan"));
		assert.equal(await h.has("[data-kurowire-dialog]"), false, "no letter was a key of the grid");
		// After a pause the keys are the grid's again.
		await nap(1700);
		await h.gridKey("n");
		await h.there(dialog("note"));
		await h.key("Escape");
	});
	it("goes on while another person drags the note on their own page", async () => {
		const mo = await secondPerson(d);
		try {
			await mo.h.there(card("Draft"));
			await mo.h.fit();
			const [from, box] = [await mo.h.at(head("Plan")), await mo.h.box(card("Draft"))];
			const onto = { x: box.left + box.width / 2, y: box.top + box.height * 0.6 };
			await mo.h.hover(from);
			await mo.h.grab(from);
			await mo.h.carry(from, onto);
			await mo.h.there(JOINS);
			const typing = types(" banana");
			await mo.h.drop(onto);
			await typing;
			await h.there(`[data-kurowire-open-note="Plan"]`);
			await wrote("Line 3. One banana");
			await mo.h.see(`document.querySelector('[data-kurowire-group]') !== null`);
		} finally {
			await mo.close();
		}
	});
});
