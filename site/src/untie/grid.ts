// The grid: the dark it is on, where everything has its place, and the lines between those who reach each other.
import { type Box, centreOf } from "../../../geometry.ts";
import { mix, part, soft } from "../easing.ts";
import type { Pen } from "./pen.ts";
import type { Sheet, View } from "./sheet.ts";
import { LINKS, type Place } from "./talk.ts";

/** Where a place is on the sheet; some have none on a narrow one. */
export function homeOf({ width, height, slim }: Sheet, { at, slim: narrow }: Place): Box | undefined {
	const spot = slim ? narrow : at;
	if (spot === undefined) {
		return undefined;
	}
	const [x, y, wide, high] = spot;
	// How much of the grid is to be seen, and which point of it is in the middle.
	const [across, down, midX, midY] = slim ? [1360, 2200, 0, 0] : [3440, 2060, 60, -70];
	const k = Math.min(width / across, height / down);
	// Where the sheet is taller than that, there is more room between the rows.
	const tall = Math.min(height / down, k * 1.3);
	// A little larger than in the app: it is small enough here.
	const [w, h] = [wide * k * 1.1, high * mix(k, tall, 0.5) * 1.1];
	return {
		x: width / 2 + (x + wide / 2 - midX) * k - w / 2,
		y: height / 2 + (y + high / 2 - midY) * tall - h / 2,
		w,
		h,
	};
}

/** The dark opens from the middle, with the grid's lines on it; `opens`: how far it is open. */
export function dark({ pen, width, height, slim }: Sheet, opens: number): void {
	if (opens <= 0) {
		return;
	}
	const edge = () => {
		pen.beginPath();
		pen.arc(width / 2, height / 2, Math.hypot(width, height) * 0.62 * opens, 0, Math.PI * 2);
	};
	pen.save();
	edge();
	pen.clip();
	pen.fillStyle = "#05070b";
	pen.fillRect(0, 0, width, height);
	const step = slim ? 22 : 30;
	for (let x = (width / 2) % step; x < width; x += step) {
		straight(pen, x, 0, x, height);
	}
	for (let y = (height / 2) % step; y < height; y += step) {
		straight(pen, 0, y, width, y);
	}
	pen.restore();
	if (opens < 1) {
		edge();
		stroke(pen, `rgb(53 220 255 / ${Math.round(70 * (1 - opens))}%)`, 3);
	}
}

function straight(pen: Pen, x: number, y: number, toX: number, toY: number): void {
	pen.beginPath();
	pen.moveTo(x, y);
	pen.lineTo(toX, toY);
	stroke(pen, "rgb(127 180 220 / 9%)", 1);
}

function stroke(pen: Pen, colour: string, width: number): void {
	pen.strokeStyle = colour;
	pen.lineWidth = width;
	pen.stroke();
}

/** The lines between all who have a place in `homes`, by their names. They come one after the other. */
export function links(sheet: Sheet, homes: ReadonlyMap<string, Box>, { p, time }: View): void {
	const drawn = part(p, 0.88, 0.98);
	if (drawn <= 0) {
		return;
	}
	const screen = sheet.slim ? "slim" : "wide";
	for (const [n, { from, to, live = false, only = screen }] of LINKS.entries()) {
		const [a, b] = [homes.get(from), homes.get(to)];
		if (only !== screen || a === undefined || b === undefined) {
			continue;
		}
		const late = (n % 6) * 0.08;
		link(sheet, a, b, soft(part(drawn, late, 0.6 + late)), live, time);
	}
}

/** One of them, `much` of it: out of the side that looks at the other, half way over to its side, and into it. */
function link({ pen, slim }: Sheet, a: Box, b: Box, much: number, live: boolean, time: number): void {
	const [from, to] = [centreOf(a), centreOf(b)];
	const sideways = Math.abs(to.x - from.x) > (a.w + b.w) / 2 + 6;
	const [right, down] = sideways ? [Math.sign(to.x - from.x), 0] : [0, Math.sign(to.y - from.y)];
	const [x, y] = [from.x + (right * a.w) / 2, from.y + (down * a.h) / 2];
	const [endX, endY] = [to.x - (right * b.w) / 2, to.y - (down * b.h) / 2];
	const [midX, midY] = [(x + endX) / 2, (y + endY) / 2];
	const turn = Math.min(9, Math.abs(endX - x) / 2, Math.abs(endY - y) / 2);
	pen.beginPath();
	pen.moveTo(x, y);
	if (sideways) {
		pen.arcTo(midX, y, midX, midY, turn);
		pen.arcTo(midX, endY, endX, endY, turn);
	} else {
		pen.arcTo(x, midY, midX, midY, turn);
		pen.arcTo(endX, midY, endX, endY, turn);
	}
	pen.lineTo(endX, endY);
	const long = Math.abs(endX - x) + Math.abs(endY - y);
	pen.setLineDash([long * much, long * 2]);
	if (live) {
		stroke(pen, "rgb(53 220 255 / 30%)", slim ? 5 : 8);
		// Once all of it is there, one sees the work run along it.
		if (much === 1) {
			pen.setLineDash([10, 6]);
			pen.lineDashOffset = -time * 34;
		}
		stroke(pen, "#35dcff", slim ? 1.6 : 2.4);
		pen.lineDashOffset = 0;
	} else {
		stroke(pen, "#35506a", slim ? 1.4 : 2);
	}
	pen.setLineDash([]);
}
