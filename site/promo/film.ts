// "Opening day": one project on one grid, from the prompt that starts it to day 184. Time runs along the grid from left
// to right, `main` is the wire it runs on, and `seek(t)` puts everything where it is at second `t`.
//
// beats.json says when things happen, and score.py plays to the same sheet. render.mjs takes the pictures. The project
// and everybody in it are made up; what is said among them is drawn as bars, and one title a scene says what it is about.
import SHEET from "./beats.json" with { type: "json" };
import { agent, mini, note, type Said, sign } from "./cards.ts";
import { along, clamp, dice, inOut, mix, out, part, soft } from "./easing.ts";
import { CHECK, HIVE, ROBOT } from "./icons.ts";
import { opening } from "./opening.ts";
import { red } from "./red.ts";
import { shop } from "./shop.ts";
import {
	$,
	branchOf,
	type Camera,
	cameraAt,
	commit,
	cull,
	DEPTH,
	disc,
	drawGround,
	drawLights,
	each,
	fade,
	flashes,
	flicker,
	glow,
	headAt,
	type Line,
	lands,
	lights,
	line,
	look,
	over,
	overlays,
	place,
	pointOn,
	put,
	ring,
	runs,
	seen,
	sharpen,
	show,
	stand,
	stroke,
	under,
	uplink,
	type View,
} from "./stage.ts";
import { onLeft, thread } from "./thread.ts";
import { titles } from "./titles.ts";

await document.fonts.ready;
await Promise.all(
	[
		"600 20px 'Niphra Sans'",
		"750 20px 'Niphra Sans'",
		"500 20px 'Niphra Mono'",
		"400 20px 'Dela Gothic One'",
		"600 20px Saira",
		"700 20px Saira",
		"500 20px 'Mona Sans'",
		"800 20px 'Mona Sans'",
	].map((font) => document.fonts.load(font)),
);

const BEATS = SHEET;
type Pair = readonly [number, number];
const [BACK_FROM, BACK_TO] = BEATS.rewind as [number, number];
const CYAN = "#35dcff";
const GREEN = "#37f5a0";
const AMBER = "#ffbf47";
const VIOLET = "#b18cff";
const GOLD = "#ffc93d";

// ---- Where things are along the way

/** The night's grid: 26 weeks, Monday first. */
const NIGHTS = { x: 12_500, y: -560, step: 69 } as const;
/** What the project knows: above the way, for everybody to see. */
const KNOWS = { x: 10_300, y: -1_800 } as const;
/** Where it goes on after the server was gone. */
const AGAIN = 15_300;
/** The end of `main`, where the road to the shop begins, and the shop. */
const [LAST, SHOP] = [23_220, 33_600];

/** How far `main` has come at each second: the red dot is now. */
const TIP: readonly Pair[] = [
	[28.4, 0],
	[30, 440],
	[35.4, 1_500],
	[36, 2_960],
	[37, 3_700],
	[39.8, 5_600],
	[40, 5_760],
	[40.5, 6_230],
	[41, 6_760],
	[42, 7_700],
	[42.5, 8_180],
	[46, 8_760],
	[47, 9_100],
	[56, NIGHTS.x],
	[62, NIGHTS.x + 19.5 * 69],
	[62.01, AGAIN - 110],
	[66, AGAIN - 60],
	[68, AGAIN + 1_250],
	[76, AGAIN + 1_640],
	[77.4, 19_300],
	[78, 20_760],
	[79.4, 22_660],
	[80, LAST],
];
/** It leaves Nova below and goes right. */
const main = line([
	[210, -200],
	[210, 0],
	[LAST, 0],
]);
const tipAt = (t: number) => {
	if (t < BACK_TO) return 1;
	const x = along(TIP, t);
	// The first of it comes out of Nova and turns right.
	return t < 30
		? inOut(part(t, 28.4, 30)) * ((main.long - (LAST - 440)) / main.long)
		: (main.long - (LAST - x)) / main.long;
};
/** Merges into main, and the dots they leave on it. */
const merged: { readonly x: number; readonly at: number; readonly colour: string }[] = [];

// ---- The way through it

/** Standing on the road at `eye`, `up` above it, looking along it to where it ends: the horizon at `high` in the picture. */
function onRoad(t: number, eye: number, up: number, high: number, tilt: number): View {
	const turn = (tilt * Math.PI) / 180;
	return {
		t,
		x: eye + up * Math.tan(turn),
		y: 0,
		s: (DEPTH * Math.cos(turn)) / up,
		rx: tilt,
		rz: -90,
		dy: high - 540 + DEPTH / Math.tan(turn),
	};
}
const VIEWS: readonly View[] = [
	// The field somebody writes in; and in, as it is sent.
	{ t: 8, x: 106, y: -273, s: 6, rx: 4, ry: -3, cut: true },
	{ t: 13.4, x: 107, y: -273, s: 6.3, rx: 3, ry: -2 },
	{ t: 14, x: 120, y: -262, s: 9, rx: 1, ry: 0 },
	// A grid without an end, and one card on it.
	{ t: 23.8, x: 420, y: -900, s: 0.13, rx: 79, rz: 10, cut: true },
	{ t: 25.1, x: 330, y: -700, s: 0.185, rx: 74, rz: 6 },
	{ t: 26.8, x: 300, y: -560, s: 0.235, rx: 69, rz: 4 },
	{ t: 28.1, x: -40, y: -432, s: 1.16, rx: 12, ry: 8 },
	{ t: 29.9, x: -30, y: -430, s: 1.22, rx: 9, ry: 5 },
	// The crew.
	{ t: 31.4, x: 780, y: -176, s: 0.76, rx: 20, rz: -3 },
	{ t: 33.3, x: 830, y: -176, s: 0.78, rx: 18, rz: 0 },
	{ t: 34.4, x: 870, y: -372, s: 0.92, rx: 12, rz: 1 },
	{ t: 35.5, x: 930, y: -360, s: 0.93, rx: 13, rz: 2 },
	// Three branches.
	{ t: 36.9, x: 3_560, y: -104, s: 0.79, rx: 33, rz: -6 },
	{ t: 38.5, x: 4_400, y: -110, s: 0.76, rx: 34, rz: -4 },
	{ t: 39.6, x: 5_180, y: -106, s: 0.79, rx: 31, rz: 1 },
	{ t: 40.6, x: 6_020, y: -140, s: 0.92, rx: 25, rz: 3 },
	{ t: 41.5, x: 6_420, y: -150, s: 0.94, rx: 20, rz: 2 },
	// One hard bug.
	{ t: 42.45, x: 7_720, y: -90, s: 1.06, rx: 8, ry: 6 },
	{ t: 45.4, x: 7_800, y: -92, s: 1.1, rx: 4, ry: -2 },
	{ t: 46.2, x: 7_770, y: -300, s: 1.24, rx: 5, ry: -3 },
	{ t: 46.9, x: 7_860, y: -312, s: 1.22, rx: 6, ry: -4 },
	// What the project knows.
	{ t: 48.3, x: KNOWS.x, y: KNOWS.y + 238, s: 0.68, rx: 6, ry: 3 },
	{ t: 53.2, x: KNOWS.x + 10, y: KNOWS.y + 236, s: 0.7, rx: 4, ry: 0 },
	{ t: 54.1, x: KNOWS.x + 30, y: KNOWS.y + 26, s: 0.76, rx: 4, ry: -2 },
	{ t: 55.4, x: KNOWS.x + 60, y: KNOWS.y + 24, s: 0.77, rx: 5, ry: -4 },
	// Night after night.
	{ t: 56.8, x: NIGHTS.x + 890, y: -210, s: 0.88, rx: 8, ry: 5 },
	{ t: 60.3, x: NIGHTS.x + 890, y: -212, s: 0.91, rx: 6, ry: -1 },
	{ t: 62, x: NIGHTS.x + 890, y: -296, s: 1.01, rx: 4, ry: -4 },
	// The server is back.
	{ t: 62.01, x: AGAIN + 330, y: -124, s: 0.98, rx: 9, ry: 6, cut: true },
	{ t: 65.9, x: AGAIN + 360, y: -124, s: 1.04, rx: 6, ry: -2 },
	{ t: 67.3, x: AGAIN + 760, y: -176, s: 0.82, rx: 10, ry: -4 },
	{ t: 68, x: AGAIN + 820, y: -290, s: 0.9, rx: 10, ry: -6 },
	// Twelve branches.
	{ t: 76, x: 16_950, y: -60, s: 0.64, rx: 47, rz: -14, cut: true },
	{ t: 77.6, x: 18_400, y: -40, s: 0.52, rx: 51, rz: -8 },
	{ t: 79, x: 21_000, y: -30, s: 0.56, rx: 47, rz: 3 },
	{ t: 79.7, x: 22_300, y: -20, s: 0.72, rx: 55, rz: -30 },
	// Down onto the road, through both gates, and back until all of it is in the picture.
	onRoad(80.55, 21_900, 620, 690, 77),
	onRoad(81, 22_900, 560, 700, 78),
	onRoad(81.5, 24_700, 560, 720, 78),
	onRoad(81.98, 26_100, 600, 890, 78),
	onRoad(83.5, 25_500, 620, 912, 78),
	onRoad(85.4, 16_600, 960, 486, 72),
	onRoad(88, 15_000, 1_060, 452, 71),
];
/** How much of the way back is behind it at `t`: score.py goes by the same line. */
const backBy = (t: number) => soft(part(t, BEATS.count[0]!, BEATS.count[1]!)) ** 1.1;
/** Back over all of it. */
function rewinding(t: number): Camera {
	const k = backBy(t);
	const fast = Math.sin(Math.PI * k);
	return {
		x: mix(22_100, 420, k) - 60 * (t - BACK_FROM),
		y: mix(-60, -200, k),
		s: mix(0.6, 0.86, k ** 3) - 0.16 * fast,
		rx: mix(34, 20, k) + 10 * fast,
		ry: 0,
		rz: mix(8, -3, k),
		dy: 0,
	};
}

