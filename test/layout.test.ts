// The links' lines, snapping, fitting and tidying.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	type Box,
	type Camera,
	centreOf,
	fitted,
	inside,
	isLookedAt,
	overlapping,
	type Placed,
	snapped,
	tidied,
	toGrid,
	toShow,
	type ViewSize,
	viewOf,
	zoomedTo,
} from "../geometry.ts";
import { pinched } from "../grid/pinch.ts";
import { Roll } from "../grid/stage.ts";
import { type Route, Router, routed } from "../routing.ts";
import { foundAgain, framed, framedOne, leftAt, NEAR } from "../stores/framing.ts";
import "./proof.ts";
import { sure } from "../sure.ts";

const card = (id: string, x: number, y: number): Placed => ({ id, x, y, w: 420, h: 520 });
const wire = (a: string, b: string) => ({ key: `${a}-${b}`, a, b });

const right = (route: Route) =>
	route.points
		.slice(1)
		.every((to, index) => to.x === sure(route.points[index]).x || to.y === sure(route.points[index]).y);
const through = (route: Route, box: Box) =>
	route.points.slice(1).some((to, index) => {
		const from = sure(route.points[index]);
		return overlapping(
			{
				x: Math.min(from.x, to.x),
				y: Math.min(from.y, to.y),
				w: Math.abs(from.x - to.x),
				h: Math.abs(from.y - to.y),
			},
			{ x: box.x + 2, y: box.y + 2, w: box.w - 4, h: box.h - 4 },
		);
	});

/** Numbers from 0 to 1 that look like chance, the same ones each time. */
function chanceOf(first: number): () => number {
	let seed = first;
	return () => {
		seed = (seed * 16_807) % 2_147_483_647;
		return seed / 2_147_483_647;
	};
}

describe("a link's line", () => {
	it("is straight between cards side by side", () => {
		const [route] = routed([card("a", 0, 0), card("b", 600, 0)], [wire("a", "b")]);
		assert.deepEqual(sure(route).points, [
			{ x: 420, y: 260 },
			{ x: 600, y: 260 },
		]);
	});
	it("goes around a card in between, at right angles", () => {
		const cards = [card("a", 0, 0), card("wall", 600, 0), card("b", 1200, 0)];
		const [route] = routed(cards, [wire("a", "b")]);
		assert.ok(right(sure(route)));
		assert.ok(!through(sure(route), sure(cards[1])), JSON.stringify(sure(route).points));
	});
	it("spreads links that share a side, in the order of their other ends", () => {
		const routes = routed(
			[card("a", 0, 600), card("b", 700, 0), card("c", 700, 600), card("d", 700, 1200)],
			[wire("a", "d"), wire("a", "b"), wire("a", "c")],
		);
		const starts = Object.fromEntries(routes.map((route) => [route.key, sure(route.points[0]).y]));
		assert.ok(sure(starts["a-b"]) < sure(starts["a-c"]) && sure(starts["a-c"]) < sure(starts["a-d"]));
	});
	it("never cuts through a card, over many layouts, and stays quick", () => {
		const random = chanceOf(7);
		const began = performance.now();
		let routes = 0;
		for (let layout = 0; layout < 40; layout++) {
			const cards: Placed[] = [];
			for (let tries = 0; cards.length < 14 && tries < 400; tries++) {
				const next = card(`c${cards.length}`, Math.round(random() * 160) * 20, Math.round(random() * 140) * 20);
				const roomy = { x: next.x - 60, y: next.y - 60, w: next.w + 120, h: next.h + 120 };
				if (!cards.some((box) => overlapping(box, roomy))) {
					cards.push(next);
				}
			}
			const wires = cards.flatMap((from, index) =>
				cards.slice(index + 1, index + 4).map((to) => wire(from.id, to.id)),
			);
			const drawn = routed(cards, wires);
			routes += drawn.length;
			for (const route of drawn) {
				assert.ok(right(route), `${route.key} slants`);
				const hit = cards.find((box) => through(route, box));
				assert.equal(
					hit,
					undefined,
					`layout ${layout}: ${route.key} cuts ${hit?.id}: ${JSON.stringify(route.points)}`,
				);
			}
		}
		const each = (performance.now() - began) / 40;
		assert.ok(routes > 800 && each < 120, `${routes} routes, ${each.toFixed(1)} ms a layout`);
	});
});

