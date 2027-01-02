// Notes on one card: who sees them by that, and what brings it all back; an operator's tools for it, used as its model
// would; and notes as files. No page.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { type EpochMs, sessionOf, type ThingId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { standingIn } from "../board/arranging.ts";
import { withLink } from "../board/changes.ts";
import { deskOf } from "../board/desk.ts";
import {
	grouped,
	groupingTo,
	notesMoved,
	regrouped,
	seenAnew,
	takenOut,
	ungrouped,
	wholeGroups,
} from "../board/groups.ts";
import { loosePins } from "../board/spots.ts";
import { groupless } from "../board/versions.ts";
import { type Board, emptyBoard, groupWith } from "../board.ts";
import { briefing } from "../briefing.ts";
import { fileName, filesOf, inFolder } from "../exporting.ts";
import type { Agent, Pin } from "../shapes.ts";
import { sure } from "../sure.ts";
import { kurowireServer, type World, world } from "./kit.ts";
import { sorted } from "./lists.ts";
import "./proof.ts";
import { STEPS, stepsIn } from "./steps.ts";

const id = (name: string) => sessionOf(name as WorkspaceId);
const agent = (name: string, operator = false): Agent => ({
	...{ id: id(name), name, role: "", brief: "", operator, sector: "core", cell: null },
	...{ x: 0, y: 5000, w: 420, h: 520, spawner: null, sponsor: null, fence: null },
});
const note = (name: string, x: number, more: Partial<Pin> = {}): Pin => ({
	...{ id: name, thing: `${name}-doc` as ThingId, kind: "pi.markdown-documents.document" as never, name },
	...{ sector: "core", scope: "grid", grows: true, x, y: 0, w: 340, h: 300 },
	...more,
});
const plain: Board = {
	...emptyBoard(0 as EpochMs),
	agents: [agent("Boss", true), agent("Ann"), agent("Bob")],
	pins: [
		note("Plan", 0),
		note("Draft", 500, { scope: "linked" }),
		note("Log", 1000),
		note("Secret", 1500, { scope: "linked" }),
	],
	links: [
		{ a: "Draft", b: id("Ann") },
		{ a: "Secret", b: id("Bob") },
	],
};
const join2 = (board: Board, notes: readonly string[], into?: string, by: "person" | "operator" = "person") =>
	wholeGroups(grouped(board, { id: "g", notes, into }, by));
const linkedTo = (board: Board, end: string) =>
	sorted(board.links.flatMap(({ a, b }) => (a === end || b === end ? [a === end ? b : a] : [])));

