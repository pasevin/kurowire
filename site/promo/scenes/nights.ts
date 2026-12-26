// Night after night: a square each, 26 weeks of them, Monday first.

import { BEATS } from "../beats.ts";
import { dice, mix, out, part } from "../easing.ts";
import { each, place, put } from "../stage/items.ts";
import { DAYS_OFF, NIGHTS } from "../way.ts";

const [WEEKS, DAYS] = [26, 7];
/** The day it all stops. */
export const STOPS = 136;
/** When night `day` comes: sixteenths for two beats, then twice as fast, and twice as fast again. score.py has the same. */
function nightAt(day: number): number {
	const n = day - 1;
	if (n < 8) {
		return BEATS.nights + n * 0.125;
	}
	if (n < 40) {
		return BEATS.nights + 1 + (n - 8) * 0.0625;
	}
	return BEATS.nights + 3 + (n - 40) * 0.031_25;
}
/** When its square is lit. Three weeks there is nothing; those after them come without being looked at. */
function litAt(day: number): number | undefined {
	if (day <= STOPS) {
		return nightAt(day);
	}
	return day <= STOPS + DAYS_OFF ? undefined : BEATS.app;
}
/** Three nights something went wrong. */
const wentWrong = (day: number) => day >= 45 && day <= 47;

/** Lights the square of night `day`, `k` of the way to how it stays. */
function light({ style }: HTMLElement, day: number, k: number): void {
	const colour = wentWrong(day) ? "255 191 71" : "55 245 160";
	style.background = `rgb(${colour} / ${mix(1, 0.5 + 0.34 * dice(day), k)})`;
	style.borderColor = "transparent";
	style.boxShadow = k < 1 ? `0 0 ${38 * (1 - k)}px rgb(${colour} / ${0.95 * (1 - k)})` : "";
	style.transform = k < 1 ? `scale(${1 + 0.24 * (1 - out(k))})` : "";
}
export function putNights(): void {
	const nights = put(
		"<i></i>".repeat(WEEKS * DAYS),
		[NIGHTS.x, NIGHTS.y, WEEKS * NIGHTS.step, DAYS * NIGHTS.step],
		"nights",
	);
	const squares = ([...nights.el.children] as HTMLElement[]).map((el, n) => ({ el, day: n + 1, at: litAt(n + 1) }));
	/** What each shows: most of them stay as they are from one moment to the next. */
	const shown = new Map<HTMLElement, string>();
	each((t) => {
		place(nights, { o: part(t, 63.2, 64) });
		for (const { el, day, at } of squares) {
			const k = at === undefined || t < at ? undefined : part(t, at, at + 0.55);
			const is = k?.toFixed(2) ?? "";
			if (shown.get(el) === is) {
				continue;
			}
			shown.set(el, is);
			if (k === undefined) {
				el.style.cssText = "";
			} else {
				light(el, day, k);
			}
		}
	});
}
