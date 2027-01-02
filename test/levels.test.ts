// How much a card says by how large it is on the screen: one table for the desk and the phone.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	agentOn,
	answersOn,
	briefOn,
	facesOn,
	insideOn,
	isLow,
	isWide,
	type Level,
	levelAtDesk,
	levelOn,
	nameOn,
	noteOn,
	rowsOn,
	type Which,
} from "../stores/levels.ts";
import { sure } from "../sure.ts";
import "./proof.ts";

const CARD = { w: 420, h: 520 };
const LATE = "Late trains tonight";
/** A group as large as somebody had one on a phone. */
const GROUP = { w: 620, h: 716 };
/** A usual corner, and a short name beside its sign. */
const PLAIN = { corner: 14, name: "Shelf", isNarrow: false };
const usual = (zoom: number, was?: Level) => ({ zoom, letters: 1, was });
/** From the furthest one can be to the nearest, each a hundredth nearer. */
const ZOOMS = Array.from({ length: 320 }, (_, n) => 0.05 * 1.01 ** n);
const RANK: readonly Level[] = ["mark", "name", "glance", "near"];

describe("what a card says", () => {
	it("goes by how large it is on the screen", () => {
		const seen = [1, 0.69, 0.68, 0.22, 0.2, 0.12, 0.1].map((zoom) => levelAtDesk(CARD, usual(zoom), "one"));
		assert.deepEqual(seen, ["near", "near", "glance", "glance", "name", "name", "mark"] satisfies Level[]);
		// One that is low has less room.
		const low = [[60, 0.4] as const, [100, 0.45] as const].map(([h, zoom]) =>
			levelAtDesk({ w: 420, h }, usual(zoom), "one"),
		);
		assert.deepEqual(low, ["name", "glance"]);
	});
	it("shows its face with its name below that only where both have room, on a card collapsed too", () => {
		const COLLAPSED = { w: 300, h: 140 };
		// What is clear above and below them at a usual corner, and the two of them.
		const TAKES = 56;
		const isCut = (zoom: number, was?: Level) =>
			levelOn(COLLAPSED, usual(zoom, was)) === "glance" && COLLAPSED.w * zoom < 130 && COLLAPSED.h * zoom < TAKES;
		assert.deepEqual(
			ZOOMS.filter((zoom) => isCut(zoom) || isCut(zoom, "glance") || isCut(zoom, "name")),
			[],
		);
		assert.deepEqual(
			[0.302, 0.45].map((zoom) => levelOn(COLLAPSED, usual(zoom, "glance"))),
			["name", "glance"],
		);
	});
	it("is what it holds on a desk once that has letters as large as those before, and sooner for the one that is chosen", () => {
		const near = (which: Which) => ZOOMS.find((zoom) => levelAtDesk(CARD, usual(zoom), which) === "near") ?? 0;
		const from = (["chosen", "picture", "one", "several"] as const).map((which) => Math.round(near(which) * 20) / 20);
		// A picture is seen from there on as well as ever.
		assert.deepEqual(from, [0.5, 0.5, 0.7, 0.8]);
	});
	it("goes by that alone on a phone, however large it is on the grid, and is less with larger letters", () => {
		assert.deepEqual(
			[0.05, 0.15, 0.26, 0.7].map((zoom) => levelOn(CARD, usual(zoom))),
			["mark", "name", "glance", "near"],
		);
		assert.deepEqual([levelOn(CARD, usual(0.4)), levelOn(GROUP, usual(0.4))], ["glance", "near"]);
		assert.equal(levelOn(CARD, { zoom: 0.26, letters: 2 }), "name");
		// As wide as the screen one can read, however large they are.
		assert.deepEqual(
			[1.5, 2, 3].map((letters) => levelOn(CARD, { zoom: 0.8, letters })),
			["near", "near", "near"],
		);
		assert.deepEqual(
			[520, 340, 200].map((h) => isLow({ h }, usual(0.26))),
			[false, false, true],
		);
	});
	it("is never less as it comes nearer, and stays a little longer on its way away", () => {
		for (const levels of [levelOn, levelAtDesk]) {
			let was: Level | undefined;
			const goes = (zoom: number): Level => {
				was = levels(CARD, usual(zoom, was), "one");
				return was;
			};
			const near = ZOOMS.map(goes);
			const away = ZOOMS.toReversed().map(goes).toReversed();
			for (const [n, level] of near.entries()) {
				assert.ok(RANK.indexOf(level) >= RANK.indexOf(near[n - 1] ?? "mark"), `less at ${ZOOMS[n]}`);
				assert.ok(RANK.indexOf(sure(away[n])) >= RANK.indexOf(level), `less on its way away at ${ZOOMS[n]}`);
			}
			// Each of the three steps ends some six hundredths further away than it begins.
			const later = near.filter((level, n) => level !== away[n]).length;
			assert.ok(later >= 15 && later <= 21, `${later} of them are others`);
		}
	});
	it("doesn't go back and forth where a view rests right on a step", () => {
		const at = 200 / CARD.w;
		let was: Level | undefined;
		const seen = [1, 0.99, 1.005, 0.97, 1.01, 0.96].map((by) => {
			was = levelOn(CARD, usual(at * by, was));
			return was;
		});
		assert.deepEqual(new Set(seen), new Set(["near"]));
		assert.equal(levelOn(CARD, usual(at * 0.93, was)), "glance");
	});
});

