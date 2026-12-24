// One project on one grid, from the sentence that starts it to day 184. Time runs along the grid from left to right,
// `main` is the wire it runs on, and `seek(t)` puts everything where it is at second `t`.
//
// stories.ts has what is told (`?story=` says which); beats.json says when things happen, and score.py plays to the same
// sheet. render.mjs takes the pictures.
import { rounded } from "../../routing.ts";
import SHEET from "./beats.json";
import { along, clamp, dice, inOut, mix, out, part, soft, spring, thousands } from "./easing.ts";
import { CHECK, CLOCK, DOTS, FOLD, FORK, HIVE, NOTE, PLUS, ROBOT, UP } from "./icons.ts";
import { opening } from "./opening.ts";
import { shop } from "./shop.ts";
import { STORIES, type Story, type StoryName } from "./stories.ts";
import { MIDDLE, thread } from "./thread.ts";

const NAME = (new URLSearchParams(location.search).get("story") ?? "opening-day") as StoryName;
const STORY: Story = STORIES[NAME];
/** Whether it is the shop that goes live, not the old code that goes. */
const LAUNCH = NAME === "opening-day";
/** The sheet with what this film has otherwise. What only the other has is there, too, and isn't drawn. */
const BEATS = { ...SHEET["opening-day"], ...SHEET, ...SHEET[NAME] };
/** Here the story waits while something else is told: what the same project would have been in a chat. */
const ASIDE = BEATS.aside;
/** A second of the story as the film runs: later by the aside where that lies before it. */
const later = (t: number) => (t < ASIDE.at ? t : t + ASIDE.long);

await document.fonts.ready;
await Promise.all(
	[
		"400 20px 'Niphra Sans'",
		"600 20px 'Niphra Sans'",
		"400 20px 'Niphra Mono'",
		"400 20px 'Dela Gothic One'",
		"600 20px Saira",
		"800 20px 'Mona Sans'",
	].map((font) => document.fonts.load(font)),
);

const $ = <T extends Element = HTMLElement>(selector: string, from: ParentNode = document) =>
	from.querySelector<T & HTMLElement>(selector)!;
const world = $("#world");

// ---- Days

/** Day 1 is Monday, 2 March; day 184 the first of September. */
const LAST = 184;
const DAY: readonly (readonly [number, number])[] = [
	[4, 1],
	[14, 1],
	[14.5, 2],
	[15.5, 4],
	[17.8, 6],
	[18, 8],
	[26, 45],
	[27, 47],
	[31.8, 52],
	...BEATS.nights.map((at, n) => [at, 53 + n] as const),
	[48, 132],
	[56, 140],
	[60, 184],
	[72, 184],
];
const REWOUND = BEATS.rewind as [number, number];
/** The day it is at second `t`; the film starts on the last one and winds back. */
const dayAt = (t: number) => {
	if (t < REWOUND[0]) return LAST;
	if (t < REWOUND[1]) return mix(LAST, 1, soft(part(t, ...REWOUND)) ** 1.15);
	return along(DAY, t);
};
/** Where on the grid a day is. */
const PLACE: readonly (readonly [number, number])[] = [
	[1, 440],
	[7, 2_500],
	[8, 2_900],
	[31, 6_300],
	[45, 7_300],
	[47, 8_060],
	[52, 10_420],
	[131, 12_880],
	[140, 13_900],
	[184, 20_400],
];
const xOf = (day: number) => along(PLACE, day);

// ---- The camera

type View = {
	readonly t: number;
	readonly x: number;
	readonly y: number;
	readonly s: number;
	readonly rx?: number;
	readonly ry?: number;
	readonly rz?: number;
	/** How far below the middle of the picture lies what it looks at. */
	readonly dy?: number;
	/** A cut: nothing leads here from the one before. */
	readonly cut?: true;
	/** `t` counts from the start of the aside. */
	readonly aside?: true;
};
const DEPTH = 1_700;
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
const VIEWS: readonly View[] = (
	[
		// One sentence: the field somebody writes in.
		{ t: 4, x: 28, y: -290, s: 2.2, rx: 6, ry: -8, cut: true },
		{ t: 7.5, x: 40, y: -296, s: 2.42, rx: 3, ry: -3 },
		// The thread has snapped: a grid without an end, and one card on it.
		{ t: ASIDE.snap - 0.2, x: 420, y: -900, s: 0.13, rx: 79, rz: 10, aside: true, cut: true },
		{ t: ASIDE.snap + 0.9, x: 330, y: -700, s: 0.19, rx: 74, rz: 6, aside: true },
		// The crew.
		{ t: 9.6, x: 330, y: -420, s: 1.2, rx: 10, ry: 6 },
		{ t: 11.4, x: 800, y: -218, s: 0.82, rx: 20, rz: -3 },
		{ t: 13.4, x: 850, y: -218, s: 0.84, rx: 18, rz: 2 },
		{ t: 14.7, x: 960, y: -590, s: 1.62, rx: 7, ry: 7 },
		{ t: 15.8, x: 1_560, y: -580, s: 1.6, rx: 7, ry: -5 },
		{ t: 16.8, x: 1_460, y: -108, s: 1.46, rx: 7, ry: 3 },
		{ t: 17.7, x: 1_640, y: -128, s: 1.06, rx: 18, rz: -3 },
		// Three branches.
		{ t: 19.1, x: 3_480, y: -186, s: 0.95, rx: 34, rz: -6 },
		{ t: 21, x: 4_300, y: -190, s: 0.9, rx: 35, rz: -4 },
		{ t: 22.5, x: 5_200, y: -180, s: 0.94, rx: 32, rz: 1 },
		{ t: 23.7, x: 5_980, y: -140, s: 1.08, rx: 25, rz: 3 },
		{ t: 25.3, x: 6_300, y: -130, s: 1.12, rx: 21, rz: 2 },
		// One problem.
		{ t: 26.4, x: 7_740, y: -130, s: 1.18, rx: 8, ry: 6 },
		{ t: 29.6, x: 7_850, y: -126, s: 1.24, rx: 4, ry: -3 },
		{ t: 30.7, x: 7_960, y: -128, s: 1.2, rx: 6, ry: -4 },
		// Months.
		{ t: 32.1, x: 9_600, y: -112, s: 1.36, rx: 6, ry: 6 },
		{ t: 34.6, x: 9_650, y: -106, s: 1.42, rx: 3, ry: -3 },
		{ t: 36.2, x: 10_980, y: -158, s: 0.99, rx: 8, ry: 8 },
		{ t: 41.6, x: 11_540, y: -158, s: 0.98, rx: 6, ry: 2 },
		{ t: 44, x: 11_940, y: -154, s: 1.02, rx: 4, ry: -5 },
		// The server is back.
		{ t: 45.5, x: 13_300, y: -124, s: 1.2, rx: 8, ry: 6, cut: true },
		{ t: 48, x: 13_340, y: -124, s: 1.28, rx: 5, ry: -4 },
		// Service after service.
		{ t: 56, x: 14_350, y: -60, s: 0.64, rx: 47, rz: -14, cut: true },
		{ t: 57.6, x: 15_800, y: -40, s: 0.52, rx: 51, rz: -8 },
		{ t: 59.1, x: 18_500, y: -30, s: 0.56, rx: 47, rz: 3 },
		...(NAME === "opening-day"
			? ([
					// The tests; then down onto the road, through both gates, and back until all of it is in the picture.
					{ t: 60.1, x: 20_760, y: -356, s: 0.81, rx: 9, ry: -8 },
					{ t: 60.8, x: 20_800, y: -360, s: 0.83, rx: 7, ry: -3 },
					onRoad(61.34, 19_750, 560, 700, 78),
					onRoad(61.64, 21_500, 560, 720, 78),
					onRoad(61.98, 22_750, 600, 900, 78),
					onRoad(62.25, 22_650, 620, 915, 78),
					onRoad(63.8, 13_900, 980, 480, 72),
					onRoad(66.2, 12_500, 1_060, 446, 71),
				] satisfies View[])
			: ([
					{ t: 60.2, x: 20_760, y: -356, s: 0.81, rx: 9, ry: -8 },
					{ t: 61.7, x: 20_800, y: -366, s: 0.83, rx: 5, ry: 2 },
					// And all of it, looking back.
					{ t: 62.7, x: 19_900, y: -40, s: 0.74, rx: 67, rz: 87 },
					{ t: 64.4, x: 19_350, y: -20, s: 0.66, rx: 72, rz: 91.5 },
				] satisfies View[])),
	] satisfies readonly View[] as readonly View[]
).map((view) => ({ ...view, t: view.aside === true ? ASIDE.at + view.t : later(view.t) }));
type Camera = { x: number; y: number; s: number; rx: number; ry: number; rz: number; dy: number };
const CHANNELS = ["x", "y", "s", "rx", "ry", "rz", "dy"] as const;
/** One value through all the views' values, without a stop at any and never past one (Fritsch and Carlson). */
function through(times: readonly number[], values: readonly number[], t: number): number {
	const next = times.findIndex((time) => time > t);
	if (next <= 0) return values[next === 0 ? 0 : values.length - 1]!;
	const slope = (n: number) => (values[n + 1]! - values[n]!) / (times[n + 1]! - times[n]!);
	const tangent = (n: number) => {
		if (n === 0 || n === values.length - 1) return 0;
		const [a, b] = [slope(n - 1), slope(n)];
		if (a * b <= 0) return 0;
		return Math.sign(a) * Math.min(Math.abs(a + b) / 2, 3 * Math.abs(a), 3 * Math.abs(b));
	};
	const long = times[next]! - times[next - 1]!;
	const k = (t - times[next - 1]!) / long;
	const [a, b] = [values[next - 1]!, values[next]!];
	const [ma, mb] = [tangent(next - 1) * long, tangent(next) * long];
	return (
		(2 * k ** 3 - 3 * k ** 2 + 1) * a +
		(k ** 3 - 2 * k ** 2 + k) * ma +
		(3 * k ** 2 - 2 * k ** 3) * b +
		(k ** 3 - k ** 2) * mb
	);
}
/** Where one looks from at second `t` of the film, the aside with it. */
function cameraAt(t: number): Camera {
	if (t < REWOUND[1]) {
		// Back over all of it.
		const k = part(t, ...REWOUND);
		return {
			x: xOf(dayAt(t)) + mix(-300, 300, k),
			y: mix(-120, 40, k),
			s: mix(0.62, 0.9, k ** 3) - 0.2 * Math.sin(k * Math.PI),
			rx: mix(30, 38, Math.sin(k * Math.PI)),
			ry: 0,
			rz: mix(7, -4, k),
			dy: 0,
		};
	}
	let from = 0;
	for (const [n, view] of VIEWS.entries()) if (view.cut === true && view.t <= t) from = n;
	const end = VIEWS.findIndex((view, n) => n > from && view.cut === true);
	const views = VIEWS.slice(from, end < 0 ? undefined : end);
	const times = views.map((view) => view.t);
	const at = Object.fromEntries(
		CHANNELS.map((name) => [
			name,
			through(
				times,
				// How near it is goes evenly to the eye.
				views.map((view) => (name === "s" ? Math.log(view.s) : (view[name] ?? 0))),
				t,
			),
		]),
	) as Camera;
	return { ...at, s: Math.exp(at.s) };
}
let matrix = new DOMMatrix();
/** How long the thread has been gone, in seconds: a grid that lights up from where it was. Below 0 it is there. */
let opened = -1;
/** How far down the picture lies what the camera looks at. */
let horizon = 540;
/** Where a point of the grid is on the screen, and how large something there is; `k` below 0: behind the camera. */
function seen(x: number, y: number, z = 0): { x: number; y: number; k: number } {
	const [px, py, pz] = [
		matrix.m11 * x + matrix.m21 * y + matrix.m31 * z + matrix.m41,
		matrix.m12 * x + matrix.m22 * y + matrix.m32 * z + matrix.m42,
		matrix.m13 * x + matrix.m23 * y + matrix.m33 * z + matrix.m43,
	];
	const far = DEPTH - pz;
	if (far < 40) return { x: 0, y: 0, k: -1 };
	const k = DEPTH / far;
	return { x: 960 + px * k, y: horizon + py * k, k };
}