describe("a grid's lines, from one look to the next", () => {
	const chance = chanceOf(11);
	const some = (most: number) => Math.floor(chance() * most);
	const anywhere = (id: string) => card(id, some(200) * 20, some(160) * 20);
	/** A grid of 24 cards somewhere, each linked with the next two. */
	const crowd = () => {
		const cards = Array.from({ length: 24 }, (_, n) => anywhere(`c${n}`));
		const wires = cards.flatMap(({ id }, n) =>
			[n + 1, n + 2].flatMap((next) => (cards[next] === undefined ? [] : [wire(id, sure(cards[next]).id)])),
		);
		return { cards, wires };
	};
	/** The same cards with one of them moved, sized or gone, or with another one; now and then as they are. */
	const changed = (cards: readonly Placed[], name: string): readonly Placed[] => {
		const at = some(cards.length);
		const one = sure(cards[at]);
		switch (some(5)) {
			case 0:
				return cards.with(at, { ...one, x: one.x + (some(41) - 20) * 20, y: one.y + (some(41) - 20) * 20 });
			case 1:
				return cards.with(at, { ...one, w: 320 + some(20) * 20, h: 220 + some(20) * 20 });
			case 2:
				return cards.toSpliced(at, 1);
			case 3:
				return [...cards, anywhere(name)];
			default:
				return cards;
		}
	};
	it("are those a search from nothing finds, whatever was moved, sized, added or taken off", () => {
		const router = new Router();
		let { cards, wires }: { cards: readonly Placed[]; wires: ReturnType<typeof wire>[] } = crowd();
		for (let look = 0; look < 120; look++) {
			cards = changed(cards, `new${look}`);
			if (some(3) === 0) {
				wires = [...wires.toSpliced(some(wires.length), 1), wire(sure(cards[some(12)]).id, sure(cards.at(-1)).id)];
			}
			assert.deepEqual(
				router.routes(cards, wires, undefined, Number.POSITIVE_INFINITY),
				routed(cards, wires),
				`look ${look}`,
			);
		}
	});
	it("are looked for some at a time where there are many, and go straight until then", () => {
		const router = new Router();
		const { cards, wires } = crowd();
		const all = routed(cards, wires);
		const first = router.routes(cards, wires, undefined, 0);
		assert.ok(router.isLate && first.length === all.length);
		assert.ok(
			first.every((route) => right(route) && route.points.length <= 4),
			"one wasn't straight",
		);
		assert.deepEqual(router.routes(cards, wires, undefined, Number.POSITIVE_INFINITY), all);
		assert.equal(router.isLate, false);
		// Found once, they are there at once.
		assert.deepEqual(router.routes(cards, wires, undefined, 0), all);
		assert.equal(router.isLate, false);
	});
	it("stay as they are while a card is moved over them, but for its own, which go straight there", () => {
		const router = new Router();
		const { cards, wires } = crowd();
		const before = router.routes(cards, wires, undefined, Number.POSITIVE_INFINITY);
		const [one] = cards;
		const at = sure(one);
		const isIts = ({ a, b }: { a: string; b: string }) => a === at.id || b === at.id;
		for (let step = 1; step < 30; step++) {
			const moved = cards.with(0, { ...at, x: at.x + step * 60, y: at.y + step * 40 });
			const now = router.routes(moved, wires, new Set([at.id]));
			const anew = now.filter((route, n) => !isIts(sure(wires[n])) && route !== before[n]);
			assert.deepEqual(anew, [], "of others");
			const own = now.filter((_, n) => isIts(sure(wires[n])));
			assert.ok(own.length > 0 && own.every((route) => right(route) && route.points.length <= 4));
		}
		const rests = cards.with(0, { ...at, x: at.x + 1800, y: at.y + 1200 });
		const settled = router.routes(rests, wires, undefined, Number.POSITIVE_INFINITY);
		assert.deepEqual(settled, routed(rests, wires), "and around the cards again as it rests");
	});
	it("go to where a card is that was put elsewhere while another one is on the move", () => {
		const router = new Router();
		const { cards, wires } = crowd();
		router.routes(cards, wires, undefined, Number.POSITIVE_INFINITY);
		const at = 10;
		const put = { ...sure(cards[at]), x: 9000, y: 9000 };
		const now = router.routes(cards.with(at, put), wires, new Set([sure(cards[0]).id]));
		const ends = now.flatMap(({ points }, n) => {
			const { a, b } = sure(wires[n]);
			return [...(a === put.id ? [sure(points[0])] : []), ...(b === put.id ? [sure(points.at(-1))] : [])];
		});
		assert.ok(ends.length > 1);
		assert.deepEqual(
			ends.filter((end) => !inside(put, end)),
			[],
		);
	});
});