// ---- The prompt, and who gets it

const PROMPT = "Let’s build a ticket shop\nthat survives opening day.\n";
const TWIST = "No mistakes.";
/** `text` as far as it is written at `t`, begun at `a` and done at `b`. */
const written = (text: string, t: number, a: number, b: number) =>
	text.slice(0, Math.round(text.length * part(t, a, b)));
const caret = (on: boolean) => `<span class="caret" style="opacity:${on ? 1 : 0}"></span>`;
const nova = agent(
	"Nova",
	[-20, -780, 460, 580],
	[
		{ at: BEATS.send, kind: "asks", lines: [0.94, 0.62] },
		{ at: BEATS.operator, kind: "says", lines: [0.86, 0.93, 0.4] },
		{ at: BEATS.tasks[0]!, kind: "says", lines: [0.66] },
		{ at: BEATS.answers[1]! + 0.45, kind: "says", lines: [0.9, 0.74] },
		{ at: BEATS.answers[3]! + 0.45, kind: "says", lines: [0.55] },
	],
	{
		lead: true,
		field(t) {
			if (t >= BEATS.send || t < BACK_TO) return "";
			const [[a, b], [c, d]] = [BEATS.typing, BEATS.twist] as unknown as [Pair, Pair];
			const typing = (t > a && t < b) || (t > c && t < d);
			return `${written(PROMPT, t, a, b)}${written(TWIST, t, c, d)}${caret(typing || t % 0.5 < 0.27)}`;
		},
	},
);
each((t) => {
	sharpen(nova, t >= BACK_TO && t < BEATS.chat ? 7 : 1.5);
	nova.set(t, {
		is: t < BEATS.operator ? "idle" : t < BEATS.tasks[3]! ? "run" : t < BEATS.answers[3]! + 0.45 ? "wait" : "done",
		on: (t >= BACK_TO && t < BEATS.send + 0.5) || (t >= BEATS.snap && t < BEATS.crew[0]!),
	});
});
/** From afar it is a beacon: on each beat a ring runs out from it over the empty grid. */
const BEACON = [25, 25.5, 26, 26.5, 27, 27.5];
for (const at of BEACON) flashes.push({ x: 210, y: -490, at, colour: "#ff4fd2", size: 1_100 });
flashes.push(
	{ x: 210, y: -262, at: BEATS.send, colour: "#ff4fd2", size: 420 },
	{ x: 210, y: -490, at: BEATS.operator, colour: "#ff4fd2", size: 900 },
);

// ---- The crew: who joins, what each is given, and the answers

