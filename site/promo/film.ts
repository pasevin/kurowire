// "Opening day": one project on one grid, from the prompt that starts it to day 184. Time runs along the grid from left
// to right, `main` is the wire it runs on, and `seek(t)` puts everything where it is at second `t`.
//
// beats.json says when things happen, and score.py plays to the same sheet. render.mjs takes the pictures. The project
// and everybody in it are made up; what is said among them is drawn as bars, and one title a scene says what it is about.
import SHEET from "./beats.json" with { type: "json" };
import { agent, KURO, looks, mini, note, type Said, sign } from "./cards.ts";
import { along, clamp, dice, held, inOut, mix, out, part, soft } from "./easing.ts";
import { CHECK, HIVE } from "./icons.ts";
import { opening } from "./opening.ts";
import { red } from "./red.ts";
import { farBy, shotAt } from "./reel.ts";
import { shop } from "./shop.ts";
import { GONE, LEAD, snap } from "./snap.ts";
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
	grain,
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
	room,
	runs,
	seen,
	show,
	stand,
	stroke,
	under,
	unmarked,
	uplink,
	type View,
} from "./stage.ts";
import { PROMPT, TWIST, thread } from "./thread.ts";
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
const KNOWS = { x: 10_300, y: -1800 } as const;
/** Where they are at work as everything stops, and where they go on from. */
const AGAIN = 14_700;
/** The end of `main`, where the road to the shop begins, and the shop. */
const [LAST, SHOP] = [23_220, 33_600];

/** `main` ends here as everything stops; now is there when it goes on. A day each is as far as from one tick to the next. */
const [ENDS, GOES_ON] = [AGAIN + 640, AGAIN + 2110];
const DAYS_OFF = 21;
/** How far `main` has come at each second. */
const TIP: readonly Pair[] = [
	[34.4, 0],
	[36, 440],
	[43.4, 1500],
	[44, 2960],
	[45, 3700],
	[47.8, 5600],
	[48, 5760],
	[48.5, 6230],
	[49, 6760],
	[50, 7700],
	[50.5, 8180],
	[54, 8760],
	[55, 9100],
	[64, NIGHTS.x],
	[69.4, NIGHTS.x + 17.4 * 69],
	[70.5, ENDS - 90],
	[72, ENDS],
	[76, ENDS],
	[90, 16_940],
	[91.4, 19_300],
	[92, 20_760],
	[93.4, 22_660],
	[94, LAST],
];
/** It leaves Nova below and goes right. */
const main = line([
	[210, -200],
	[210, 0],
	[LAST, 0],
]);
/** How far along `main` a place on its straight part is, 0 to 1. */
const alongMain = (x: number) => (main.long - (LAST - x)) / main.long;
/** As everything is back, `main` goes on from where it ended: through the days nothing was done, up to now. */
const [CATCHES, CAUGHT] = [BEATS.resume, BEATS.resume + 0.5];
const tipAt = (t: number) => {
	// The first of it comes out of Nova and turns right.
	if (t < 36) {
		return inOut(part(t, 34.4, 36)) * alongMain(440);
	}
	if (t >= CATCHES && t < BEATS.stamps[0]!) {
		return alongMain(
			mix(mix(ENDS, GOES_ON, inOut(part(t, CATCHES, CAUGHT))), GOES_ON + 380, soft(part(t, CAUGHT + 0.6, 80))),
		);
	}
	return alongMain(along(TIP, t));
};
/** Now, the red dot: where `main` ends, but when nobody works. Then it goes on alone, a day at a time. */
const [ALONE, WAITS] = BEATS.days as unknown as Pair;
const dayAt = (t: number) => {
	const day = part(t, ALONE, WAITS) * DAYS_OFF;
	return Math.floor(day) + out(part(day % 1, 0, 0.55));
};
const nowAt = (t: number) =>
	t < BEATS.stop || t >= CAUGHT ? pointOn(main, tipAt(t)) : { x: mix(ENDS, GOES_ON, dayAt(t) / DAYS_OFF), y: 0 };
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
	// A grid without an end, and one card on it.
	{ t: 29.8, x: 420, y: -900, s: 0.13, rx: 79, rz: 10, cut: true },
	{ t: 31.1, x: 330, y: -700, s: 0.185, rx: 74, rz: 6 },
	{ t: 32.8, x: 300, y: -560, s: 0.235, rx: 69, rz: 4 },
	{ t: 34.1, x: -40, y: -432, s: 1.16, rx: 12, ry: 8 },
	{ t: 35.9, x: -30, y: -430, s: 1.22, rx: 9, ry: 5 },
	// The crew; and near, as each is told what it is for.
	{ t: 37.4, x: 780, y: -176, s: 0.76, rx: 20, rz: -3 },
	{ t: 38.1, x: 800, y: -182, s: 0.77, rx: 18, rz: -2 },
	{ t: 38.95, x: 890, y: -452, s: 0.955, rx: 8, rz: -0.5 },
	{ t: 40.4, x: 900, y: -450, s: 0.965, rx: 8, rz: 0.2 },
	{ t: 42.4, x: 920, y: -400, s: 0.95, rx: 11, rz: 1.4 },
	{ t: 43.5, x: 935, y: -372, s: 0.93, rx: 13, rz: 2 },
	// Three branches.
	{ t: 44.9, x: 3560, y: -104, s: 0.79, rx: 33, rz: -6 },
	{ t: 46.5, x: 4400, y: -110, s: 0.76, rx: 34, rz: -4 },
	{ t: 47.6, x: 5180, y: -106, s: 0.79, rx: 31, rz: 1 },
	{ t: 48.6, x: 6020, y: -140, s: 0.92, rx: 25, rz: 3 },
	{ t: 49.5, x: 6420, y: -150, s: 0.94, rx: 20, rz: 2 },
	// One hard bug.
	{ t: 50.45, x: 7720, y: -90, s: 1.06, rx: 8, ry: 6 },
	{ t: 53.4, x: 7800, y: -92, s: 1.1, rx: 4, ry: -2 },
	{ t: 54.2, x: 7770, y: -300, s: 1.24, rx: 5, ry: -3 },
	{ t: 54.9, x: 7860, y: -312, s: 1.22, rx: 6, ry: -4 },
	// What the project knows.
	{ t: 56.3, x: KNOWS.x, y: KNOWS.y + 238, s: 0.68, rx: 6, ry: 3 },
	{ t: 61.2, x: KNOWS.x + 10, y: KNOWS.y + 236, s: 0.7, rx: 4, ry: 0 },
	{ t: 62.1, x: KNOWS.x + 30, y: KNOWS.y + 26, s: 0.76, rx: 4, ry: -2 },
	{ t: 63.4, x: KNOWS.x + 60, y: KNOWS.y + 24, s: 0.77, rx: 5, ry: -4 },
	// Night after night, and on to where they are at work.
	{ t: 64.8, x: NIGHTS.x + 890, y: -210, s: 0.88, rx: 8, ry: 5 },
	{ t: 68.4, x: NIGHTS.x + 890, y: -212, s: 0.91, rx: 6, ry: -1 },
	{ t: 69.3, x: NIGHTS.x + 1010, y: -226, s: 0.93, rx: 6, ry: -2 },
	{ t: 70.5, x: AGAIN + 990, y: -216, s: 0.835, rx: 9, ry: 3 },
	// It stands still as everything stops: when the light is back, all of it is where it was.
	{ t: 72, x: AGAIN + 1030, y: -214, s: 0.85, rx: 8, ry: 1 },
	{ t: 76.4, x: AGAIN + 1040, y: -212, s: 0.856, rx: 8, ry: 0.6 },
	{ t: 78.2, x: AGAIN + 1050, y: -212, s: 0.87, rx: 7, ry: -1 },
	{ t: 80, x: AGAIN + 1060, y: -214, s: 0.89, rx: 7, ry: -3 },
	// Twelve branches.
	{ t: 90, x: 16_950, y: -60, s: 0.64, rx: 47, rz: -14, cut: true },
	{ t: 91.6, x: 18_400, y: -40, s: 0.52, rx: 51, rz: -8 },
	{ t: 93, x: 21_000, y: -30, s: 0.56, rx: 47, rz: 3 },
	{ t: 93.7, x: 22_300, y: -20, s: 0.72, rx: 55, rz: -30 },
	// Down onto the road, through both gates, and back until all of it is in the picture.
	onRoad(94.55, 21_900, 620, 690, 77),
	onRoad(95, 22_900, 560, 700, 78),
	onRoad(95.5, 24_700, 560, 720, 78),
	onRoad(95.98, 26_100, 600, 890, 78),
	onRoad(97.5, 25_500, 620, 912, 78),
	onRoad(99.4, 16_600, 960, 486, 72),
	onRoad(102, 15_000, 1060, 452, 71),
];
/** How much of the way back is behind it at `t`: score.py goes by the same line. */
const backBy = (t: number) => soft(part(t, BEATS.count[0]!, BEATS.count[1]!)) ** 1.1;
/** Back over all of it, to where nothing is but the place where the first card will stand. */
function rewinding(t: number): Camera {
	const k = backBy(t);
	const fast = Math.sin(Math.PI * k);
	return {
		x: mix(22_100, -116, k) - 60 * (1 - k) * (t - BACK_FROM),
		y: mix(-60, -366, k ** 3),
		s: mix(0.6, 0.86, k ** 3) - 0.16 * fast,
		rx: mix(34, 20, k) + 10 * fast,
		ry: 0,
		rz: mix(8, -3, k),
		dy: 0,
	};
}
/** The way now takes back: along `main`, up into the first card, and to the middle of it. */
const HOME = { x: 210, y: -490 } as const;
const backwards = line([
	[HOME.x, HOME.y],
	[HOME.x, 0],
	[LAST, 0],
]);
const backAt = (t: number) => pointOn(backwards, mix((22_660 - HOME.x - HOME.y) / backwards.long, 0, backBy(t)));

