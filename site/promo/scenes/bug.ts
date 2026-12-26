// One hard bug, and four agents who work on it as one: a cell. What one found goes to the next, until it is solved.

import { sure } from "../../../sure.ts";
import { BEATS } from "../beats.ts";
import { KURO, looks, type State, sign } from "../cards/face.ts";
import { GREEN, RED, VIOLET } from "../colours.ts";
import { clamp, inOut, mix, out, part } from "../easing.ts";
import { CHECK, HIVE } from "../icons.ts";
import { find, findAll, show } from "../page.ts";
import { seen } from "../stage/camera.ts";
import { type Box, each, lands, place, put } from "../stage/items.ts";
import { flashes, glow } from "../stage/lights.ts";
import { line } from "../stage/line.ts";
import { uplink } from "../stage/marks.ts";

const ISSUE: Box = [7180, -520, 470, 290];
const CELL: Box = [7800, -566, 520, 468];
/** Who hands it to whom, and when. */
const HOPS = [
	{ from: 0, to: 1, at: BEATS.hops[0] },
	{ from: 1, to: 0, at: BEATS.hops[1] },
	{ from: 0, to: 2, at: BEATS.hops[2] },
	{ from: 2, to: 0, at: BEATS.hops[3] },
	{ from: 0, to: 1, at: BEATS.hops[4] },
	{ from: 1, to: 3, at: BEATS.hops[5] },
];
/** `finds`: how long the line of what each found is in the end. It gets longer every time one is asked. */
const TEAM = [
	{ name: "Dex", finds: 0.5 },
	{ name: "Suki", finds: 0.36 },
	{ name: "Iris", finds: 0.44 },
	{ name: "Quill", finds: 0.3 },
].map((one, n) => {
	const asked = HOPS.filter(({ to }) => to === n).map(({ at }) => at + 0.28);
	// The first of them is asked by the operator.
	return { ...one, asked: n === 0 ? [50.9, ...asked] : asked };
});
/** The line from the issue to the cell, and that from `main`. */
const TO_CELL = line([
	[7650, -375],
	[7800, -375],
]);
const FROM_MAIN = line([
	[8060, 0],
	[8060, -98],
]);

/** How brightly the face of member `n` is lit: as it hands something on, and as something arrives. */
const litBy = (n: number, t: number) =>
	Math.max(
		0,
		...HOPS.filter(({ from, at }) => from === n && t >= at).map(({ at }) => 1 - part(t, at, at + 0.35)),
		...HOPS.filter(({ to, at }) => to === n && t >= at + 0.25).map(({ at }) => 1 - part(t, at + 0.25, at + 0.8)),
	);
function setMember(row: HTMLElement, n: number, t: number): void {
	const { finds, asked } = sure(TEAM[n]);
	const done = t >= BEATS.found;
	looks(row, done ? "glad" : "works", t, done ? t - BEATS.found - 0.06 * n : undefined);
	const lit = litBy(n, t);
	find(".kuro", row).style.filter = lit > 0.01 ? `drop-shadow(0 0 ${20 * lit}px rgb(177 140 255 / ${lit}))` : "";
	const found = asked.reduce((sum, at) => sum + out(part(t, at, at + 0.4)), 0) / asked.length;
	find("i", row).style.width = `${finds * found * 100}%`;
}
function doing(t: number): State {
	if (t >= BEATS.found) {
		return "done";
	}
	return t > BEATS.cell + 0.3 ? "run" : "idle";
}

export function putBug(): void {
	const issue = put(
		`<span class="sign"></span><i style="width:58%"></i><i style="width:44%"></i><u style="width:74%"></u><u style="width:62%"></u>`,
		ISSUE,
		"issue",
	);
	const rows = TEAM.map(({ name }) => `<div class="member">${KURO}<b class="name">${name}</b><i></i></div>`);
	const cell = put(
		`<header><span class="tile">${HIVE}</span><i style="width:44%"></i><span class="sign"></span></header><div class="spine"></div>${rows.join("")}`,
		CELL,
		"cell",
	);
	const [wrong, state] = [find(".sign", issue.el), find("header .sign", cell.el)];
	const members = findAll(".member", cell.el);
	each((t) => {
		place(issue, lands(t, BEATS.issue));
		place(cell, lands(t, BEATS.cell));
		sign(state, doing(t), t);
		// The issue is a little behind: it has to be told.
		const solved = t >= BEATS.found + 0.25;
		show(wrong, solved ? CHECK : "<b></b>");
		cell.el.classList.toggle("solved", t >= BEATS.found);
		issue.el.classList.toggle("solved", solved);
		for (const [n, row] of members.entries()) {
			setMember(row, n, t);
		}
	});
	flashes.push(
		{ x: 7415, y: -375, at: BEATS.issue, colour: RED, size: 720 },
		{ x: 8060, y: -332, at: BEATS.cell, colour: VIOLET, size: 560 },
		{ x: 8060, y: -332, at: BEATS.found, colour: GREEN, size: 1300 },
	);
}
export function drawBug(t: number): void {
	const drawn = part(t, BEATS.cell - 0.1, BEATS.cell + 0.3);
	const live = drawn * (1 - part(t, BEATS.found, BEATS.found + 0.5));
	uplink(t, { of: TO_CELL, drawn, live, colour: "#ff6a4a" });
	uplink(t, { of: FROM_MAIN, drawn, live: 0 });
}

/** Where the face of member `n` is. */
const memberAt = (n: number) => ({ x: CELL[0] + 47, y: CELL[1] + 154 + n * 76 });
/** Over the card: the light that goes round in the cell, with its tail. */
export function drawHops(t: number): void {
	for (const { from, to, at } of HOPS) {
		if (t < at || t > at + 0.45) {
			continue;
		}
		const [a, b] = [memberAt(from), memberAt(to)];
		for (let tail = 0; tail < 12; tail++) {
			const k = inOut(clamp(part(t, at, at + 0.32) - tail * 0.028));
			const on = seen(a.x, mix(a.y, b.y, k), 12);
			const left = (1 - tail / 12) ** 2 * (1 - part(t, at + 0.32, at + 0.45));
			glow(on.x, on.y, 34 * on.k * (1 - tail / 18), "#cdb4ff", left);
			if (tail < 2) {
				glow(on.x, on.y, 12 * on.k, "#ffffff", left);
			}
		}
	}
}
