// The links' lines, snapping, fitting and tidying.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	type Box,
	centreOf,
	fitted,
	overlapping,
	type Placed,
	snapped,
	tidied,
	toGrid,
	toShow,
	zoomedTo,
} from "../geometry.ts";
import { type Route, routed } from "../routing.ts";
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
		let seed = 7;
		const random = () => {
			seed = (seed * 16_807) % 2_147_483_647;
			return seed / 2_147_483_647;
		};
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
