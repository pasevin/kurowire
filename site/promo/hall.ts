// The concert hall whose tickets the shop sells. It has as many seats as the crew wrote tests, so that the film can turn
// the ones into the others.

import { clamp } from "./easing.ts";
import type { Point } from "./pen.ts";

/** The tests, as they fill the picture: a dot each 30 pixels of 1920 by 1080. */
export const COLUMNS = 64;
export const LINES = 36;
export const SEATS = COLUMNS * LINES;

/** The plan of the hall, in its own units: how wide and how high it is, and where the middle of the stage is. */
export const PLAN = { w: 1000, h: 700 } as const;
export const STAGE = { x: PLAN.w / 2, y: -78 } as const;

type Seat = Point & { readonly row: number };
const ROWS = 33;
const radians = (degrees: number) => degrees * (Math.PI / 180);
/** Two aisles go down, and one across, after row 13. */
const AISLES = [radians(-18), radians(18)];
const farOf = (row: number) => 188 + row * 16.8 + (row >= 13 ? 24 : 0);
/** A row that curves round the stage up to the side walls, its seats so far apart. */
function rowOf(row: number, apart: number): readonly Seat[] {
	const radius = farOf(row);
	const reach = Math.min(radians(54), Math.asin(488 / Math.max(488, radius)));
	const step = apart / radius;
	const half = Math.floor(reach / step);
	return Array.from({ length: 2 * half + 1 }, (_, n) => (n - half) * step)
		.filter((turn) => AISLES.every((aisle) => Math.abs(turn - aisle) * radius >= 12))
		.map((turn) => ({ x: STAGE.x + Math.sin(turn) * radius, y: STAGE.y + Math.cos(turn) * radius, row }));
}
const planOf = (apart: number) => Array.from({ length: ROWS }, (_, row) => rowOf(row, apart)).flat();
/** Every seat. */
export const HALL: readonly Seat[] = (() => {
	// As close to each other as makes the number come out; the few too many leave the last row's ends.
	let apart = 8;
	while (planOf(apart + 0.01).length >= SEATS) {
		apart += 0.01;
	}
	const seats = planOf(apart);
	const ends = seats
		.filter(({ row }) => row === ROWS - 1)
		.sort((a, b) => Math.abs(b.x - STAGE.x) - Math.abs(a.x - STAGE.x));
	const spare = new Set(ends.slice(0, seats.length - SEATS));
	return seats.filter((seat) => !spare.has(seat));
})();

/** The seat that dot `n` of the tests becomes: at about the same place, so none crosses the whole picture. */
export const SEAT_OF: readonly number[] = (() => {
	const byX = HALL.map((seat, n) => ({ ...seat, n })).sort((a, b) => a.x - b.x);
	const seats = new Array<number>(SEATS);
	for (let column = 0; column < COLUMNS; column++) {
		const these = byX.slice(column * LINES, (column + 1) * LINES).sort((a, b) => a.y - b.y);
		for (const [line, { n }] of these.entries()) {
			seats[line * COLUMNS + column] = n;
		}
	}
	return seats;
})();

const chance = (n: number) => {
	const x = Math.sin(n * 91.7 + 47.3) * 24_634.6345;
	return x - Math.floor(x);
};
/** When each seat is sold, 0 to 1 of the sale: near the stage first, in twos and threes, never quite in order. */
export const SOLD_AT: readonly number[] = HALL.map(({ row, x }, n) => {
	const aside = Math.abs(x - STAGE.x) / STAGE.x;
	return clamp(0.05 + 0.4 * (row / ROWS) + 0.16 * aside + 0.42 * chance(Math.floor(n / 2.6)));
});
