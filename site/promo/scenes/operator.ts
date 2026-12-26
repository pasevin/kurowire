// The operator, the first card on the grid, and what it is asked for: the same prompt as in the tool with the threads.

import { BEATS } from "../beats.ts";
import { agent } from "../cards/agent.ts";
import { PINK } from "../colours.ts";
import { stepped } from "../easing.ts";
import { each } from "../stage/items.ts";
import { flashes } from "../stage/lights.ts";
import { ring } from "../stage/marks.ts";
import { PROMPT, TWIST } from "../thread/words.ts";
import { HOME } from "../way.ts";

/** From afar it is a beacon: on each beat a ring runs out from it over the empty grid. */
const BEACON = [31, 31.5, 32, 32.5, 33, 33.5];
/** The last answer is in. */
const DONE = BEATS.answers[3] + 0.45;

export function putOperator(): void {
	const nova = agent(
		"Nova",
		[-20, -780, 460, 580],
		[
			{ at: BEATS.operator, kind: "asks", lines: [], words: `${PROMPT}${TWIST}` },
			{ at: BEATS.operator + 0.75, kind: "says", lines: [0.86, 0.93, 0.4] },
			{ at: BEATS.roles[0] - 0.3, kind: "says", lines: [0.72] },
			{ at: BEATS.tasks[0], kind: "says", lines: [0.66] },
			{ at: BEATS.answers[1] + 0.45, kind: "says", lines: [0.9, 0.74] },
			{ at: DONE, kind: "says", lines: [0.55] },
		],
		{ lead: true, role: { words: "Operator", at: -1, hue: PINK } },
	);
	each((t) =>
		nova.set(t, {
			is: stepped(t, "idle", [BEATS.operator, "run"], [BEATS.tasks[3], "wait"], [DONE, "done"]),
			since: t - (t < DONE ? BEATS.operator : DONE),
			on: t >= BEATS.snap && t < BEATS.crew[0],
		}),
	);
	for (const at of BEACON) {
		flashes.push({ ...HOME, at, colour: "#ff4fd2", size: 1100 });
	}
	flashes.push({ ...HOME, at: BEATS.operator, colour: "#ff4fd2", size: 900 });
}
export function drawBeacon(t: number): void {
	for (const at of BEACON) {
		ring(HOME.x, HOME.y, t, at, "#ff6bd8", 1500, 0.7);
	}
}