describe("snapping", () => {
	const other = card("b", 1000, 300);
	it("aligns with a near edge and shows the guide", () => {
		const { dx, dy, guides } = snapped({ x: 500, y: 296, w: 420, h: 520 }, [other], 20, 6);
		assert.deepEqual([dx, dy], [0, 4]);
		assert.equal(sure(guides[0]).at, 300);
	});
	it("takes the grid with nothing near", () => {
		assert.deepEqual(snapped({ x: 33, y: 47, w: 100, h: 100 }, [], 20, 6), { dx: 7, dy: -7, guides: [] });
	});
});

it("moves the view as far as it must to show a card whole, and no further", () => {
	const insets = { top: 10, right: 20, bottom: 30, left: 40 };
	const view = { x: 0, y: 0, w: 1000, h: 600 };
	assert.deepEqual(toShow({ x: 100, y: 100, w: 200, h: 200 }, view, 1, insets), { x: 0, y: 0 });
	assert.deepEqual(toShow({ x: 900, y: 500, w: 200, h: 200 }, view, 1, insets), { x: 120, y: 130 });
	assert.deepEqual(toShow({ x: -50, y: 0, w: 200, h: 200 }, view, 2, insets), { x: -70, y: -5 });
	assert.deepEqual(toShow({ x: 500, y: 100, w: 2000, h: 200 }, view, 1, insets), { x: 460, y: 0 }, "its start");
});
it("zooms about the pointer, and fits clear of the controls", () => {
	const zoomed = zoomedTo({ x: 10, y: 20, zoom: 1 }, 0.5, { x: 100, y: 80 });
	assert.deepEqual(toGrid(zoomed, { x: 100, y: 80 }), { x: 110, y: 100 });
	const cards = [card("a", 0, 0), card("b", 2000, 900)];
	const camera = fitted(cards, { width: 1200, height: 800 }, { top: 60, right: 40, bottom: 90, left: 40 });
	assert.ok(toGrid(camera, { x: 40, y: 60 }).x <= 0 && toGrid(camera, { x: 40, y: 60 }).y <= 0);
	assert.ok(toGrid(camera, { x: 1160, y: 710 }).x >= 2420 && toGrid(camera, { x: 1160, y: 710 }).y >= 1420);
});

