// The shop at the end of the road, as large as a house. It is dark until it goes live; then it is an opening night.

import { BEATS } from "../beats.ts";
import { dice, out, part } from "../easing.ts";
import { SHARP, trace } from "../pen.ts";
import { shop } from "../shop.ts";
import { seen } from "../stage/camera.ts";
import { under as pen } from "../stage/canvas.ts";
import { each, fade, put, stand } from "../stage/items.ts";
import { glow } from "../stage/lights.ts";
import { SHOP } from "../way.ts";
import { DOWN } from "./road.ts";

const { live } = BEATS;

export function putHouse(): void {
	const page = shop(26, SHARP);
	const house = put("", [0, 0, 2600, 1638], "house");
	house.el.append(page.el);
	stand(house, SHOP + 100, 2.7);
	each((t) => {
		fade(house.el, part(t, DOWN, DOWN + 0.4));
		if (t < DOWN) {
			return;
		}
		house.el.style.setProperty("--dark", t < live ? "0.95" : "0");
		const flash = t < live ? 0 : 1 - out(part(t, live, live + 0.6));
		house.el.style.filter = flash > 0.01 ? `brightness(${1 + 1.8 * flash})` : "";
		page.draw(part(t, live + 0.2, live + 4.6) ** 0.9);
	});
}

/** An opening night has searchlights: they stand behind the shop and look for the sky. */
interface Beam {
	/** How far beside the road it stands. */
	readonly from: number;
	/** How far it leans to its side, and swings to both from there, how fast, and where it starts. */
	readonly lean: number;
	readonly swing: number;
	readonly pace: number;
	readonly starts: number;
	readonly colour: string;
}
const BEAMS: readonly Beam[] = Array.from({ length: 7 }, (_, n) => ({
	from: (n - 3) * 1150,
	lean: (n - 3) * 0.15,
	swing: 0.2 + 0.1 * dice(n + 60),
	pace: 0.55 + 0.35 * dice(n + 70),
	starts: dice(n + 80) * 6,
	colour: n % 2 === 0 ? "141 108 255" : "255 201 61",
}));
/** `since`: how long the shop is live. */
function drawBeam({ from, lean, swing, pace, starts, colour }: Beam, since: number): void {
	const { x, y, k } = seen(SHOP + 900, from);
	if (k <= 0) {
		return;
	}
	const turn = lean + swing * Math.sin(starts + since * pace);
	const long = 1500 * part(since, 0, 0.5);
	const [dx, dy] = [Math.sin(turn), -Math.cos(turn)];
	const much = 0.34 * part(since, 0, 0.4);
	const light = pen.createLinearGradient(x, y, x + dx * long, y + dy * long);
	light.addColorStop(0, `rgb(${colour} / ${much})`);
	light.addColorStop(0.45, `rgb(${colour} / ${much * 0.4})`);
	light.addColorStop(1, `rgb(${colour} / 0)`);
	pen.fillStyle = light;
	pen.globalAlpha = 0.32;
	// Softer towards its edges: some, one in the other.
	for (const share of [1, 0.78, 0.56, 0.34, 0.16]) {
		const wide = 0.085 * share;
		trace(pen, [
			{ x: x - 30 * k, y },
			{ x: x + (dx + dy * wide) * long, y: y + (dy - dx * wide) * long },
			{ x: x + (dx - dy * wide) * long, y: y + (dy + dx * wide) * long },
			{ x: x + 30 * k, y },
		]);
		pen.fill();
	}
}
export function drawBeams(t: number): void {
	if (t < live) {
		return;
	}
	pen.globalCompositeOperation = "lighter";
	pen.filter = `blur(${11 * SHARP}px)`;
	for (const beam of BEAMS) {
		drawBeam(beam, t - live);
	}
	pen.filter = "none";
	pen.globalCompositeOperation = "source-over";
}
/** What the page throws on the ground before it. */
export function drawShine(t: number): void {
	const { x, y, k } = seen(SHOP - 200, 0);
	if (t >= live && k > 0) {
		glow(x, y, 4600 * k, "#8d6cff", 0.42);
	}
}