const code = (at: number): Said => ({ at, kind: "drops", lines: [0.7] });
const CREW = [
	{
		card: agent(
			"Kaito",
			[760, -910, 420, 390],
			[
				{ at: BEATS.tasks[0]! + 0.35, kind: "asks", lines: [0.72] },
				{ at: BEATS.tasks[0]! + 0.7, kind: "says", lines: [0.9, 0.55] },
				code(BEATS.tasks[0]! + 1.3),
				{ at: BEATS.tasks[0]! + 1.5, kind: "adds", lines: [0.86, 0.6] },
			],
		),
		line: line([
			[440, -580],
			[600, -580],
			[600, -715],
			[760, -715],
		]),
		at: BEATS.crew[0]!,
		given: BEATS.tasks[0]!,
		done: BEATS.answers[1]!,
	},
	{
		card: agent(
			"Iris",
			[1_340, -910, 420, 390],
			[
				{ at: BEATS.tasks[3]! + 0.35, kind: "asks", lines: [0.6] },
				{ at: BEATS.tasks[3]! + 0.6, kind: "says", lines: [0.94, 0.8] },
			],
		),
		line: line([
			[1_180, -715],
			[1_340, -715],
		]),
		at: BEATS.crew[1]!,
		given: BEATS.tasks[3]!,
		done: BEATS.answers[0]! + 0.25,
	},
	{
		card: agent(
			"Suki",
			[760, -460, 420, 390],
			[
				{ at: BEATS.tasks[1]! + 0.35, kind: "asks", lines: [0.64] },
				{ at: BEATS.tasks[1]! + 0.7, kind: "adds", lines: [0.8, 0.92] },
				{ at: BEATS.tasks[1]! + 1.5, kind: "says", lines: [0.86, 0.5] },
			],
		),
		line: line([
			[440, -400],
			[600, -400],
			[600, -265],
			[760, -265],
		]),
		at: BEATS.crew[2]!,
		given: BEATS.tasks[1]!,
		done: BEATS.answers[3]!,
	},
	{
		card: agent(
			"Dex",
			[1_340, -460, 420, 390],
			[
				{ at: BEATS.tasks[2]! + 0.35, kind: "asks", lines: [0.7] },
				{ at: BEATS.tasks[2]! + 0.65, kind: "says", lines: [0.6] },
				{ at: BEATS.tasks[2]! + 0.95, kind: "adds", lines: [0.9, 0.7, 0.84] },
			],
		),
		line: line([
			[1_180, -265],
			[1_340, -265],
		]),
		at: BEATS.crew[3]!,
		given: BEATS.tasks[2]!,
		done: BEATS.answers[2]!,
	},
] as const;
for (const { card, line: of, at, given, done } of CREW) {
	each((t) =>
		card.set(t, {
			is: t < given + 0.35 ? "idle" : t < done ? "run" : "done",
			on: (t > at && t < at + 0.5) || (t > given + 0.35 && t < done),
			pose: lands(t, at),
		}),
	);
	lights.push(
		{ of, a: at - 0.35, b: at + 0.05, colour: "#7be9ff" },
		{ of, a: given, b: given + 0.4, colour: "#7be9ff", size: 1.4 },
		{ of, a: done, b: done + 0.45, colour: GREEN, size: 1.7, back: true },
	);
	flashes.push({ x: card.x + 210, y: card.y + 190, at, colour: CYAN, size: 520 });
}
for (const [n, y] of [
	[1, -580],
	[3, -400],
] as const)
	flashes.push({ x: 440, y, at: BEATS.answers[n]! + 0.45, colour: GREEN, size: 340 });

// ---- Worktrees: a branch each, and home

type Branch = {
	readonly of: Line;
	readonly hue: string;
	readonly at: number;
	readonly home: number;
	readonly head: (t: number) => number;
	readonly beads: readonly { readonly when: number; readonly x: number; readonly y: number }[];
	/** When the light that goes home at the end has reached who worked on it. */
	readonly gold?: number;
};
const branches: Branch[] = [];
for (const [n, { y, hue, from, to, who }] of [
	{ y: -850, hue: GREEN, from: 2_950, to: 6_620, who: "Kaito" },
	{ y: -575, hue: VIOLET, from: 3_250, to: 6_160, who: "Suki" },
	{ y: -300, hue: AMBER, from: 3_550, to: 5_700, who: "Juno" },
].entries()) {
	// The one nearest to main comes home first: none crosses another.
	const [at, home] = [BEATS.branches[n]!, BEATS.merges[2 - n]!];
	const of = branchOf(from, to, y);
	const head = (t: number) => headAt(t, at, home);
	const beads = BEATS.commits
		.filter(([, lane]) => lane === n)
		.map(([when]) => ({ when: when!, ...pointOn(of, head(when!)) }));
	branches.push({ of, hue, at, home, head, beads });
	// Whoever works on it goes along with it.
	const card = mini(who, 0, y - 196);
	each((t) => {
		const on = pointOn(of, head(Math.min(t, home - 0.35)));
		const pose = lands(t, at + 0.4);
		const x = Math.min(Math.max(on.x - 420, from + 260), to - 200 - 420);
		card.set(t, t > home ? "done" : "run", { ...pose, x, s: 1.1 * pose.s });
	});
	merged.push({ x: to, at: home, colour: hue });
	lights.push({ of, a: home - 0.35, b: home, colour: hue, size: 1.9, ease: (k) => 0.9 + 0.1 * inOut(k) });
	flashes.push({ x: to, y: 0, at: home, colour: hue, size: 760 });
}

// ---- One hard bug, and four agents who work on it as one

const issue = put(
	`<span class="sign"></span><i style="width:58%"></i><i style="width:44%"></i><u style="width:74%"></u><u style="width:62%"></u>`,
	7_180,
	-520,
	470,
	290,
	"issue",
);
const TEAM = [
	["Dex", 0.5],
	["Suki", 0.36],
	["Iris", 0.44],
	["Quill", 0.3],
] as const;
const cell = put(
	`<header><span class="tile">${HIVE}</span><i style="width:44%"></i><span class="sign"></span></header><div class="spine"></div>${TEAM.map(
		([name]) => `<div class="member"><span class="tile">${ROBOT}</span><b class="name">${name}</b><i></i></div>`,
	).join("")}`,
	7_800,
	-566,
	520,
	468,
	"cell",
);
/** Who hands it to whom. */
const HOPS = [
	[0, 1],
	[1, 0],
	[0, 2],
	[2, 0],
	[0, 1],
	[1, 3],
] as const;
const memberAt = (n: number) => ({ x: 7_800 + 47, y: -566 + 154 + n * 76 });
const toCell = line([
	[7_650, -375],
	[7_800, -375],
]);
const fromMain = line([
	[8_060, 0],
	[8_060, -98],
]);
{
	const [wrong, state] = [$(".sign", issue.el), $("header .sign", cell.el)];
	const members = [...cell.el.querySelectorAll<HTMLElement>(".member")];
	each((t) => {
		const done = t >= BEATS.found;
		place(issue, lands(t, BEATS.issue));
		place(cell, lands(t, BEATS.cell));
		sign(state, done ? "done" : t > BEATS.cell + 0.3 ? "run" : "idle", t);
		show(wrong, t >= BEATS.found + 0.25 ? CHECK : "<b></b>");
		cell.el.classList.toggle("solved", done);
		issue.el.classList.toggle("solved", t >= BEATS.found + 0.25);
		for (const [n, row] of members.entries()) {
			const lit = HOPS.reduce((most, [from, to], hop) => {
				const at = BEATS.hops[hop]!;
				return Math.max(
					most,
					from === n && t >= at ? 1 - part(t, at, at + 0.35) : 0,
					to === n && t >= at + 0.25 ? 1 - part(t, at + 0.25, at + 0.8) : 0,
				);
			}, 0);
			const tile = $(".tile", row);
			tile.style.boxShadow = lit > 0.01 ? `0 0 ${34 * lit}px ${4 * lit}px rgb(177 140 255 / ${lit})` : "";
			tile.style.borderColor = lit > 0.05 ? VIOLET : "";
			// What each found: longer every time it was asked.
			const turns = HOPS.map(([, to], hop) => (to === n ? BEATS.hops[hop]! + 0.28 : 99)).concat(
				n === 0 ? [42.9] : [],
			);
			const says =
				turns.reduce((sum, at) => sum + out(part(t, at, at + 0.4)), 0) / turns.filter((at) => at < 99).length;
			$("i", row).style.width = `${TEAM[n]![1] * says * 100}%`;
		}
	});
	flashes.push(
		{ x: 7_415, y: -375, at: BEATS.issue, colour: "#ff3a1d", size: 720 },
		{ x: 8_060, y: -332, at: BEATS.cell, colour: VIOLET, size: 560 },
		{ x: 8_060, y: -332, at: BEATS.found, colour: GREEN, size: 1_300 },
	);
}
/** The light that goes round in the cell. */
function drawHops(t: number): void {
	for (const [hop, [from, to]] of HOPS.entries()) {
		const at = BEATS.hops[hop]!;
		if (t < at || t > at + 0.45) continue;
		for (let tail = 0; tail < 12; tail++) {
			const k = inOut(clamp(part(t, at, at + 0.32) - tail * 0.028));
			const [a, b] = [memberAt(from), memberAt(to)];
			const on = seen(a.x, mix(a.y, b.y, k), 12);
			const left = (1 - tail / 12) ** 2 * (1 - part(t, at + 0.32, at + 0.45));
			glow(on.x, on.y, 34 * on.k * (1 - tail / 18), "#cdb4ff", left);
			if (tail < 2) glow(on.x, on.y, 12 * on.k, "#ffffff", left);
		}
	}
}