// ---- The operator, and what it is asked for: the same prompt

const PINK = "#ff8fe2";
const nova = agent(
	"Nova",
	[-20, -780, 460, 580],
	[
		{ at: BEATS.operator, kind: "asks", lines: [], words: `${PROMPT}${TWIST}` },
		{ at: BEATS.operator + 0.75, kind: "says", lines: [0.86, 0.93, 0.4] },
		{ at: BEATS.roles[0]! - 0.3, kind: "says", lines: [0.72] },
		{ at: BEATS.tasks[0]!, kind: "says", lines: [0.66] },
		{ at: BEATS.answers[1]! + 0.45, kind: "says", lines: [0.9, 0.74] },
		{ at: BEATS.answers[3]! + 0.45, kind: "says", lines: [0.55] },
	],
	{ lead: true, role: { words: "Operator", at: -1, hue: PINK } },
);
each((t) =>
	nova.set(t, {
		is: t < BEATS.operator ? "idle" : t < BEATS.tasks[3]! ? "run" : t < BEATS.answers[3]! + 0.45 ? "wait" : "done",
		since: t - (t < BEATS.answers[3]! + 0.45 ? BEATS.operator : BEATS.answers[3]! + 0.45),
		on: t >= BEATS.snap && t < BEATS.crew[0]!,
	}),
);
/** From afar it is a beacon: on each beat a ring runs out from it over the empty grid. */
const BEACON = [31, 31.5, 32, 32.5, 33, 33.5];
for (const at of BEACON) {
	flashes.push({ ...HOME, at, colour: "#ff4fd2", size: 1100 });
}
flashes.push({ ...HOME, at: BEATS.operator, colour: "#ff4fd2", size: 900 });

// ---- The crew: who joins, what the operator has each of them for, what each is given, and the answers