describe("notes on one card", () => {
	it("are seen by whom that is seen by which they are put onto, and bring their uplinks along", () => {
		const wide = join2(plain, ["Draft"], "Plan");
		const [group] = wide.groups;
		assert.deepEqual(
			[sure(group).scope, sure(group).notes, sure(group).name],
			["grid", ["Plan", "Draft"], "Plan and more"],
		);
		assert.deepEqual(linkedTo(wide, "g"), [id("Ann")]);
		assert.deepEqual(seenAnew(plain, wide, []), [{ note: "Draft", everyone: true, more: ["Bob"], fewer: [] }]);
		const signed = { ...plain, pins: [note("Plan", 0, { name: "**The** `plan`" }), note("Log", 500)] };
		assert.equal(sure(join2(signed, ["Log"], "Plan").groups[0]).name, "The plan and more");
		const narrow = join2(plain, ["Plan", "Secret"], "Draft");
		assert.equal(sure(narrow.groups[0]).scope, "linked");
		assert.deepEqual(linkedTo(narrow, "g"), sorted([id("Ann"), id("Bob")]));
		// Who was linked to one of them sees all; nobody else is left out here.
		assert.deepEqual(
			seenAnew(plain, narrow, []).map(({ note: of, more, fewer }) => [of, more, fewer]),
			[
				["Draft", ["Bob"], []],
				["Secret", ["Ann"], []],
			],
		);
		const alone = join2({ ...plain, links: [] }, ["Log"], "Draft");
		assert.deepEqual(seenAnew({ ...plain, links: [] }, alone, []), [
			{ note: "Log", everyone: false, more: [], fewer: ["Ann", "Bob"] },
		]);
		// A global one is seen by all in any case.
		assert.deepEqual(
			seenAnew(plain, alone, ["Log-doc" as ThingId]).filter(({ note: of }) => of === "Log"),
			[],
		);
	});
	it("come into a group that is there under its rule, and before the one they are dropped at", () => {
		const two = join2(plain, ["Draft"], "Plan");
		const three = wholeGroups(grouped(two, { id: "x", notes: ["Secret"], into: "g", before: "Draft" }, "person"));
		assert.deepEqual(sure(three.groups[0]).notes, ["Plan", "Secret", "Draft"]);
		assert.deepEqual(linkedTo(three, "g"), sorted([id("Ann"), id("Bob")]));
		assert.equal(three.groups.length, 1);
		const ordered = wholeGroups(grouped(three, { id: "x", notes: ["Plan"], into: "g" }, "person"));
		assert.deepEqual(sure(ordered.groups[0]).notes, ["Secret", "Draft", "Plan"]);
		assert.deepEqual(seenAnew(three, ordered, []), []);
	});
	it("have their own back once they are out, and one that is left alone is no group", () => {
		const two = join2(plain, ["Draft"], "Plan");
		const out = wholeGroups(takenOut(two, ["Draft"], { x: 3000, y: 40 }));
		assert.deepEqual([out.groups, linkedTo(out, "Draft"), linkedTo(out, "g")], [[], [id("Ann")], []]);
		const [plan, draft] = out.pins;
		assert.deepEqual([sure(draft).scope, sure(draft).x, sure(draft).y, sure(plan).x], ["linked", 3000, 40, 0]);
		assert.deepEqual(seenAnew(two, out, []), [{ note: "Draft", everyone: false, more: [], fewer: ["Bob"] }]);
		const apart = wholeGroups(ungrouped(join2(plain, ["Draft", "Log"], "Plan"), "g"));
		assert.equal(apart.groups.length, 0);
		const boxes = standingIn(apart, "core").filter(({ kind }) => kind === "note");
		assert.equal(boxes.length, 4);
		assert.ok(
			boxes.every((one, at) =>
				boxes.slice(at + 1).every((other) => Math.abs(one.x - other.x) >= 340 || Math.abs(one.y - other.y) >= 300),
			),
			"none lies over another",
		);
	});
	it("go back to what they were and forth again, whatever else was done meanwhile", () => {
		const now = join2(plain, ["Draft", "Secret"], "Plan");
		const [back, forth] = [groupingTo(now, plain), groupingTo(plain, now)];
		const later = { ...now, pins: now.pins.map((pin) => (pin.id === "Log" ? { ...pin, x: 7000 } : pin)) };
		const undone = wholeGroups(regrouped(later, back));
		assert.deepEqual([undone.groups, undone.links.length], [[], 2]);
		assert.deepEqual(
			undone.pins.map(({ id: of, x }) => [of, x]),
			[
				["Plan", 0],
				["Draft", 500],
				["Log", 7000],
				["Secret", 1500],
			],
		);
		const again = wholeGroups(regrouped(undone, forth));
		assert.deepEqual([again.groups, linkedTo(again, "g")], [now.groups, linkedTo(now, "g")]);
		// The uplink one brought into a group goes with it again.
		const joined = wholeGroups(grouped(again, { id: "x", notes: ["Log"], into: "g" }, "person"));
		const linked = withLink(plain, "Log", id("Boss"), "person");
		const before2 = join2(linked, ["Draft"], "Plan");
		const after2 = wholeGroups(grouped(before2, { id: "x", notes: ["Log"], into: "g" }, "person"));
		assert.ok(linkedTo(after2, "g").includes(id("Boss")));
		assert.ok(!linkedTo(wholeGroups(regrouped(after2, groupingTo(after2, before2))), "g").includes(id("Boss")));
		assert.equal(sure(joined.groups[0]).notes.length, 4);
	});
	it("don't bring back for an operator an uplink that a person cut", () => {
		const two = { ...join2(plain, ["Log"], "Plan"), severed: [{ a: "g", b: id("Ann") }] };
		const add = (by: "person" | "operator") => grouped(two, { id: "x", notes: ["Draft"], into: "g" }, by);
		assert.deepEqual([linkedTo(add("operator"), "g"), linkedTo(add("person"), "g")], [[], [id("Ann")]]);
	});
	it("go to another sector all together, one of them alone out of its group", () => {
		const side = { ...sure(plain.sectors[0]), id: "side", name: "Side" };
		const two = { ...join2(plain, ["Draft", "Log"], "Plan"), sectors: [...plain.sectors, side] };
		const moved = wholeGroups(notesMoved(two, ["g"], "side"));
		assert.equal(sure(moved.groups[0]).sector, "side");
		assert.deepEqual(
			moved.pins.filter(({ sector }) => sector === "side").map(({ id: of }) => of),
			["Plan", "Draft", "Log"],
		);
		const one = wholeGroups(notesMoved(two, ["Log"], "side"));
		assert.deepEqual([sure(one.groups[0]).notes, groupWith(one, "Log")], [["Plan", "Draft"], undefined]);
	});
	it("are told an agent by the group's name with theirs, and only to who sees it", () => {
		const two = join2({ ...plain, links: [{ a: "Draft", b: id("Ann") }] }, ["Secret"], "Draft");
		const told = (who: string) => briefing(sure(deskOf(two, id(who))), "grid");
		assert.match(
			told("Ann"),
			/With an uplink to you:\n- Draft and more, a group:\n {2}- Draft \(document Draft-doc\)\n {2}- Secret/u,
		);
		assert.doesNotMatch(told("Bob"), /Secret|Draft/u);
		assert.match(told("Boss"), /- Draft and more, a group, seen by Ann:/u);
	});
	it("are none on a grid from before there were groups: each note keeps its card, untinted", () => {
		const { groups: _none, ...old } = plain;
		const now = groupless({ ...old, daemons: [], pins: old.pins.map(({ tint: _tint, ...pin }) => pin) });
		assert.deepEqual([now.groups, loosePins(now).length, now.pins, now.links], [[], 4, plain.pins, plain.links]);
	});
});