// ---- What the project knows

const [WIDE, HIGH, APART] = [520, 400, 40];
const at = (column: number, row: number) =>
	[
		KNOWS.x + (column === 0 ? -WIDE - APART / 2 : APART / 2),
		KNOWS.y + (row === 0 ? -HIGH - APART / 2 : APART / 2),
		WIDE,
		HIGH,
	] as const;
const some = (seed: number, n: number, least = 0.45, most = 0.92) =>
	Array.from({ length: n }, (_, k) => mix(least, most, dice(seed + k)));
/** The idea that is the person's own. */
const YOURS = 6;
const NOTES = [
	{ it: note("Roadmap", "roadmap", at(0, 0), BEATS.roadmap, some(3, 6)), comes: 48 },
	{ it: note("Tasks", "tasks", at(1, 0), BEATS.todo, some(23, 6)), comes: 48.25 },
	{ it: note("Ideas", "ideas", at(0, 1), BEATS.ideas, some(50, 11, 74, 168), YOURS), comes: 48.5 },
	{ it: note("Context", "context", at(1, 1), BEATS.context, some(43, 8, 0.6, 1)), comes: 48.75 },
] as const;
for (const { it, comes } of NOTES) {
	each((t) => it.set(t, { ...lands(t, comes), z: 60 * (1 - out(part(t, comes, comes + 0.5))) }));
	flashes.push({ x: it.x + WIDE / 2, y: it.y + HIGH / 2, at: comes, colour: AMBER, size: 460 });
}
/** Who reads and writes there. `row`: how far down; `into`: where on the notes' edge their line arrives. */
const READERS = [
	{ name: "Nova", left: true, row: 0, comes: 48.4 },
	{ name: "Kaito", left: true, row: 1, comes: 48.9 },
	{ name: "Iris", left: true, row: 2, comes: 49.4 },
	{ name: "Suki", left: false, row: 0, comes: 48.65 },
	{ name: "Dex", left: false, row: 1, comes: 49.15 },
	{ name: "Juno", left: false, row: 2, comes: BEATS.joins },
].map(({ name, left, row, comes }) => {
	const y = KNOWS.y - 398 + row * 280;
	const card = mini(name, KNOWS.x + (left ? -1_190 : 860), y, name === "Nova");
	const fresh = comes === BEATS.joins;
	const [edge, foot] = [KNOWS.x + (left ? -540 : 540), KNOWS.x + (left ? -860 : 860)];
	const into = KNOWS.y + [-230, -170, 220][row]!;
	const middle = (edge + foot) / 2;
	return {
		card,
		comes,
		fresh,
		of: line([
			[foot, y + 74],
			[middle, y + 74],
			[middle, into],
			[edge, into],
		]),
	};
});
/** All that is known, on its way to who has just come. */
const TOLD = [0.5, 0.65, 0.8, 0.95].map((after) => BEATS.joins + after);
for (const { card, comes, fresh, of } of READERS) {
	each((t) => {
		card.set(t, fresh && t > BEATS.joins + 1.3 ? "run" : "idle", lands(t, comes));
		card.el.classList.toggle("told", fresh && t > BEATS.joins + 1.25);
	});
	if (!fresh) continue;
	for (const when of TOLD) lights.push({ of, a: when, b: when + 0.45, colour: AMBER, size: 1.8, back: true });
	flashes.push(
		{ x: card.x + 165, y: card.y + 74, at: comes, colour: CYAN, size: 420 },
		{ x: card.x + 165, y: card.y + 74, at: BEATS.joins + 1.25, colour: AMBER, size: 720 },
	);
}
// Whatever is added comes from somebody: a light for each.
for (const [n, when] of [...BEATS.roadmap, ...BEATS.todo, ...BEATS.context].entries()) {
	const from = READERS[n < 6 ? n % 3 : n < 12 ? 3 + (n % 2) : (n * 2) % 5]!;
	if (when > from.comes + 0.9)
		lights.push({ of: from.of, a: when - 0.5, b: when - 0.05, colour: "#ffd98a", size: 0.8 });
}
/** From the cell that solved it up to where it is kept. */
const learned = line([
	[8_320, -332],
	[8_760, -332],
	[8_760, KNOWS.y - 200],
	[KNOWS.x - 860 - 330 - 170, KNOWS.y - 200],
	[KNOWS.x - 860 - 330 - 170, KNOWS.y + 505],
	[KNOWS.x - 280, KNOWS.y + 505],
	[KNOWS.x - 280, KNOWS.y + 420],
]);
lights.push({ of: learned, a: BEATS.learned[0]!, b: BEATS.learned[1]!, colour: "#ffd27d", size: 2.4, ease: inOut });
/** And from there on into every night. */
const onwards = line([
	[KNOWS.x + 1_025, KNOWS.y + 310],
	[KNOWS.x + 1_025, NIGHTS.y - 190],
	[NIGHTS.x + 29, NIGHTS.y - 190],
	[NIGHTS.x + 29, NIGHTS.y],
]);
const [LEAVES, BEGINS] = [BEATS.nights - 0.62, BEATS.nights];
lights.push({ of: onwards, a: LEAVES, b: BEGINS, colour: "#8dffb0", size: 2.4, ease: inOut });
// The person writes in it as well.
const hand = put(
	'<svg viewBox="0 0 24 24" width="66" height="66"><path d="M4 2.5 19.5 11l-6.6 1.9L9.7 19z" fill="#fff" stroke="#0a0a0c" stroke-width="1.2"/></svg>',
	0,
	0,
	66,
	66,
	"hand",
);
{
	const when = BEATS.ideas[YOURS]!;
	each((t) => {
		// To where the idea will be, a click, and off again.
		const box = NOTES[2].it.el.querySelector<HTMLElement>(".yours")!;
		const [x, y] = [NOTES[2].it.x + box.offsetLeft + box.offsetWidth * 0.62, NOTES[2].it.y + box.offsetTop + 30];
		const [comes, goes] = [soft(part(t, when - 0.95, when - 0.2)), soft(part(t, when + 0.6, when + 1.4))];
		const press = 1 - 0.16 * part(t, when - 0.1, when - 0.02) * (1 - part(t, when + 0.02, when + 0.14));
		place(hand, {
			x: x + 330 * (1 - comes) + 160 * goes,
			y: y + 420 * (1 - comes) + 380 * goes,
			z: 30,
			s: press,
			o: part(t, when - 0.95, when - 0.75) * (1 - part(t, when + 1.15, when + 1.4)),
		});
	});
}

