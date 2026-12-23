// The grid's rules: who reaches whom, when a task is answered, names, daemons.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type EpochMs, sessionOf, type ThingId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	answerTo,
	awayIn,
	type Board,
	boxesOn,
	branchName,
	CARD,
	CELL_HEAD,
	CELL_PAD,
	checkName,
	crewOf,
	crewsOf,
	deskOf,
	EMPTY_CELL,
	emptied,
	emptyBoard,
	freeName,
	freeSpot,
	joined,
	markOf,
	nextTime,
	reached,
	type Said,
	spotIn,
	waitsOn,
	withLink,
	without,
	withoutCells,
	withoutLink,
} from "../board.ts";
import { type Agent, CORE, type Pin } from "../contract.ts";
import { planOf } from "../crew.ts";
import { overlapping } from "../geometry.ts";
import { modelNamed } from "../models.ts";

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
			cells: [{ id: "cell", name: "Web", hue: "blue" as const, sector: CORE, x: 0, y: 0 }],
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

describe("a cell nobody is in", () => {
	const cell = { id: "cell", name: "Web", hue: "blue" as const, sector: CORE, x: 0, y: 0 };
	const full = {
		...board(agent("Ann", { cell: "cell", x: 600, y: 200 }), agent("Bob", { cell: "cell", x: 1_120, y: 260 })),
		cells: [cell],
	};
	it("stays where its last agents were, with its links", () => {
		const linkedTo = { ...full, links: [{ a: "cell", b: note.id }] };
		const [one] = emptied(linkedTo, without(linkedTo, [id("Bob")])).cells;
		assert.deepEqual(one, cell, "with one left its agents say where it is");
		const none = emptied(linkedTo, without(linkedTo, [id("Ann"), id("Bob")]));
		assert.deepEqual(none.cells, [{ ...cell, x: 600 - CELL_PAD, y: 200 - CELL_PAD - CELL_HEAD }]);
		assert.equal(none.links.length, 1);
	});
	it("stands clear of who was only taken out of it", () => {
		const out = { ...full, agents: full.agents.map((each) => ({ ...each, cell: null })) };
		const [left] = emptied(full, out).cells;
		assert.ok(
			!out.agents.some((each) => overlapping(each, { ...EMPTY_CELL, x: left!.x, y: left!.y })),
			JSON.stringify(left),
		);
	});
	it("takes a new agent in its frame, the next one beside it", () => {
		const none = { ...full, agents: [], cells: [{ ...cell, x: 1_000, y: 100 }] };
		const first = spotIn(none, "cell", CARD);
		assert.deepEqual(first, { x: 1_000 + CELL_PAD, y: 100 + CELL_PAD + CELL_HEAD });
		const one = { ...none, agents: [agent("Ann", { cell: "cell", ...first })] };
		const next = spotIn(one, "cell", CARD);
		assert.ok(next.x >= first.x + CARD.w && next.y === Math.round(first.y / 20) * 20, JSON.stringify(next));
	});
	it("goes when it is dissolved, and lets who is in it stay", () => {
		const gone = withoutCells({ ...full, links: [{ a: "cell", b: id("Cy") }] }, ["cell"]);
		assert.deepEqual([gone.cells, gone.links], [[], []]);
		assert.deepEqual(
			gone.agents.map((each) => each.cell),
			[null, null],
		);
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
	const names = (ids: Iterable<string>) => [...ids].map((each) => on.agents.find((one) => one.id === each)!.name);
	it("is who an operator spawned, and those without a spawner it is uplinked to", () => {
		assert.deepEqual(
			crewOf(on, id("Boss")).map((each) => each.name),
			["Ann", "Bob", "Sub"],
		);
		assert.deepEqual(crewOf(on, id("Ann")), []);
		assert.deepEqual(names(crewsOf(on).get(id("Boss"))!).sort(), ["Ann", "Bob", "Cy", "Sub"]);
	});
	it("folds away with those below it, but one another operator leads too stays while that one shows", () => {
		assert.deepEqual(names(awayIn(on, [id("Boss")])).sort(), ["Ann", "Cy", "Sub"]);
		assert.deepEqual(names(awayIn(on, [id("Boss"), id("Peer")])).sort(), ["Ann", "Bob", "Cy", "Sub"]);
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
		assert.throws(() => modelNamed(offers, "haiku"), /several models .*claude-haiku-4-5.*claude-haiku-5-5/);
		assert.throws(() => modelNamed(offers, "opus"), /no model here is named opus\. There are: Claude Haiku 4\.5/);
	});
});

describe("a crew described by names", () => {
	const plan = planOf({
		agents: [
			{ name: "Mayor", role: "Operator" },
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
	it("is laid out with no card on another, each cell together", () => {
		const boxes = [...plan.agents, ...plan.notes];
		for (const [index, one] of boxes.entries())
			for (const other of boxes.slice(index + 1))
				assert.ok(!overlapping(one, other), `${one.name} and ${other.name}`);
		const frame = (cell: string) => {
			const cards = plan.agents.filter((each) => each.cell === cell);
			const [x, y] = [Math.min(...cards.map((each) => each.x)), Math.min(...cards.map((each) => each.y))];
			return {
				x: x - 24,
				y: y - 68,
				w: Math.max(...cards.map((each) => each.x + each.w)) - x + 48,
				h: Math.max(...cards.map((each) => each.y + each.h)) - y + 92,
			};
		};
		assert.ok(!overlapping(frame("north"), frame("south")));
	});
	it("stands a large crew on both sides of its operator, what nothing joins below", () => {
		const large = planOf({
			agents: [
				{ name: "Chief", role: "Operator" },
				...["A", "B", "C", "D"].flatMap((cell) => [1, 2, 3].map((n) => ({ name: `${cell}${n}`, role: "", cell }))),
			],
			notes: [{ name: "Loose", text: "" }],
			uplinks: ["A", "B", "C", "D"].map((cell) => ["Chief", cell]),
		});
		const [chief, ...others] = large.agents;
		assert.ok(others.some(({ x }) => x < chief!.x) && others.some(({ x }) => x > chief!.x));
		const boxes = [...large.agents, ...large.notes];
		const [w, h] = [
			Math.max(...boxes.map((each) => each.x + each.w)) - Math.min(...boxes.map((each) => each.x)),
			Math.max(...boxes.map((each) => each.y + each.h)) - Math.min(...boxes.map((each) => each.y)),
		];
		assert.ok(w / h > 0.8 && w / h < 2.4, `${w} by ${h}`);
		assert.ok(large.notes[0]!.y > chief!.y + chief!.h);
		for (const [index, one] of boxes.entries())
			for (const other of boxes.slice(index + 1))
				assert.ok(!overlapping(one, other), `${one.name} and ${other.name}`);
	});
	it("takes a role's own brief, whatever case a name is in, and keeps what each runs on", () => {
		const [mayor, north] = plan.agents;
		assert.deepEqual([mayor!.operator, mayor!.brief.length > 0, north!.operator], [true, true, false]);
		assert.deepEqual(north!.wish, { effort: "low" });
		assert.deepEqual(plan.links[0], { a: "mayor", b: "north" });
	});
	it("refuses a name used twice, and one nobody has", () => {
		const ann = { name: "Ann", role: "" };
		assert.throws(() => planOf({ agents: [ann, { ...ann, name: "ann" }] }), /two of the crew are named/);
		assert.throws(() => planOf({ agents: [ann], uplinks: [["Ann", "Bob"]] }), /nobody and nothing named Bob/);
	});
});
