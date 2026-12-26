// What the tool says when a thread gets long, and the pointer of whoever uses it: it goes there, and then only to "New
// thread", again and again.

import { BEATS } from "../beats.ts";
import { inOut, mix, out, part, soft } from "../easing.ts";
import { trace } from "../pen.ts";
import { box, font, INK, MIDDLE, pen, shade, WHITE, widthOf } from "./pen.ts";
import { NOTICE } from "./words.ts";

/** When it is pressed. */
const PRESSED = BEATS.notice + 0.6;
/** How much of it is there. */
export const noticeAt = (t: number) => (t < BEATS.asks[0] ? out(part(t, BEATS.notice, BEATS.notice + 0.2)) : 0);
/** Draws it below what ends at height `y`. */
export function drawNotice(y: number, t: number): void {
	const there = noticeAt(t);
	const down = 1 - Math.min(1, Math.abs(t - PRESSED) / 0.07);
	font(650, 28);
	const wide = widthOf(NOTICE) + 64;
	const [left, top] = [MIDDLE - wide / 2, y + 14 + 14 * (1 - there)];
	pen.globalAlpha = there;
	pen.fillStyle = down > 0 ? "#4a4e55" : INK;
	box(left + 5 * down, top + 1.5 * down, wide - 10 * down, 68 - 3 * down, 34);
	pen.fillStyle = WHITE;
	pen.fillText(NOTICE, left + 32, top + 44);
}

/** An arrow, its tip at the point it points at. */
const ARROW = [
	{ x: 0, y: 0 },
	{ x: 0, y: 22.5 },
	{ x: 5.3, y: 17.7 },
	{ x: 8.7, y: 25.4 },
	{ x: 12.2, y: 23.9 },
	{ x: 8.9, y: 16.4 },
	{ x: 16, y: 16 },
];
export function drawPointer(t: number): void {
	const [comes, first, goes] = [BEATS.notice + 0.05, BEATS.threads[0], BEATS.asks[0]];
	if (t < comes || t > goes + 0.2) {
		return;
	}
	// From the foot of the picture to the notice, to "New thread", and off again.
	const [there, on, away] = [
		soft(part(t, comes, PRESSED - 0.06)),
		inOut(part(t, PRESSED + 0.1, first - 0.04)),
		soft(part(t, goes - 0.1, goes + 0.2)),
	];
	const x = mix(mix(mix(1620, 1390, there), 262, on), 330, away);
	const y = mix(mix(mix(1010, 838, there), 146, on), 330, away);
	const down = Math.max(0, ...[PRESSED, ...BEATS.threads].map((when) => 1 - Math.abs(t - when) / 0.05));
	pen.save();
	pen.globalAlpha = part(t, comes, comes + 0.15) * (1 - away);
	pen.translate(x, y);
	pen.scale(1.9 - 0.24 * down, 1.9 - 0.24 * down);
	trace(pen, ARROW);
	pen.closePath();
	shade("rgb(0 0 0 / 30%)", 9, 3);
	pen.fillStyle = "#111317";
	pen.fill();
	pen.shadowColor = "transparent";
	pen.strokeStyle = "#ffffff";
	pen.lineWidth = 1.5;
	pen.lineJoin = "round";
	pen.stroke();
	pen.restore();
}