describe("the rows on a card that holds several", () => {
	const rows = (zoom: number, many: number, letters = 1, corner = 14) =>
		rowsOn(GROUP, { zoom, letters }, { ...PLAIN, corner, many, of: "notes" }).rows;
	it("are all of them where each has air around its name, else as many as have that, and how many more there are", () => {
		// 310 wide and 358 high, as on a phone.
		assert.deepEqual([rows(0.5, 5), rows(0.5, 8)], [5, 8]);
		assert.equal(rows(0.5, 40), 8);
		assert.equal(rows(0.25, 40), 3);
	});
	it("are none where a count of the others would have no room", () => {
		const on = (many: number, h: number) => rowsOn({ w: 620, h }, usual(0.4), { ...PLAIN, many, of: "notes" }).rows;
		assert.deepEqual([on(12, 600), on(12, 400), on(5, 320), on(1, 320)], [4, 1, 0, 1]);
	});
	it("have a line of what each says as soon as that has room with air around it", () => {
		const wordy = (zoom: number, many: number) => rowsOn(GROUP, usual(zoom), { ...PLAIN, many, of: "notes" }).isWordy;
		assert.deepEqual([wordy(0.22, 5), wordy(0.45, 5), wordy(0.6, 5)], [false, false, true]);
		assert.deepEqual([wordy(0.5, 4), wordy(0.6, 12)], [true, false]);
	});
	it("never say that there is one more: that has the room itself", () => {
		for (const zoom of ZOOMS) {
			for (const many of [2, 5, 9]) {
				assert.notEqual(many - rows(zoom, many), 1, `${many} at ${zoom}`);
			}
		}
	});
	it("never get fewer as one comes nearer, however large the card is and the letters are", () => {
		const cards = [GROUP, { w: 280, h: 700 }, { w: 340, h: 480 }, { w: 900, h: 600 }];
		const kinds = (["notes", "agents"] as const).flatMap((of) => [4, 90].map((many) => ({ of, many })));
		for (const letters of [1, 1.3, 1.5]) {
			for (const card of cards) {
				const some = ZOOMS.filter((zoom) => zoom * card.w >= 90 * letters);
				for (const kind of kinds) {
					const seen = some.map((zoom) => {
						const isNarrow = (zoom * card.w) / letters < 130;
						return rowsOn(card, { zoom, letters }, { corner: 14, name: "What the crew says", isNarrow, ...kind })
							.rows;
					});
					const sorted = seen.toSorted((a, b) => a - b);
					assert.deepEqual(seen, sorted, `${JSON.stringify(kind)} on ${card.w} with ${letters}`);
				}
			}
		}
	});
	it("are there on a narrow card too, below its name: some of a group's notes, and a cell's agents if all have room", () => {
		const narrow = (of: "notes" | "agents", many: number) => {
			const how = { corner: 14, name: "What comes next", isNarrow: true, many, of };
			return rowsOn({ w: 420, h: 700 }, usual(125 / 420), how);
		};
		assert.deepEqual([narrow("notes", 9).rows, narrow("notes", 2).rows], [2, 2]);
		assert.deepEqual([narrow("agents", 9).rows, narrow("agents", 3).rows], [0, 3]);
		assert.deepEqual([narrow("notes", 2).named, narrow("agents", 3).named], [2, 2]);
	});
	it("are faces alone on a small cell, as many as stand in two lines", () => {
		const faces = (wide: number, letters = 1) => facesOn({ w: 420, h: 440 }, { zoom: wide / 420, letters }, 14);
		assert.deepEqual([faces(60), faces(95), faces(125), faces(125, 1.5)], [0, 3, 8, 3]);
	});
	it("are more in a cell, whose agents are rather seen than hit", () => {
		const both = (["notes", "agents"] as const).map(
			(of) => rowsOn(GROUP, usual(0.7), { ...PLAIN, many: 40, of }).rows,
		);
		assert.ok(sure(both[0]) < sure(both[1]), `${both}`);
	});
	it("have their count beside the name only where that needs no line more for it", () => {
		const low = (name: string) =>
			rowsOn({ w: 620, h: 500 }, usual(0.29), { corner: 8, many: 5, name, of: "notes", isNarrow: false });
		assert.deepEqual([low("Shelf").isCounted, low("What comes next").isCounted], [true, false]);
		assert.deepEqual([low("What comes next").named, low("What comes next").rows], [1, 1]);
		// And where its longest word would have to be smaller for it.
		const on = (wide: number) =>
			rowsOn(GROUP, usual(wide / GROUP.w), { ...PLAIN, name: "Reference", many: 4, of: "notes" });
		assert.deepEqual([on(124).isCounted, on(150).isCounted], [false, true]);
	});
	it("say less with larger letters, and are fewer with rounder corners", () => {
		const wordy = (letters: number) =>
			rowsOn(GROUP, { zoom: 0.5, letters }, { ...PLAIN, many: 4, of: "notes" }).isWordy;
		assert.deepEqual([wordy(1), wordy(1.5)], [true, false]);
		assert.ok(rows(0.5, 40, 1, 60) < rows(0.5, 40));
	});
	it("come from where a name has room beside its sign", () => {
		assert.deepEqual([isWide(GROUP, usual(0.2), false), isWide(GROUP, usual(0.22), false)], [false, true]);
		assert.equal(isWide(GROUP, usual(0.2), true), true);
	});
});