// ---- Night after night

const nights = put("<i></i>".repeat(26 * 7), NIGHTS.x, NIGHTS.y, 26 * NIGHTS.step, 7 * NIGHTS.step, "nights");
/** When night `day` comes: sixteenths for two beats, then twice as fast, and twice as fast again. score.py has the same. */
const nightAt = (day: number) => {
	const n = day - 1;
	return BEATS.nights + (n < 8 ? n * 0.125 : n < 40 ? 1 + (n - 8) * 0.0625 : 3 + (n - 40) * 0.031_25);
};
{
	const squares = [...nights.el.children] as HTMLElement[];
	each((t) => {
		place(nights, { o: part(t, 55.2, 56) });
		for (const [n, square] of squares.entries()) {
			const day = n + 1;
			// After the stop the rest of them come without being looked at.
			const when = day <= 136 ? nightAt(day) : 66;
			const wrong = day >= 45 && day <= 47;
			const k = part(t, when, when + 0.55);
			const is = t < when ? "" : `${wrong ? "w" : "g"}${k.toFixed(2)}`;
			if (square.dataset.is === is) continue;
			square.dataset.is = is;
			if (is === "") {
				square.style.cssText = "";
				continue;
			}
			const colour = wrong ? "255 191 71" : "55 245 160";
			square.style.background = `rgb(${colour} / ${mix(1, 0.5 + 0.34 * dice(day), k)})`;
			square.style.borderColor = "transparent";
			square.style.boxShadow = k < 1 ? `0 0 ${38 * (1 - k)}px rgb(${colour} / ${0.95 * (1 - k)})` : "";
			square.style.transform = k < 1 ? `scale(${1 + 0.24 * (1 - out(k))})` : "";
		}
	});
}

// ---- The server is gone, and back: what was going on goes on

const [LEFT, UPLINK, RIGHT, ALL] = BEATS.back as [number, number, number, number];
const [ANSWERS, ARRIVES] = BEATS.pending as [number, number];
const novaBack = agent(
	"Nova",
	[AGAIN, -560, 420, 470],
	[
		{ at: 0, kind: "asks", lines: [0.8, 0.5] },
		{ at: 0, kind: "says", lines: [0.9, 0.62] },
		{ at: ARRIVES, kind: "asks", lines: [0.7] },
		{ at: ARRIVES + 0.4, kind: "says", lines: [0.86, 0.94] },
	],
	{ lead: true },
);
const dexBack = agent(
	"Dex",
	[AGAIN + 680, -560, 420, 390],
	[
		{ at: 0, kind: "asks", lines: [0.66] },
		{ at: 0, kind: "adds", lines: [0.8, 0.55] },
		{ at: UPLINK + 0.9, kind: "adds", lines: [0.9] },
		{ at: ANSWERS - 0.3, kind: "says", lines: [0.76] },
	],
);
const toDex = line([
	[AGAIN + 420, -365],
	[AGAIN + 680, -365],
]);
/** Who gets the next tasks. */
const NEXT = [
	{ card: mini("Suki", AGAIN + 1_330, -730), at: ARRIVES + 0.5, up: -656 },
	{ card: mini("Juno", AGAIN + 1_330, -330), at: ARRIVES + 1, up: -256 },
].map((one) => ({
	...one,
	of: line(
		one.up < -560
			? [
					[AGAIN + 210, -560],
					[AGAIN + 210, one.up],
					[AGAIN + 1_330, one.up],
				]
			: [
					[AGAIN + 210, -90],
					[AGAIN + 210, -40],
					[AGAIN + 1_215, -40],
					[AGAIN + 1_215, one.up],
					[AGAIN + 1_330, one.up],
				],
	),
}));
each((t) => {
	const there = t < BEATS.stop ? 0 : 1;
	novaBack.set(t, {
		is: t < ARRIVES ? "wait" : "run",
		on: t >= ARRIVES && t < ARRIVES + 0.5,
		pose: { o: there * flicker(t, LEFT) },
	});
	dexBack.set(t, {
		is: t < ANSWERS - 0.3 ? "run" : "done",
		on: t >= RIGHT && t < ANSWERS - 0.3,
		pose: { o: there * flicker(t, RIGHT) },
	});
	for (const { card, at } of NEXT) card.set(t, t > at + 0.45 ? "run" : "idle", lands(t, at));
});
lights.push({ of: toDex, a: ANSWERS, b: ARRIVES, colour: GREEN, size: 2.2, back: true });
flashes.push({ x: AGAIN + 420, y: -365, at: ARRIVES, colour: GREEN, size: 760 });
for (const { of, at } of NEXT) lights.push({ of, a: at, b: at + 0.45, colour: "#7be9ff", size: 1.8 });

// ---- Twelve branches at once

const PEOPLE = ["Kaito", "Suki", "Juno", "Mika", "Orin", "Wren", "Haru", "Quill", "Rook", "Vera", "Dex", "Iris"];
const HUES = [GREEN, VIOLET, AMBER, CYAN, "#2ae8dc", "#ff8a5c"];
// The outer ones leave first and come home last, so none crosses another.
const dozen = PEOPLE.map((name, order) => {
	const [n, below] = [Math.floor(order / 2), order % 2];
	const [at, home] = [BEATS.stamps[order]!, BEATS.late_merges[11 - order]!];
	const y = (below === 1 ? 1 : -1) * (1_240 - n * 196);
	const [from, to] = [16_900 + order * 190, 22_500 - order * 170];
	const hue = HUES[(n + below * 3) % HUES.length]!;
	const of = branchOf(from, to, y, 160);
	const head = (t: number) => headAt(t, at, home, 0.5, 0.88);
	const card = mini(name, from + 640, y - 74);
	each((t) => card.set(t, t > home ? "done" : "run", lands(t, at + 0.12)));
	merged.push({ x: to, at: home, colour: hue });
	flashes.push({ x: to, y: 0, at: home, colour: hue, size: 720 });
	lights.push({ of, a: home - 0.5, b: home, colour: hue, size: 2.4, ease: (k) => 0.88 + 0.12 * inOut(k) });
	const beads = Array.from({ length: 13 }, (_, k) => {
		const when = at + 0.5 + ((home - 0.6 - at - 0.5) * k) / 12;
		return { when, ...pointOn(of, head(when)) };
	});
	const gold = BEATS.gold[order]!;
	branches.push({ of, hue, at, home, head, beads, gold });
	return { of, from, y, card, gold };
});

// ---- The road to the shop, two gates on it, and the light that goes home

