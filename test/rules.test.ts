// The grid's rules: who reaches whom, when a task is answered, names, daemons.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type EpochMs, type KindName, sessionOf, type ThingId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { agentOf, type Board, checkRoom, emptyBoard, joined, notesOf, reached, voiceOf } from "../board.ts";
import { askedOf, asOne, briefing } from "../briefing.ts";
import { planOf } from "../crew.ts";
import { newId } from "../deliver.ts";
import { overlapping } from "../geometry.ts";
import { OPENS_SECTORS, PROTOCOLS, roleNamed } from "../library.ts";
import { modelNamed } from "../models.ts";
import { sure } from "../sure.ts";
import { sorted } from "./lists.ts";
import "./proof.ts";
import type { Said } from "../board/answers.ts";
import { answerTo, markOf, waitsOn } from "../board/answers.ts";
import type { NewCell } from "../board/changes.ts";
import {
	checkInCell,
	movedTo,
	settled,
	withCell,
	withLink,
	without,
	withoutCells,
	withoutLink,
} from "../board/changes.ts";
import { awayIn, crewOf, crewsOf } from "../board/crews.ts";
import { nextTime, ruleWords } from "../board/daemons.ts";
import { deskOf, pinsOf } from "../board/desk.ts";
import { branchName, checkName, freeName } from "../board/names.ts";
import { boxesOn, cellBox, cellSize, crewSpot, freeSpot } from "../board/spots.ts";
import { grown, guarded, locked, scoped } from "../board/versions.ts";
import { type Agent, CORE, type Pin } from "../shapes.ts";

const id = (name: string) => sessionOf(name as WorkspaceId);
const agent = (name: string, more: Partial<Agent> = {}): Agent => ({
	id: id(name),
	name,
	role: "",
	brief: `${name}'s brief`,
	operator: false,
	sector: CORE,
	cell: null,
	x: 0,
	y: 0,
	w: 420,
	h: 520,
	spawner: null,
	sponsor: null,
	fence: null,
	...more,
});
const note: Pin = {
	id: "p1",
	thing: "t1" as ThingId,
	kind: "k" as never,
	name: "Spec",
	sector: CORE,
	scope: "linked",
	x: 0,
	y: 0,
	w: 300,
	h: 300,
};
const empty = emptyBoard(0 as EpochMs);
const board = (...agents: Agent[]): Board => ({ ...empty, agents, pins: [note] });
const linked = (on: Board, a: string, b: string) => withLink(on, a, b, "person");

describe("reach", () => {
	const three = board(agent("Ann"), agent("Bob"), agent("Cy"));
	it("goes over a link, both ways, and no further", () => {
		const on = linked(three, id("Ann"), id("Bob"));
		assert.equal(reached(on, id("Ann"), id("Bob")).target.name, "Bob");
		assert.equal(reached(on, id("Bob"), id("Ann")).target.name, "Ann");
		assert.throws(() => reached(on, id("Ann"), id("Cy")), /no uplink joins you to Cy\. You reach: Bob/u);
	});
	it("goes across sectors", () => {
		const on = linked(board(agent("Ann"), agent("Bob", { sector: "t2" })), id("Ann"), id("Bob"));
		assert.equal(reached(on, id("Ann"), id("Bob")).target.name, "Bob");
	});
	it("joins a cell's members, and a link to the cell reaches each", () => {
		const on = {
			...board(agent("Ann", { cell: "cell" }), agent("Bob", { cell: "cell" }), agent("Cy")),
			cells: [{ id: "cell", name: "Web", hue: "blue" as const, sector: CORE, x: 0, y: 0, goal: "", spawner: null }],
		};
		assert.ok(joined(on, id("Ann"), id("Bob")));
		assert.ok(!joined(on, id("Ann"), id("Cy")));
		const withCy = linked(on, id("Cy"), "cell");
		assert.ok(joined(withCy, id("Cy"), id("Ann")) && joined(withCy, id("Bob"), id("Cy")));
	});
	it("is everyone for an operator, but for whom a person took off, whom it can't put back", () => {
		const on = linked(board(agent("Ann", { operator: true }), agent("Bob"), agent("Cy")), id("Ann"), id("Bob"));
		assert.deepEqual(
			sure(deskOf(on, id("Ann"))).peers.map((peer) => peer.name),
			["Bob", "Cy"],
		);
		const cut = withoutLink(on, id("Bob"), id("Ann"), "person");
		assert.throws(() => reached(cut, id("Ann"), id("Bob")), /no uplink/u);
		assert.throws(() => withLink(cut, id("Ann"), id("Bob"), "operator"), /only a person/u);
		assert.equal(reached(linked(cut, id("Ann"), id("Bob")), id("Ann"), id("Bob")).target.name, "Bob");
	});
	it("stops while the grid is frozen", () => {
		const on = linked(three, id("Ann"), id("Bob"));
		assert.throws(
			() => reached({ ...on, settings: { ...on.settings, frozen: true } }, id("Ann"), id("Bob")),
			/froze this grid/u,
		);
	});
	it("goes with what is taken off the grid", () => {
		const gone = without(linked(linked(three, id("Ann"), id("Bob")), "p1", id("Bob")), [id("Bob")]);
		assert.deepEqual(gone.links, []);
		assert.equal(gone.agents.length, 2);
	});
});

