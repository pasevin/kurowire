// The number of the day, as large as a title: on the way back over all of them, and while nobody works.

import { held, mix, part } from "./easing.ts";
import { appears, find, show } from "./page.ts";
import { STOPS } from "./scenes/nights.ts";
import { REMEMBERS } from "./scenes/power.ts";
import { ALONE, backBy, DAYS_OFF, WAITS } from "./way.ts";
import { isBack } from "./worlds.ts";

const [days, number] = [find("#days"), find("#days b")];
/** The day from which the film goes back. */
const LAST = 184;
export function drawDays(t: number): void {
	const back = isBack(t);
	const alone = t >= ALONE - 0.3 && t < REMEMBERS + 0.12;
	appears(days, back || alone);
	if (back) {
		days.style.opacity = "1";
		show(number, `Day ${Math.max(1, Math.round(mix(LAST, 1, backBy(held(t)))))}.`);
	} else if (alone) {
		// While nobody works the days are counted as well, but by no light.
		const light = part(t, ALONE - 0.3, ALONE) * (1 - part(t, REMEMBERS, REMEMBERS + 0.12));
		days.style.opacity = `${0.36 * light}`;
		show(number, `Day ${STOPS + Math.floor(part(held(t), ALONE, WAITS) * DAYS_OFF + 1e-6)}.`);
	}
}