describe("notes as files", () => {
	it("are called what a disk takes, no two alike, a group being a folder", () => {
		assert.deepEqual(
			["Plan: a/b?", "  .. ", "con", "Über 100 %", "x".repeat(200)].map(fileName).map((name) => name.slice(0, 81)),
			["Plan a b", "Note", "Note con", "Über 100 %", "x".repeat(80)],
		);
		const pins = [
			note("a", 0, { name: "Plan" }),
			note("b", 0, { name: "plan" }),
			note("c", 0, { name: "Log" }),
			note("d", 0, { name: "Sketch", kind: "pi.canvas.board" as never }),
		];
		const group = {
			id: "g",
			name: "Week 1/2",
			sector: "core",
			scope: "grid" as const,
			notes: ["b", "a", "d"],
			x: 0,
			y: 0,
			w: 1,
			h: 1,
		};
		const { files, left } = filesOf({ pins, groups: [group] }, ["g", "c"]);
		assert.deepEqual(
			files.map(({ folder, name }) => `${folder}/${name}`),
			["/Log.md", "Week 1 2/plan.md", "Week 1 2/Plan 2.md"],
		);
		assert.deepEqual(
			left.map(({ name }) => name),
			["Sketch"],
		);
		assert.deepEqual(
			[inFolder("/a/b/", "c"), inFolder("C:\\a", "c"), inFolder("/a", "")],
			["/a/b/c", "C:\\a\\c", "/a"],
		);
	});
});

