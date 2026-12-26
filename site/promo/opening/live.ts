// It is live, on the red: the shop's page, and every dot flies to a seat of the hall on it. Then thanks to everyone.

import { sure } from "../../../sure.ts";
import { BEATS, type Run } from "../beats.ts";
import { dice, mix, out, part, shake, soft } from "../easing.ts";
import { HALL, SEAT_OF } from "../hall.ts";
import { appears, find, findAll } from "../page.ts";
import { type Pen, SHARP } from "../pen.ts";
import { PAGE, shop, spotOf } from "../shop.ts";
import { ROAD } from "./deploy.ts";
import { DOTS, type Dot, drawDot } from "./dots.ts";

const { live, thanks } = BEATS.opening;
/** The shop's page on the red. */
const PAGE_AT = { x: 948, y: 146, em: 9 } as const;
/** Where each seat is in the picture, and when it is there: those far from production last. */
const SEATS = HALL.map((_, n) => {
	const spot = spotOf(n);
	const [x, y] = [PAGE_AT.x + spot.x * PAGE_AT.em, PAGE_AT.y + spot.y * PAGE_AT.em];
	const far = Math.hypot(ROAD.to - x, ROAD.y - y) / 1100;
	return { x, y, lands: live + 0.2 + 0.26 * far + 0.1 * dice(n + 30_000) };
});
/** From where it was on the road, out in a curve, as a flock turns. */
function drawFlying(pen: Pen, { back, off }: Dot, to: (typeof SEATS)[number], t: number): void {
	const k = soft(part(t, live + 0.12 * back, to.lands));
	const from = { x: ROAD.to - back * 120, y: ROAD.y + off * 44 };
	const over = Math.sin(k * Math.PI);
	const x = mix(from.x, to.x, k) + over * (60 + 170 * off);
	const y = mix(from.y, to.y, k) - over * (120 + 90 * back);
	drawDot(pen, x, y, { size: mix(4.6, 3.3, k), colour: "#fff4ef", alpha: 1 });
}

export function putLive(into: HTMLElement, pen: Pen): Run {
	const [frame, words, last] = [find(".page", into), find(".launched", into), find(".thanks", into)];
	last.innerHTML = ["Thank", "you,", "everyone!"].map((word) => `<span><i>${word}</i></span>`).join(" ");
	const page = shop(PAGE_AT.em, 2 * SHARP);
	frame.append(page.el);
	frame.style.cssText = `left:${PAGE_AT.x}px;top:${PAGE_AT.y}px;width:${PAGE.w * PAGE_AT.em}px;height:${PAGE.h * PAGE_AT.em}px`;
	return (t) => {
		const on = t >= live;
		appears(frame, on);
		appears(words, on);
		appears(last, t >= thanks);
		if (!on) {
			return;
		}
		const since = t - live;
		const shaken = shake(since);
		// Never quite still: it comes nearer as long as one looks.
		const near = 0.02 * part(since, 0, 4);
		words.style.transform = `translateY(${shaken * 15}px) scale(${1 + 0.07 * (1 - out(part(since, 0, 0.3))) + near * 0.5})`;
		const away = 1 - out(part(since, 0, 0.55));
		frame.style.transform = `translate(${70 * away}px, ${shaken * 7}px) rotate(${1.6 * away}deg) scale(${1 + 0.05 * away + near})`;
		page.draw(0.97 * part(since, 0.7, 4) ** 1.1, (n) => {
			const { lands } = sure(SEATS[n]);
			return part(t, lands - 0.02, lands + 0.04);
		});
		for (const [n, word] of findAll("i", last).entries()) {
			const at = thanks + n * 0.055;
			word.style.transform = `translateY(${(1 - out(part(t, at, at + 0.42))) * 118}%)`;
		}
		pen.globalCompositeOperation = "source-over";
		for (const [n, dot] of DOTS.entries()) {
			const to = sure(SEATS[sure(SEAT_OF[n])]);
			// From then on the page has it.
			if (t < to.lands + 0.05) {
				drawFlying(pen, dot, to, t);
			}
		}
	};
}