const { live } = BEATS;
const road = line([
	[LAST, 0],
	[SHOP, 0],
]);
const gates = [25_050, 28_250].map((x, n) => ({ x, at: BEATS.gates[n]! }));
const leaves = BEATS.gates[0]! - 0.55;
const WAY: readonly Pair[] = [
	[leaves, 0],
	...gates.map(({ x, at }) => [at, (x - LAST) / (SHOP - LAST)] as const),
	[live, 1],
];
const outAt = (t: number) => (t <= leaves ? 0 : along(WAY, t));
{
	const page = shop(26, window.devicePixelRatio);
	const house = put("", 0, 0, 2_600, 1_638, "house");
	house.el.append(page.el);
	stand(house, SHOP + 100, 2.7);
	each((t) => {
		fade(house.el, part(t, 80, 80.4));
		if (t < 80) return;
		house.el.style.setProperty("--dark", `${t < live ? 0.95 : 0}`);
		const flash = 1 - out(part(t, live, live + 0.6));
		house.el.style.filter = t >= live && flash > 0.01 ? `brightness(${1 + 1.8 * flash})` : "";
		page.draw(part(t, live + 0.2, live + 4.6) ** 0.9);
	});
	for (const { x, at } of gates) flashes.push({ x, y: 0, at, colour: GREEN, size: 620 });
	lights.push({
		of: road,
		a: leaves,
		b: live,
		colour: "#7dffc8",
		size: 3.4,
		ease: (k) => outAt(leaves + k * (live - leaves)),
	});
	flashes.push({ x: SHOP, y: 0, at: live, colour: GOLD, size: 8_000 });
	// Back along every branch, to whoever worked on it.
	const first = BEATS.gold[0]!;
	lights.push({ of: road, a: first - 0.85, b: first - 0.5, colour: GOLD, size: 4, back: true });
	const seen_ = (LAST - 16_300) / main.long;
	lights.push({ of: main, a: first - 0.5, b: BEATS.end, colour: GOLD, size: 4, back: true, ease: (k) => k * seen_ });
	for (const { of, from, y, card, gold } of dozen) {
		const there = 1 - (Math.abs(y) + 640) / of.long;
		lights.push({ of, a: gold - 0.55, b: gold, colour: GOLD, size: 3, back: true, ease: (k) => soft(k) * there });
		flashes.push({ x: from + 805, y, at: gold, colour: GOLD, size: 860 });
		each((t) => card.el.classList.toggle("glad", t >= gold));
	}
}
/** Frames of light over the road: each is lit as what goes out runs through it. */
const FRAMES = Array.from({ length: 15 }, (_, n) => 23_770 + n * 640).map((x) => {
	// When that is: the way there, read backwards.
	const at = along(
		WAY.map(([when, k]) => [LAST + k * (SHOP - LAST), when] as const),
		x,
	);
	return { x, at, large: gates.some((gate) => gate.x === x) };
});
function drawFrames(t: number): void {
	if (t < 80 || t > live + 0.6) return;
	const { pen } = over;
	const there = part(t, 80, 80.5) * (1 - part(t, live, live + 0.3));
	for (const { x, at, large } of FRAMES) {
		const [half, high] = large ? [980, 1_180] : [880, 1_040];
		const corners = [seen(x, -half, 0), seen(x, -half, high), seen(x, half, high), seen(x, half, 0)];
		if (corners.some(({ k }) => k <= 0)) continue;
		const { k } = corners[1]!;
		const lit = t >= at;
		const flash = lit ? 1 - part(t, at, at + 0.35) : 0;
		pen.beginPath();
		for (const [n, on] of corners.entries()) n === 0 ? pen.moveTo(on.x, on.y) : pen.lineTo(on.x, on.y);
		pen.lineJoin = "round";
		const draw = (colour: string, width: number, alpha: number, spread = 0) => {
			pen.strokeStyle = pen.shadowColor = colour;
			pen.lineWidth = Math.max(1, width * k);
			pen.globalAlpha = Math.min(1, alpha * there);
			pen.shadowBlur = Math.min(170, spread * k) * window.devicePixelRatio;
			pen.stroke();
		};
		const colour = lit ? GREEN : "#7482ff";
		draw(colour, 20, lit ? 0.6 + 0.4 * flash : 0.32, 300 + 260 * flash);
		draw(colour, large ? 26 : 17, lit ? 0.95 : 0.6, 70);
		if (lit) draw("#ffffff", 9, 0.4 + 0.6 * flash);
	}
	pen.shadowBlur = 0;
}
/** An opening night has searchlights: they stand behind the shop and look for the sky. */
const BEAMS = Array.from({ length: 7 }, (_, n) => ({
	from: (n - 3) * 1_150,
	lean: (n - 3) * 0.15,
	swing: 0.2 + 0.1 * dice(n + 60),
	pace: 0.55 + 0.35 * dice(n + 70),
	starts: dice(n + 80) * 6,
	colour: n % 2 === 0 ? "141 108 255" : "255 201 61",
}));
function drawBeams(t: number): void {
	if (t < live) return;
	const { pen } = under;
	pen.globalCompositeOperation = "lighter";
	pen.filter = `blur(${11 * window.devicePixelRatio}px)`;
	for (const { from, lean, swing, pace, starts, colour } of BEAMS) {
		const on = seen(SHOP + 900, from, 0);
		if (on.k <= 0) continue;
		const turn = lean + swing * Math.sin(starts + (t - live) * pace);
		const long = 1_500 * part(t, live, live + 0.5);
		const [dx, dy] = [Math.sin(turn), -Math.cos(turn)];
		const wide = 0.085;
		const light = pen.createLinearGradient(on.x, on.y, on.x + dx * long, on.y + dy * long);
		const much = 0.34 * part(t, live, live + 0.4);
		light.addColorStop(0, `rgb(${colour} / ${much})`);
		light.addColorStop(0.45, `rgb(${colour} / ${much * 0.4})`);
		light.addColorStop(1, `rgb(${colour} / 0)`);
		pen.fillStyle = light;
		// Softer towards its edges: some, one in the other.
		for (const k of [1, 0.78, 0.56, 0.34, 0.16]) {
			pen.globalAlpha = 0.32;
			pen.beginPath();
			pen.moveTo(on.x - 30 * on.k, on.y);
			pen.lineTo(on.x + (dx - dy * wide * k * -1) * long, on.y + (dy + dx * wide * k * -1) * long);
			pen.lineTo(on.x + (dx + dy * wide * k * -1) * long, on.y + (dy - dx * wide * k * -1) * long);
			pen.lineTo(on.x + 30 * on.k, on.y);
			pen.fill();
		}
	}
	pen.filter = "none";
	pen.globalCompositeOperation = "source-over";
}
/** What rises where the light has been. */
const EMBERS = Array.from({ length: 260 }, (_, n) => {
	const { of, gold } = dozen[n % dozen.length]!;
	const k = 0.06 + 0.88 * dice(n + 300);
	return {
		...pointOn(of, k),
		at: gold - 0.45 * k + 0.9 * dice(n + 600),
		sways: dice(n + 900) * 6,
		high: 500 + 900 * dice(n + 1_200),
	};
});
function drawEmbers(t: number): void {
	if (t < BEATS.gold[0]! - 0.6) return;
	for (const { x, y, at, sways, high } of EMBERS) {
		const k = part(t, at, at + 2.8);
		if (k <= 0 || k >= 1) continue;
		const on = seen(x + 30 * Math.sin(sways + k * 5), y + 40 * Math.cos(sways + k * 4), high * out(k));
		if (on.k <= 0) continue;
		const much = Math.min(1, k * 9) * (1 - k) ** 1.3;
		glow(on.x, on.y, 34 * on.k, "#ffb02e", 0.5 * much);
		glow(on.x, on.y, 9 * on.k, "#fff3cf", much);
	}
}
function drawRoad(t: number): void {
	if (t < 80) return;
	stroke(road, "#24506a", 5, part(t, 80, 80.3));
	const to = outAt(t);
	if (to > 0) {
		stroke(road, "#dcecf7", 24, 0.12, 0, to);
		stroke(road, "#e8f2f9", 8, 1, 0, to);
	}
	for (const { x, at } of gates) ring(x, 0, t, at, GREEN, 900);
	ring(SHOP - 100, 0, t, live, GOLD, 6_000);
}