// ---- What stands on the grid

type Run = (t: number) => void;
/** What stands on the grid goes by the grid's time, what lies over the picture by the film's. */
const runs: Run[] = [];
const each = (run: Run) => runs.push(run);
const overlays: Run[] = [];
type Item = {
	readonly el: HTMLElement;
	readonly x: number;
	readonly y: number;
	readonly w: number;
	readonly h: number;
};
const items: Item[] = [];
function put(html: string, x: number, y: number, w: number, h: number, className = ""): Item {
	const el = document.createElement("div");
	el.className = className;
	if (w > 0) el.style.width = `${w}px`;
	if (h > 0) el.style.height = `${h}px`;
	el.innerHTML = html;
	world.append(el);
	const item = { el, x, y, w: w || 600, h: h || 60 };
	items.push(item);
	place(item, {});
	return item;
}
type Pose = { x?: number; y?: number; z?: number; s?: number; o?: number };
const hidden = new Set<HTMLElement>();
/** What stands on the ground and faces who comes along the road: where it lies says nothing about whether it is seen. */
const upright = new Set<HTMLElement>();
function place({ el, x: left, y: top, w, h }: Item, { x = 0, y = 0, z = 0, s = 1, o = 1 }: Pose): void {
	el.style.transform = `translate3d(${left + x + (w * (1 - s)) / 2}px, ${top + y + (h * (1 - s)) / 2}px, ${z}px) scale(${s})`;
	el.style.opacity = `${o}`;
	if (o <= 0.002) hidden.add(el);
	else hidden.delete(el);
}
/** Shows `html` in `el` only when it changes. */
const kept = new WeakMap<Element, string>();
const show = (el: Element, html: string) => {
	if (kept.get(el) === html) return;
	kept.set(el, html);
	el.innerHTML = html;
};
/** `text` as far as it was typed since `from`, at `speed` letters a second. */
const typed = (text: string, t: number, from: number, speed: number) =>
	text.slice(0, Math.max(0, Math.floor((t - from) * speed)));
const caret = (t: number) => `<span class="caret" style="opacity:${t % 1 < 0.55 ? 1 : 0}"></span>`;

type State = "idle" | "run" | "wait" | "done";
const WORD: Record<State, string> = { idle: "Ready", run: "Running", wait: "Waiting", done: "Done" };
const pill = (is: State, word = WORD[is]) => `${is === "done" ? CHECK : is === "wait" ? DOTS : "<i></i>"}${word}`;
function setPill(el: HTMLElement, is: State, t: number, word?: string): void {
	el.dataset.is = is;
	show(el, pill(is, word));
	const ring = $("i", el);
	if (ring !== null) ring.style.transform = is === "run" ? `rotate(${t * 420}deg)` : "";
}
const head = (name: string, role: string) =>
	`<header><span class="tile">${ROBOT}</span><div class="who"><b>${name}</b><span><i class="role">${role}</i><em></em></span></div><span class="pill"></span><span class="ctl">${FOLD}${DOTS}</span></header>`;
type Said = {
	readonly at: number;
	readonly html: string | ((t: number) => string);
};
type Card = Item & {
	readonly set: (t: number, more: { is: State; doing?: string; on?: boolean; pose?: Pose }) => void;
};
/** An agent, open: what was said on its card, each from its moment on. */
function card(
	name: string,
	role: string,
	x: number,
	y: number,
	h: number,
	said: readonly Said[],
	{ w = 420, lead = false, field }: { w?: number; lead?: boolean; field?: (t: number) => string | undefined } = {},
): Card {
	const item = put(
		`${head(name, role)}<div class="talk"></div><div class="field"><div class="words"></div><div class="row">${PLUS}<span class="send">${UP}</span></div></div>`,
		...([x, y, w, h] as const),
		`card${lead ? " lead" : ""}`,
	);
	const [talk, words, state, doing] = [
		$(".talk", item.el),
		$(".words", item.el),
		$(".pill", item.el),
		$("em", item.el),
	];
	return {
		...item,
		set(t, { is, doing: what = "", on = false, pose = {} }) {
			place(item, pose);
			setPill(state, is, t);
			show(doing, what);
			item.el.classList.toggle("on", on);
			show(
				talk,
				said
					.filter(({ at }) => t >= at)
					.map(({ html }) => (typeof html === "string" ? html : html(t)))
					.join(""),
			);
			const text = field?.(t);
			item.el.classList.toggle("ready", text !== undefined && !text.startsWith("<"));
			show(words, text ?? '<span class="ghost">Message Pi…</span>');
		},
	};
}
/** An agent, collapsed: the job and how it does. */
function mini(name: string, role: string, x: number, y: number, job: string, lead = false) {
	const item = put(
		`${head(name, role)}<p>${job}</p><footer><span></span><span></span></footer>`,
		...([x, y, 330, 148] as const),
		`card mini${lead ? " lead" : ""}`,
	);
	const [state, foot] = [$(".pill", item.el), item.el.querySelectorAll("footer span")];
	return {
		...item,
		set(t: number, is: State, pose: Pose, spent = "", took = "") {
			place(item, pose);
			setPill(state, is, t);
			show(foot[0]!, spent);
			show(foot[1]!, took);
			item.el.classList.toggle("on", is === "run");
		},
	};
}
/** Lands from above, `at` its moment. */
const lands = (t: number, at: number): Pose => ({
	o: part(t, at - 0.02, at + 0.1),
	s: mix(0.8, 1, spring(part(t, at, at + 0.7))),
	z: 110 * (1 - out(part(t, at, at + 0.5))),
});

// ---- Lines on the ground, drawn point by point: they are as thick as they are near

type Line = { readonly x: Float32Array; readonly y: Float32Array; readonly long: number };
const STEP = 26;
function line(points: readonly (readonly [number, number])[]): Line {
	const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
	path.setAttribute("d", rounded(points.map(([x, y]) => ({ x, y }))));
	const long = path.getTotalLength();
	const count = Math.ceil(long / STEP) + 1;
	const [x, y] = [new Float32Array(count), new Float32Array(count)];
	for (let n = 0; n < count; n++) {
		const at = path.getPointAtLength((long * n) / (count - 1));
		x[n] = at.x;
		y[n] = at.y;
	}
	return { x, y, long };
}
const pointOn = ({ x, y }: Line, k: number) => {
	const at = clamp(k) * (x.length - 1);
	const [n, rest] = [Math.min(x.length - 2, Math.floor(at)), at - Math.min(x.length - 2, Math.floor(at))];
	return { x: mix(x[n]!, x[n + 1]!, rest), y: mix(y[n]!, y[n + 1]!, rest) };
};

const canvas = (id: string) => {
	const element = $<HTMLCanvasElement>(id) as unknown as HTMLCanvasElement;
	const dots = window.devicePixelRatio;
	element.width = 1_920 * dots;
	element.height = 1_080 * dots;
	const pen = element.getContext("2d")!;
	return {
		pen,
		clear: () => {
			pen.setTransform(dots, 0, 0, dots, 0, 0);
			pen.globalAlpha = 1;
			pen.globalCompositeOperation = "source-over";
			pen.clearRect(0, 0, 1_920, 1_080);
		},
	};
};
const under = canvas("#under");
const over = canvas("#over");

/** How much of the air is between here and there: what is far away is faint. */
const air = (k: number) => clamp((k - 0.035) / 0.2);
/** Draws `of` from `a` to `b` (parts of its length), `width` thick on the grid. */
function stroke(
	of: Line,
	colour: string,
	width: number,
	alpha: number,
	a = 0,
	b = 1,
	dash?: { on: number; off: number; at: number },
) {
	const { pen } = under;
	if (alpha <= 0.004 || b <= a) return;
	const last = of.x.length - 1;
	const [first, final] = [a * last, b * last];
	pen.strokeStyle = colour;
	pen.lineCap = dash === undefined ? "butt" : "butt";
	pen.lineJoin = "round";
	let started: number | undefined;
	let from: { x: number; y: number; k: number } | undefined;
	const finish = () => {
		if (started !== undefined) pen.stroke();
		started = undefined;
	};
	const whole = dash === undefined ? 0 : dash.on + dash.off;
	for (let n = Math.floor(first); n <= Math.ceil(final); n++) {
		const at = clamp(n, first, final);
		const point = pointOn(of, at / last);
		const on = seen(point.x, point.y);
		const lit = dash === undefined || ((((at / last) * of.long - dash.at) % whole) + whole) % whole < dash.on;
		if (on.k <= 0 || !lit || Math.abs(on.x - 960) > 3_400 || Math.abs(on.y - 540) > 2_600) {
			finish();
			from = on.k > 0 ? on : undefined;
			continue;
		}
		if (started === undefined || Math.abs(on.k / started - 1) > 0.06) {
			finish();
			pen.beginPath();
			pen.lineWidth = Math.max(0.9, width * on.k);
			pen.globalAlpha = alpha * air(on.k);
			if (from !== undefined && (dash === undefined || lit)) pen.moveTo(from.x, from.y);
			else pen.moveTo(on.x, on.y);
			started = on.k;
		}
		pen.lineTo(on.x, on.y);
		from = on;
	}
	finish();
}
/** An uplink: idle, or with work on it, which runs along it as in the app. */
function uplink(of: Line, t: number, drawn: number, live: number, colour = "#35dcff", back = false) {
	stroke(of, "#24506a", 2.6, 1, 0, drawn);
	if (live <= 0) return;
	stroke(of, colour, 15, 0.24 * live, 0, drawn);
	// Smooth dashes: finer steps than the line's own.
	stroke(of, colour, 3.4, live, 0, drawn, { on: 30, off: 24, at: (back ? -1 : 1) * t * 150 });
}
function disc(x: number, y: number, radius: number, colour: string, alpha = 1, ring = 0): void {
	const on = seen(x, y);
	if (on.k <= 0 || on.x < -80 || on.x > 2_000 || on.y < -80 || on.y > 1_160) return;
	const { pen } = under;
	const r = Math.max(0.8, radius * on.k);
	pen.globalAlpha = alpha * air(on.k);
	pen.beginPath();
	pen.arc(on.x, on.y, r, 0, Math.PI * 2);
	if (ring > 0) {
		pen.strokeStyle = colour;
		pen.lineWidth = Math.max(0.7, ring * on.k);
		pen.stroke();
		return;
	}
	pen.fillStyle = colour;
	pen.fill();
	if (on.k * radius > 3) {
		pen.beginPath();
		pen.arc(on.x, on.y, r * 0.44, 0, Math.PI * 2);
		pen.fillStyle = "#05070b";
		pen.fill();
	}
}
/** A ring that runs out over the ground from `x`, `y`. */
function ring(x: number, y: number, t: number, at: number, colour: string, size: number): void {
	const k = part(t, at, at + 0.7);
	if (t < at || k >= 1) return;
	const { pen } = under;
	const radius = size * out(k);
	pen.strokeStyle = colour;
	pen.globalAlpha = 0.9 * (1 - k) ** 1.6;
	pen.beginPath();
	for (let n = 0; n <= 48; n++) {
		const turn = (n / 48) * Math.PI * 2;
		const on = seen(x + Math.cos(turn) * radius, y + Math.sin(turn) * radius);
		if (on.k <= 0) return;
		pen.lineWidth = Math.max(1, 13 * (1 - k) * on.k);
		if (n === 0) pen.moveTo(on.x, on.y);
		else pen.lineTo(on.x, on.y);
	}
	pen.stroke();
}
/** A commit on its branch, from `at` on. */
function commit(x: number, y: number, t: number, at: number, colour: string, size = 11): void {
	if (t < at) return;
	const k = part(t, at, at + 0.6);
	if (k < 1) disc(x, y, size + 46 * out(k), colour, 0.8 * (1 - k), 4 * (1 - k) + 0.5);
	disc(x, y, size * mix(0.2, 1, spring(part(t, at, at + 0.4))), colour);
}