const code = (at: number): Said => ({ at, kind: "drops", lines: [0.7] });
/** Any words will do: a role is what its operator writes. */
const ROLES = [
	{ words: "Booking engineer", at: BEATS.roles[0]!, hue: "#7fd4ff" },
	{ words: "Bug hunter", at: BEATS.roles[1]!, hue: "#ffb27a" },
	{ words: "Seat map artist", at: BEATS.roles[2]!, hue: "#cdb0ff" },
	{ words: "Load tester", at: BEATS.roles[3]!, hue: "#93f0c4" },
] as const;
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
			{ role: ROLES[0] },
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
			[1340, -910, 420, 390],
			[
				{ at: BEATS.tasks[3]! + 0.35, kind: "asks", lines: [0.6] },
				{ at: BEATS.tasks[3]! + 0.6, kind: "says", lines: [0.94, 0.8] },
			],
			{ role: ROLES[1] },
		),
		line: line([
			[1180, -715],
			[1340, -715],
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
			{ role: ROLES[2] },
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
			[1340, -460, 420, 390],
			[
				{ at: BEATS.tasks[2]! + 0.35, kind: "asks", lines: [0.7] },
				{ at: BEATS.tasks[2]! + 0.65, kind: "says", lines: [0.6] },
				{ at: BEATS.tasks[2]! + 0.95, kind: "adds", lines: [0.9, 0.7, 0.84] },
			],
			{ role: ROLES[3] },
		),
		line: line([
			[1180, -265],
			[1340, -265],
		]),
		at: BEATS.crew[3]!,
		given: BEATS.tasks[2]!,
		done: BEATS.answers[2]!,
	},
] as const;
for (const [n, { card, line: of, at, given, done }] of CREW.entries()) {
	const role = ROLES[n]!;
	each((t) =>
		card.set(t, {
			is: t < given + 0.35 ? "idle" : t < done ? "run" : "done",
			on: (t > at && t < at + 0.5) || (t > given + 0.35 && t < done),
			since: t - (t < given + 0.35 ? role.at : t < done ? given + 0.35 : done),
			pose: lands(t, at),
		}),
	);
	flashes.push({ x: card.x + 60, y: card.y + 56, at: role.at, colour: role.hue, size: 300 });
	lights.push(
		{ of, a: at - 0.35, b: at + 0.05, colour: "#7be9ff" },
		// The operator has the word: from it to the one, and from there on to the other.
		{ of, a: role.at - 0.3, b: role.at, colour: "#ff6bd8", size: 1.5 },
		{ of, a: given, b: given + 0.4, colour: "#7be9ff", size: 1.4 },
		{ of, a: done, b: done + 0.45, colour: GREEN, size: 1.7, back: true },
	);
	flashes.push({ x: card.x + 210, y: card.y + 190, at, colour: CYAN, size: 520 });
}
for (const [n, y] of [
	[1, -580],
	[3, -400],
] as const) {
	flashes.push({ x: 440, y, at: BEATS.answers[n]! + 0.45, colour: GREEN, size: 340 });
}

// ---- Worktrees: a branch each, and home

interface Branch {
	readonly of: Line;
	readonly hue: string;
	readonly at: number;
	readonly home: number;
	readonly head: (t: number) => number;
	readonly beads: readonly { readonly when: number; readonly x: number; readonly y: number }[];
	/** When the light that goes home at the end has reached who worked on it. */
	readonly gold?: number;
}
const branches: Branch[] = [];
for (const [n, { y, hue, from, to, who }] of [
	{ y: -850, hue: GREEN, from: 2950, to: 6620, who: "Kaito" },
	{ y: -575, hue: VIOLET, from: 3250, to: 6160, who: "Suki" },
	{ y: -300, hue: AMBER, from: 3550, to: 5700, who: "Juno" },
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
		card.set(t, t > home ? "done" : "run", { ...pose, x, s: 1.1 * pose.s }, t > home ? t - home : undefined);
	});
	merged.push({ x: to, at: home, colour: hue });
	lights.push({ of, a: home - 0.35, b: home, colour: hue, size: 1.9, ease: (k) => 0.9 + 0.1 * inOut(k) });
	flashes.push({ x: to, y: 0, at: home, colour: hue, size: 760 });
}

// ---- One hard bug, and four agents who work on it as one