// ---- All the lines

function drawLines(t: number): void {
	const tip = tipAt(t);
	stroke(main, "#dcecf7", 20, 0.1, 0, tip);
	stroke(main, "#e8f2f9", 6.5, 1, 0, tip);
	const now = pointOn(main, tip);
	if (tip > 0) {
		// Now: it beats.
		const beat = 1 - part(t % 1, 0, 0.45);
		disc(now.x, now.y, 13 + 34 * (1 - beat), "#ff3a1d", 0.5 * beat, 3);
		disc(now.x, now.y, 13, "#ff3a1d");
	}
	for (const one of merged) {
		ring(one.x, 0, t, one.at, one.colour, 420);
		commit(one.x, 0, t, one.at, one.colour, 17);
	}
	for (const at of BEACON) ring(210, -490, t, at, "#ff6bd8", 1_500, 0.7);
	drawRoad(t);
	for (const { card, line: of, at, given, done } of CREW) {
		ring(card.x + 210, card.y + 195, t, at, CYAN, 520, 0.5);
		const drawn = out(part(t, at - 0.35, at + 0.05));
		const back = t >= done;
		const live_ = back ? 1 - part(t, done + 0.3, done + 1) : part(t, given, given + 0.3);
		uplink(of, t, drawn, live_, back ? GREEN : CYAN, back);
	}
	for (const { of, hue, at, home, head, beads, gold = 999 } of branches) {
		if (t < at) continue;
		const to = head(t);
		// Where the light went home, some of it stays.
		const lit = part(t, gold - 0.5, gold);
		stroke(of, GOLD, 40, 0.2 * lit, 1 - soft(lit), 1);
		stroke(of, GOLD, 13, 0.55 * lit, 1 - soft(lit), 1);
		stroke(of, hue, 18, 0.15, 0, to);
		stroke(of, hue, 5.4, 0.98, 0, to);
		for (const bead of beads) commit(bead.x, bead.y, t, bead.when, hue);
		if (t < home) {
			const on = pointOn(of, to);
			disc(on.x, on.y, 14, "#f4f8fb");
		}
	}
	const asked = part(t, BEATS.cell - 0.1, BEATS.cell + 0.3);
	uplink(toCell, t, asked, asked * (1 - part(t, BEATS.found, BEATS.found + 0.5)), "#ff6a4a");
	uplink(fromMain, t, asked, 0);
	// What was learned goes up to where it is kept, and the line goes after it.
	const [from, to] = [inOut(part(t, 48.1, 49)), inOut(part(t, BEATS.learned[0]!, BEATS.learned[1]!))];
	stroke(learned, AMBER, 16, 0.24, from, to);
	stroke(learned, AMBER, 3.6, 1, from, to);
	const [last, next] = [inOut(part(t, 56.2, 57)), inOut(part(t, LEAVES, BEGINS))];
	stroke(onwards, GREEN, 16, 0.24, last, next);
	stroke(onwards, GREEN, 3.6, 1, last, next);
	for (const { of, comes, fresh } of READERS) {
		const drawn = out(part(t, comes + 0.05, comes + 0.45));
		uplink(of, t, drawn, (fresh ? 1 : 0.62) * part(t, comes + 0.3, comes + 0.7), AMBER, fresh);
	}
	if (t > BEATS.stop) {
		const lit = flicker(t, UPLINK);
		uplink(
			toDex,
			t,
			lit > 0 ? 1 : 0,
			lit * (1 - part(t, ARRIVES, ARRIVES + 0.5)),
			t < ANSWERS ? CYAN : GREEN,
			t >= ANSWERS,
		);
		for (const { of, at } of NEXT) uplink(of, t, out(part(t, at, at + 0.4)), part(t, at + 0.2, at + 0.5));
	}
}

// ---- Over the picture

const starts = opening($("#opening"), BEATS.opening);
const chats = thread($<HTMLCanvasElement>("#thread") as unknown as HTMLCanvasElement, BEATS);
const ends = red($("#end"), BEATS);
/** A number stands still while the shutter is open: two over each other can't be read. */
const held = (t: number) => Math.floor(t * 60 + 1e-6) / 60;
overlays.push(
	(t) => {
		$("#opening").style.display = t < BACK_FROM ? "block" : "none";
		if (t < BACK_FROM) starts(t);
		const back = t >= BACK_FROM && t < BACK_TO;
		$("#days").style.display = back ? "block" : "none";
		if (back) show($("#days b"), `Day ${Math.max(1, Math.round(mix(184, 1, backBy(held(t)))))}.`);
	},
	chats,
	ends,
);

/** The app's own picture: a film of it (studio/), one picture at a time. */
const reel = $("#reel");
const picture = $<HTMLImageElement>("img", reel) as unknown as HTMLImageElement;
const waits: Promise<unknown>[] = [];
/** Where in it the zoom begins, how fast it runs, and how many pictures it has. */
const REEL = { from: 0.5, speed: 1.05, last: 455 } as const;
overlays.push((t) => {
	const on = t >= BEATS.app && t < BEATS.stamps[0]!;
	reel.style.display = on ? "block" : "none";
	if (!on) return;
	const second = REEL.from + Math.max(0, t - BEATS.zoom) * REEL.speed;
	const src = `/reel/${String(Math.min(REEL.last, Math.round(second * 60) + 1)).padStart(4, "0")}.jpg`;
	if (!picture.src.endsWith(src)) {
		picture.src = src;
		waits.push(picture.decode().catch(() => {}));
	}
	// Dim behind the title; then the light comes up and it opens.
	const light = part(t, BEATS.zoom - 0.12, BEATS.zoom + 0.5);
	picture.style.filter = `brightness(${mix(0.3, 1.22, soft(light))})`;
	picture.style.transform = `scale(${mix(1.09, 1, out(part(t, BEATS.app, BEATS.zoom + 1.6))) + 0.07 * soft(part(t, 73.2, 77.4))})`;
});

