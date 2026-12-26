// The grid that lies on the ground. As the threads are gone it has no end: a light runs out over it, from where its first
// card stands to the horizon.

import { clamp, mix, type Pair, part } from "../easing.ts";
import { type Point, trace } from "../pen.ts";
import { HOME } from "../way.ts";
import { type Camera, isAlongRoad, type Seen, seen } from "./camera.ts";
import { air, under as pen } from "./canvas.ts";

const COLOUR = "#7fb4dc";
/** Goes from `a` to `b` in so many pieces: a line of the grid is straight, but its light isn't even. */
function inPieces(a: Point, b: Point, parts: number, draw: (from: Seen, to: Seen, at: Point) => void): void {
	let from = seen(a.x, a.y, -9);
	for (let n = 1; n <= parts; n++) {
		const at = { x: mix(a.x, b.x, n / parts), y: mix(a.y, b.y, n / parts) };
		const to = seen(at.x, at.y, -9);
		if (from.k > 0 && to.k > 0) {
			draw(from, to, at);
		}
		from = to;
	}
}
function drawLine(a: Point, b: Point, alpha: number): void {
	inPieces(a, b, 24, (from, to) => {
		pen.globalAlpha = alpha * clamp(air(to.k) * 1.1);
		pen.lineWidth = Math.max(0.6, 1.1 * to.k);
		trace(pen, [from, to]);
		pen.stroke();
	});
}
/** The lines of the large squares are stronger. */
const strengthOf = (at: number) => (at % 200 === 0 ? 0.15 : 0.062);

/** The grid around what the camera looks at, `much` of it; and a mark for each day but those from `bare[0]` to `bare[1]`. */
export function drawGrid(view: Camera, much: number, bare: Pair): void {
	const { x, y, s } = view;
	const road = isAlongRoad(view);
	// Only lines near enough to be told apart.
	const gap = s > 0.75 ? 40 : 200;
	// Looking along the road it goes far.
	const reach = (road ? 9000 : 2600) / Math.max(0.35, s);
	const left = Math.floor((x - (road ? 2500 : reach)) / gap) * gap;
	const right = x + (road ? Math.min(reach, 9500) : reach);
	const high = Math.max(2400, reach * 0.8);
	const top = Math.floor((Math.min(0, y) - high) / gap) * gap;
	const bottom = Math.max(0, y) + high;
	pen.strokeStyle = COLOUR;
	for (let at = left; at < right; at += gap) {
		drawLine({ x: at, y: top }, { x: at, y: bottom }, strengthOf(at) * much);
	}
	for (let at = top; at < bottom; at += gap) {
		drawLine({ x: left, y: at }, { x: right, y: at }, strengthOf(at) * much);
	}
	// Along the way: a mark a day, a longer one a week.
	for (let day = Math.max(5, Math.floor((x - reach) / 100)); day < Math.min(232, (x + reach) / 100); day++) {
		const at = day * 100;
		if (at < bare[0] || at > bare[1]) {
			drawLine({ x: at, y: 14 }, { x: at, y: 14 + (day % 7 === 1 ? 30 : 13) }, 0.5 * much);
		}
	}
}

/** How far apart its lines are then. */
const SPAN = 200;
/** The grid to the horizon, `much` of it, `opened` seconds after the threads were gone: what the light has reached. */
export function drawEndless({ x, y }: Camera, much: number, opened: number): void {
	const front = 60_000 * part(opened, 0, 1.8) ** 1.95;
	const drawLit = (a: Point, b: Point, strong: number) =>
		inPieces(a, b, 46, (from, to, at) => {
			if ((from.x < -60 && to.x < -60) || (from.x > 1980 && to.x > 1980)) {
				return;
			}
			const away = Math.hypot(at.x - HOME.x, at.y - HOME.y);
			const reached = clamp((front - away) / (400 + away * 0.12));
			const crest = Math.exp(-(((front - away) / (420 + away * 0.17)) ** 2)) * (1 - part(opened, 1.25, 1.8));
			const alpha = (strong * reached + 1.5 * crest) * clamp((to.k - 0.018) / 0.12) * much;
			if (alpha <= 0.004) {
				return;
			}
			pen.globalAlpha = Math.min(1, alpha);
			pen.strokeStyle = crest > 0.12 ? "#8fe9ff" : COLOUR;
			pen.lineWidth = Math.max(0.7, 1.6 * to.k * (1 + crest));
			trace(pen, [from, to]);
			pen.stroke();
		});
	const [west, east] = [Math.floor((x - 26_000) / SPAN) * SPAN, x + 26_000];
	const [north, south] = [Math.floor((y - 60_000) / SPAN) * SPAN, y + 4600];
	// Every fifth is stronger, and goes on where the others are too close to each other.
	const isFifth = (at: number) => at % (5 * SPAN) === 0;
	for (let at = west; at < east; at += SPAN) {
		if (isFifth(at) || Math.abs(at - x) <= 9000) {
			drawLit({ x: at, y: south }, { x: at, y: north }, isFifth(at) ? 0.46 : 0.22);
		}
	}
	for (let at = north; at < south; at += SPAN) {
		if (isFifth(at) || y - at <= 12_000) {
			drawLit({ x: west, y: at }, { x: east, y: at }, isFifth(at) ? 0.46 : 0.22);
		}
	}
	drawDawn(seen(x, y - 60_000, -9), part(opened, 0.8, 1.35) * (0.55 - 0.3 * part(opened, 1.7, 3.6)) * much);
}
/** Where the light reaches the horizon, that lights up, and stays a little lighter than it was. */
function drawDawn(edge: Seen, much: number): void {
	if (edge.k <= 0 || much <= 0) {
		return;
	}
	const light = pen.createRadialGradient(edge.x, 0, 0, edge.x, 0, 1250);
	light.addColorStop(0, "rgb(53 220 255 / 60%)");
	light.addColorStop(0.45, "rgb(53 220 255 / 16%)");
	light.addColorStop(1, "transparent");
	pen.globalAlpha = much;
	pen.fillStyle = light;
	pen.save();
	pen.translate(0, edge.y);
	pen.scale(1, 0.13);
	pen.fillRect(-200, -1250, 2320, 2500);
	pen.restore();
}