const issue = put(
	`<span class="sign"></span><i style="width:58%"></i><i style="width:44%"></i><u style="width:74%"></u><u style="width:62%"></u>`,
	7180,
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
		([name]) => `<div class="member">${KURO}<b class="name">${name}</b><i></i></div>`,
	).join("")}`,
	7800,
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
const memberAt = (n: number) => ({ x: 7800 + 47, y: -566 + 154 + n * 76 });
const toCell = line([
	[7650, -375],
	[7800, -375],
]);
const fromMain = line([
	[8060, 0],
	[8060, -98],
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
			looks(row, done ? "glad" : "works", t, done ? t - BEATS.found - 0.06 * n : undefined);
			$(".kuro", row).style.filter = lit > 0.01 ? `drop-shadow(0 0 ${20 * lit}px rgb(177 140 255 / ${lit}))` : "";
			// What each found: longer every time it was asked.
			const turns = HOPS.map(([, to], hop) => (to === n ? BEATS.hops[hop]! + 0.28 : 99)).concat(
				n === 0 ? [50.9] : [],
			);
			const says =
				turns.reduce((sum, at) => sum + out(part(t, at, at + 0.4)), 0) / turns.filter((at) => at < 99).length;
			$("i", row).style.width = `${TEAM[n]![1] * says * 100}%`;
		}
	});
	flashes.push(
		{ x: 7415, y: -375, at: BEATS.issue, colour: "#ff3a1d", size: 720 },
		{ x: 8060, y: -332, at: BEATS.cell, colour: VIOLET, size: 560 },
		{ x: 8060, y: -332, at: BEATS.found, colour: GREEN, size: 1300 },
	);
}
/** The light that goes round in the cell. */
function drawHops(t: number): void {
	for (const [hop, [from, to]] of HOPS.entries()) {
		const at = BEATS.hops[hop]!;
		if (t < at || t > at + 0.45) {
			continue;
		}
		for (let tail = 0; tail < 12; tail++) {
			const k = inOut(clamp(part(t, at, at + 0.32) - tail * 0.028));
			const [a, b] = [memberAt(from), memberAt(to)];
			const on = seen(a.x, mix(a.y, b.y, k), 12);
			const left = (1 - tail / 12) ** 2 * (1 - part(t, at + 0.32, at + 0.45));
			glow(on.x, on.y, 34 * on.k * (1 - tail / 18), "#cdb4ff", left);
			if (tail < 2) {
				glow(on.x, on.y, 12 * on.k, "#ffffff", left);
			}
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
	{ it: note("Roadmap", "roadmap", at(0, 0), BEATS.roadmap, some(3, 6)), comes: 56 },
	{ it: note("Tasks", "tasks", at(1, 0), BEATS.todo, some(23, 6)), comes: 56.25 },
	{ it: note("Ideas", "ideas", at(0, 1), BEATS.ideas, some(50, 11, 74, 168), YOURS), comes: 56.5 },
	{ it: note("Context", "context", at(1, 1), BEATS.context, some(43, 8, 0.6, 1)), comes: 56.75 },
] as const;
for (const { it, comes } of NOTES) {
	each((t) => it.set(t, { ...lands(t, comes), z: 60 * (1 - out(part(t, comes, comes + 0.5))) }));
	flashes.push({ x: it.x + WIDE / 2, y: it.y + HIGH / 2, at: comes, colour: AMBER, size: 460 });
}
/** Who reads and writes there. `row`: how far down; `into`: where on the notes' edge their line arrives. */
const READERS = [
	{ name: "Nova", left: true, row: 0, comes: 56.4 },
	{ name: "Kaito", left: true, row: 1, comes: 56.9 },
	{ name: "Iris", left: true, row: 2, comes: 57.4 },
	{ name: "Suki", left: false, row: 0, comes: 56.65 },
	{ name: "Dex", left: false, row: 1, comes: 57.15 },
	{ name: "Juno", left: false, row: 2, comes: BEATS.joins },
].map(({ name, left, row, comes }) => {
	const y = KNOWS.y - 398 + row * 280;
	const card = mini(name, KNOWS.x + (left ? -1190 : 860), y, name === "Nova");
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
	if (!fresh) {
		continue;
	}
	for (const when of TOLD) {
		lights.push({ of, a: when, b: when + 0.45, colour: AMBER, size: 1.8, back: true });
	}
	flashes.push(
		{ x: card.x + 165, y: card.y + 74, at: comes, colour: CYAN, size: 420 },
		{ x: card.x + 165, y: card.y + 74, at: BEATS.joins + 1.25, colour: AMBER, size: 720 },
	);
}
// Whatever is added comes from somebody: a light for each.
for (const [n, when] of [...BEATS.roadmap, ...BEATS.todo, ...BEATS.context].entries()) {
	const from = READERS[n < 6 ? n % 3 : n < 12 ? 3 + (n % 2) : (n * 2) % 5]!;
	if (when > from.comes + 0.9) {
		lights.push({ of: from.of, a: when - 0.5, b: when - 0.05, colour: "#ffd98a", size: 0.8 });
	}
}
/** From the cell that solved it up to where it is kept. */
const learned = line([
	[8320, -332],
	[8760, -332],
	[8760, KNOWS.y - 200],
	[KNOWS.x - 860 - 330 - 170, KNOWS.y - 200],
	[KNOWS.x - 860 - 330 - 170, KNOWS.y + 505],
	[KNOWS.x - 280, KNOWS.y + 505],
	[KNOWS.x - 280, KNOWS.y + 420],
]);
lights.push({ of: learned, a: BEATS.learned[0]!, b: BEATS.learned[1]!, colour: "#ffd27d", size: 2.4, ease: inOut });
/** And from there on into every night. */
const onwards = line([
	[KNOWS.x + 1025, KNOWS.y + 310],
	[KNOWS.x + 1025, NIGHTS.y - 190],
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

/** The day it all stops. */
const STOPS = 136;
const nights = put("<i></i>".repeat(26 * 7), NIGHTS.x, NIGHTS.y, 26 * NIGHTS.step, 7 * NIGHTS.step, "nights");
/** When night `day` comes: sixteenths for two beats, then twice as fast, and twice as fast again. score.py has the same. */
const nightAt = (day: number) => {
	const n = day - 1;
	return BEATS.nights + (n < 8 ? n * 0.125 : n < 40 ? 1 + (n - 8) * 0.0625 : 3 + (n - 40) * 0.031_25);
};
{
	const squares = [...nights.el.children] as HTMLElement[];
	each((t) => {
		place(nights, { o: part(t, 63.2, 64) });
		for (const [n, square] of squares.entries()) {
			const day = n + 1;
			// Three weeks there is nothing; the rest of them come without being looked at.
			const when = day <= STOPS ? nightAt(day) : day <= STOPS + DAYS_OFF ? 999 : BEATS.app;
			const wrong = day >= 45 && day <= 47;
			const k = part(t, when, when + 0.55);
			const is = t < when ? "" : `${wrong ? "w" : "g"}${k.toFixed(2)}`;
			if (square.dataset.is === is) {
				continue;
			}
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

// ---- Everything stops; days go by; and it goes on where it was

const [REMEMBERS, WAKES, RIGHT, ALL] = BEATS.back as [number, number, number, number];
/** How far they are with their work: no further while there is no light. */
const work = (t: number) => (t < BEATS.stop ? t : Math.max(BEATS.stop, t - (BEATS.resume - BEATS.stop)));
/** What is left of a thing that has no light: one sees that it is still there. */
const ASLEEP = 0.075;
/** How much light there is at `t`: it flickers, and is gone, `late` after the first; from `back` on it is there again. */
const power = (t: number, late: number, back: number, least = ASLEEP) => {
	if (t < BEATS.stop) {
		return 1;
	}
	if (t >= back) {
		return Math.max(least, flicker(t, back));
	}
	const since = t - BEATS.stop;
	const falters = since < 0.05 ? 0.3 : since < 0.1 ? 0.95 : since < 0.15 ? 0.22 : 0.8;
	return Math.max(least, since < 0.21 ? falters : 0.8 * (1 - part(since, 0.21 + late, 0.4 + late)) ** 1.6);
};
const crew = {
	/** What they know is the first to be back. */
	context: note(
		"Context",
		"context",
		[AGAIN, -540, 380, 360],
		[0, 0, 0, 0, 0, BEATS.stop + 1.6],
		[0.94, 0.7, 0.86, 0.6, 0.78, 0.9],
	),
	nova: agent(
		"Nova",
		[AGAIN + 500, -560, 420, 480],
		[
			{ at: 0, kind: "asks", lines: [0.8, 0.5] },
			{ at: 0, kind: "says", lines: [0.9, 0.62] },
			{ at: BEATS.stop + 1, kind: "asks", lines: [0.7] },
			{ at: BEATS.stop + 1.3, kind: "says", lines: [0.86, 0.94] },
		],
		{ lead: true, role: { words: "Operator", at: -1, hue: PINK } },
	),
	dex: agent(
		"Dex",
		[AGAIN + 1110, -560, 420, 410],
		[
			{ at: 0, kind: "asks", lines: [0.66] },
			{ at: 0, kind: "adds", lines: [0.8, 0.55] },
			// It is in the middle of its last line as the light goes, and goes on in the middle of it.
			{ at: BEATS.stop - 1.9, kind: "adds", lines: [0.92, 0.98, 0.7], long: 1.2 },
		],
		{ role: { ...ROLES[3]!, at: -1 } },
	),
	suki: mini("Suki", AGAIN + 1730, -772),
	juno: mini("Juno", AGAIN + 1730, -318),
} as const;
const wires = {
	knows: line([
		[AGAIN + 380, -340],
		[AGAIN + 500, -340],
	]),
	dex: line([
		[AGAIN + 920, -350],
		[AGAIN + 1110, -350],
	]),
	suki: line([
		[AGAIN + 710, -560],
		[AGAIN + 710, -698],
		[AGAIN + 1730, -698],
	]),
	juno: line([
		[AGAIN + 710, -80],
		[AGAIN + 710, -44],
		[AGAIN + 1625, -44],
		[AGAIN + 1625, -244],
		[AGAIN + 1730, -244],
	]),
} as const;
/** An answer that is halfway as everything stops, and arrives when it is back; then the next tasks go out. */
const [SENT, ARRIVES] = [BEATS.pending[0]!, work(BEATS.pending[1]!)];
const NEXT = BEATS.next.map(work) as [number, number];
each((t) => {
	const now = work(t);
	const there = (t >= 66 && t < BEATS.app) || t > BEATS.app + 5 ? 1 : 0;
	crew.context.set(now, { o: there * power(t, 0.42, REMEMBERS) });
	crew.nova.set(now, {
		is: now < ARRIVES ? "wait" : "run",
		on: now >= ARRIVES && now < ARRIVES + 0.5,
		pose: { o: there * power(t, 0.3, WAKES) },
	});
	crew.dex.set(now, {
		is: now < BEATS.stop + 1.8 ? "run" : "done",
		on: now < BEATS.stop + 1.8 && power(t, 0.16, RIGHT) > 0.5,
		pose: { o: there * power(t, 0.16, RIGHT) },
	});
	crew.suki.set(now, now < SENT || now > NEXT[0] + 0.45 ? "run" : "done", { o: there * power(t, 0.06, RIGHT + 0.12) });
	crew.juno.set(now, now < NEXT[1] - 0.6 || now > NEXT[1] + 0.45 ? "run" : "done", {
		o: there * power(t, 0, RIGHT + 0.25),
	});
});
lights.push(
	{
		of: wires.suki,
		a: SENT,
		b: ARRIVES,
		colour: GREEN,
		size: 2.4,
		back: true,
		clock: work,
		power: (t) => power(t, 0.05, BEATS.resume, 0),
	},
	{ of: wires.suki, a: NEXT[0], b: NEXT[0] + 0.45, colour: "#7be9ff", size: 1.8, clock: work },
	{ of: wires.juno, a: NEXT[1] - 0.6, b: NEXT[1] - 0.15, colour: GREEN, size: 1.8, back: true, clock: work },
	{ of: wires.juno, a: NEXT[1], b: NEXT[1] + 0.45, colour: "#7be9ff", size: 1.8, clock: work },
	// What they know goes to the operator, as at every start.
	{ of: wires.knows, a: REMEMBERS + 0.3, b: WAKES + 0.35, colour: AMBER, size: 1.6 },
);
flashes.push(
	{ x: AGAIN + 710, y: -560, at: BEATS.pending[1]!, colour: GREEN, size: 760 },
	{ x: AGAIN + 190, y: -360, at: REMEMBERS, colour: AMBER, size: 560 },
	{ x: GOES_ON, y: 0, at: CAUGHT, colour: "#ff5a3d", size: 620 },
);
/** Their uplinks: without light they are as faint as the cards. */
function drawCrew(t: number): void {
	const now = work(t);
	const wire = (of: Line, live: number, colour: string, late: number, back: number, home = false) =>
		uplink(of, now, 1, live * power(t, late, back, 0), colour, home, power(t, late, back, 0.22));
	const answers = now >= SENT && now < NEXT[0];
	wire(wires.knows, 0.7, AMBER, 0.4, REMEMBERS + 0.1);
	wire(wires.dex, 1 - part(now, BEATS.stop + 1.8, BEATS.stop + 2.2), CYAN, 0.2, RIGHT);
	wire(wires.suki, 1, answers ? GREEN : CYAN, 0.05, RIGHT + 0.1, answers);
	wire(wires.juno, 1, CYAN, 0, RIGHT + 0.2);
}
/** The days nobody works: a mark each, and now goes from one to the next. */
function drawDaysOff(t: number): void {
	if (t < BEATS.stop + 0.4 || t >= BEATS.app) {
		return;
	}
	const there = part(t, BEATS.stop + 0.5, ALONE) * (1 - part(t, CAUGHT, CAUGHT + 1.2));
	const today = dayAt(t);
	for (let day = 0; day <= DAYS_OFF; day++) {
		const x = mix(ENDS, GOES_ON, day / DAYS_OFF);
		const since = today - day;
		const passed = since >= 0 ? 1 : 0;
		const fresh = passed * Math.exp(-since * 0.75);
		const [from, to] = [16, 16 + (day % 7 === 0 ? 40 : 22)];
		const mark = (colour: string, much: number, wide: number) => {
			const [a, b] = [seen(x, from), seen(x, to)];
			const { pen } = under;
			pen.globalAlpha = much * there;
			pen.strokeStyle = colour;
			pen.lineWidth = wide * a.k;
			pen.lineCap = "round";
			pen.beginPath();
			pen.moveTo(a.x, a.y);
			pen.lineTo(b.x, b.y);
			pen.stroke();
		};
		mark("#5f7488", passed ? 0.75 : 0.32, 3.4);
		if (fresh > 0.02) {
			mark("#ff5a3d", fresh, 4.6);
		}
	}
}

// ---- Twelve branches at once

const PEOPLE = ["Kaito", "Suki", "Juno", "Mika", "Orin", "Wren", "Haru", "Quill", "Rook", "Vera", "Dex", "Iris"];
const HUES = [GREEN, VIOLET, AMBER, CYAN, "#2ae8dc", "#ff8a5c"];
// The outer ones leave first and come home last, so none crosses another.
const dozen = PEOPLE.map((name, order) => {
	const [n, below] = [Math.floor(order / 2), order % 2];
	const [at, home] = [BEATS.stamps[order]!, BEATS.late_merges[11 - order]!];
	const y = (below === 1 ? 1 : -1) * (1240 - n * 196);
	const [from, to] = [16_900 + order * 190, 22_500 - order * 170];
	const hue = HUES[(n + below * 3) % HUES.length]!;
	const of = branchOf(from, to, y, 160);
	const head = (t: number) => headAt(t, at, home, 0.5, 0.88);
	const card = mini(name, from + 640, y - 74);
	each((t) => {
		// The light at the end reaches whoever worked on it.
		const last = t >= BEATS.gold[order]! ? BEATS.gold[order]! : home;
		card.set(t, t > home ? "done" : "run", lands(t, at + 0.12), t > home ? t - last : undefined);
	});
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
/** From when on one is on the road. */
const DOWN = BEATS.gates[0]! - 1;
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
	const house = put("", 0, 0, 2600, 1638, "house");
	house.el.append(page.el);
	stand(house, SHOP + 100, 2.7);
	each((t) => {
		fade(house.el, part(t, DOWN, DOWN + 0.4));
		if (t < DOWN) {
			return;
		}
		house.el.style.setProperty("--dark", `${t < live ? 0.95 : 0}`);
		const flash = 1 - out(part(t, live, live + 0.6));
		house.el.style.filter = t >= live && flash > 0.01 ? `brightness(${1 + 1.8 * flash})` : "";
		page.draw(part(t, live + 0.2, live + 4.6) ** 0.9);
	});
	for (const { x, at } of gates) {
		flashes.push({ x, y: 0, at, colour: GREEN, size: 620 });
	}
	lights.push({
		of: road,
		a: leaves,
		b: live,
		colour: "#7dffc8",
		size: 3.4,
		ease: (k) => outAt(leaves + k * (live - leaves)),
	});
	flashes.push({ x: SHOP, y: 0, at: live, colour: GOLD, size: 8000 });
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
	if (t < DOWN || t > live + 0.6) {
		return;
	}
	const { pen } = over;
	const there = part(t, DOWN, DOWN + 0.5) * (1 - part(t, live, live + 0.3));
	for (const { x, at, large } of FRAMES) {
		const [half, high] = large ? [980, 1180] : [880, 1040];
		const corners = [seen(x, -half, 0), seen(x, -half, high), seen(x, half, high), seen(x, half, 0)];
		if (corners.some(({ k }) => k <= 0)) {
			continue;
		}
		const { k } = corners[1]!;
		const lit = t >= at;
		const flash = lit ? 1 - part(t, at, at + 0.35) : 0;
		pen.beginPath();
		for (const [n, on] of corners.entries()) {
			pen[n === 0 ? "moveTo" : "lineTo"](on.x, on.y);
		}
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
		if (lit) {
			draw("#ffffff", 9, 0.4 + 0.6 * flash);
		}
	}
	pen.shadowBlur = 0;
}
/** An opening night has searchlights: they stand behind the shop and look for the sky. */
const BEAMS = Array.from({ length: 7 }, (_, n) => ({
	from: (n - 3) * 1150,
	lean: (n - 3) * 0.15,
	swing: 0.2 + 0.1 * dice(n + 60),
	pace: 0.55 + 0.35 * dice(n + 70),
	starts: dice(n + 80) * 6,
	colour: n % 2 === 0 ? "141 108 255" : "255 201 61",
}));
function drawBeams(t: number): void {
	if (t < live) {
		return;
	}
	const { pen } = under;
	pen.globalCompositeOperation = "lighter";
	pen.filter = `blur(${11 * window.devicePixelRatio}px)`;
	for (const { from, lean, swing, pace, starts, colour } of BEAMS) {
		const on = seen(SHOP + 900, from, 0);
		if (on.k <= 0) {
			continue;
		}
		const turn = lean + swing * Math.sin(starts + (t - live) * pace);
		const long = 1500 * part(t, live, live + 0.5);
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
		high: 500 + 900 * dice(n + 1200),
	};
});
function drawEmbers(t: number): void {
	if (t < BEATS.gold[0]! - 0.6) {
		return;
	}
	for (const { x, y, at, sways, high } of EMBERS) {
		const k = part(t, at, at + 2.8);
		if (k <= 0 || k >= 1) {
			continue;
		}
		const on = seen(x + 30 * Math.sin(sways + k * 5), y + 40 * Math.cos(sways + k * 4), high * out(k));
		if (on.k <= 0) {
			continue;
		}
		const much = Math.min(1, k * 9) * (1 - k) ** 1.3;
		glow(on.x, on.y, 34 * on.k, "#ffb02e", 0.5 * much);
		glow(on.x, on.y, 9 * on.k, "#fff3cf", much);
	}
}
function drawRoad(t: number): void {
	if (t < DOWN) {
		return;
	}
	stroke(road, "#24506a", 5, part(t, DOWN, DOWN + 0.3));
	const to = outAt(t);
	if (to > 0) {
		stroke(road, "#dcecf7", 24, 0.12, 0, to);
		stroke(road, "#e8f2f9", 8, 1, 0, to);
	}
	for (const { x, at } of gates) {
		ring(x, 0, t, at, GREEN, 900);
	}
	ring(SHOP - 100, 0, t, live, GOLD, 6000);
}

// ---- All the lines

/** Lights to put over the cards, once what was there has been wiped. */
const glows: [x: number, y: number, wide: number, colour: string, much: number][] = [];
/** Now: it beats. */
function drawNow(t: number, { x, y }: { readonly x: number; readonly y: number }): void {
	const beat = 1 - part(t % 1, 0, 0.45);
	disc(x, y, 13 + 34 * (1 - beat), "#ff3a1d", 0.5 * beat, 3);
	disc(x, y, 13, "#ff3a1d");
}
/** `main`, up to now. As everything stops the light runs out of it, and it comes back the same way. */
function drawMain(t: number): void {
	const tip = tipAt(t);
	const wire = (alpha: number, from: number, to: number) => {
		stroke(main, "#dcecf7", 20, 0.1 * alpha, from, to);
		stroke(main, "#e8f2f9", 6.5, alpha, from, to);
	};
	if (t < BEATS.stop || t >= CAUGHT) {
		wire(1, 0, tip);
		return;
	}
	const far = alongMain(AGAIN - 700);
	stroke(main, "#5b6f82", 6.5, 0.32, 0, alongMain(ENDS));
	if (t < BEATS.stop + 1) {
		wire(power(t, 0.5, 999, 0), mix(far, tip, inOut(part(t, BEATS.stop + 0.1, BEATS.stop + 0.75))), tip);
	} else if (t >= WAKES) {
		wire(1, far, mix(far, tip, inOut(part(t, WAKES, CATCHES + 0.12))));
	}
}
function drawLines(t: number, goes = true): void {
	if (goes) {
		drawMain(t);
	}
	if (goes && tipAt(t) > 0 && (t < BEATS.stop || t >= CAUGHT)) {
		drawNow(t, nowAt(t));
	}
	for (const one of merged) {
		ring(one.x, 0, t, one.at, one.colour, 420);
		commit(one.x, 0, t, one.at, one.colour, 17);
	}
	for (const at of BEACON) {
		ring(HOME.x, HOME.y, t, at, "#ff6bd8", 1500, 0.7);
	}
	drawRoad(t);
	for (const { card, line: of, at, given, done } of CREW) {
		ring(card.x + 210, card.y + 195, t, at, CYAN, 520, 0.5);
		const drawn = out(part(t, at - 0.35, at + 0.05));
		const back = t >= done;
		const live_ = back ? 1 - part(t, done + 0.3, done + 1) : part(t, given, given + 0.3);
		uplink(of, t, drawn, live_, back ? GREEN : CYAN, back);
	}
	for (const { of, hue, at, home, head, beads, gold = 999 } of branches) {
		if (t < at) {
			continue;
		}
		const to = head(t);
		// Where the light went home, some of it stays.
		const lit = part(t, gold - 0.5, gold);
		stroke(of, GOLD, 40, 0.2 * lit, 1 - soft(lit), 1);
		stroke(of, GOLD, 13, 0.55 * lit, 1 - soft(lit), 1);
		stroke(of, hue, 18, 0.15, 0, to);
		stroke(of, hue, 5.4, 0.98, 0, to);
		for (const bead of beads) {
			commit(bead.x, bead.y, t, bead.when, hue);
		}
		if (t < home) {
			const on = pointOn(of, to);
			disc(on.x, on.y, 14, "#f4f8fb");
		}
	}
	const asked = part(t, BEATS.cell - 0.1, BEATS.cell + 0.3);
	uplink(toCell, t, asked, asked * (1 - part(t, BEATS.found, BEATS.found + 0.5)), "#ff6a4a");
	uplink(fromMain, t, asked, 0);
	// What was learned goes up to where it is kept, and the line goes after it.
	const [from, to] = [inOut(part(t, 56.1, 57)), inOut(part(t, BEATS.learned[0]!, BEATS.learned[1]!))];
	stroke(learned, AMBER, 16, 0.24, from, to);
	stroke(learned, AMBER, 3.6, 1, from, to);
	const [last, next] = [inOut(part(t, 64.2, 65)), inOut(part(t, LEAVES, BEGINS))];
	stroke(onwards, GREEN, 16, 0.24, last, next);
	stroke(onwards, GREEN, 3.6, 1, last, next);
	for (const { of, comes, fresh } of READERS) {
		const drawn = out(part(t, comes + 0.05, comes + 0.45));
		uplink(of, t, drawn, (fresh ? 1 : 0.62) * part(t, comes + 0.3, comes + 0.7), AMBER, fresh);
	}
	if (t > BEATS.nights + 2) {
		drawCrew(t);
	}
	drawDaysOff(t);
}
/** The way back: now runs along `main` to where it began, and nothing is left of what came after it. */
function drawBack(t: number, last: number): void {
	const now = backAt(t);
	const { pen } = under;
	const [high, low] = [seen(now.x, -2600), seen(now.x, 1600)];
	pen.save();
	pen.beginPath();
	for (const [x, y] of [
		[high.x, high.y],
		[low.x, low.y],
		[-400, 1800],
		[-400, -700],
	] as const) {
		pen.lineTo(x, y);
	}
	pen.clip();
	drawLines(last, false);
	pen.restore();
	const to = mix((22_660 - HOME.x - HOME.y) / backwards.long, 0, backBy(t));
	stroke(backwards, "#dcecf7", 20, 0.1, 0, to);
	stroke(backwards, "#e8f2f9", 6.5, 1, 0, to);
	drawNow(t, now);
	const on = seen(now.x, now.y);
	glows.push([on.x, on.y, 120, "#ff3a1d", 0.5]);
}

// ---- Over the picture

const canvasOf = (id: string) => $<HTMLCanvasElement>(id) as unknown as HTMLCanvasElement;
/** Where the place of the first card is in the picture as the way back ends. */
const tool = (() => {
	look(rewinding(BACK_TO - 0.001), 0);
	return seen(HOME.x, HOME.y);
})();
const starts = opening($("#opening"), BEATS.opening);
const chats = thread(canvasOf("#thread"), BEATS, BEATS.snap - LEAD);
const words = titles($("#titles"));
const gives = snap(canvasOf("#snap"), BEATS, words.printed, words.slid);
const ends = red($("#end"), BEATS);
/** From the place where the first card will stand, the tool opens: the wrong way begins where the right one will. */
const opens = (t: number) => out(part(t, BEATS.tool, BEATS.tool + 0.55));
overlays.push(
	(t) => {
		$("#opening").style.display = t < BACK_FROM ? "block" : "none";
		if (t < BACK_FROM) {
			starts(t);
		}
		const { back } = world(t);
		// While nobody works the days are counted as well, but by no light.
		const alone = t >= ALONE - 0.3 && t < REMEMBERS + 0.12;
		const days = $("#days");
		days.style.display = back || alone ? "block" : "none";
		days.style.opacity = back
			? "1"
			: `${0.36 * part(t, ALONE - 0.3, ALONE) * (1 - part(t, REMEMBERS, REMEMBERS + 0.12))}`;
		if (back) {
			show($("b", days), `Day ${Math.max(1, Math.round(mix(184, 1, backBy(held(t)))))}.`);
		}
		if (alone) {
			show($("b", days), `Day ${STOPS + Math.floor(part(held(t), ALONE, WAITS) * DAYS_OFF + 1e-6)}.`);
		}
	},
	(t) => {
		chats(t);
		const [k, page] = [opens(t), $("#thread")];
		const opening_ = t >= BEATS.tool && k < 1;
		page.style.transformOrigin = `${tool.x}px ${tool.y}px`;
		page.style.transform = opening_ ? `scale(${mix(0.012, 1, k)})` : "";
		page.style.borderRadius = opening_ ? `${mix(60, 0, k ** 3) / mix(0.012, 1, k)}px` : "";
	},
	gives,
	ends,
);

/** The app's own picture (reel.ts): from close by, and over that from afar. */
const reel = $("#reel");
const layers = (["near", "far"] as const).map((layer) => ({
	layer,
	picture: $<HTMLImageElement>(`.${layer}`, reel) as unknown as HTMLImageElement,
}));
const waits: Promise<unknown>[] = [];
overlays.push((t) => {
	const { reeling } = world(t);
	reel.style.display = reeling ? "block" : "none";
	if (!reeling) {
		return;
	}
	const s = t - BEATS.app;
	const far = farBy(s);
	for (const { layer, picture } of layers) {
		const much = layer === "near" ? (far < 1 ? 1 : 0) : far;
		const shot = much > 0 ? shotAt(layer, s) : undefined;
		picture.style.opacity = `${shot === undefined ? 0 : much}`;
		const src = `/reel/${layer}/${String((shot ?? 0) + 1).padStart(5, "0")}.jpg`;
		if (shot === undefined || picture.src.endsWith(src)) {
			continue;
		}
		picture.src = src;
		waits.push(picture.decode().catch(() => undefined));
	}
	// Dim behind the title; as the view goes out, the light comes up.
	reel.style.filter = `brightness(${mix(0.34, 1.2, soft(part(t, BEATS.zoom - 0.45, BEATS.zoom + 0.75)))})`;
});

/** While there is no light only now is left: it breathes, as what sleeps does. */
function drawAlone(t: number): void {
	const on = t >= BEATS.stop && t < CAUGHT;
	const spot = $("#now");
	spot.style.display = on ? "block" : "none";
	if (!on) {
		return;
	}
	const { x, y } = seen(nowAt(t).x, nowAt(t).y);
	const breath = 0.86 + 0.14 * Math.cos((t - BEATS.stop) * Math.PI * 2);
	const large =
		mix(0.62, 1, soft(part(t, BEATS.stop, BEATS.stop + 0.5))) * mix(1, 0.62, soft(part(t, CATCHES - 0.2, CAUGHT)));
	spot.style.transform = `translate(${x}px, ${y}px) scale(${large * (0.94 + 0.06 * breath)})`;
	spot.style.opacity = `${breath}`;
	// It is all the light there is.
	glow(x, y, 420 * large, "#ff3a1d", 0.3 * breath ** 2);
	glow(x, y, 130 * large, "#ff5a3d", 0.6 * breath ** 2);
}

// ---- One moment of it

/** Blows the picture shakes under: when, and how hard. */
const KNOCKS: readonly Pair[] = [
	[BEATS.snap, 1.4],
	[BEATS.operator, 0.35],
	...BEATS.crew.map((when) => [when, 0.4] as const),
	...BEATS.merges.map((when, n) => [when, [0.8, 0.9, 1.3][n]!] as const),
	[BEATS.issue, 0.6],
	[BEATS.found, 0.5],
	[BEATS.pending[1]!, 0.5],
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
/** Which of the film's worlds is in the picture. */
const world = (t: number) => {
	const back = t >= BACK_FROM && t < BEATS.tool + 0.6;
	const chatting = t >= BEATS.tool + 0.6 && t < BEATS.snap - LEAD;
	const reeling = t >= BEATS.app && t < BEATS.stamps[0]!;
	return { back, chatting, reeling, there: t >= BACK_FROM && t < BEATS.end && !chatting && !reeling };
};
function seek(t: number): Promise<unknown> {
	waits.length = 0;
	const { back, there } = world(t);
	/** The way back is over what is there just before the road. */
	const now = back ? BEATS.stamps.at(-1)! + 2.6 : t;
	const opened = t >= BEATS.snap - LEAD && t < BEATS.crew[0]! ? Math.max(0, t - BEATS.snap) : -1;
	$("#stage").style.display = $("#under").style.display = $("#over").style.display = there ? "block" : "none";
	if (there) {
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
		for (const run of runs) {
			run(now);
		}
		// On the way back what lies ahead of now isn't there any more.
		const spot = backAt(t);
		cull(view.rz, back ? spot.x - 760 * part(spot.y, 0, HOME.y) + 30 : undefined);
		const dark = t >= BEATS.stop && t < ALL + 0.4;
		room.light = dark ? power(t, 0.12, ALL, 0) : 1;
		[unmarked[0], unmarked[1]] = t >= BEATS.stop && t < BEATS.app ? [ENDS - 50, GOES_ON + 50] : [0, 0];
		drawGround(view, t, opened, room.light);
		if (back) {
			drawBack(t, now);
		} else {
			drawBeams(t);
			drawLines(now);
		}
		drawLights(now, t);
		for (const [x, y, wide, colour, much] of glows.splice(0)) {
			glow(x, y, wide, colour, much);
		}
		if (!back) {
			drawHops(t);
		}
		drawFrames(t);
		drawEmbers(t);
		if (t >= live) {
			// What the page throws on the ground before it.
			const on = seen(SHOP - 200, 0);
			if (on.k > 0) {
				glow(on.x, on.y, 4600 * on.k, "#8d6cff", 0.42);
			}
		}
	}
	drawAlone(t);
	if (there) {
		for (const canvas of [under, over]) {
			grain(canvas, t);
		}
	}
	for (const run of overlays) {
		run(t);
	}
	const dark = words.draw(t);
	$("#scrim").style.opacity = `${back ? 1 : dark}`;
	$("#flash").style.opacity = `${dies(CUTS, t, 0.4)}`;
	$("#spark").style.opacity = `${dies(SPARKS, t, 0.7)}`;
	return Promise.all(waits);
}
/**
 * How many pixels the picture moves in a second at `t`, about: render.mjs takes the more moments of it the faster it is.
 * What the camera does counts, and what moves by itself where that stands still.
 */
function pace(t: number): number {
	const { tool, send, notice, asks, away, string, snap: snaps, app } = BEATS;
	if (t >= tool && t < tool + 0.6) {
		return 3600;
	}
	if (t > send && t < send + 0.5) {
		return 2000;
	}
	if (t > notice && t < asks[0]! + 0.2) {
		return 2400;
	}
	if (t > away && t < string + 0.2) {
		return 3000;
	}
	// The strings tremble faster than a picture lasts.
	if (t >= string && t < snaps) {
		return 3000;
	}
	if (t >= snaps && t < snaps + GONE) {
		return 4000;
	}
	// As many moments as the studio took (reel.ts).
	if (t >= app && t < BEATS.stamps[0]!) {
		return 0;
	}
	const { back, there } = world(t);
	if (!there) {
		return 0;
	}
	const at = (when: number) => (back ? rewinding(when) : cameraAt(VIEWS, when));
	const [now, soon] = [at(t), at(t + 1 / 240)];
	const spots = [-1, 0, 1].flatMap((h) =>
		[-1, 0, 1].map((v) => [now.x + (h * 800) / now.s, now.y + (v * 420) / now.s] as const),
	);
	const seenBy = (view: Camera) => {
		look(view, 0);
		return spots.map(([x, y]) => seen(x, y));
	};
	const [here, then] = [seenBy(now), seenBy(soon)];
	return Math.max(
		...here.map((a, n) => {
			const b = then[n]!;
			const outside = a.k <= 0 || b.k <= 0 || a.x < -200 || a.x > 2120 || a.y < -200 || a.y > 1280;
			return outside ? 0 : Math.hypot(b.x - a.x, b.y - a.y) * 240;
		}),
	);
}
await Promise.all(
	[...document.images].filter((image) => image.src !== "").map((image) => image.decode().catch(() => undefined)),
);
await seek(0);
Object.assign(window, { seek, pace, ready: true });
// Opened by itself it plays.
if (!location.search.includes("still")) {
	const began = performance.now();
	const play = () => {
		void seek(((performance.now() - began) / 1000) % BEATS.length);
		requestAnimationFrame(play);
	};
	play();
}