describe("a task's answer", () => {
	const ask = (of: string): Said => ({ kind: "input", from: "operator", text: `${markOf(of)} do it`, at: 1 });
	const input = (from: string | null, text = "x"): Said => ({ kind: "input", from, text, at: 2 });
	const answer = (text: string): Said => ({ kind: "answer", text });
	const none = new Set<string>();
	it("is the first final answer after its input", () => {
		assert.deepEqual(answerTo([answer("old"), ask("h1"), answer("done"), input(null), answer("else")], "h1", none), {
			words: "done",
			heard: null,
		});
	});
	it("isn't the answer to a message from the same agent before it", () => {
		const said = [input("operator", "fyi"), answer("ok"), ask("h1"), answer("done")];
		assert.equal(answerTo(said, "h1", none)?.words, "done");
	});
	it("is the one given once its helpers reported, when it had some", () => {
		const said = [ask("h1"), answer("asked Bob"), input("bob"), answer("all done"), input(null), answer("other")];
		assert.deepEqual(answerTo(said, "h1", new Set(["bob"])), { words: "all done", heard: null });
	});
	it("is of before while it has yet to say something to what a helper brought it", () => {
		const said = [ask("h1"), answer("asked Bob"), input("bob")];
		assert.deepEqual(answerTo(said, "h1", new Set(["bob"])), { words: "asked Bob", heard: 2 });
		// Somebody else's words aren't about this task: its answer stands.
		assert.deepEqual(answerTo(said, "h1", none), { words: "asked Bob", heard: null });
	});
	it("finds a free spot for a card that has a place of its own already, and never looks for good", () => {
		const there = { ...emptyBoard(0 as EpochMs), agents: [agent("Ann"), agent("Bob", { x: 520 })] };
		const moving = agent("Cy", { sector: "side" });
		const spot = freeSpot(there, CORE, moving);
		assert.ok(!there.agents.some((each) => overlapping(each, { ...moving, ...spot })), JSON.stringify(spot));
	});

	it("isn't there yet, or was never asked", () => {
		assert.equal(answerTo([ask("h1")], "h1", none), null);
		assert.equal(answerTo([answer("x")], "h1", none), undefined);
	});
});

describe("an id", () => {
	it("is one of its own, however many are asked for in a moment", () => {
		const chance = Math.random;
		Math.random = () => 0.5;
		try {
			assert.equal(new Set(Array.from({ length: 5000 }, () => newId())).size, 5000);
		} finally {
			Math.random = chance;
		}
	});
});

