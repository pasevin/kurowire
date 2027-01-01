// Cards on their way to where they were put: where the grid has them at once, and where they are drawn meanwhile.
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import type { Box, Placed } from "../geometry.ts";
import { BoxStore } from "../stores/boxes.ts";
import { sure } from "../sure.ts";
import "./proof.ts";

const card = (id: string, x: number, y = 0, w = 300): Placed => ({ id, x, y, w, h: 300 });

describe("cards that were put elsewhere", () => {
	/** What is drawn in the next picture, and when the last one was. */
	let waiting: ((at: number) => void)[] = [];
	let clock = 0;
	const given = globalThis as { requestAnimationFrame?: unknown; cancelAnimationFrame?: unknown };
	const before = { ...given };
	beforeEach(() => {
		waiting = [];
		clock = 0;
		given.requestAnimationFrame = (then: (at: number) => void) => waiting.push(then);
		given.cancelAnimationFrame = (id: number) => {
			waiting[id - 1] = () => undefined;
		};
		mock.method(performance, "now", () => clock);
	});
	afterEach(() => {
		given.requestAnimationFrame = before.requestAnimationFrame;
		given.cancelAnimationFrame = before.cancelAnimationFrame;
		mock.restoreAll();
	});
	/** Draws pictures for `ms`, each 20 after the last. */
	const pass = (ms: number) => {
		for (const end = clock + ms; clock < end; ) {
			clock += 20;
			const now = waiting;
			waiting = [];
			for (const then of now) {
				then(clock);
			}
		}
	};
	/** Cards that have been on a grid for a while, of which one sees all, or so much. */
	const stand = (boxes: readonly Placed[], sees: (way: Box) => boolean = () => true) => {
		const store = new BoxStore(sees);
		store.base(boxes);
		pass(2000);
		return store;
	};
	const at = (store: BoxStore, id: string) => sure(store.drawnOf(id)).x;

	it("have their new place at once, and are drawn on their way there, softly and to the end", () => {
		const store = stand([card("a", 0), card("b", 400)]);
		let pictures = 0;
		let came = 0;
		store.onDrawn(() => {
			pictures += 1;
		});
		store.arrives.subscribe(() => {
			came += 1;
		});
		store.base([card("a", 1000), card("b", 400)]);
		assert.deepEqual([store.of("a")?.x, store.all()[0]?.x, at(store, "a"), at(store, "b")], [1000, 1000, 0, 400]);
		assert.deepEqual([...store.moving], ["a"]);
		const seen: number[] = [];
		for (let n = 0; n < 40; n++) {
			pass(20);
			seen.push(at(store, "a"));
		}
		const steps = seen.slice(1).map((x, n) => x - sure(seen[n]));
		assert.ok(steps.every((step) => step >= 0) && Math.max(...steps) < 120, `it jumped: ${steps.map(Math.round)}`);
		assert.ok(sure(steps[0]) < 20 && seen.some((x) => x > 300 && x < 700), `${seen.map(Math.round)}`);
		assert.deepEqual([at(store, "a"), store.moving.size, came], [1000, 0, 1]);
		// There, nothing runs any more.
		const last = pictures;
		pass(1000);
		assert.equal(pictures, last);
		assert.equal(waiting.length, 0);
	});
	it("go on from where they are as they are put elsewhere again, without a stop", () => {
		const store = stand([card("a", 0)]);
		store.base([card("a", 1000)]);
		pass(200);
		const there = at(store, "a");
		assert.ok(there > 100 && there < 900, `${there}`);
		store.base([card("a", 0, 800)]);
		assert.equal(at(store, "a"), there);
		pass(40);
		const now = sure(store.drawnOf("a"));
		assert.ok(now.x < there - 20 && now.y > 20, JSON.stringify(now));
		pass(700);
		assert.deepEqual([at(store, "a"), store.drawnOf("a")?.y], [0, 800]);
	});
	it("are there at once where nobody sees them go", () => {
		const store = stand([card("a", 0), card("b", 0)], ({ x }) => x >= 0);
		store.base([card("a", 900), card("b", -900)]);
		assert.deepEqual([...store.moving], ["a"]);
		assert.equal(at(store, "b"), -900);
	});
	it("are there at once while the person moves something, and so are those on their way", () => {
		const store = stand([card("a", 0), card("b", 0), card("c", 0)]);
		store.base([card("a", 1000), card("b", 0), card("c", 0)]);
		pass(100);
		store.drag([card("b", 50)]);
		assert.deepEqual([at(store, "a"), at(store, "b"), [...store.moving]], [1000, 50, ["b"]]);
		store.base([card("a", 1000), card("b", 0), card("c", 1000)]);
		assert.equal(at(store, "c"), 1000);
		// What the person moved is where they let it go: nothing glides to there.
		store.base([card("a", 1000), card("b", 50), card("c", 1000)]);
		store.drop(["b"]);
		assert.deepEqual([at(store, "b"), store.moving.size], [50, 0]);
	});
	it("stay where they are caught, and go on once they are let go without a move", () => {
		const store = stand([card("a", 0), card("b", 0)]);
		store.base([card("a", 1000), card("b", 1000)]);
		pass(200);
		const there = at(store, "a");
		store.hold(["a"]);
		pass(200);
		assert.deepEqual([at(store, "a"), store.of("a")?.x], [there, there]);
		assert.ok(at(store, "b") > there, "the other one stood still, too");
		// Put elsewhere once more, it stays in the hand.
		store.base([card("a", 2000), card("b", 1000)]);
		assert.equal(at(store, "a"), there);
		// Nor does it go as the grid has what was moved before it.
		store.drop(["b"]);
		assert.equal(at(store, "a"), there);
		store.drop();
		assert.deepEqual([at(store, "a"), store.of("a")?.x], [there, 2000]);
		pass(700);
		assert.equal(at(store, "a"), 2000);
	});
	it("go into the group they were put in, and come out of it again", () => {
		const store = stand([card("a", 0), card("b", 400)]);
		const group = card("g", 400, 0, 600);
		const within = new Map([
			["a", "g"],
			["b", "g"],
		]);
		store.base([group], { within });
		const ids = () => store.leaving().map(({ id }) => id);
		assert.deepEqual([ids(), store.of("a"), at(store, "a")], [["a", "b"], undefined, 0]);
		const list = store.leaving();
		pass(300);
		assert.equal(store.leaving(), list);
		assert.ok(at(store, "a") > 300 && at(store, "a") <= 550, `${at(store, "a")}`);
		pass(400);
		assert.deepEqual([ids(), store.drawnOf("a"), store.all()], [[], undefined, [group]]);
		store.base([card("a", -500), card("b", 400)]);
		assert.deepEqual([at(store, "a"), ids()], [550, []]);
		pass(700);
		assert.equal(at(store, "a"), -500);
	});
	it("are there at once where they have only just come, and were put where they belong", () => {
		const store = stand([card("a", 0)]);
		store.base([card("a", 0), card("b", 400)]);
		pass(300);
		store.base([card("a", 0), card("b", 2000)]);
		assert.deepEqual([at(store, "b"), store.moving.size], [2000, 0]);
		pass(1200);
		store.base([card("a", 0), card("b", 0)]);
		assert.equal(at(store, "b"), 2000, "it isn't new any more");
		// Gone and back, it is again.
		store.base([card("a", 0)]);
		store.base([card("a", 0), card("b", 400)]);
		store.base([card("a", 0), card("b", 2000)]);
		assert.deepEqual([at(store, "b"), store.moving.size], [2000, 0]);
	});
	it("go into their group where that is by now, and are gone as one looks at another sector", () => {
		const within = new Map([["a", "g"]]);
		const store = stand([card("a", 0), card("g", 1000, 0, 500)]);
		store.base([card("g", 1000, 0, 500)], { within });
		pass(200);
		const there = at(store, "a");
		// As a script does: put together, and that put elsewhere at once.
		store.base([card("g", 5000, 0, 500)], { within });
		assert.equal(at(store, "a"), there, "it set off anew");
		pass(580);
		assert.ok(Math.abs(at(store, "a") - 5100) < 5, `it goes to ${at(store, "a")}`);
		pass(40);
		assert.deepEqual(store.leaving(), []);
		// What is over stays over, wherever the group goes.
		store.base([card("g", 0, 0, 500)], { within });
		assert.deepEqual(store.leaving(), []);

		const other = stand([card("a", 0), card("g", 1000, 0, 500)]);
		other.base([card("g", 1000, 0, 500)], { within });
		pass(200);
		assert.equal(other.leaving().length, 1);
		other.base([card("of another sector", 0)], { within });
		assert.deepEqual([other.leaving(), other.moving.size], [[], 0]);
	});
	it("are at once where the person has them put at one go, for whatever asks, and go there", () => {
		const store = stand([card("a", 0), card("b", 0)]);
		const to = [card("a", 1000), card("b", 2000)];
		store.go(to);
		assert.deepEqual([store.all().map(({ x }) => x), at(store, "a"), at(store, "b")], [[1000, 2000], 0, 0]);
		pass(200);
		const there = at(store, "a");
		assert.ok(there > 0 && there < 1000);
		// The grid has them: they go on as they were.
		store.base(to);
		store.drop(["a", "b"]);
		assert.equal(at(store, "a"), there);
		pass(420);
		assert.deepEqual([at(store, "a"), at(store, "b"), store.moving.size], [1000, 2000, 0]);
		// Refused, they come back.
		store.go([card("a", 3000)]);
		pass(700);
		store.drop(["a"]);
		assert.deepEqual([store.of("a")?.x, at(store, "a")], [1000, 3000]);
		pass(700);
		assert.equal(at(store, "a"), 1000);
	});
	it("stay where the person has put them while another one is moved, until the grid has them", () => {
		const store = stand([card("a", 0), card("b", 0)]);
		store.go([card("a", 1000), card("b", 2000)]);
		pass(100);
		store.drag([card("a", 1020)]);
		assert.deepEqual([at(store, "a"), at(store, "b")], [1020, 2000]);
		store.base([card("a", 1000), card("b", 2000)]);
		store.drop(["b"]);
		assert.deepEqual([at(store, "a"), at(store, "b"), [...store.dragging]], [1020, 2000, ["a"]]);
		store.base([card("a", 1020), card("b", 2000)]);
		store.drop();
		assert.deepEqual([at(store, "a"), at(store, "b"), store.moving.size], [1020, 2000, 0]);
		// And nothing is held back by then.
		store.base([card("a", 0), card("b", 2000)]);
		assert.deepEqual([...store.moving], ["a"]);
	});
	it("are gone at once where they were taken off the grid", () => {
		const store = stand([card("a", 0), card("b", 0)]);
		store.base([card("a", 1000), card("b", 0)]);
		store.base([card("b", 0)]);
		assert.deepEqual([store.leaving(), store.moving.size, store.drawnOf("a")], [[], 0, undefined]);
	});
});