describe("a view one left", () => {
	const size = { width: 1200, height: 800 };
	const cards = [card("a", 0, 0), card("b", 1000, 0)];
	const all = framed(cards, size);
	it("that was fitted to all is fitted to all there is then", () => {
		assert.equal(foundAgain(leftAt(all, size, cards), size, cards), undefined);
	});
	it("one chose oneself is the same as long as all of it is in sight, though a card moved or the window is another", () => {
		const chosen = { x: all.x - 300, y: all.y - 200, zoom: all.zoom * 0.7 };
		const left = leftAt(chosen, size, cards);
		assert.deepEqual(foundAgain(left, size, cards), chosen);
		assert.deepEqual(foundAgain(left, size, [sure(cards[0]), card("b", 1040, 0)]), chosen);
		const wider = foundAgain(left, { width: 1300, height: 800 }, cards);
		assert.deepEqual(wider, { ...chosen, x: chosen.x - 50 / chosen.zoom }, "its middle stays there");
		assert.equal(foundAgain(left, size, [...cards, card("c", 5000, 0)]), undefined);
		const narrower = foundAgain(left, { width: 1000, height: 800 }, cards);
		assert.equal(narrower?.zoom, chosen.zoom, "it moves aside, as near as it was");
		assert.ok(narrower.x < 0 && narrower.x + 1000 / chosen.zoom > 1420);
		assert.equal(foundAgain(left, { width: 500, height: 800 }, cards), undefined);
	});
	it("goes with the card one looked at, and is none once that is gone or nothing was seen", () => {
		const near = framedOne(sure(cards[0]), size, 1);
		const left = leftAt(near, size, cards);
		assert.deepEqual(foundAgain(left, size, [...cards, card("c", 5000, 0)]), near);
		const moved = foundAgain(left, size, [card("a", 9000, 40)]);
		assert.deepEqual(moved, { ...near, x: near.x + 9000, y: near.y + 40 });
		assert.equal(foundAgain(left, size, [card("b", 1000, 0)]), undefined);
		assert.equal(foundAgain(leftAt({ x: 4000, y: 4000, zoom: 1 }, size, cards), size, cards), undefined);
	});
	it("of several stays while most of them are there, and doesn't go after the one in the middle", () => {
		const row = [card("a", 0, 0), card("b", 500, 0), card("c", 1000, 0), card("d", 6000, 0)];
		const view = { x: 0, y: -100, zoom: 0.8 };
		const left = leftAt(view, size, row);
		assert.deepEqual(foundAgain(left, size, [...row.filter(({ id }) => id !== "b"), card("b", 9000, 9000)]), view);
		const two = [card("b", 9000, 9000), card("c", 9500, 9000), sure(row[0])];
		assert.equal(foundAgain(left, size, two)?.y, 8900, "it stays with the one that is left at its edge");
	});
	it("always has a card in it, whatever became of the cards, and of the window", () => {
		// The same layouts each time: a simple generator, so that one that fails can be looked at.
		let last = 7;
		const between = (from: number, to: number) => {
			last = (last * 16_807) % 2_147_483_647;
			return from + (last / 2_147_483_647) * (to - from);
		};
		const oneOf = <T>(some: readonly T[]) => sure(some[Math.floor(between(0, some.length))]);
		const windows = [1680, 1380, 1100, 900, 700].map((width) => ({ width, height: width * 0.6 }));
		const changes: readonly ((row: readonly Placed[], main: string) => Placed[])[] = [
			(row) => [...row],
			(row, main) => row.map((one) => (one.id === main ? { ...one, x: one.x + 6000, y: one.y + 3000 } : one)),
			(row) => [...row, card("new", 4000, 0)],
			(row) => row.slice(1),
			(row) => row.map((one) => ({ ...one, x: one.x + 9000 })),
		];
		// What is seen between the bars over the grid.
		const isEmpty = (again: Camera, window: ViewSize, row: readonly Placed[]) =>
			!row.some((one) => isLookedAt(one, viewOf(again, window, { top: 60, right: 0, bottom: 64, left: 0 })));
		const empty: unknown[] = [];
		let kept = 0;
		for (let turn = 0; turn < 20_000; turn++) {
			const row = Array.from({ length: Math.ceil(between(0, 8)) }, (_, n) =>
				card(`c${n}`, (n % 3) * 520 + between(-40, 40), Math.floor(n / 3) * 620),
			);
			const [target, zoom, from, to] = [oneOf(row), between(0.4, 1.2), oneOf(windows), oneOf(windows)];
			const [x, y] = [target.x + between(-1200, 300) / zoom, target.y + between(-700, 300) / zoom];
			const left = leftAt({ x, y, zoom }, from, row);
			const now = oneOf(changes)(row, left.seen?.[0]?.id ?? "c0");
			const again = foundAgain(left, to, now);
			kept += again === undefined ? 0 : 1;
			if (again !== undefined && isEmpty(again, to, now)) {
				empty.push({ left, to, now, again });
			}
		}
		assert.equal(empty.length, 0, JSON.stringify(empty[0]));
		assert.ok(kept > 5000, `only ${kept} were kept`);
	});
	it("shows a card clear of the map, or its middle where the window is too small for it", () => {
		const [narrow, tiny] = [
			{ width: 760, height: 800 },
			{ width: 300, height: 300 },
		];
		const one = card("a", 0, 0);
		const { x, y, zoom } = framedOne(one, narrow, 1);
		// On the page the map begins 217 pixels from the right and 175 from the bottom, the dock 60.
		const [side, foot] = [(420 - x) * zoom, (520 - y) * zoom];
		assert.ok(side < 760 - 217 || foot < 800 - 175, `it reaches to ${side}, ${foot}`);
		assert.ok(-x * zoom > 0 && -y * zoom > 0 && side < 760 && foot < 800 - 60, "it isn't whole");
		assert.equal(framedOne(one, tiny, 0.2).zoom, NEAR);
	});
});