/** While the server is gone only the red dot is left: from where it was to where it goes on. */
let dot = { from: { x: 0, y: 0 }, to: { x: 0, y: 0 } };
overlays.push((t) => {
	const off = t >= BEATS.stop && t < LEFT;
	$("#black").style.display = off ? "block" : "none";
	if (!off) return;
	const k = inOut(part(t, 62.7, 63.7));
	const [x, y] = [mix(dot.from.x, dot.to.x, k), mix(dot.from.y, dot.to.y, k)];
	const beat = 0.72 + 0.28 * Math.cos((t - BEATS.stop) * Math.PI * 2);
	const spot = $("#black i");
	spot.style.transform = `translate(${x}px, ${y}px)`;
	spot.style.opacity = `${beat}`;
});

const words = titles($("#titles"));

// ---- One moment of it

/** Blows the picture shakes under: when, and how hard. */
const KNOCKS: readonly Pair[] = [
	[BEATS.snap, 1.4],
	[BEATS.operator, 0.35],
	...BEATS.crew.map((when) => [when, 0.4] as const),
	...BEATS.merges.map((when, n) => [when, [0.8, 0.9, 1.3][n]!] as const),
	[BEATS.issue, 0.6],
	[BEATS.found, 0.5],
	[ARRIVES, 0.5],
	...BEATS.late_merges.map((when) => [when, 0.55] as const),
	...BEATS.gates.map((when) => [when, 0.8] as const),
	[live, 1.7],
];
/** Cuts onto something light: a flash over the picture, and how bright it is. */
const CUTS: readonly Pair[] = [
	[BEATS.opening.live, 0.85],
	[BEATS.end, 0.5],
];
/** Cuts onto something dark, and what lights a picture up: light from the middle of it. */
const SPARKS: readonly Pair[] = [
	[BACK_FROM, 0.55],
	[BACK_TO, 0.4],
	[BEATS.app, 0.3],
	[BEATS.zoom, 0.35],
	[BEATS.stamps[0]!, 0.45],
	[live, 0.75],
];
const dies = (list: readonly Pair[], t: number, long: number) =>
	Math.max(
		0,
		...list.map(([when, much]) => (t >= when && t < when + long ? much * (1 - out(part(t, when, when + long))) : 0)),
	);
function seek(t: number): Promise<unknown> {
	waits.length = 0;
	const back = t >= BACK_FROM && t < BACK_TO;
	const chatting = t >= BEATS.chat && t < BEATS.snap;
	const reeling = t >= BEATS.app && t < BEATS.stamps[0]!;
	const off = t >= BEATS.stop && t < LEFT;
	const there = t >= BACK_FROM && t < BEATS.end && !chatting && !reeling;
	/** The way back is over what is there just before the road. */
	const now = back ? BEATS.stamps.at(-1)! + 2.6 : t;
	const opened = t >= BEATS.snap && t < BEATS.crew[0]! ? t - BEATS.snap : -1;
	$("#stage").style.display = $("#under").style.display = $("#over").style.display = there ? "block" : "none";
	if (off) {
		// Where the dot was as it all went dark, and where it will be as the light is back.
		look(cameraAt(VIEWS, BEATS.stop - 0.001), 0);
		const was = pointOn(main, tipAt(BEATS.stop - 0.001));
		const from = seen(was.x, was.y);
		look(cameraAt(VIEWS, LEFT), 0);
		const next = pointOn(main, tipAt(LEFT));
		dot = { from, to: seen(next.x, next.y) };
	}
	if (there && !off) {
		const view = back ? rewinding(t) : cameraAt(VIEWS, t);
		look(
			view,
			back
				? 0
				: KNOCKS.reduce(
						(sum, [when, much]) =>
							sum +
							(t > when && t < when + 1 ? much * Math.exp(-(t - when) * 9) * Math.sin((t - when) * 64) : 0),
						0,
					),
		);
		for (const run of runs) run(now);
		cull(view.rz);
		// As the server comes back, the room is the last to have light.
		drawGround(view, t, opened, t >= LEFT && t < ALL + 0.4 ? 0.12 + 0.88 * flicker(t, ALL) : 1);
		drawBeams(t);
		drawLines(now);
		drawLights(now, t);
		if (!back) drawHops(t);
		drawFrames(t);
		drawEmbers(t);
		if (t >= live) {
			// What the page throws on the ground before it.
			const on = seen(SHOP - 200, 0);
			if (on.k > 0) glow(on.x, on.y, 4_600 * on.k, "#8d6cff", 0.42);
		}
	}
	for (const run of overlays) run(t);
	const dark = words.draw(t, onLeft(BEATS, t));
	$("#scrim").style.opacity = `${back ? 1 : dark}`;
	const flash = Math.max(
		// As the prompt is sent, the picture goes white, and is the paper of a chat.
		t < BEATS.chat ? part(t, BEATS.send + 0.18, BEATS.chat) ** 2.4 : 1 - part(t, BEATS.chat, BEATS.chat + 0.25),
		dies(CUTS, t, 0.4),
	);
	$("#flash").style.opacity = `${flash}`;
	$("#spark").style.opacity = `${dies(SPARKS, t, 0.7)}`;
	return Promise.all(waits);
}
/**
 * How many pixels the picture moves in a second at `t`, about: render.mjs takes the more moments of it the faster it is.
 * What the camera does counts, and the chats as one steps back from them and as they fly apart.
 */
function pace(t: number): number {
	if (t > BEATS.away && t < BEATS.string + 0.2) return 3_000;
	if (t >= BEATS.snap && t < BEATS.snap + 0.9) return 4_000;
	const back = t >= BACK_FROM && t < BACK_TO;
	if (
		t < BACK_FROM ||
		t >= BEATS.end ||
		(t >= BEATS.chat && t < BEATS.snap) ||
		(t >= BEATS.app && t < BEATS.stamps[0]!)
	)
		return 0;
	const at = (when: number) => (back ? rewinding(when) : cameraAt(VIEWS, when));
	const [now, soon] = [at(t), at(t + 1 / 240)];
	const spots = [-1, 0, 1].flatMap((h) =>
		[-1, 0, 1].map((v) => [now.x + (h * 800) / now.s, now.y + (v * 420) / now.s] as const),
	);
	const seenBy = (view: Camera) => {
		look(view, 0);
		return spots.map(([x, y]) => seen(x, y));
	};
	const [here, there] = [seenBy(now), seenBy(soon)];
	return Math.max(
		...here.map((a, n) => {
			const b = there[n]!;
			const outside = a.k <= 0 || b.k <= 0 || a.x < -200 || a.x > 2_120 || a.y < -200 || a.y > 1_280;
			return outside ? 0 : Math.hypot(b.x - a.x, b.y - a.y) * 240;
		}),
	);
}
await Promise.all(
	[...document.images].filter((image) => image.src !== "").map((image) => image.decode().catch(() => {})),
);
await seek(0);
Object.assign(window, { seek, pace, ready: true });
// Opened by itself it plays.
if (!location.search.includes("still")) {
	const began = performance.now();
	const play = () => {
		void seek(((performance.now() - began) / 1_000) % BEATS.length);
		requestAnimationFrame(play);
	};
	play();
}
