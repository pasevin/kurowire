// The grid's rules: who reaches whom, when a task is answered, names, daemons.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type EpochMs, sessionOf, type ThingId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	answerTo,
	type Board,
	boxesOn,
	branchName,
	checkName,
	deskOf,
	emptyBoard,
	freeName,
	freeSpot,
	joined,
	markOf,
	nextTime,
	reached,
	type Said,
	waitsOn,
	withLink,
	without,
	withoutLink,
} from "../board.ts";
import { type Agent, CORE, type Pin } from "../contract.ts";
import { overlapping } from "../geometry.ts";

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
		assert.throws(() => reached(on, id("Ann"), id("Cy")), /no uplink joins you to Cy\. You reach: Bob/);
	});
	it("goes across sectors", () => {
		const on = linked(board(agent("Ann"), agent("Bob", { sector: "t2" })), id("Ann"), id("Bob"));
		assert.equal(reached(on, id("Ann"), id("Bob")).target.name, "Bob");
	});
	it("joins a cell's members, and a link to the cell reaches each", () => {
		const on = {
			...board(agent("Ann", { cell: "cell" }), agent("Bob", { cell: "cell" }), agent("Cy")),
			cells: [{ id: "cell", name: "Web", hue: "blue" as const, sector: CORE }],
		};
		assert.ok(joined(on, id("Ann"), id("Bob")));
		assert.ok(!joined(on, id("Ann"), id("Cy")));
		const withCy = linked(on, id("Cy"), "cell");
		assert.ok(joined(withCy, id("Cy"), id("Ann")) && joined(withCy, id("Bob"), id("Cy")));
	});
	it("is everyone for an operator, but for whom a person took off, whom it can't put back", () => {
		const on = linked(board(agent("Ann", { operator: true }), agent("Bob"), agent("Cy")), id("Ann"), id("Bob"));
		assert.deepEqual(
			deskOf(on, id("Ann"))!.peers.map((peer) => peer.name),
			["Bob", "Cy"],
		);
		const cut = withoutLink(on, id("Bob"), id("Ann"), "person");
		assert.throws(() => reached(cut, id("Ann"), id("Bob")), /no uplink/);
		assert.throws(() => withLink(cut, id("Ann"), id("Bob"), "operator"), /only a person/);
		assert.equal(reached(linked(cut, id("Ann"), id("Bob")), id("Ann"), id("Bob")).target.name, "Bob");
	});
	it("stops while the grid is frozen", () => {
		const on = linked(three, id("Ann"), id("Bob"));
		assert.throws(
			() => reached({ ...on, settings: { ...on.settings, frozen: true } }, id("Ann"), id("Bob")),
			/froze this grid/,
		);
	});
	it("tells an agent of the notes linked to it or its cell, an operator of all", () => {
		const on = linked(three, "p1", id("Ann"));
		assert.deepEqual(
			deskOf(on, id("Ann"))!.notes.map((each) => each.name),
			["Spec"],
		);
		assert.deepEqual(deskOf(on, id("Bob"))!.notes, []);
		assert.equal(deskOf(on, "nobody"), null);
	});
	it("goes with what is taken off the grid", () => {
		const gone = without(linked(linked(three, id("Ann"), id("Bob")), "p1", id("Bob")), [id("Bob")]);
		assert.deepEqual(gone.links, []);
		assert.equal(gone.agents.length, 2);
	});
});

describe("a task's answer", () => {
	const ask = (of: string): Said => ({ kind: "input", from: "operator", text: `${markOf(of)} do it` });
	const input = (from: string | null, text = "x"): Said => ({ kind: "input", from, text });
	const answer = (text: string): Said => ({ kind: "answer", text });
	const none = new Set<string>();
	it("is the first final answer after its input", () => {
		assert.equal(
			answerTo([answer("old"), ask("h1"), answer("done"), input(null), answer("else")], "h1", none),
			"done",
		);
	});
	it("isn't the answer to a message from the same agent before it", () => {
		assert.equal(answerTo([input("operator", "fyi"), answer("ok"), ask("h1"), answer("done")], "h1", none), "done");
	});
	it("is the one given once its helpers reported, when it had some", () => {
		const said = [ask("h1"), answer("asked Bob"), input("bob"), answer("all done"), input(null), answer("other")];
		assert.equal(answerTo(said, "h1", new Set(["bob"])), "all done");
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
	assert.throws(() => checkName(board(agent("Ann")), " ann "), /already/);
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

it("makes a branch name of any sector name", () => {
	assert.equal(branchName("Fix login — étape 2!"), "fix-login-etape-2");
	assert.equal(branchName("日本"), "sector");
});