it("tidies into columns from the operator, nothing overlapping", () => {
	const cards = ["operator", "a", "b", "c", "d", "alone"].map((id, n) => card(id, n * 37, n * 11));
	const at = tidied(
		cards,
		[wire("operator", "a"), wire("operator", "b"), wire("a", "c"), wire("b", "d")],
		new Set(["operator"]),
	);
	const placed = cards.map((each) => ({ ...each, ...sure(at.get(each.id)) }));
	for (const [index, one] of placed.entries()) {
		for (const two of placed.slice(index + 1)) {
			assert.ok(!overlapping(one, two), `${one.id} over ${two.id}`);
		}
	}
	const x = (id: string) => centreOf(sure(placed.find((each) => each.id === id))).x;
	assert.ok(x("operator") < x("a") && x("a") === x("b") && x("a") < x("c"));
});

describe("what rolls out of a pinch", () => {
	/** Which of the turns `all` are more of the same, each `ms` after the one before. */
	const rolling = (all: readonly (readonly [dx: number, dy: number, ms?: number])[]) => {
		const roll = new Roll();
		let timeStamp = 0;
		return all.map(([deltaX, deltaY, ms = 16]) => {
			timeStamp += ms;
			return roll.goesOn({ deltaX, deltaY, shiftKey: false, timeStamp } as WheelEvent);
		});
	};
	it("gets weaker, one way and without a pause", () => {
		assert.deepEqual(
			rolling([
				[0, 30],
				[1, 24],
				[0, 26],
				[0, 12],
				[0, 5],
				[0, 1],
				[0, 1],
			]),
			Array.from({ length: 7 }, () => true),
		);
	});
	it("is a new swipe once it turns, gets stronger again, or comes after a few frames of nothing", () => {
		assert.deepEqual(
			rolling([
				[0, 30],
				[0, 20],
				[0, -6],
			]),
			[true, true, false],
		);
		assert.deepEqual(
			rolling([
				[0, 30],
				[0, 6],
				[0, 18],
			]),
			[true, true, false],
		);
		assert.deepEqual(
			rolling([
				[0, 30],
				[0, 6],
				[0, 6, 100],
			]),
			[true, true, false],
		);
	});
});

describe("two fingers on the grid", () => {
	const camera: Camera = { x: 100, y: -40, zoom: 0.8 };
	const from = [
		{ x: 200, y: 300 },
		{ x: 400, y: 300 },
	] as const;
	const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} isn't ${b}`);

	it("keep under them what was there, moved, spread, turned and all at once", () => {
		for (const to of [
			[
				{ x: 250, y: 360 },
				{ x: 450, y: 360 },
			],
			[
				{ x: 150, y: 300 },
				{ x: 450, y: 300 },
			],
			[
				{ x: 500, y: 100 },
				{ x: 760, y: 100 },
			],
		] as const) {
			const now = pinched(camera, from, to);
			for (const at of [0, 1] as const) {
				const [was, is] = [toGrid(camera, from[at]), toGrid(now, to[at])];
				near(was.x, is.x);
				near(was.y, is.y);
			}
		}
	});
	it("go no nearer and no further than the grid does, and what is between them stays there", () => {
		const middle = { x: 300, y: 300 };
		for (const half of [4000, 0]) {
			const now = pinched(camera, from, [
				{ x: 300 - half, y: 300 },
				{ x: 300 + half, y: 300 },
			]);
			assert.equal(now.zoom, zoomedTo(camera, half === 0 ? 0 : 99, middle).zoom);
			near(toGrid(now, middle).x, toGrid(camera, middle).x);
			near(toGrid(now, middle).y, toGrid(camera, middle).y);
		}
	});
});