describe("an operator with groups of notes", () => {
	let server: Awaited<ReturnType<typeof kurowireServer>>;
	let w: World;
	before(async () => {
		server = await kurowireServer();
	});
	beforeEach(async () => {
		w = await world(server.t);
	});
	afterEach(() => w?.close());
	after(() => server?.close());
	const { runs, refusal, asAgent } = stepsIn(() => w);
	const boss = () => w.add("Boss", STEPS, { operator: true });
	const add = (name: string, scope: "grid" | "linked" = "grid") =>
		w.as(({ edit }, ctx) => edit.addNote({ name, text: `# ${name}`, scope }, ctx));

	it("groups notes, changes the group, orders it and takes it apart, and is told who sees more by it", async () => {
		const by = await boss();
		await w.add("Ann", ["ok"], { x: 600, y: 0 });
		await add("Plan");
		await add("Draft", "linked");
		const { group, seen } = await runs<{ group: string; seen: object[] }>(
			by,
			`return await grid.group_notes({ notes: ["Draft"], into: "Plan", name: "Work" });`,
		);
		assert.deepEqual([group, seen], ["Work", [{ note: "Draft", everyone: true, more: ["Ann"], fewer: [] }]]);
		await runs(
			by,
			`await grid.add_note({ name: "Log", text: "x", group: "Work", tint: "blue" });
			await grid.change_note({ note: "Work", name: "Week", tint: "teal", scope: "linked" });
			await grid.change_note({ note: "Draft", tint: "red" });
			await grid.group_notes({ notes: ["Plan"], into: "Week" });
			await grid.place({ items: [{ name: "Week", at: { x: 2000, y: 400 }, width: 700, height: 500 }] });`,
		);
		const [now] = await w.settled("groups", ([one]) => one?.w === 700);
		const pins = await w.settled("pins");
		const names = sure(now).notes.map((of) => pins.find((pin) => pin.id === of)?.name);
		assert.deepEqual(
			[sure(now).name, sure(now).tint, sure(now).scope, sure(now).x, sure(now).h, names],
			["Week", "teal", "linked", 2000, 500, ["Draft", "Log", "Plan"]],
		);
		assert.deepEqual(
			pins.map(({ name, tint }) => [name, tint]),
			[
				["Plan", undefined],
				["Draft", "red"],
				["Log", "blue"],
			],
		);
		const seenNow = await runs<{ groups: object[]; notes: { name: string; group: string }[] }>(
			by,
			"return await grid.overview();",
		);
		assert.deepEqual(seenNow.groups, [
			{ name: "Week", scope: "linked", sector: "Core", tint: "teal", notes: ["Draft", "Log", "Plan"] },
		]);
		assert.deepEqual(new Set(seenNow.notes.map((each) => each.group)), new Set(["Week"]));
		const layout = await runs<{ items: { kind: string; notes: string[] }[] }>(by, "return await grid.layout();");
		assert.deepEqual(
			layout.items.filter(({ kind }) => kind !== "agent").map(({ kind, notes }) => [kind, notes]),
			[["group", ["Draft", "Log", "Plan"]]],
		);
		// Beside something it stands clear of that, and an uplink of its is told by its name.
		await runs(by, `await grid.place({ items: [{ name: "Week", at: { beside: "Ann", side: "below" } }] });`);
		const beside = await w.agent("Ann");
		await w.settled("groups", ([one]) => one?.x === beside.x && one.y > beside.y);
		await runs(by, `await grid.add_note({ name: "Alone", text: "x", scope: "linked" });`);
		await w.as(({ edit }, ctx) => edit.link({ a: by, b: sure(now).id }, ctx));
		const { uplinks } = await runs<{ uplinks: { b: object }[] }>(by, "return await grid.overview();");
		for (const end of [
			{ name: "Week", kind: "group" },
			{ name: "Alone", kind: "note" },
		]) {
			assert.ok(JSON.stringify(uplinks).includes(JSON.stringify(end)), JSON.stringify(uplinks));
		}
		await runs(by, `await grid.take_off_note({ note: "Alone" });`);
		await runs(by, `await grid.ungroup_notes({ notes: ["Log"], at: { x: 0, y: 3000 } });`);
		await w.settled("pins", (all) => all.some(({ name, y }) => name === "Log" && y === 3000));
		await runs(by, `await grid.ungroup_notes({ notes: ["Week"] });`);
		await w.settled("groups", ({ length }) => length === 0);
		assert.equal((await w.settled("pins")).length, 3);
	});
	it("is refused what a note's own rules forbid, and nobody else has any of it", async () => {
		const by = await boss();
		const ann = await w.add("Ann", ["ok"], { x: 600, y: 0 });
		const [plan, draft] = [await add("Plan"), await add("Draft")];
		await runs(by, `await grid.group_notes({ notes: ["Plan", "Draft"] });`);
		assert.match(
			await refusal(by, `await grid.change_note({ note: "Draft", scope: "linked" });`),
			/is in the group Plan and more/u,
		);
		assert.match(
			await refusal(by, `await grid.place({ items: [{ name: "Draft", at: { x: 0, y: 0 } }] });`),
			/is in the group/u,
		);
		assert.match(
			await refusal(by, `await grid.change_note({ note: "Plan and more", name: "Ann" });`),
			/an agent named Ann/u,
		);
		assert.match(
			await refusal(by, `await grid.add_note({ name: "X", group: "Nope" });`),
			/no group named Nope.*Plan and more/u,
		);
		assert.match(
			await refusal(by, `await grid.group_notes({ notes: ["Plan"], into: "Plan" });`),
			/two notes or more/u,
		);
		assert.equal((await w.settled("pins")).length, 2, "nothing was made for what was refused");
		for (const does of ["groupNotes", "takeOutNotes"] as const) {
			await assert.rejects(
				asAgent(ann, (use, ctx) => use[does]({ notes: [plan.id, draft.id] }, ctx)),
				/only an operator/u,
			);
		}
		await assert.rejects(
			asAgent(ann, (use, ctx) => use.tint({ of: [{ id: plan.id, tint: "red" }] }, ctx)),
			/only an operator/u,
		);
		// What a person takes back is theirs alone.
		assert.equal(await asAgent(by, async (use) => "regroup" in use && use.regroup !== undefined), false);
	});
	it("moves a group to another sector with all in it, and takes one off with its notes", async () => {
		const by = await boss();
		await add("Plan");
		await add("Draft");
		await w.as(({ edit }, ctx) => edit.openSector({ name: "Side", kind: "shared" }, ctx));
		await runs(
			by,
			`await grid.group_notes({ notes: ["Plan", "Draft"], name: "Work" }); await grid.change_note({ note: "Work", sector: "Side" });`,
		);
		const [group] = await w.settled("groups", ([one]) => one?.sector !== "core");
		assert.ok((await w.settled("pins")).every(({ sector }) => sector === sure(group).sector));
		await runs(by, `await grid.take_off_note({ note: "Work" });`);
		assert.deepEqual(
			[(await w.settled("pins", ({ length }) => length === 0)).length, await w.settled("groups")],
			[0, []],
		);
	});
	it("keeps a global note everybody's in a group that only those with an uplink see", async () => {
		await w.add("Ann", ["ok"], { x: 600, y: 0 });
		await add("Plan", "linked");
		const { id: law } = await add("Law");
		await w.as(({ edit }, ctx) => edit.setScope({ id: law, scope: "global" }, ctx));
		const [plan] = await w.settled("pins", (pins) => pins.some(({ scope }) => scope === "global"));
		const { seen } = await w.as(({ edit }, ctx) => edit.groupNotes({ notes: [sure(plan).id, law] }, ctx));
		assert.deepEqual(seen, [], "somebody sees one anew, or no longer");
	});
	it("has a group of a single note no more once the other was deleted", async () => {
		await add("Plan");
		const { id: draft } = await add("Draft");
		const [plan] = await w.settled("pins");
		await w.as(({ edit }, ctx) => edit.groupNotes({ notes: [sure(plan).id, draft] }, ctx));
		await w.as(({ edit }, ctx) => edit.deleteNotes({ ids: [draft], everywhere: true }, ctx));
		assert.deepEqual(await w.settled("groups", ({ length }) => length === 0), []);
	});
	it("saves a group in a protocol, and has it again where that is put on", async () => {
		const by = await boss();
		await add("Plan");
		await add("Draft", "linked");
		await runs(
			by,
			`await grid.group_notes({ notes: ["Plan", "Draft"], name: "Work" }); await grid.change_note({ note: "Work", tint: "pink" }); await grid.change_note({ note: "Draft", tint: "green" });`,
		);
		const [group] = await w.settled("groups");
		const saved = await w.as(({ edit }, ctx) =>
			edit.saveProtocol({ name: "Desk", description: "", ids: [sure(group).id] }, ctx),
		);
		await w.as(({ edit }, ctx) => edit.applyProtocol({ protocol: saved.id }, ctx));
		const [, again] = await w.settled("groups", ({ length }) => length === 2);
		const pins = await w.settled("pins");
		assert.deepEqual([sure(again).name, sure(again).tint, sure(again).notes.length], ["Work 2", "pink", 2]);
		assert.equal(pins.find(({ id: of }) => of === sure(again).notes[1])?.tint, "green");
	});
	it("writes a note out as a file in one script, past the model", async () => {
		const by = await boss();
		const { thing } = await add("Plan");
		await runs(
			by,
			`const { markdown } = await tools.pi__markdown_documents__document__read({ document: "${thing}" });
			await tools.write({ path: "Plan.md", content: markdown });`,
		);
		assert.equal(await readFile(join(w.folder, "Plan.md"), "utf8"), "# Plan");
	});
});