// ---- Lights: what runs along a line, and what flashes where it lands

type Light = {
	readonly of: Line;
	readonly a: number;
	readonly b: number;
	readonly back?: boolean;
	readonly colour: string;
	readonly size?: number;
	readonly ease?: (k: number) => number;
};
const lights: Light[] = [];
type Flash = {
	readonly x: number;
	readonly y: number;
	readonly at: number;
	readonly colour: string;
	readonly size: number;
};
const flashes: Flash[] = [];
const dust = Array.from({ length: 520 }, (_, n) => ({
	x: -900 + dice(n) * 23_000,
	y: -1_500 + dice(n + 1_000) * 3_000,
	z: -160 + dice(n + 2_000) * 900,
	r: 0.6 + dice(n + 3_000) * 1.5,
}));
function glow(x: number, y: number, radius: number, colour: string, alpha: number): void {
	if (alpha <= 0.004 || radius < 0.4 || x < -radius || x > 1_920 + radius || y < -radius || y > 1_080 + radius) return;
	const { pen } = over;
	const light = pen.createRadialGradient(x, y, 0, x, y, radius);
	light.addColorStop(0, colour);
	light.addColorStop(1, "transparent");
	pen.globalAlpha = Math.min(1, alpha);
	pen.fillStyle = light;
	pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
function drawLights(t: number, real: number): void {
	over.clear();
	over.pen.globalCompositeOperation = "lighter";
	for (const one of dust) {
		const on = seen(
			one.x + Math.sin(real * 0.3 + one.r * 9) * 22,
			one.y + Math.cos(real * 0.26 + one.r * 7) * 20,
			one.z,
		);
		if (on.k <= 0 || on.k > 3) continue;
		glow(on.x, on.y, Math.max(1.3, one.r * on.k * 2), "#9cc4e2", 0.55 * air(on.k) * (1 - part(on.k, 1.8, 3)));
	}
	for (const { of, a, b, back = false, colour, size = 1, ease = soft } of lights) {
		if (t < a || t > b + 0.3) continue;
		const go = ease(part(t, a, b));
		const fade = 1 - part(t, b, b + 0.3);
		for (let tail = 0; tail < 70; tail++) {
			const at = go - (tail * 5.5 * size) / of.long;
			if (at < 0) break;
			const point = pointOn(of, back ? 1 - at : at);
			const on = seen(point.x, point.y, 2);
			if (on.k <= 0) continue;
			const left = (1 - tail / 70) ** 2.4 * fade;
			glow(on.x, on.y, 22 * on.k * size, colour, left * 0.26);
			if (tail < 18) glow(on.x, on.y, 8 * on.k * size, "#ffffff", left * 0.42);
			if (tail === 0) glow(on.x, on.y, 100 * on.k * size, colour, left * 0.5);
		}
	}
	for (const { x, y, at, colour, size } of flashes) {
		const k = part(t, at, at + 0.9);
		if (t < at || k >= 1) continue;
		const on = seen(x, y, 6);
		if (on.k > 0) glow(on.x, on.y, size * on.k * (0.35 + 0.65 * out(k)), colour, 0.75 * (1 - k) ** 2);
	}
}

// ---- The ground

const MONTHS = [
	["Mar", 1],
	["Apr", 31],
	["May", 61],
	["Jun", 92],
	["Jul", 122],
	["Aug", 153],
	["Sep", 184],
] as const;
/** Where each month's name lies, and how large: along the way there. */
const GROUND = [
	["MARCH", 640, 150, 560],
	["APRIL", 6_350, 150, 480],
	["MAY", 9_300, 130, 400],
	["JUNE", 11_100, 130, 400],
	["JULY", 13_000, 150, 440],
	["AUGUST", 16_700, 1_420, 900],
	["SEPTEMBER", 20_050, 170, 420],
] as const;
for (const [name, x, y, size] of GROUND) {
	const item = put(name, x, y, 0, 0, "ground");
	item.el.style.fontSize = `${size}px`;
	each(() => place(item, { z: -8 }));
}
/** It leaves Nova below and goes right. */
const trunk = line([
	[210, -200],
	[210, 0],
	[20_620, 0],
]);
const tipOf = (t: number) => {
	const day = t < REWOUND[1] ? LAST : dayAt(t);
	const there = (trunk.long - (20_620 - xOf(day))) / trunk.long;
	// On the first day it comes out of Nova as the sentence is sent.
	return there * inOut(part(t < REWOUND[1] ? 99 : t, BEATS.send, BEATS.send + 1.6));
};
/** Where the light that opens the grid starts: where its first card stands. */
const FIRST = { x: 210, y: -490 } as const;
function drawGround({ x, y, s, rx, rz }: Camera): void {
	const { pen } = under;
	const light = pen.createRadialGradient(1_060, 380, 0, 1_060, 380, 1_250);
	light.addColorStop(0, "#0d1b2a");
	light.addColorStop(0.55, "#080f19");
	light.addColorStop(1, "#05070b");
	pen.globalAlpha = 1;
	pen.fillStyle = light;
	pen.fillRect(0, 0, 1_920, 1_080);
	// The grid: only lines near enough to be told apart.
	const gap = s > 0.75 ? 40 : 200;
	// After the thread it has no end: lines as far as one can see, and a light that runs out over them.
	const endless = opened >= 0 ? part(rx, 12, 40) : 0;
	// Looking along the road, back or ahead, it goes far.
	const reach = (Math.abs(rz) > 40 ? 9_000 : 2_600) / Math.max(0.35, s);
	const [left, right] = [
		Math.floor((x - (rz < -40 ? 2_500 : reach)) / gap) * gap,
		x + (rz > 40 ? 1_500 : rz < -40 ? Math.min(reach, 9_500) : reach),
	];
	const [top, bottom] = [-2_400, 2_400];
	pen.strokeStyle = "#7fb4dc";
	const run = (ax: number, ay: number, bx: number, by: number, alpha: number) => {
		const parts = 24;
		let was = seen(ax, ay, -9);
		for (let n = 1; n <= parts; n++) {
			const is = seen(mix(ax, bx, n / parts), mix(ay, by, n / parts), -9);
			if (was.k > 0 && is.k > 0) {
				pen.globalAlpha = alpha * clamp(air(is.k) * 1.1);
				pen.lineWidth = Math.max(0.6, 1.1 * is.k);
				pen.beginPath();
				pen.moveTo(was.x, was.y);
				pen.lineTo(is.x, is.y);
				pen.stroke();
			}
			was = is;
		}
	};
	if (endless > 0) {
		drawEndless(x, y, endless);
		// Up close it is the grid as it always is.
		if (endless === 1) return;
	}
	const near = 1 - endless;
	for (let at = left; at < right; at += gap) run(at, top, at, bottom, (at % 200 === 0 ? 0.15 : 0.062) * near);
	for (let at = top; at < bottom; at += gap) run(left, at, right, at, (at % 200 === 0 ? 0.15 : 0.062) * near);
	// A day each, a longer one for a Monday.
	for (let day = 1; day <= LAST; day++) {
		const on = xOf(day);
		if (Math.abs(on - x) > reach) continue;
		const long = day % 7 === 1 ? 30 : 13;
		run(on, 12, on, 12 + long, 0.55);
	}
}
/** The grid to the horizon, `much` of it: what the light from `FIRST` has reached. */
function drawEndless(x: number, y: number, much: number): void {
	const { pen } = under;
	const front = 60_000 * part(opened, 0, 1.8) ** 1.95;
	const SPAN = 200;
	const line_ = (ax: number, ay: number, bx: number, by: number, strong: number) => {
		// Shorter pieces near, longer ones far: a line is straight, but its light isn't even.
		const parts = 46;
		let was = seen(ax, ay, -9);
		for (let n = 1; n <= parts; n++) {
			const k = n / parts;
			const [px, py] = [mix(ax, bx, k), mix(ay, by, k)];
			const is = seen(px, py, -9);
			if (was.k > 0 && is.k > 0 && !(was.x < -60 && is.x < -60) && !(was.x > 1_980 && is.x > 1_980)) {
				const away = Math.hypot(px - FIRST.x, py - FIRST.y);
				const reached = clamp((front - away) / (400 + away * 0.12));
				const crest = Math.exp(-(((front - away) / (420 + away * 0.17)) ** 2)) * (1 - part(opened, 1.25, 1.8));
				const alpha = (strong * reached + 1.5 * crest) * clamp((is.k - 0.018) / 0.12) * much;
				if (alpha > 0.004) {
					pen.globalAlpha = Math.min(1, alpha);
					pen.strokeStyle = crest > 0.12 ? "#8fe9ff" : "#7fb4dc";
					pen.lineWidth = Math.max(0.7, 1.6 * is.k * (1 + crest));
					pen.beginPath();
					pen.moveTo(was.x, was.y);
					pen.lineTo(is.x, is.y);
					pen.stroke();
				}
			}
			was = is;
		}
	};
	const [west, east] = [Math.floor((x - 26_000) / SPAN) * SPAN, x + 26_000];
	const [north, south] = [Math.floor((y - 60_000) / SPAN) * SPAN, y + 4_600];
	for (let at = west; at < east; at += SPAN) {
		const far = Math.abs(at - x) > 9_000;
		if (far && at % 1_000 !== 0) continue;
		line_(at, south, at, north, at % 1_000 === 0 ? 0.46 : 0.22);
	}
	for (let at = north; at < south; at += SPAN) {
		const far = y - at > 12_000;
		if (far && at % 1_000 !== 0) continue;
		line_(west, at, east, at, at % 1_000 === 0 ? 0.46 : 0.22);
	}
	// Where it reaches the horizon, that lights up.
	const edge = seen(x, y - 60_000, -9);
	const dawn = 0.5 * part(opened, 0.8, 1.35) * (1 - part(opened, 1.7, 3.2)) * much;
	if (edge.k > 0 && dawn > 0) {
		const light = pen.createRadialGradient(edge.x, 0, 0, edge.x, 0, 1_250);
		light.addColorStop(0, "rgb(53 220 255 / 60%)");
		light.addColorStop(0.45, "rgb(53 220 255 / 16%)");
		light.addColorStop(1, "transparent");
		pen.globalAlpha = dawn;
		pen.fillStyle = light;
		pen.save();
		pen.translate(0, edge.y);
		pen.scale(1, 0.13);
		pen.fillRect(-200, -1_250, 2_320, 2_500);
		pen.restore();
	}
}
/** Merges into main, and the dots they leave on it. */
const merged: { readonly x: number; readonly at: number; readonly colour: string }[] = [];
function drawTrunk(t: number): void {
	const tip = tipOf(t);
	stroke(trunk, "#dcecf7", 20, 0.1, 0, tip);
	stroke(trunk, "#e8f2f9", 6.5, 1, 0, tip);
	const at = pointOn(trunk, tip);
	const on = seen(at.x, at.y, 2);
	if (on.k > 0 && tip > 0) disc(at.x, at.y, 13, "#ff3a1d");
	for (const one of merged) {
		ring(one.x, 0, t, one.at, one.colour, 380);
		commit(one.x, 0, t, one.at, one.colour, 17);
	}
}

// ---- 1. One sentence

const GOAL = STORY.goal;
const nova = card(
	"Nova",
	"Operator",
	-20,
	-780,
	580,
	[
		{ at: BEATS.send, html: `<div class="me">${GOAL}</div>` },
		{
			at: BEATS.reply[0]!,
			html: (t) =>
				`<div class="says">${typed("I need a builder, a reviewer, a tester and someone on the data.", t, BEATS.reply[0]!, 42)}</div>`,
		},
		{ at: BEATS.crew[0]!, html: '<div class="tool"><i></i>Used spawn_agent 4 times<u>2s</u></div>' },
		{ at: BEATS.tasks[0]!, html: '<div class="tool"><i></i>Used assign_task<u>0s</u></div>' },
		{
			at: BEATS.answers[3]!,
			html: `<div class="says">${STORY.next}</div>`,
		},
	],
	{
		w: 460,
		lead: true,
		field: (t) => {
			const [a, b] = BEATS.typing as [number, number];
			if (t >= BEATS.send) return undefined;
			const words = typed(GOAL, t, a, GOAL.length / (b - a));
			return words === ""
				? `${caret(t)}<span class="ghost">Say what you want</span>`
				: `${words}${t < b ? caret(0) : caret(t)}`;
		},
	},
);
each((t) =>
	nova.set(t, {
		is: t < BEATS.send ? "idle" : t < BEATS.tasks[3]! ? "run" : t < BEATS.answers[3]! ? "wait" : "done",
		doing: t < BEATS.tasks[0]! ? "" : t < BEATS.answers[3]! ? "Waiting on 4 agents" : STORY.about,
		on: t >= 4 && t < BEATS.send + 1,
	}),
);

// ---- 2. The crew, its work and its answers

const task = (from: string, title: string) => `<div class="from"><u>${from}</u>${title}</div>`;
const tool = (words: string, took: string, dot = "#ff8a5c") =>
	`<div class="tool" style="--dot:${dot}"><i></i><code>${words}</code><u>${took}</u></div>`;
const [KAITO, IRIS, SUKI, DEX] = STORY.crew;
const CREW = [
	{
		card: card("Kaito", "Builder", 760, -910, 390, [
			{ at: BEATS.tasks[0]! + 0.35, html: task("Nova", KAITO.ask) },
			{ at: 13.4, html: tool(KAITO.tool, KAITO.took) },
			{
				at: 14.1,
				html: `<div class="diff"><span class="no">${KAITO.diff![0]}</span><span class="yes">${KAITO.diff![1]}</span></div>`,
			},
			{ at: 15, html: `<div class="says">${KAITO.says}</div>` },
		]),
		line: line([
			[440, -580],
			[600, -580],
			[600, -715],
			[760, -715],
		]),
		title: KAITO.title,
		label: [600, -650],
		done: BEATS.answers[1]!,
	},
	{
		card: card("Iris", "Reviewer", 1_340, -910, 390, [
			{ at: BEATS.tasks[3]! + 0.35, html: task("Kaito", IRIS.ask) },
			{ at: 14.2, html: tool(IRIS.tool, IRIS.took) },
			{
				at: 15.1,
				html: (t) => `<div class="says">${typed(IRIS.says, t, 15.1, 60)}</div>`,
			},
		]),
		line: line([
			[1_180, -715],
			[1_340, -715],
		]),
		title: IRIS.title,
		label: [1_260, -715],
		done: BEATS.answers[0]!,
	},
	{
		card: card("Suki", "Data", 760, -460, 390, [
			{ at: BEATS.tasks[1]! + 0.35, html: task("Nova", SUKI.ask) },
			{ at: 13.8, html: tool(SUKI.tool, SUKI.took, "#35dcff") },
			{ at: 16.9, html: `<div class="says">${SUKI.says}</div>` },
		]),
		line: line([
			[440, -400],
			[600, -400],
			[600, -265],
			[760, -265],
		]),
		title: SUKI.title,
		label: [600, -330],
		done: BEATS.answers[3]!,
	},
	{
		card: card("Dex", "Tester", 1_340, -460, 390, [
			{ at: BEATS.tasks[2]! + 0.35, html: task("Suki", DEX.ask) },
			{ at: 14.4, html: tool(DEX.tool, DEX.took) },
			{
				at: 16.3,
				html: (t) => `<div class="says">${typed(DEX.says, t, 16.3, 60)}</div>`,
			},
		]),
		line: line([
			[1_180, -265],
			[1_340, -265],
		]),
		title: DEX.title,
		label: [1_260, -265],
		done: BEATS.answers[2]!,
	},
] as const;
/** Who lands on which beat: along the picture, not down the list. */
const LANDS = [BEATS.crew[0]!, BEATS.crew[1]!, BEATS.crew[2]!, BEATS.crew[3]!];
const TASKED = [BEATS.tasks[0]!, BEATS.tasks[3]!, BEATS.tasks[1]!, BEATS.tasks[2]!];
for (const [n, one] of CREW.entries()) {
	const [at, given] = [LANDS[n]!, TASKED[n]!];
	const label = put(one.title, one.label[0], one.label[1], 0, 0, "label");
	each((t) => {
		one.card.set(t, {
			is: t < given + 0.35 ? "idle" : t < one.done ? "run" : "done",
			doing: t < given + 0.35 ? "" : one.title,
			on: t > at && t < at + 0.5,
			pose: lands(t, at),
		});
		const k = part(t, given + 0.2, given + 0.6);
		label.el.style.setProperty("--c", t > one.done ? "#37f5a0" : "#35dcff");
		label.el.style.transform = `translate3d(${label.x}px, ${label.y}px, 8px) translate(-50%, -50%) scale(${spring(k)})`;
		label.el.style.opacity = `${part(t, given + 0.2, given + 0.3) * (1 - part(t, one.done + 0.5, one.done + 0.9))}`;
		if (t < given + 0.2 || t > one.done + 0.9) hidden.add(label.el);
		else hidden.delete(label.el);
	});
	lights.push(
		{ of: one.line, a: at - 0.35, b: at + 0.05, colour: "#7be9ff" },
		{ of: one.line, a: given, b: given + 0.4, colour: "#7be9ff", size: 1.4 },
		{ of: one.line, a: one.done, b: one.done + 0.45, colour: "#37f5a0", size: 1.6, back: true },
	);
	flashes.push({ x: one.card.x + 210, y: one.card.y + 190, at, colour: "#35dcff", size: 460 });
}
flashes.push({ x: 210, y: -490, at: BEATS.send, colour: "#ff4fd2", size: 760 });
for (const at of BEATS.answers)
	flashes.push({ x: 440, y: at < 17 ? -580 : -400, at: at + 0.45, colour: "#37f5a0", size: 260 });

// ---- 3. Sectors: a branch, a folder and agents each

const SECTORS = [
	{ y: -850, hue: "#37f5a0", from: 2_950, to: 6_620 },
	{ y: -575, hue: "#b18cff", from: 3_250, to: 6_160 },
	{ y: -300, hue: "#ffbf47", from: 3_550, to: 5_700 },
].map((one, n) => ({ ...one, ...STORY.sectors[n]! }));
const GIT = ["a41f09c", "7be22d1", "c09f3aa", "18d4e70", "f3b7715", "52ac9e8", "e6610bd", "90c1f24"];
const branchOf = (from: number, to: number, y: number, bend = 200) =>
	line([
		[from, 0],
		[from + bend, 0],
		[from + bend, y],
		[to - bend, y],
		[to - bend, 0],
		[to, 0],
	]);
const sectors = SECTORS.map((one, n) => {
	// The one nearest to main comes home first: none crosses another.
	const [at, lands_] = [BEATS.branches[n]!, BEATS.merges[2 - n]!];
	const of = branchOf(one.from, one.to, one.y);
	/** How far its head is: steady while it works, then home. */
	const headAt = (t: number) => mix(0, 0.9, part(t, at, lands_ - 0.35)) + 0.1 * inOut(part(t, lands_ - 0.35, lands_));
	const beads = BEATS.commits
		.filter(([, lane]) => lane === n)
		.map(([when]) => ({ when: when!, ...pointOn(of, headAt(when!)) }));
	const sign = put(
		`${FORK}<div><b>${one.name}</b><code>.kurowire/shop/${one.name}</code></div>`,
		one.from + 250,
		one.y - 100,
		0,
		0,
		"branch",
	);
	sign.el.style.setProperty("--c", one.hue);
	const who = mini(one.who, one.role, one.from + 1_010, one.y - 196, one.job);
	each((t) => {
		place(sign, { o: part(t, at + 0.2, at + 0.5), x: -40 * (1 - out(part(t, at + 0.2, at + 0.8))), z: 2 });
		who.set(
			t,
			t > lands_ ? "done" : "run",
			{ ...lands(t, at + 0.55), s: 1.14 * (lands(t, at + 0.55).s ?? 1) },
			"",
			t > lands_ ? "23 days" : "",
		);
	});
	for (const [k, bead] of beads.entries()) {
		if (k % 3 !== n % 3 || Math.abs(bead.y - one.y) > 4) continue;
		const text = put(GIT[(k + n * 3) % GIT.length]!, bead.x - 38, one.y + 20, 0, 0, "months");
		text.el.style.fontFamily = '"Niphra Mono"';
		text.el.style.fontSize = "19px";
		each((t) => place(text, { o: 0.8 * part(t, bead.when, bead.when + 0.2) }));
	}
	merged.push({ x: one.to, at: lands_, colour: one.hue });
	lights.push({ of, a: lands_ - 0.35, b: lands_, colour: one.hue, size: 1.7, ease: (k) => 0.9 + 0.1 * inOut(k) });
	flashes.push({ x: one.to, y: 0, at: lands_, colour: one.hue, size: 620 });
	return { ...one, of, headAt, at, lands: lands_, beads };
});
/** In the order they come home. */
const DIFFS = [
	["203 pass", "+1,846"],
	["96 pass", "+1,120"],
	["412 pass", "+2,310"],
] as const;
for (const [n, [tests, plus]] of DIFFS.entries()) {
	const one = sectors[2 - n]!;
	const item = put(`${CHECK}<b>${tests}</b>${plus}`, one.to + 34, [-58, -58, -58][n]!, 0, 0, "passed");
	each((t) => place(item, { ...lands(t, one.lands + 0.05), z: 4 }));
}

// ---- 4. A cell on one problem

const issue = put(
	`<u>Day 47, 02:04</u><b>${STORY.issue.words}</b><code>${STORY.issue.code}</code>`,
	...([7_180, -520, 470, 290] as const),
	"issue",
);
const TEAM = [
	["Dex", "Debugger", STORY.cell.jobs[0]],
	["Suki", "Data", STORY.cell.jobs[1]],
	["Iris", "Reviewer", STORY.cell.jobs[2]],
	["Quill", "Writer", STORY.cell.jobs[3]],
] as const;
const cell = put(
	`<header><span class="tile">${HIVE}</span><div class="who"><b>${STORY.cell.name}</b><span>4 agents · led by Nova</span></div><span class="pill"></span></header><p class="goal">Find out why, and fix it.</p><div class="thread" style="top:150px;height:192px"></div>${TEAM.map(([name, role]) => `<div class="member"><span class="tile">${ROBOT}</span><div class="who"><b>${name}</b><i class="role">${role}</i><small></small></div><span class="pill"></span></div>`).join("")}<p class="goal" style="margin-top:14px"></p>`,
	...([7_800, -566, 520, 500] as const),
	"cell",
);
const HOPS = [
	[0, 1],
	[1, 0],
	[0, 2],
	[2, 0],
	[0, 1],
	[1, 3],
] as const;
const FOUND = STORY.cell.found;
const toCell = line([
	[7_650, -375],
	[7_800, -375],
]);
const fromMain = line([
	[8_060, 0],
	[8_060, -66],
]);
each((t) => {
	place(issue, lands(t, BEATS.issue));
	place(cell, lands(t, BEATS.issue + 0.5));
	const [state, ...theirs] = [...cell.el.querySelectorAll<HTMLElement>(".pill")];
	const done = t >= BEATS.found;
	setPill(
		state!,
		done ? "done" : t > 26.8 ? "run" : "idle",
		t,
		done ? undefined : t > 26.8 ? "Working as one" : undefined,
	);
	for (const [n, row] of [...cell.el.querySelectorAll<HTMLElement>(".member")].entries()) {
		const starts = n === 0 ? 26.8 : (BEATS.hops[HOPS.findIndex(([, to]) => to === n)] ?? 27) + 0.3;
		const ends = [30, 29.6, 29.2, 30.4][n]!;
		const is: State = t > ends ? "done" : t > starts ? "run" : "idle";
		setPill(theirs[n]!, is, t, "");
		show($("small", row), t > starts ? typed(TEAM[n]![2], t, starts, 60) : "No task yet");
		const lit = HOPS.reduce((most, [from, to], hop) => {
			const at = BEATS.hops[hop]!;
			return Math.max(
				most,
				from === n && t >= at ? 1 - part(t, at, at + 0.35) : 0,
				to === n && t >= at + 0.25 ? 1 - part(t, at + 0.25, at + 0.8) : 0,
			);
		}, 0);
		$(".tile", row).style.boxShadow = lit > 0.01 ? `0 0 ${30 * lit}px ${3 * lit}px rgb(177 140 255 / ${lit})` : "";
		$(".tile", row).style.borderColor = lit > 0.05 ? "#b18cff" : "";
	}
	show(cell.el.lastElementChild!, done ? typed(FOUND, t, BEATS.found, 64) : "");
});
const memberAt = (n: number) => ({ x: 7_800 + 39, y: -566 + 150 + n * 64 });

// ---- 5. Months: what was decided, and a night after another

const DECIDED = STORY.decided;
const note = put(
	`<header>${NOTE}Decisions</header><h3>What we decided</h3>${DECIDED.map(([day]) => `<p><u>${day}</u><span></span></p>`).join("")}`,
	...([9_340, -480, 660, 392] as const),
	"note",
);
const toNote = line([
	[8_320, -316],
	[8_840, -316],
	[8_840, -290],
	[9_340, -290],
]);
lights.push({ of: toNote, a: BEATS.noted - 0.7, b: 31.95, colour: "#ffd27d", size: 1.6 });
each((t) => {
	place(note, { o: part(t, 30.6, 31.2) });
	for (const [n, row] of [...note.el.querySelectorAll<HTMLElement>("p")].entries()) {
		const at = BEATS.notes[n]!;
		row.style.opacity = `${part(t, at, at + 0.1)}`;
		show($("span", row), typed(DECIDED[n]![1], t, at, 44));
	}
});
/** 26 weeks, Monday first. The night a day ends in is that day's. */
const NIGHTS = { x: 10_520, y: -560, step: 69 };
const nights = put(
	Array.from({ length: 26 * 7 }, () => "<i></i>").join(""),
	...([NIGHTS.x, NIGHTS.y, 26 * 69, 7 * 69] as const),
	"nights",
);
const squares = [...nights.el.children] as HTMLElement[];
/** When each night came: the first weeks went by before the film gets here. */
const cameAt = (day: number) =>
	day <= 52 ? 35.5 + (day / 52) * 2.4 : (BEATS.nights[day - 53] ?? 56 + ((day - 132) / 52) * 4);
const check = put(
	`${CLOCK}<div>${STORY.nightly.name}<small>Every night at 02:00. <span></span></small></div>`,
	...([NIGHTS.x, NIGHTS.y - 118, 0, 0] as const),
	"check",
);
const NAMES = [
	["Mar", 0],
	["Apr", 4.3],
	["May", 8.6],
	["Jun", 13],
	["Jul", 17.4],
	["Aug", 21.7],
] as const;
for (const [name, week] of NAMES) {
	const item = put(name, NIGHTS.x + week * NIGHTS.step, NIGHTS.y + 7 * NIGHTS.step + 4, 0, 0, "months");
	each((t) => place(item, { o: part(t, 34.6, 35.2) }));
}
each((t) => {
	const o = part(t, 34.5, 35.1);
	place(nights, { o });
	place(check, { o });
	let last = 0;
	for (let day = 1; day <= 182; day++) {
		const at = cameAt(day);
		const square = squares[day - 1]!;
		if (t < at) {
			if (square.dataset.is !== "") {
				square.dataset.is = "";
				square.style.cssText = "";
			}
			continue;
		}
		last = day;
		const wrong = day >= 45 && day <= 47;
		const k = part(t, at, at + 0.55);
		const settled = 0.5 + 0.34 * dice(day);
		const is = `${wrong ? "w" : "g"}${k.toFixed(2)}`;
		if (square.dataset.is === is) continue;
		square.dataset.is = is;
		const colour = wrong ? "255 191 71" : "55 245 160";
		square.style.background = `rgb(${colour} / ${mix(1, settled, k)})`;
		square.style.borderColor = "transparent";
		square.style.boxShadow = k < 1 ? `0 0 ${34 * (1 - k)}px rgb(${colour} / ${0.9 * (1 - k)})` : "";
		square.style.transform = k < 1 ? `scale(${1 + 0.22 * (1 - out(k))})` : "";
	}
	show($("span", check.el), last > 47 ? `${last - 47} ${STORY.nightly.without}` : "");
});

// ---- 6. The server goes, and is back

const [LEFT, UPLINK, RIGHT, ALL] = BEATS.back as [number, number, number, number];
const LATER = STORY.pending;
const nova2 = card(
	"Nova",
	"Operator",
	12_960,
	-540,
	470,
	[
		{ at: 0, html: `<div class="me">${LATER.goal}</div>` },
		{ at: 0, html: '<div class="tool"><i></i>Used assign_task<u>0s</u></div>' },
		{ at: 0, html: `<div class="says">${LATER.waits}</div>` },
		{ at: BEATS.pending[1]!, html: task(LATER.name, LATER.says) },
	],
	{ lead: true },
);
const taker2 = card(LATER.name, LATER.role, 13_640, -540, 390, [
	{ at: 0, html: task("Nova", LATER.ask) },
	{ at: 0, html: tool(LATER.tool, LATER.took, "#35dcff") },
	{ at: BEATS.pending[0]! - 0.3, html: `<div class="says">${LATER.says}</div>` },
]);
const again = line([
	[13_380, -345],
	[13_640, -345],
]);
const againLabel = put(LATER.title, 13_510, -345, 0, 0, "label");
/** Off until its moment, a flicker, then on. */
const flicker = (t: number, at: number) =>
	t < 44 || t >= at + 0.32
		? 1
		: t < at
			? 0
			: t < at + 0.05
				? 1
				: t < at + 0.1
					? 0.15
					: t < at + 0.17
						? 0.9
						: t < at + 0.21
							? 0.4
							: 1;
each((t) => {
	const there = t < 43.4 ? 0 : 1;
	nova2.set(t, {
		is: t < BEATS.pending[1]! ? "wait" : "run",
		doing: t < BEATS.pending[1]! ? `Waiting on ${LATER.name}` : "",
		pose: { o: there * flicker(t, LEFT) },
	});
	taker2.set(t, {
		is: t < BEATS.pending[0]! - 0.3 ? "run" : "done",
		doing: LATER.title,
		pose: { o: there * flicker(t, RIGHT) },
	});
	againLabel.el.style.transform = `translate3d(${againLabel.x}px, ${againLabel.y}px, 8px) translate(-50%, -50%)`;
	const o = there * flicker(t, ALL) * (1 - part(t, BEATS.pending[1]!, BEATS.pending[1]! + 0.4));
	againLabel.el.style.opacity = `${o}`;
	if (o <= 0) hidden.add(againLabel.el);
	else hidden.delete(againLabel.el);
});
lights.push({ of: again, a: BEATS.pending[0]!, b: BEATS.pending[1]!, colour: "#37f5a0", size: 2, back: true });
flashes.push({ x: 13_380, y: -345, at: BEATS.pending[1]!, colour: "#37f5a0", size: 480 });

// ---- 7. The same crew on the next service, and the next

const PEOPLE = ["Kaito", "Suki", "Juno", "Mika", "Orin", "Wren", "Haru", "Quill", "Rook", "Vera", "Dex", "Iris"];
const HUES = ["#37f5a0", "#b18cff", "#ffbf47", "#35dcff", "#2ae8dc", "#ff8a5c"];
// The outer ones leave first and come home last, so none crosses another.
const services = STORY.more.flatMap((side, below) =>
	side.map((name, n) => {
		const order = n * 2 + below;
		const at = BEATS.stamps[order]!;
		const home = BEATS.late_merges[11 - order]!;
		const y = (below === 1 ? 1 : -1) * (1_240 - n * 196);
		const [from, to] = [14_300 + order * 190, 19_900 - order * 170];
		const hue = HUES[(n + below * 3) % HUES.length]!;
		const of = branchOf(from, to, y, 160);
		const headAt = (t: number) => mix(0, 0.88, part(t, at, home - 0.5)) + 0.12 * inOut(part(t, home - 0.5, home));
		const who = mini(PEOPLE[order]!, order % 4 === 3 ? "Reviewer" : "Builder", from + 640, y - 74, name);
		const sign = put(`${FORK}<div><b>${name}</b></div>`, from + 190, y - 74, 0, 0, "branch late");
		sign.el.style.setProperty("--c", hue);
		each((t) => {
			who.set(t, t > home ? "done" : "run", lands(t, at + 0.12));
			place(sign, { o: part(t, at + 0.05, at + 0.2) });
		});
		merged.push({ x: to, at: home, colour: hue });
		flashes.push({ x: to, y: 0, at: home, colour: hue, size: 640 });
		lights.push({ of, a: home - 0.5, b: home, colour: hue, size: 2.4, ease: (k) => 0.88 + 0.12 * inOut(k) });
		const beads = Array.from({ length: 13 }, (_, k) => {
			const when = at + 0.5 + ((home - 0.6 - at - 0.5) * k) / 12;
			return { when, ...pointOn(of, headAt(when)) };
		});
		return { of, headAt, at, lands: home, beads, hue, order, from, y, who };
	}),
);

// ---- 8. What all of it was for

/** What the end draws on the ground, and what shines over it. */
type Ending = { readonly lines: Run; readonly shine: Run };

/** The old code goes, line by line. */
function oldCode(): Ending {
	const ROWS = 42 * 3;
	const wall = put(
		`<h4>monolith/billing<span>214 files, 18,402 lines</span></h4><div class="code">${Array.from(
			{ length: ROWS },
			(_, n) => {
				const [deep, long] = [[0, 1, 1, 2, 2, 3, 1][Math.floor(dice(n) * 7)]!, 0.28 + 0.6 * dice(n + 500)];
				return `<i style="margin-left:${deep * 26}px;width:${dice(n + 900) < 0.12 ? 0 : (long * (1 - deep * 0.12) * 100).toFixed(1)}%;background:${["#33445a", "#2a3a4d", "#3b4f68", "#4a4166", "#2f4a52"][Math.floor(dice(n + 77) * 5)]}"></i>`;
			},
		).join("")}</div>`,
		...([20_560, -1_000, 1_330, 930] as const),
		"wall",
	);
	const rows = [...wall.el.querySelectorAll<HTMLElement>(".code i")];
	const colours = rows.map((row) => row.style.background);
	const goneAt = rows.map((_, n) => {
		const beat = BEATS.deletes[Math.floor((n / ROWS) * BEATS.deletes.length)]!;
		return beat + dice(n + 40) * 0.05;
	});
	const gone = (t: number) => part(t, BEATS.deletes[0]!, BEATS.deletes.at(-1)! + 0.06);
	each((t) => {
		place(wall, { o: part(t, 57.5, 58.5) });
		for (const [n, row] of rows.entries()) {
			const k = part(t, goneAt[n]!, goneAt[n]! + 0.22);
			row.style.transform = k > 0 ? `scaleX(${1 - k ** 3})` : "";
			row.style.background = k > 0 ? "#ff3a1d" : colours[n]!;
		}
		const count = $("h4 span", wall.el);
		show(
			count,
			gone(t) >= 1
				? "deleted"
				: gone(t) > 0
					? `<s style="color:#ff8a72;text-decoration:none">−${thousands(18_402 * gone(t))}</s>`
					: "214 files, 18,402 lines",
		);
	});
	return { lines: () => {}, shine: () => {} };
}

/** A new version passes its tests and two gates, and the shop at the end of the road is open. Then thanks for it. */
function goesLive(): Ending {
	const { live, last_test: last } = BEATS;
	// The same tests as in the opening, a dot each.
	const [columns, lines_] = [64, 36];
	const count = columns * lines_;
	const wall = put("<h4>tests<span></span></h4><canvas></canvas>", 20_560, -1_000, 1_330, 930, "wall tests");
	const canvas = $<HTMLCanvasElement>("canvas", wall.el);
	[canvas.width, canvas.height] = [1_240 * 1.5, 698 * 1.5];
	const pen = canvas.getContext("2d")!;
	const stubborn = 7 * columns + 53;
	const [first, until] = [BEATS.tests[0]!, BEATS.tests.at(-1)!];
	const passes = Array.from({ length: count }, (_, n) => {
		const wave = ((n % columns) / columns) * 0.74 + (Math.floor(n / columns) / lines_) * 0.26;
		return mix(first, until, wave * 0.86 + 0.14 * dice(n));
	});
	each((t) => {
		place(wall, { o: part(t, 57.5, 58.5) });
		if (t < 57.5) return;
		pen.setTransform(1.5, 0, 0, 1.5, 0, 0);
		pen.clearRect(0, 0, 1_240, 698);
		const cell = 1_240 / columns;
		let passed = 0;
		for (const [n, at] of passes.entries()) {
			const wrong = n === stubborn && t >= at && t < last;
			const since = t - (n === stubborn && t >= last ? last : at);
			if (since >= 0 && !wrong) passed++;
			pen.globalAlpha = since < 0 ? 0.8 : wrong ? 1 : mix(1, 0.5 + 0.4 * dice(n + 20_000), part(since, 0, 0.3));
			pen.fillStyle = wrong ? "#ff3a1d" : since < 0 ? "#263a4e" : "#37f5a0";
			pen.beginPath();
			const size = wrong ? 9 : since < 0 ? 3.4 : mix(7.6, 4.6, out(part(since, 0, 0.3)));
			pen.arc(((n % columns) + 0.5) * cell, (Math.floor(n / columns) + 0.5) * cell, size, 0, Math.PI * 2);
			pen.fill();
		}
		show(
			$("h4 span", wall.el),
			passed === 0 ? thousands(count) : `<b>${thousands(passed)}</b> of ${thousands(count)} pass`,
		);
	});

	// The road on from day 184.
	const [start, end_] = [20_620, 31_000];
	const road = line([
		[start, 0],
		[end_, 0],
	]);
	const gates = (["Staging", "Production"] as const).map((name, n) => ({
		name,
		x: [21_300, 23_000][n]!,
		at: BEATS.gates[n]!,
	}));
	const way = [[61, 0], ...gates.map(({ x, at }) => [at, (x - start) / (end_ - start)] as const), [live, 1]] as const;
	const outAt = (t: number) => (t <= 61 ? 0 : along(way as readonly (readonly [number, number])[], t));
	/** Upright on the ground, its foot on the road, facing back along it. */
	const stand = (item: Item, x: number, scale: number) => {
		upright.add(item.el);
		item.el.style.transform = `translate3d(${x}px, ${(-item.w * scale) / 2}px, ${item.h * scale}px) rotateZ(90deg) rotateX(-90deg) scale(${scale})`;
	};
	const shown = (item: Item, o: number) => {
		item.el.style.opacity = `${o}`;
		if (o <= 0.002) hidden.add(item.el);
		else hidden.delete(item.el);
	};
	const page = shop(26, 1);
	const house = put("", 0, 0, 2_600, 1_638, "house");
	house.el.append(page.el);
	stand(house, end_ + 100, 2.7);
	each((t) => {
		shown(house, part(t, 60.75, 61.1));
		if (t < 60.75) return;
		house.el.style.setProperty("--dark", `${t < live ? 0.95 : 0}`);
		const flash = 1 - out(part(t, live, live + 0.6));
		house.el.style.filter = t >= live && flash > 0.01 ? `brightness(${1 + 1.8 * flash})` : "";
		page.draw(part(t, live + 0.2, BEATS.end - 0.15) ** 0.9);
	});
	for (const { name, x, at } of gates) {
		const gate = put(`<b>${name}</b>`, 0, 0, 1_800, 1_080, "gate");
		stand(gate, x, 1);
		each((t) => {
			shown(gate, t >= live ? 0 : part(t, 60.98, 61.12));
			gate.el.classList.toggle("open", t >= at);
		});
		flashes.push({ x, y: 0, at, colour: "#37f5a0", size: 1_500 });
	}
	lights.push({ of: road, a: 61, b: live, colour: "#7dffc8", size: 3.4, ease: (k) => outAt(61 + k * (live - 61)) });
	flashes.push({ x: end_, y: 0, at: live, colour: "#ffc93d", size: 8_000 });

	// Thanks go back along every branch, to whoever worked on it.
	const gold = "#ffc93d";
	lights.push({ of: road, a: BEATS.thanks[0]! - 0.75, b: BEATS.thanks[0]! - 0.42, colour: gold, size: 4, back: true });
	const seen_ = (trunk.long - 13_600) / trunk.long;
	lights.push({
		of: trunk,
		a: BEATS.thanks[0]! - 0.42,
		b: BEATS.end,
		colour: gold,
		size: 4,
		back: true,
		ease: (k) => k * seen_,
	});
	for (const { of, order, from, y, who } of services) {
		const at = BEATS.thanks[order]!;
		const there = 1 - (Math.abs(y) + 640) / of.long;
		lights.push({ of, a: at - 0.5, b: at, colour: gold, size: 3, back: true, ease: (k) => soft(k) * there });
		flashes.push({ x: from + 805, y, at, colour: gold, size: 760 });
		each((t) => who.el.classList.toggle("glad", t >= at));
	}
	return {
		lines: (t) => {
			if (t < 60.75) return;
			stroke(road, "#24506a", 5, part(t, 60.75, 61.05));
			const to = outAt(t);
			if (to > 0) {
				stroke(road, "#dcecf7", 24, 0.12, 0, to);
				stroke(road, "#e8f2f9", 8, 1, 0, to);
			}
			for (const { x, at } of gates) ring(x, 0, t, at, "#37f5a0", 900);
			ring(end_ - 100, 0, t, live, gold, 6_000);
		},
		shine: (t) => {
			if (t < live) return;
			// What the page throws on the ground before it.
			const on = seen(end_ - 200, 0);
			if (on.k > 0) glow(on.x, on.y, 4_600 * on.k, "#8d6cff", 0.42);
		},
	};
}
const ending = LAUNCH ? goesLive() : oldCode();

// ---- All the lines

function drawLines(t: number): void {
	const lit = flicker(t, UPLINK);
	drawTrunk(t);
	ending.lines(t);
	for (const [n, one] of CREW.entries()) {
		const [at, given] = [LANDS[n]!, TASKED[n]!];
		const drawn = out(part(t, at - 0.35, at + 0.05));
		const live = part(t, given, given + 0.3) * (1 - part(t, one.done, one.done + 0.5));
		const back = t >= one.done;
		uplink(
			one.line,
			t,
			drawn,
			Math.max(live, back ? 1 - part(t, one.done + 0.2, one.done + 0.9) : 0),
			back ? "#37f5a0" : "#35dcff",
			back,
		);
	}
	for (const one of [...sectors, ...services]) {
		if (t < one.at) continue;
		const to = one.headAt(t);
		stroke(one.of, one.hue, 17, 0.13, 0, to);
		stroke(one.of, one.hue, 5, 0.95, 0, to);
		for (const bead of one.beads) commit(bead.x, bead.y, t, bead.when, one.hue);
		if (t < one.lands) {
			const at = pointOn(one.of, to);
			disc(at.x, at.y, 14, "#f4f8fb");
		}
	}
	const asked = part(t, BEATS.issue + 0.4, BEATS.issue + 0.8);
	uplink(toCell, t, asked, asked * (1 - part(t, BEATS.found, BEATS.found + 0.5)), "#ffbf47");
	uplink(fromMain, t, asked, 0);
	const told = part(t, 30.6, 31.4);
	uplink(toNote, t, told, told * (1 - part(t, 32.6, 33.2)), "#ffbf47");
	if (t > 43.4) uplink(again, t, lit > 0 ? 1 : 0, lit * (1 - part(t, BEATS.pending[1]!, BEATS.pending[1]! + 0.5)));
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
			glow(on.x, on.y, 30 * on.k * (1 - tail / 18), "#cdb4ff", left);
			if (tail < 2) glow(on.x, on.y, 10 * on.k, "#ffffff", left);
		}
	}
}

// ---- The days along the foot

const hud = $("#hud");
const onTrack = (day: number) => 110 + (1_700 * (day - 1)) / (LAST - 1);
hud.innerHTML = `<div class="track"></div><div class="done"></div>${MONTHS.slice(0, 6)
	.map(([name, day]) => `<span class="month" style="left:${onTrack(day)}px">${name}</span>`)
	.join("")}${merged
	.map(({ x }) => {
		const days = PLACE.map(([day, at]) => [at, day] as const);
		return `<i class="merge" style="left:${onTrack(along(days, x))}px"></i>`;
	})
	.join("")}<div class="flag"></div>`;
const dots = [...hud.querySelectorAll<HTMLElement>(".merge")];
function drawHud(real: number, t: number, chatting: boolean): void {
	const inRewind = real >= REWOUND[0] && real < REWOUND[1];
	const there =
		chatting ||
		real < REWOUND[0] ||
		real >= BEATS.end ||
		(real >= BEATS.cuts[0]! && real < 56) ||
		(real >= BEATS.stop && real < BEATS.back[0]!)
			? 0
			: 1;
	hud.style.opacity = `${there}`;
	if (there === 0) return;
	const day = dayAt(real);
	const x = onTrack(day);
	$(".done", hud).style.transform = `scaleX(${(x - 110) / 1_700})`;
	const flag = $(".flag", hud);
	show(flag, `Day ${Math.floor(dayAt(held(real)) + 1e-6)}`);
	// It stands on its day, and never leaves the picture.
	const wide = 126 + 22 * String(Math.floor(day)).length;
	flag.style.transform = `translateX(${Math.min(x, 1_810 - wide)}px)`;
	for (const [n, dot] of dots.entries()) {
		const { at } = merged[n]!;
		const k = inRewind ? (onTrack(day) > Number.parseFloat(dot.style.left) ? 1 : 0) : spring(part(t, at, at + 0.4));
		dot.style.transform = `scale(${k})`;
	}
}

// ---- Words

const titles = $("#titles");
/** What lies over the picture in the aside, by its own clock; that goes on when the story does. */
const asides: Run[] = [];
for (const { words, a, b, where, quick, aside } of STORY.titles) {
	const element = document.createElement("h2");
	element.className = `title ${where ?? ""}`;
	element.innerHTML = words
		.split("<br>")
		.map(
			(each) =>
				`<span class="l">${each
					.split(" ")
					.map((word) => `<span class="w">${word}</span>`)
					.join(" ")}</span>`,
		)
		.join("");
	titles.append(element);
	const each_ = [...element.querySelectorAll<HTMLElement>(".w")];
	const pace = quick === true ? 0.03 : 0.055;
	(aside === true ? asides : overlays).push((t) => {
		const on = t >= a && t < b;
		element.style.display = on ? "block" : "none";
		if (!on) return;
		// The last eighth of a second it goes, unless the picture is cut.
		const leaves = quick === true ? 0 : part(t, b - 0.28, b);
		for (const [n, word] of each_.entries()) {
			const k = out(part(t, a + n * pace, a + n * pace + 0.5));
			word.style.transform = `translateY(${(1 - k) * 118 - leaves ** 2 * 118}%)`;
		}
	});
}

// ---- What it would have been in a chat

const chat = thread($<HTMLCanvasElement>("#thread") as unknown as HTMLCanvasElement, STORY.chat, ASIDE);
/** Its words lie on the left half, and go with it. */
const onPaper = $(".title.chat", titles);
asides.push((s) => {
	chat(s);
	const away = 1 - (1 - part(s, ASIDE.snap, ASIDE.snap + 0.5)) ** 3.4;
	onPaper.style.transform = `translateX(${-away * (MIDDLE + 90)}px) rotate(${-away * 2.9}deg)`;
});

// ---- The start, and all the way back

const LINES_GONE = 18_402;
/** A number stands still while the shutter is open: two over each other can't be read. */
const held = (t: number) => Math.floor(t * 60 + 1e-6) / 60;
const hook = $(LAUNCH ? "#opening" : "#hook");
$(LAUNCH ? "#hook" : "#opening").remove();
const starts: Run = LAUNCH
	? opening(hook, BEATS.opening)
	: (t) => {
			const [a, b] = BEATS.hook.count as [number, number];
			const number = $("b", hook);
			show(number, `−${thousands(LINES_GONE * out(part(held(t), a - 0.05, b)))}`);
			const shake = Math.exp(-t * 7) * Math.sin(t * 58);
			number.style.transform = `translateY(${shake * 16}px) scale(${1 + 0.05 * (1 - out(part(t, 0, 0.5)))})`;
			number.style.transformOrigin = "0 60%";
			show(
				$("p", hook),
				`${t >= BEATS.hook.line ? "lines of old code," : ""}<br>${t >= BEATS.hook.day ? "deleted on day 184." : ""}`,
			);
		};
overlays.push((t) => {
	hook.style.display = t < REWOUND[0] ? "block" : "none";
	if (t < REWOUND[0]) starts(t);
	const big = $("#big");
	const winding = t >= REWOUND[0] && t < REWOUND[1];
	big.style.display = winding ? "block" : "none";
	if (winding) show($("b", big), `Day ${Math.max(1, Math.floor(dayAt(held(t)) + 1e-6))}`);
});

// ---- The server restarts

overlays.push((t) => {
	const off = t >= BEATS.stop && t < BEATS.back[0]!;
	$("#black").style.display = off ? "block" : "none";
	const shell = $("#shell");
	shell.style.display = off ? "block" : "none";
	if (!off) return;
	const [a, b] = BEATS.terminal as [number, number];
	const command = "pi-roam restart";
	const words = typed(command, t, a, command.length / (b - a));
	show(
		$("div", shell),
		t < a - 0.25
			? ""
			: `<s>$</s> ${words}${t < b + 0.12 ? `<span class="caret" style="opacity:${words === "" && t % 0.5 > 0.25 ? 0 : 1};inline-size:22px"></span>` : ""}${t >= b + 0.12 ? "\n<s>stopping</s>" : ""}${t >= b + 0.5 ? "\n<s>starting</s>" : ""}`,
	);
});

// ---- The app itself: a cut each two seconds

const SHOTS = STORY.shots;
const reel = $("#reel");
const picture = $<HTMLImageElement>("img", reel) as unknown as HTMLImageElement;
const waits: Promise<unknown>[] = [];
overlays.push((t) => {
	const n = SHOTS.findIndex((_, each_) => t >= BEATS.cuts[each_]! && t < (BEATS.cuts[each_ + 1] ?? 56));
	reel.style.display = n < 0 ? "none" : "block";
	if (n < 0) return;
	const shot = SHOTS[n]!;
	const from = BEATS.cuts[n]!;
	const number = Math.max(1, Math.round((shot.start + (t - from) * shot.speed) * 60));
	const src = `out/reel/${shot.film}/${String(number).padStart(4, "0")}.jpg`;
	if (!picture.src.endsWith(src)) {
		picture.src = src;
		waits.push(picture.decode().catch(() => {}));
	}
	const k = part(t, from, from + 2);
	const land = out(part(t, from, from + 0.5));
	const scale = mix(...shot.near, k) + 0.14 * (1 - land);
	const [x, y] = [shot.at[0] - shot.look[0] * 1_920 * scale, shot.at[1] - shot.look[1] * 1_080 * scale];
	picture.style.transformOrigin = "0 0";
	picture.style.transform = `translate(${x + 60 * (1 - land)}px, ${y}px) scale(${scale})`;
});

// ---- The end: the site's red, its character, and the wire that runs into it

const brand: { name: string; url: string } = await (await fetch("../brand.json")).json();
const KURO =
	"M856 196 896 146Q946 85 982 35Q886 22 777 -4Q757 38 734 82Q712 127 686 170Q786 184 844 196H38V304H397V321H80V403H397V420H68V743H934V420H605V403H922V321H605V304H964V196ZM397 641H274V622H397ZM605 622H728V641H605ZM274 545V526H397V545ZM605 526H728V545H605ZM656 185Q676 152 698 104Q719 55 733 6Q644 7 535 -5Q526 41 513 94Q500 147 491 172Q600 178 656 185ZM108 182Q167 177 255 177Q266 176 287 176Q283 118 275 78Q267 39 251 -7Q129 11 14 21Q54 63 73 98Q92 133 108 182ZM467 180 478 128Q495 56 503 6Q404 6 302 -5Q308 121 307 173Q359 172 467 180Z";
const STROKES = [
	"M108 182Q167 177 255 177Q266 176 287 176Q283 118 275 78Q267 39 251 -7Q129 11 14 21Q54 63 73 98Q92 133 108 182Z",
	"M467 180 478 128Q495 56 503 6Q404 6 302 -5Q308 121 307 173Q359 172 467 180Z",
	"M656 185Q676 152 698 104Q719 55 733 6Q644 7 535 -5Q526 41 513 94Q500 147 491 172Q600 178 656 185Z",
	"M686 170Q786 184 844 196H856L896 146Q946 85 982 35Q886 22 777 -4Q757 38 734 82Q712 127 686 170Z",
];
// As in the picture at the top of the README (press/header.py), whose numbers these are.
const FEET = [
	[136, 24],
	[404, 14],
	[634, 14],
	[872, 34],
] as const;
const [KX, KY, KS] = [814, 34, 0.42];
const feet = FEET.map(([x, y]) => [KX + (x - 14) * KS, KY + (743 - y) * KS] as const);
const routes = feet.map(([x, y]) => `M116 103H62Q50 103 50 115V376Q50 388 62 388H${x - 12}Q${x} 388 ${x} 376V${y}`);
const end = $("#end");
const on = `transform="translate(${KX - 14 * KS} ${KY + 743 * KS}) scale(${KS} ${-KS})"`;
end.innerHTML = `<svg viewBox="0 0 1280 720" width="1920" height="1080"><g transform="translate(0 128)">
<g id="kuro"><path ${on} fill="#0a0a0c" d="${KURO}"/>${STROKES.map((d) => `<path class="lit" ${on} fill="#fff4ef" d="${d}"/>`).join("")}</g>
${routes.map((d) => `<path class="wire" d="${d}" fill="none" stroke="#0a0a0c" stroke-width="13"/>`).join("")}
${routes.map((d) => `<path class="go" d="${d}" fill="none" stroke="#ff3a1d" stroke-width="5"/><path class="back" d="${d}" fill="none" stroke="#fff4ef" stroke-width="5"/>`).join("")}
<g font-family="Dela Gothic One" font-size="130" fill="#0a0a0c">${[...brand.name].map((letter) => `<text class="letter">${letter}</text>`).join("")}</g>
<text class="letter k" font-family="Dela Gothic One" font-size="130" fill="#fff4ef">${brand.name[0]}</text>
<g font-family="Saira" font-weight="600" fill="#0a0a0c"><g class="rise"><text x="104" y="216" font-size="44" font-weight="700">Nobody thinks in threads.</text><text x="104" y="258" font-size="30">An infinite grid for your agents.</text></g>
<g class="rise" id="plug"><path id="tag" d="M104 284H392V334H104Z"/><image href="../assets/pi/pi-logo-on-dark.svg" x="115" y="295" width="28" height="28"/><text x="153" y="317" font-size="25" fill="#fff" id="tagged">A plugin for Pi Roam</text></g>
<text class="rise" x="104" y="452" font-size="30">${brand.url.replace(/^https:\/\/|\/$/g, "")}</text><text class="rise" x="1180" y="452" font-size="30" text-anchor="end">Open source, MIT license</text></g>
</g></svg>`;
const letters = [...end.querySelectorAll<SVGTextElement>("g .letter")];
{
	let x = 98;
	for (const letter of letters.slice(0, brand.name.length)) {
		letter.setAttribute("x", `${x}`);
		letter.setAttribute("y", "152");
		x += letter.getComputedTextLength() - 3.9;
	}
	const tagged = $<SVGTextElement>("#tagged", end);
	$("#tag", end).setAttribute("d", `M104 284H${153 + tagged.getComputedTextLength() + 17}V334H104Z`);
	const k = $<SVGTextElement>(".k", end);
	k.setAttribute("x", "98");
	k.setAttribute("y", "152");
}
const wires = [...end.querySelectorAll<SVGPathElement>(".wire")];
const goes = [...end.querySelectorAll<SVGPathElement>(".go")];
const backs = [...end.querySelectorAll<SVGPathElement>(".back")];
const lit = [...end.querySelectorAll<SVGPathElement>(".lit")];
const rises = [...end.querySelectorAll<SVGElement>(".rise")];
const longs = wires.map((wire) => wire.getTotalLength());
overlays.push((t) => {
	end.style.display = t >= BEATS.end ? "block" : "none";
	if (t < BEATS.end) return;
	const since = t - BEATS.end;
	const shake = Math.exp(-since * 7) * Math.sin(since * 58);
	const kuro = $<SVGGElement>("#kuro", end);
	kuro.style.transformOrigin = "1017px 190px";
	kuro.style.transform = `translateY(${shake * 9}px) scale(${1 + 0.3 * (1 - out(part(since, 0, 0.22)))})`;
	for (const [n, letter] of letters.entries()) {
		const m = n === letters.length - 1 ? 0 : n;
		const k = out(part(t, BEATS.end + 0.2 + m * 0.035, BEATS.end + 0.75 + m * 0.035));
		letter.style.transform = `translateY(${(1 - k) * 60}px)`;
		letter.style.opacity = `${k}`;
	}
	const [a, b] = BEATS.wire as [number, number];
	const most = Math.max(...longs);
	for (const [n, wire] of wires.entries()) {
		const long = longs[n]!;
		const drawn = Math.min(long, most * inOut(part(t, a, a + 0.9)));
		wire.style.strokeDasharray = `${long} ${long}`;
		wire.style.strokeDashoffset = `${long - drawn}`;
		// The goal goes out and reaches each stroke on its beat; the answers come home together.
		const arrives = BEATS.strokes[n]!;
		const start = b - 0.9;
		const at = mix(0, long, part(t, start, arrives));
		const run = (path: SVGPathElement, head: number, shown: boolean, tail: number) => {
			path.style.opacity = shown ? "1" : "0";
			path.style.strokeDasharray = `${tail} 9999`;
			path.style.strokeDashoffset = `${-(head - tail)}`;
		};
		run(goes[n]!, at, t > start && t < arrives + 0.05, 44);
		const leaves = BEATS.end + 2.75;
		run(backs[n]!, mix(long + 44, 0, part(t, leaves, BEATS.home)), t > leaves && t < BEATS.home, 44);
		const flash = t >= arrives && t < leaves ? (t < arrives + 0.06 || t >= arrives + 0.12 ? 1 : 0) : 0;
		lit[n]!.style.opacity = `${flash}`;
	}
	const home = t >= BEATS.home && t < BEATS.home + 0.9 ? (t < BEATS.home + 0.06 || t >= BEATS.home + 0.12 ? 1 : 0) : 0;
	letters.at(-1)!.style.opacity = `${home}`;
	for (const [n, rise] of rises.entries()) {
		const k = out(part(t, BEATS.end + [1, 1.5, 3.5, 3.75][n]!, BEATS.end + [1, 1.5, 3.5, 3.75][n]! + 0.6));
		rise.style.opacity = `${k}`;
		rise.style.transform = `translateY(${(1 - k) * 18}px)`;
	}
});

// ---- One moment of it

const KNOCKS: readonly (readonly [number, number])[] = [
	...LANDS.map((at) => [at, 0.35] as const),
	...BEATS.merges.map((at) => [at, 1] as const),
	[BEATS.issue, 0.5],
	...BEATS.late_merges.map((at) => [at, 0.55] as const),
	...(LAUNCH
		? ([[60, 0.8], ...BEATS.gates.map((at) => [at, 0.7] as const), [BEATS.live, 1.6]] as const)
		: BEATS.deletes.map((at) => [at, 0.3] as const)),
];
const CUTS = [...(LAUNCH ? [BEATS.opening.live] : []), REWOUND[0], REWOUND[1], BEATS.cuts[0]!, 56];
function seek(clock: number): Promise<unknown> {
	waits.length = 0;
	/** The film's second, and the aside's; the story's stands still while that is told. */
	const film = clock - BEATS.lead;
	const s = film - ASIDE.at;
	const real = film < ASIDE.at ? film : Math.max(ASIDE.at, film - ASIDE.long);
	const chatting = s >= 0 && s < ASIDE.snap;
	opened = s >= ASIDE.snap && s < ASIDE.long + 3 ? s - ASIDE.snap : -1;
	const t = real < REWOUND[1] ? (LAUNCH ? 60.95 : 61.95) : real;
	const world_ = !(
		chatting ||
		real < REWOUND[0] ||
		real >= BEATS.end ||
		(real >= BEATS.cuts[0]! && real < 56) ||
		(real >= BEATS.stop && real < BEATS.back[0]!)
	);
	$("#stage").style.display = $("#under").style.display = $("#over").style.display = world_ ? "block" : "none";
	if (world_) {
		const view = cameraAt(film);
		horizon = 540 + view.dy;
		$("#stage").style.perspectiveOrigin = `50% ${horizon}px`;
		world.style.top = `${horizon}px`;
		const knock = KNOCKS.reduce(
			(sum, [at, much]) =>
				sum + (real > at && real < at + 1 ? much * Math.exp(-(real - at) * 9) * Math.sin((real - at) * 64) : 0),
			opened >= 0 ? 1.4 * Math.exp(-opened * 8) * Math.sin(opened * 60) : 0,
		);
		matrix = new DOMMatrix()
			.translate(knock * 4, knock * 9, DEPTH * (1 - 1 / view.s))
			.rotateAxisAngle(1, 0, 0, view.rx)
			.rotateAxisAngle(0, 1, 0, view.ry)
			.rotateAxisAngle(0, 0, 1, view.rz)
			.translate(-view.x, -view.y);
		world.style.transform = matrix.toString();
		for (const run of runs) run(t);
		// What isn't in the picture isn't drawn: it is a long way from March to September.
		for (const { el, x, y, w, h } of items) {
			const mid = seen(x + w / 2, y + h / 2);
			const wide = (Math.hypot(w, h) / 2 + 60) * Math.max(mid.k, 0.05) * 1.7;
			const outside =
				mid.k <= 0
					? Math.abs(view.rz) < 40
					: mid.x < -wide || mid.x > 1_920 + wide || mid.y < -wide || mid.y > 1_080 + wide;
			const away = !upright.has(el) && (outside || (mid.k > 0 && mid.k < 0.03));
			el.style.visibility = hidden.has(el) || away ? "hidden" : "visible";
			if (upright.has(el)) continue;
			if (Math.abs(view.rz) > 40)
				el.style.filter = mid.k < 0.32 ? `brightness(${0.25 + 0.75 * clamp((mid.k - 0.03) / 0.29)})` : "";
			else if (el.style.filter !== "") el.style.filter = "";
		}
		under.clear();
		// Winding back it lies where the film ended.
		drawGround(real < REWOUND[1] ? cameraAt(later(t)) : view);
		drawLines(t);
		drawLights(t, real);
		drawHops(t);
		ending.shine(t);
	}
	for (const run of overlays) run(real);
	for (const run of asides) run(s);
	drawHud(real, t, chatting);
	const shot = SHOTS.find((_, n) => real >= BEATS.cuts[n]! && real < (BEATS.cuts[n + 1] ?? 56));
	reel.classList.toggle("wide", shot !== undefined && shot.full !== true && shot.near[1] < 1);
	reel.classList.toggle("full", shot?.full === true);
	const scrim = STORY.titles.reduce((most, { a, b, where, clear, aside }) => {
		if (where !== undefined) return most;
		const at = aside === true ? s : real;
		return Math.max(most, part(at, a - 0.15, a + 0.25) * (1 - part(at, b - 0.1, b + 0.25)) * (clear ? 0.55 : 1));
	}, 0);
	$("#scrim").style.opacity = `${chatting || real >= BEATS.end || real < REWOUND[1] ? 0 : Math.max(scrim, 0.35)}`;
	const flash = Math.max(
		...CUTS.map((at) =>
			real >= at && real < at + 0.4 ? (at === 48 || at === 0 ? 0.85 : 0.4) * (1 - out(part(real, at, at + 0.4))) : 0,
		),
	);
	$("#flash").style.opacity = `${flash}`;
	return Promise.all(waits);
}
await Promise.all(
	[...document.images].filter((image) => image.src !== "").map((image) => image.decode().catch(() => {})),
);
await seek(0);
export const LENGTH = BEATS.length;
Object.assign(window, { seek, ready: true });
// Opened by itself it plays.
if (!location.search.includes("still")) {
	const began = performance.now();
	const play = () => {
		void seek(((performance.now() - began) / 1_000) % LENGTH);
		requestAnimationFrame(play);
	};
	play();
}