describe("the words on a card", () => {
	/** An agent's card so wide on the screen, and as high for that as a usual one. */
	const on = (
		wide: number,
		{
			h = CARD.h,
			letters = 1,
			...more
		}: Partial<Parameters<typeof agentOn>[2]> & { h?: number; letters?: number } = {},
	) =>
		agentOn(
			{ w: CARD.w, h },
			{ zoom: wide / CARD.w, letters },
			{ corner: 14, asked: 3, came: "more", works: false, ...more },
		);
	it("have most of it for what came of what an agent was asked, which itself is a line", () => {
		assert.deepEqual([on(250).asked, on(120).asked], [1, 0]);
		assert.ok(on(250).came > 13 && on(120).came > 6, JSON.stringify([on(250), on(120)]));
		// It stands in up to three where nothing came of it, and what an agent is there for in as many as it has.
		assert.deepEqual([on(250, { came: undefined }).asked, on(250, { came: undefined, asked: 2 }).asked], [3, 2]);
		// A question says by itself what it is about.
		assert.equal(on(250, { came: "question" }).asked, 0);
		assert.equal(on(250, { asked: 0 }).asked, 0);
		// What it asks while it goes on is there on a narrow card, too.
		assert.equal(on(120, { asked: 1, calls: true }).asked, 1);
	});
	it("are none on a small card, and on a low one a line with room for all of it", () => {
		assert.deepEqual([on(100).came, on(100, { came: undefined }).asked], [0, 0]);
		// As wide as one, and so low that a second line stood half in it.
		const low = { h: 200 };
		assert.deepEqual([on(157, low).came, on(157, { ...low, came: undefined }).asked], [0, 0]);
		assert.deepEqual([on(210, { ...low, came: undefined }).asked, on(210, low).came], [1, 0]);
		assert.ok(on(210, { ...low, came: "question" }).came >= 1.5);
	});
	it("are what else has room: its role, how it does in a word, what it does now, and its foot", () => {
		const has = (wide: number, more = {}) => {
			const { role, word, now, foot } = on(wide, more);
			return [role, word, now, foot];
		};
		assert.deepEqual(has(120, { works: true }), [false, false, false, false]);
		assert.deepEqual(has(140, { works: true }), [true, false, true, false]);
		assert.deepEqual(has(170, { works: true }), [true, false, true, true]);
		assert.deepEqual(
			[has(200), has(200, { letters: 1.5 })],
			[
				[true, true, false, true],
				[true, false, false, false],
			],
		);
		// What it does now takes its room from what came of it.
		assert.ok(on(250, { works: true }).came < on(250).came - 1.5);
	});
	it("are no fewer as one comes nearer", () => {
		const some = ZOOMS.filter((zoom) => zoom * CARD.w >= 90 && zoom < 0.69);
		for (const more of [{}, { works: true }, { came: "question" as const }, { came: undefined }]) {
			const lines = some.map((zoom) => {
				const { asked, came, now, foot } = on(zoom * CARD.w, more);
				return asked + Math.floor(came / 1.5) + Number(now) + Number(foot);
			});
			const wide = some.findIndex((zoom) => zoom * CARD.w >= 130);
			// A name that goes beside its face there makes room.
			for (const part of [lines.slice(0, wide), lines.slice(wide)]) {
				for (const [n, each] of part.entries()) {
					assert.ok(each >= Math.max(...part.slice(0, n), 0) - 1, JSON.stringify([more, lines]));
				}
			}
		}
	});
	it("are a name alone from far away, in as many lines as fit: where that cuts it below its sign, without that", () => {
		const [note, face] = [
			{ w: 340, h: 300 },
			{ corner: 14, name: LATE, above: "face" },
		] as const;
		const lines = (wide: number, name: string, yields = true) =>
			briefOn(note, usual(wide / note.w), { corner: 14, name, above: "sign", yields });
		assert.deepEqual([lines(48, LATE), lines(48, "Shelf"), lines(60, LATE), lines(75, LATE)], [-2, 1, -3, 3]);
		// Beside its sign stands how a cell does.
		assert.equal(lines(48, LATE, false), 1);
		assert.deepEqual([briefOn(CARD, usual(50 / CARD.w), face), briefOn(CARD, usual(75 / CARD.w), face)], [2, 3]);
		assert.equal(briefOn({ w: 420, h: 160 }, usual(60 / 420), face), 0);
	});
	it("are a question with its answers where each of them has room, and what else one should know where that has some", () => {
		const asks = ({ question = 28, more = 0, choices = [5, 5], high = 15, isFinger = false } = {}) =>
			answersOn(CARD, usual(0.5), {
				corner: 14,
				isFinger,
				high,
				question,
				more,
				choices: choices.map((letters) => ({ letters, isSuggested: letters === 5 })),
			});
		assert.deepEqual(
			[asks(), asks({ more: 60 }), asks({ more: 240 })],
			[
				[6, 0],
				[3, 3],
				[6, 0],
			],
		);
		// For a finger they are higher, and leave less for the words.
		assert.deepEqual(asks({ isFinger: true }), [4, 0]);
		// Too long a question, too little room, or answers that take all of it: then it is the words alone.
		const none = [asks({ question: 240 }), asks({ high: 6 }), asks({ choices: [80, 80, 80] })];
		for (const one of none) {
			assert.deepEqual(one, [0, 0]);
		}
		// Those that don't fit beside each other are below each other.
		assert.deepEqual(
			[asks({ choices: [14, 14] }), asks({ choices: [14, 14, 14] })],
			[
				[4, 0],
				[2, 0],
			],
		);
	});
	it("never have a name broken within a word: it is a little smaller for the longest one, or that ends with dots", () => {
		const named = (wide: number, name: string) =>
			nameOn({ w: 340, h: 300 }, usual(wide / 340), { corner: 14, name, how: "alone" });
		assert.equal(named(75, "Roadmap"), "1.00 Roadmap");
		assert.match(named(57, "Roadmap"), /^0\.(?:8[6-9]|9\d) Roadmap$/u);
		assert.equal(named(47, "Roadmap"), "0.86 Road…");
		assert.match(named(60, "Timetables of the ferries"), /^0\.86 Timet\S*… of the ferries$/u);
		// None shrinks as one comes nearer.
		const sizes = ZOOMS.map((zoom) => Number(named(zoom * 340, "Timetables").split(" ")[0]));
		assert.deepEqual(
			sizes,
			sizes.toSorted((a, b) => a - b),
		);
	});
	it("have a name in as many lines as its words take, wide letters and narrow ones", () => {
		const beside = (name: string, wide: number) => noteOn({ w: wide, h: 300 }, usual(1), { corner: 0, name }).named;
		assert.deepEqual([beside("What comes next", 190), beside("What comes next", 145)], [1, 2]);
		assert.deepEqual([beside("Till it is lit", 135), beside("Mammoth", 135)], [1, 1]);
	});
	it("begin below a note's name, which has a second line where it needs one", () => {
		const note = (zoom: number, name: string, letters = 1) => noteOn(CARD, { zoom, letters }, { corner: 14, name });
		const [short, long] = ["Roadmap", "What the crew says about the signs"];
		assert.deepEqual([note(0.4, short).named, note(0.4, long).named, note(0.4, long.repeat(9)).named], [1, 2, 2]);
		// A small one and a low one have their name alone.
		assert.deepEqual(
			[note(0.26, short).begins, note(0.24, short).begins, note(0.26, short, 1.5).begins],
			[true, false, false],
		);
		assert.equal(noteOn({ w: 420, h: 250 }, usual(0.4), { corner: 14, name: "Roadmap" }).begins, false);
	});
	it("have as much room as is within the edges, which are wider the wider a card is", () => {
		const { wide, high } = insideOn(CARD, usual(300 / CARD.w), 14);
		assert.deepEqual([Math.round(wide * 12.5), Math.round(high * 12.5)], [262, 371]);
		assert.ok(insideOn(CARD, usual(300 / CARD.w), 60).wide < wide);
	});
});
