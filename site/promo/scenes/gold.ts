// As the shop is live a light goes home from it: back along `main` and every branch, to whoever worked on it. Where it has
// been, embers rise.

import { sure } from "../../../sure.ts";
import { BEATS } from "../beats.ts";
import type { Mini } from "../cards/agent.ts";
import { GOLD } from "../colours.ts";
import { dice, out, part, soft } from "../easing.ts";
import { seen } from "../stage/camera.ts";
import { each } from "../stage/items.ts";
import { flashes, glow, lights } from "../stage/lights.ts";
import { pointOn } from "../stage/line.ts";
import { LAST, main } from "../way.ts";
import { DOZEN } from "./dozen.ts";
import { ROAD } from "./road.ts";

/** When it reaches the first of them. */
const [FIRST] = BEATS.gold;

/** `cards`: of the dozen, in the same order. */
export function putGold(cards: readonly Mini[]): void {
	const onMain = (LAST - 16_300) / main.long;
	lights.push(
		{ of: ROAD, a: FIRST - 0.85, b: FIRST - 0.5, colour: GOLD, size: 4, back: true },
		{ of: main, a: FIRST - 0.5, b: BEATS.end, colour: GOLD, size: 4, back: true, ease: (k) => k * onMain },
	);
	for (const [n, { of, from, y, gold }] of DOZEN.entries()) {
		const { el } = sure(cards[n]);
		// As far as the card, which stands above the line.
		const there = 1 - (Math.abs(y) + 640) / of.long;
		lights.push({ of, a: gold - 0.55, b: gold, colour: GOLD, size: 3, back: true, ease: (k) => soft(k) * there });
		flashes.push({ x: from + 805, y, at: gold, colour: GOLD, size: 860 });
		each((t) => el.classList.toggle("glad", t >= gold));
	}
}

const EMBERS = Array.from({ length: 260 }, (_, n) => {
	const { of, gold } = sure(DOZEN[n % DOZEN.length]);
	const k = 0.06 + 0.88 * dice(n + 300);
	return {
		...pointOn(of, k),
		at: gold - 0.45 * k + 0.9 * dice(n + 600),
		sways: dice(n + 900) * 6,
		high: 500 + 900 * dice(n + 1200),
	};
});
export function drawEmbers(t: number): void {
	if (t < FIRST - 0.6) {
		return;
	}
	for (const { x, y, at, sways, high } of EMBERS) {
		const k = part(t, at, at + 2.8);
		if (k <= 0 || k >= 1) {
			continue;
		}
		const on = seen(x + 30 * Math.sin(sways + k * 5), y + 40 * Math.cos(sways + k * 4), high * out(k));
		if (on.k > 0) {
			const much = Math.min(1, k * 9) * (1 - k) ** 1.3;
			glow(on.x, on.y, 34 * on.k, "#ffb02e", 0.5 * much);
			glow(on.x, on.y, 9 * on.k, "#fff3cf", much);
		}
	}
}