describe("a note", () => {
	const doc = "pi.markdown-documents.document" as KindName;
	const pin = (name: string, more: Partial<Pin> = {}): Pin => ({
		...note,
		id: name,
		thing: `${name}-doc` as ThingId,
		kind: doc,
		name,
		...more,
	});
	const web = { id: "web", name: "Web", hue: "blue" as const, sector: CORE, x: 0, y: 0, goal: "", spawner: null };
	const crew = [
		agent("Boss", { operator: true }),
		agent("Ann"),
		agent("Bob", { cell: "web" }),
		agent("Cy", { sector: "side" }),
	];
	const on = linked(
		linked(
			{ ...empty, agents: crew, cells: [web], pins: [pin("Spec"), pin("Plan", { scope: "grid" }), pin("Draft")] },
			"Spec",
			id("Ann"),
		),
		"Draft",
		"web",
	);
	const known = Object.fromEntries(
		["Spec", "Plan", "Draft", "Style"].map((name) => [`${name}-doc`, { kind: doc, name }]),
	);
	const told = (who: string, globals: readonly string[] = [], as = known, of: Board = on) =>
		sure(deskOf(of, id(who), globals as ThingId[], as)).notes.map(({ name, scope }) => `${name}: ${scope}`);

	it("is seen by those an uplink joins to it or to their cell, or by all on the grid, wherever they work", () => {
		assert.deepEqual(told("Ann"), ["Spec: linked", "Plan: grid"]);
		assert.deepEqual(told("Bob"), ["Plan: grid", "Draft: linked"]);
		assert.deepEqual(told("Cy"), ["Plan: grid"]);
		assert.equal(deskOf(on, "nobody"), null);
	});
	it("is seen by an operator in any case, with who else sees it", () => {
		assert.deepEqual(told("Boss"), ["Spec: linked", "Plan: grid", "Draft: linked"]);
		assert.deepEqual(
			sure(deskOf(on, id("Boss"))).notes.map(({ knownTo }) => knownTo),
			[["Ann"], [], ["Web"]],
		);
		assert.deepEqual(sure(sure(deskOf(on, id("Ann"))).notes[0]).knownTo, []);
	});
	it("is seen by everyone while it is global, on this grid or not", () => {
		assert.deepEqual(told("Cy", ["Draft-doc", "Style-doc"]), ["Plan: grid", "Draft: global", "Style: global"]);
		assert.equal(sure(sure(deskOf(on, id("Cy"), ["Style-doc" as ThingId], known)).notes.at(-1)).id, "");
	});
	it("goes by its document's name, and is none where the document isn't there for somebody", () => {
		const { "Plan-doc": _gone, ...left } = known;
		assert.deepEqual(told("Ann", ["Plan-doc", "Lost-doc"], { ...left, "Spec-doc": { kind: doc, name: "Brief" } }), [
			"Brief: linked",
		]);
	});
	it("is the grid's again when it was global as it was taken off, and isn't when it is put back", () => {
		const back = [pin("Spec", { scope: "global" })];
		assert.equal(sure(pinsOf(back, [])[0]).scope, "grid");
		assert.equal(sure(pinsOf(back, ["Spec-doc" as ThingId])[0]).scope, "global");
		const same = pin("Spec");
		assert.equal(pinsOf([same], [])[0], same, "nothing to change is the same note");
	});
	it("stays with those it was linked to on a grid from before notes had a scope", () => {
		const { scope: _scope, ...old } = pin("Spec");
		const now = locked(scoped({ ...on, pins: [old] }));
		assert.deepEqual([told("Ann", [], known, now), told("Cy", [], known, now)], [["Spec: linked"], []]);
	});
	it("is the person's to change while it is global, unless they let the grid's agents do it", () => {
		const said = (who: string, globals: readonly string[], agentsEditGlobals = false) =>
			briefing(
				sure(
					deskOf(
						{ ...on, settings: { ...on.settings, agentsEditGlobals } },
						id(who),
						globals as readonly ThingId[],
						known,
					),
				),
				"grid",
			);
		assert.doesNotMatch(said("Ann", []), /global/iu);
		assert.match(said("Cy", ["Style-doc"]), /Changing a global one is the person's: you read it/u);
		assert.match(said("Cy", ["Style-doc"], true), /What you change in a global one, agents in every project read/u);
		// One that is meant for it says so on its own line.
		assert.match(said("Ann", ["Spec-doc"]), /With an uplink to you:\n- Spec \(document Spec-doc, global\)/u);
	});
	it("is told an agent by who else sees it, what is meant for it first", () => {
		const said = (who: string) => briefing(sure(deskOf(on, id(who), ["Style-doc" as ThingId], known)), "grid");
		assert.match(
			said("Ann"),
			/With an uplink to you:\n- Spec \(document Spec-doc\)\nFor everyone on this grid:\n- Plan .*\nGlobal, for every agent on every grid, in other projects too:\n- Style /u,
		);
		assert.doesNotMatch(said("Ann"), /Draft|for operators/u);
		assert.match(
			said("Boss"),
			/and for operators:\n- Spec \(document Spec-doc\), seen by Ann\n- Draft .*, seen by Web/u,
		);
		assert.doesNotMatch(briefing(sure(deskOf({ ...on, pins: [] }, id("Ann"))), "grid"), /shared memory/u);
	});
});

describe("a cell", () => {
	const cell = { id: "cell", name: "Web", hue: "blue" as const, sector: CORE, x: 0, y: 0, goal: "", spawner: null };
	const boss = agent("Boss", { operator: true, x: -600 });
	const [ann, bob] = [agent("Ann", { x: 600, y: 200 }), agent("Bob", { x: 1120, y: 260 })];
	const made = (more: Partial<NewCell> = {}, on = board(boss, ann, bob)) =>
		withCell(
			on,
			{
				id: "cell",
				name: "Web",
				hue: "blue",
				sector: CORE,
				goal: "",
				spawner: null,
				members: [],
				notes: [],
				at: undefined,
				...more,
			},
			"person",
		);
	const cellIn = (on: Board) => sure(on.cells[0]);
	const apart = (on: Board) => {
		const boxes = boxesOn(on, CORE);
		return boxes.every((one, at) => boxes.every((other, index) => at === index || !overlapping(one, other)));
	};

	it("is one card where its agents were, a row for each, and nothing of theirs beside it", () => {
		const on = made({ members: [id("Ann"), id("Bob")] });
		assert.deepEqual([cellIn(on).x, cellIn(on).y], [600, 200]);
		assert.equal(boxesOn(on, CORE).length, 3, "the operator, the note and the cell");
		assert.deepEqual(cellBox(on, cellIn(on)), { x: 600, y: 200, ...cellSize(2, false) });
		assert.ok(cellSize(3, true).h > cellSize(3, false).h && cellSize(3, false).h > cellSize(2, false).h);
	});
	it("is led by the operator among those grouped, who reaches all of it, and all of it them", () => {
		const on = made({ members: [id("Boss"), id("Ann"), id("Bob")], notes: [note.id], goal: "Ship it" });
		assert.equal(cellIn(on).spawner, id("Boss"));
		assert.equal(sure(agentOf(on, id("Boss"))).cell, null, "an operator is in no cell");
		assert.ok(
			joined(on, id("Boss"), id("Ann")) && joined(on, id("Bob"), id("Boss")) && joined(on, id("Ann"), id("Bob")),
		);
		assert.deepEqual(notesOf(on, "cell"), [note]);
		const told = sure(deskOf(on, id("Ann")));
		assert.deepEqual(told.cells, [
			{ id: "cell", name: "Web", goal: "Ship it", agents: ["Ann", "Bob"], mine: true, lead: "Boss" },
		]);
		assert.equal(sure(told.notes[0]).linked, true);
	});
	it("has no operator in it, however one comes", () => {
		assert.throws(() => checkInCell({ name: "Ann", operator: true, cell: "cell" }), /nobody in one spawns/u);
		checkInCell({ name: "Ann", operator: true, cell: null });
	});
	it("lets who leaves it stand beside it, clear of all else, and stays with nobody in it", () => {
		const on = made({ members: [id("Ann"), id("Bob")] });
		const out = settled(on, { ...on, agents: on.agents.map((each) => ({ ...each, cell: null })) });
		assert.ok(apart(out), JSON.stringify(boxesOn(out, CORE)));
		assert.deepEqual([cellIn(out).x, cellIn(out).y], [600, 200]);
		const dropped = settled(on, {
			...on,
			agents: on.agents.map((each) => (each.name === "Ann" ? { ...each, cell: null, x: 40, y: 900 } : each)),
		});
		assert.equal(sure(agentOf(dropped, id("Ann"))).x, 40, "where it was put it stays");
		// In a cell it has the cell's place, so the one it had before it joined is one it can be given back.
		const alone = board(boss, ann, bob);
		const inside = settled(alone, made({ members: [id("Ann")], at: { x: 0, y: 2000 } }, alone));
		const back = settled(inside, {
			...inside,
			agents: inside.agents.map((each) => (each.name === "Ann" ? { ...each, cell: null, x: 600, y: 200 } : each)),
		});
		assert.deepEqual([sure(agentOf(back, id("Ann"))).x, sure(agentOf(back, id("Ann"))).y], [600, 200]);
		assert.equal(without(on, [id("Ann"), id("Bob")]).cells.length, 1);
		assert.equal(cellIn(without(made({ members: [id("Boss"), id("Ann")] }), [id("Boss")])).spawner, null);
	});
	it("moves to another sector whole, or lets who moves alone go", () => {
		const side = { ...sure(empty.sectors[0]), id: "side", kind: "shared" as const, name: "Side" };
		const on = { ...made({ members: [id("Ann"), id("Bob")] }), sectors: [...empty.sectors, side] };
		const whole = movedTo(on, [id("Ann"), id("Bob")], "side");
		assert.deepEqual(
			[cellIn(whole).sector, whole.agents.filter((each) => each.cell === "cell" && each.sector === "side").length],
			["side", 2],
		);
		const one = movedTo(on, [id("Ann")], "side");
		assert.deepEqual(
			[cellIn(one).sector, sure(agentOf(one, id("Ann"))).cell, sure(agentOf(one, id("Bob"))).cell],
			[CORE, null, "cell"],
		);
	});
	it("gives a task to who has nothing to do, else to its first", () => {
		const on = made({ members: [id("Ann"), id("Bob")] });
		assert.equal(voiceOf(on, "cell", (each) => each.name === "Bob").name, "Bob");
		assert.equal(voiceOf(on, "cell", () => false).name, "Ann");
		assert.throws(() => voiceOf(made(), "cell", () => true), /nobody is in Web yet/u);
	});
	it("goes when it is dissolved, and lets who is in it stay", () => {
		const gone = withoutCells({ ...made({ members: [id("Ann")] }), links: [{ a: "cell", b: id("Cy") }] }, ["cell"]);
		assert.deepEqual([gone.cells, gone.links, sure(agentOf(gone, id("Ann"))).cell], [[], [], null]);
	});
	it("grows from a frame around cards, where the frame was, its operator beside it", () => {
		const { goal: _goal, spawner: _spawner, ...framed } = cell;
		const old = {
			...empty,
			pins: [],
			agents: [
				agent("Boss", { operator: true, x: -600 }),
				agent("Ann", { cell: "cell", x: 600, y: 200 }),
				agent("Bob", { cell: "cell", x: 600, y: 780 }),
				agent("Lead", { cell: "two", operator: true, x: 2000 }),
				agent("Cy", { cell: "two", x: 2460 }),
			],
			cells: [framed, { ...framed, id: "two" }, { ...framed, id: "none", x: 5000, y: 40 }],
			links: [{ a: id("Boss"), b: "cell" }],
		};
		const now = locked(scoped(guarded(grown(old))));
		assert.deepEqual(
			now.cells.map(({ x, y, spawner }) => [x, y, spawner]),
			[
				[576, 132, id("Boss")],
				[sure(now.cells[1]).x, sure(now.cells[1]).y, id("Lead")],
				[5000, 40, null],
			],
		);
		assert.deepEqual([sure(agentOf(now, id("Lead"))).cell, sure(agentOf(now, id("Cy"))).cell], [null, "two"]);
		assert.ok(joined(now, id("Lead"), id("Cy")) && apart(now), JSON.stringify(boxesOn(now, CORE)));
	});
});

describe("a crew", () => {
	const link = (a: string, b: string) => ({ a: id(a), b: id(b) });
	const on = {
		...board(
			agent("Boss", { operator: true }),
			agent("Ann"),
			agent("Bob"),
			agent("Sub", { operator: true, spawner: id("Boss") }),
			agent("Cy", { spawner: id("Sub") }),
			agent("Dee"),
			agent("Peer", { operator: true }),
		),
		links: [link("Boss", "Ann"), link("Bob", "Boss"), link("Boss", "Peer"), link("Peer", "Bob")],
	};
	const names = (ids: Iterable<string>) => [...ids].map((each) => sure(on.agents.find((one) => one.id === each)).name);
	it("is who an operator spawned, and those without a spawner it is uplinked to", () => {
		assert.deepEqual(
			crewOf(on, id("Boss")).map((each) => each.name),
			["Ann", "Bob", "Sub"],
		);
		assert.deepEqual(crewOf(on, id("Ann")), []);
		assert.deepEqual(sorted(names(sure(crewsOf(on).get(id("Boss"))))), ["Ann", "Bob", "Cy", "Sub"]);
	});
	it("folds away with those below it, but one another operator leads too stays while that one shows", () => {
		assert.deepEqual(sorted(names(awayIn(on, [id("Boss")]))), ["Ann", "Cy", "Sub"]);
		assert.deepEqual(sorted(names(awayIn(on, [id("Boss"), id("Peer")]))), ["Ann", "Bob", "Cy", "Sub"]);
		assert.deepEqual(names(awayIn(on, [id("Sub")])), ["Cy"]);
		assert.equal(awayIn(on, []).size, 0);
	});
	it("comes to an end where two lead each other", () => {
		const round = { ...on, agents: [agent("A", { spawner: id("B") }), agent("B", { spawner: id("A") })], links: [] };
		assert.deepEqual(crewsOf(round).get(id("A")), [id("B")]);
		assert.equal(awayIn(round, [id("A")]).has(id("B")), true);
	});
});

it("lets two agents that wait on each other both finish", () => {
	const open = [
		{ id: "1", from: id("A"), to: id("B") },
		{ id: "2", from: id("B"), to: id("C") },
	];
	assert.deepEqual(
		waitsOn(open, id("B")).map((each) => each.id),
		["2"],
	);
	const round = [...open, { id: "3", from: id("C"), to: id("B") }];
	assert.deepEqual(waitsOn(round, id("B")), []);
	assert.deepEqual(
		waitsOn(round, id("A")).map((each) => each.id),
		["1"],
	);
});

it("keeps names apart, whatever their case", () => {
	assert.throws(() => checkName(board(agent("Ann")), " ann "), /already/u);
	checkName(board(agent("Ann")), "Ann", id("Ann"));
	assert.equal(freeName(["Builder", "builder 2"], "Builder"), "Builder 3");
});

it("finds a free spot, however crowded the sector", () => {
	let on = board();
	on = { ...on, pins: [] };
	for (let n = 0; n < 40; n++) {
		const size = { w: 420, h: 520 };
		const spot = freeSpot(on, CORE, size, on.agents[0]);
		assert.ok(!boxesOn(on, CORE).some((box) => overlapping(box, { ...spot, ...size })), `agent ${n} overlaps`);
		on = { ...on, agents: [...on.agents, agent(`A${n}`, spot)] };
	}
});

it("gathers a crew around its operator, never on top of anything, the first ones beside it", () => {
	let on = board(agent("Boss", { operator: true }));
	const size = { w: 420, h: 520 };
	for (let n = 0; n < 30; n++) {
		const spot = crewSpot(on, sure(on.agents[0]), size);
		assert.ok(!boxesOn(on, CORE).some((box) => overlapping(box, { ...spot, ...size })), `agent ${n} overlaps`);
		on = { ...on, agents: [...on.agents, agent(`A${n}`, spot)] };
	}
	assert.deepEqual(
		on.agents.slice(1, 7).map(({ x, y }) => [Math.sign(x), Math.sign(y)]),
		[
			[1, 0],
			[1, 1],
			[1, -1],
			[-1, 0],
			[-1, 1],
			[-1, -1],
		],
	);
	const wide = Math.max(...on.agents.map(({ x }) => Math.abs(x)));
	assert.ok(wide < 2200, `it is as wide as ${wide}`);
});

describe("a daemon's next time", () => {
	const monday = new Date(2027, 0, 4, 10, 0).getTime();
	it("is so many minutes on, once, or the next of its days", () => {
		assert.equal(nextTime({ kind: "every", minutes: 30 }, monday), monday + 1_800_000);
		assert.equal(nextTime({ kind: "once", at: (monday - 1) as EpochMs }, monday), null);
		const days = [1, 3];
		assert.equal(nextTime({ kind: "weekly", days, at: "09:00" }, monday), new Date(2027, 0, 6, 9, 0).getTime());
		assert.equal(nextTime({ kind: "weekly", days, at: "11:30" }, monday), new Date(2027, 0, 4, 11, 30).getTime());
		assert.equal(
			nextTime({ kind: "weekly", days: [1], at: "10:00" }, monday),
			new Date(2027, 0, 11, 10, 0).getTime(),
		);
	});
});

it("says a daemon's rule in few words", () => {
	const every = (minutes: number) => ruleWords({ kind: "every", minutes });
	assert.deepEqual([45, 60, 180, 1440, 2880].map(every), [
		"Every 45 minutes",
		"Every hour",
		"Every 3 hours",
		"Every day",
		"Every 2 days",
	]);
	const on = (...days: number[]) => ruleWords({ kind: "weekly", days, at: "09:00" });
	assert.equal(on(0, 1, 2, 3, 4, 5, 6), "Every day at 09:00");
	assert.equal(on(5, 4, 3, 2, 1), "Weekdays at 09:00");
	assert.equal(on(0, 3), "Wed, Sun at 09:00");
	assert.equal(on(1, 2, 3, 4, 6), "Mon, Tue, Wed, Thu, Sat at 09:00");
	assert.match(ruleWords({ kind: "once", at: Date.UTC(2027, 0, 4, 12) as EpochMs }), /^Once, .*2027/u);
});

it("makes a branch name of any sector name", () => {
	assert.equal(branchName("Fix login — étape 2!"), "fix-login-etape-2");
	assert.equal(branchName("日本"), "sector");
});

describe("a model named in words", () => {
	const offer = (provider: string, model: string, name: string) => ({ provider, model, name, reasoning: true });
	const offers = [
		offer("a", "claude-haiku-4-5", "Claude Haiku 4.5"),
		offer("a", "claude-haiku-5-5", "Claude Haiku 5.5"),
		offer("b", "claude-haiku-5-5", "Claude Haiku 5.5"),
		offer("b", "gpt-6-luna", "GPT 6 Luna"),
	];
	it("is found by its id, its name or its words, from the provider in use", () => {
		assert.equal(modelNamed(offers, "gpt-6-luna").provider, "b");
		assert.equal(modelNamed(offers, "Claude Haiku 5.5").provider, "a");
		assert.equal(modelNamed(offers, "haiku 5.5", "b").provider, "b");
		assert.equal(modelNamed(offers, "luna").model, "gpt-6-luna");
	});
	it("is refused with what there is when none or several fit", () => {
		assert.throws(() => modelNamed(offers, "haiku"), /several models .*claude-haiku-4-5.*claude-haiku-5-5/u);
		assert.throws(() => modelNamed(offers, "opus"), /no model here is named opus\. There are: Claude Haiku 4\.5/u);
	});
});

describe("a crew described by names", () => {
	const plan = planOf({
		agents: [
			{ name: "Mayor", role: "Lead" },
			...["North", "South"].flatMap((cell) =>
				[1, 2, 3].map((n) => ({
					name: `${cell} ${n}`,
					role: "Councillor",
					brief: "Speak up.",
					cell,
					effort: "low" as const,
				})),
			),
		],
		notes: [{ name: "Agenda", text: "# Agenda" }],
		uplinks: [
			["Mayor", "north"],
			["Mayor", "South"],
			["Agenda", "Mayor"],
		],
	});
	/** What stands on the grid of a plan: its cards, a cell as one. */
	const units = (of: ReturnType<typeof planOf>) => [
		...of.agents.filter((each) => each.cell === null),
		...of.notes,
		...of.cells.map((each) => ({
			name: each.name,
			x: sure(each.x),
			y: sure(each.y),
			...cellSize(of.agents.filter(({ cell }) => cell === each.key).length, each.goal !== undefined),
		})),
	];
	const clear = (of: ReturnType<typeof planOf>) => {
		const boxes = units(of);
		for (const [index, one] of boxes.entries()) {
			for (const other of boxes.slice(index + 1)) {
				assert.ok(!overlapping(one, other), `${one.name} and ${other.name}`);
			}
		}
		return boxes;
	};
	it("is laid out with no card on another, each cell as one", () => {
		assert.equal(clear(plan).length, 4);
	});
	it("stands a large crew on both sides of its operator, what nothing joins below", () => {
		const cells = ["A", "B", "C", "D", "E", "F", "G", "H"];
		const large = planOf({
			agents: [
				{ name: "Chief", role: "Operator" },
				...cells.flatMap((cell) => [1, 2, 3].map((n) => ({ name: `${cell}${n}`, role: "", cell }))),
			],
			notes: [{ name: "Loose", text: "" }],
			uplinks: cells.map((cell) => ["Chief", cell]),
		});
		const [chief] = large.agents;
		assert.ok(
			large.cells.some(({ x }) => sure(x) < sure(chief).x) && large.cells.some(({ x }) => sure(x) > sure(chief).x),
		);
		assert.ok(sure(large.notes[0]).y > sure(chief).y + sure(chief).h);
		clear(large);
	});
	it("lets an operator said to be in a cell lead it, and says what a cell is for and reads", () => {
		const led = planOf({
			agents: [
				{ name: "Lead", role: "", operator: true, cell: "Team" },
				{ name: "Ann", role: "", cell: "team" },
			],
			cells: [{ name: "Team", goal: "Fix the build" }, { name: "Later" }],
			notes: [{ name: "Log", text: "" }],
			uplinks: [["Log", "Team"]],
		});
		assert.deepEqual(
			led.agents.map(({ cell }) => cell),
			[null, "team"],
		);
		assert.deepEqual(led.links, [
			{ a: "log", b: "team" },
			{ a: "lead", b: "team" },
		]);
		assert.deepEqual(
			led.cells.map(({ name, goal }) => [name, goal]),
			[
				["Team", "Fix the build"],
				["Later", undefined],
			],
		);
		clear(led);
	});
	it("takes a role's own brief, whatever case a name is in, and keeps what each runs on", () => {
		const [mayor, north] = plan.agents;
		assert.deepEqual([sure(mayor).operator, sure(mayor).brief.length > 0, sure(north).operator], [true, true, false]);
		assert.deepEqual(sure(north).wish, { effort: "low" });
		assert.deepEqual(plan.links[0], { a: "mayor", b: "north" });
	});
	it("refuses a name used twice, and one nobody has", () => {
		const ann = { name: "Ann", role: "" };
		assert.throws(() => planOf({ agents: [ann, { ...ann, name: "ann" }] }), /two of the crew are named/u);
		assert.throws(() => planOf({ agents: [ann], uplinks: [["Ann", "Bob"]] }), /nobody and nothing named Bob/u);
	});
});

it("says what a cell was asked without what is told its agent alone", () => {
	assert.equal(
		askedOf(`${asOne("Checkout [2", ["Kaito", "Iris"])}\n\nFind out why.\nFix it.`),
		"Find out why.\nFix it.",
	);
	assert.equal(askedOf("[To all of Web] Stop there."), "Stop there.");
	assert.equal(askedOf("[Draft] keep this"), "[Draft] keep this");
});

describe("what comes with it", () => {
	type Plan = (typeof PROTOCOLS)[number];
	/** Each part of it has a name of its own, and what is joined, or in a cell, is there. */
	const holdsTogether = ({ name, agents, cells, notes, links }: Plan) => {
		const keys = [...agents, ...cells, ...notes].map(({ key }) => key);
		assert.equal(new Set(keys).size, keys.length, name);
		for (const { a, b } of links) {
			assert.ok(keys.includes(a) && keys.includes(b), `${name}: ${a}, ${b}`);
		}
		for (const { cell, operator } of agents) {
			assert.ok(cell === null || cells.some(({ key }) => key === cell), name);
			assert.ok(cell === null || !operator, `${name}: an operator in a cell`);
		}
	};
	const membersOf = ({ agents }: Plan, cell: string) => agents.filter((each) => each.cell === cell).length;
	/** Its cards lie side by side, a cell as one. */
	const liesApart = (plan: Plan) => {
		const boxes = [
			...plan.agents.filter(({ cell }) => cell === null),
			...plan.notes,
			...plan.cells.map(({ key, goal = "", x = 0, y = 0 }) => ({
				x,
				y,
				...cellSize(membersOf(plan, key), goal !== ""),
			})),
		];
		for (const [index, one] of boxes.entries()) {
			for (const other of boxes.slice(index + 1)) {
				const isBeside = one.x + one.w <= other.x || other.x + other.w <= one.x;
				const isBelow = one.y + one.h <= other.y || other.y + other.h <= one.y;
				assert.ok(isBeside || isBelow, `${plan.name}: a card on another`);
			}
		}
	};
	/** What parts it has, so that two can be told apart. */
	const shapeOf = ({ agents, cells, notes }: Plan) =>
		JSON.stringify([agents.length, agents.some(({ operator }) => operator), cells.length, notes.length]);

	it("leaves an operator's work to its brief: the role by that name has none, and the ability is told as one", () => {
		const operator = sure(roleNamed("operator"));
		assert.deepEqual([operator.operator, operator.brief], [true, ""]);
		const on = board(agent("Boss", { operator: true, role: "Operator", brief: "" }), agent("Ann", { role: "Poet" }));
		const boss = briefing(sure(deskOf(on, id("Boss"))), "grid");
		assert.match(boss, /That is an ability, not a job/u);
		assert.doesNotMatch(boss, /Your brief/u);
		// Nobody is told how to work: that is a role's, a brief's and the person's.
		for (const name of ["Boss", "Ann"]) {
			assert.match(
				briefing(sure(deskOf(on, id(name))), "grid"),
				/not how you are to work: that comes from your role/u,
			);
		}
		assert.doesNotMatch(briefing(sure(deskOf(on, id("Ann"))), "grid"), /You are an operator|spawn_agent/u);
	});
	it("has protocols that each put the parts together in another way, with no card on another", () => {
		for (const plan of PROTOCOLS) {
			holdsTogether(plan);
			liesApart(plan);
		}
		assert.ok(new Set(PROTOCOLS.map(shapeOf)).size >= 6, "they are all alike");
		assert.ok(PROTOCOLS.some(({ agents }) => !agents.some(({ operator }) => operator)));
		for (const each of OPENS_SECTORS) {
			assert.ok(PROTOCOLS.some((plan) => plan.id === each));
		}
	});
});

describe("the guardrails", () => {
	const on = board(agent("Boss", { operator: true }), agent("Ann"));
	const told = (change: Partial<Board["settings"]>, name = "Boss") =>
		briefing(sure(deskOf({ ...on, settings: { ...on.settings, ...change } }, id(name))), "grid");

	it("tell an operator what it may do by itself, and what is the person's", () => {
		assert.match(told({}), /Spawn agents with spawn_agent/u);
		assert.match(told({}), /Merging a sector is the person's.*\n- Pushing is the person's too/u);
		assert.match(told({ maxAgents: 6 }), /may have 6 agents and has 2/u);
		assert.doesNotMatch(told({ operatorsSpawn: false }), /spawn_agent|run protocols/u);
		assert.match(
			told({ operatorsMerge: true, agentsPush: true }),
			/- Merge a sector into the project's branch\.\n- Push the project's branch/u,
		);
	});
	it("bound how many agents operators add", () => {
		checkRoom(on, 50);
		const few = { ...on, settings: { ...on.settings, maxAgents: 3 } };
		checkRoom(few, 1);
		assert.throws(() => checkRoom(few, 2), /may have 3 agents and has 2/u);
		assert.throws(
			() => checkRoom({ ...on, settings: { ...on.settings, operatorsSpawn: false } }, 1),
			/the person's here/u,
		);
	});
	it("stand open where a grid from before had none, what a person had set kept", () => {
		const old = { ...on, pins: [], settings: { frozen: false, operatorsMerge: true, hourly: 9 } };
		const { settings } = locked(scoped(guarded(old)));
		assert.deepEqual(settings, {
			frozen: false,
			operatorsSpawn: true,
			maxAgents: 0,
			operatorsMerge: true,
			agentsPush: false,
			agentsEditGlobals: false,
			hourly: 9,
		});
	});
});
