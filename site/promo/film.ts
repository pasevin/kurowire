// The promo as a function of time: `seek(t)` puts every card, wire, word and the camera where they are at
// second `t`. One shot over one grid: a chat, the crew it becomes, a cell, sectors, a note, and then all of it from above.
// `render.ts` takes its pictures; `score.py` writes its music to the same beats (120 a minute: one each half second).
import { rounded } from "../../routing.ts";

/** The app itself, filmed (studio/): eight seconds in the middle. What is drawn here stands still meanwhile. */
const REEL = { from: 40, long: 8 };
export const LENGTH = 60 + REEL.long;
const NS = "http://www.w3.org/2000/svg";
const world = document.getElementById("world")!;
const titles = document.getElementById("titles")!;

// ---- Time

const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
/** How far `t` is from `a` to `b`: 0 to 1. */
const part = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const out = (k: number) => 1 - (1 - k) ** 4;
const inOut = (k: number) => (k < 0.5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2);
const soft = (k: number) => k * k * (3 - 2 * k);
/** Over its mark and back: something that lands. */
const spring = (k: number) =>
	k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2 ** (-9 * k) * Math.sin((k * 9 - 0.75) * ((2 * Math.PI) / 3)) * 1;
/** The same "random" number for the same `n`. */
const dice = (n: number) => {
	const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return x - Math.floor(x);
};

type Run = (t: number) => void;
const runs: Run[] = [];
const each = (run: Run) => runs.push(run);
/** Those that go by the film's own clock, the reel counted. */
const shots: Run[] = [];

// ---- What stands on the grid

const ROBOT =
	'<svg viewBox="0 -960 960 960" fill="currentColor"><path d="M192-144v-192q0-29.7 21.16-50.85Q234.32-408 264.04-408h432.24Q726-408 747-386.85T768-336v192H192Zm179.75-312Q297-456 244.5-508.71T192-636.21q0-74.79 52.68-127.29Q297.37-816 372.11-816h216.14q74.75 0 127.25 52.71t52.5 127.5q0 74.79-52.68 127.29Q662.63-456 587.89-456H371.75ZM264-216h432v-120H264v120Zm108-312h216q45 0 76.5-31.5T696-636q0-45-31.5-76.5T588-744H372q-45 0-76.5 31.5T264-636q0 45 31.5 76.5T372-528Zm-.21-72q15.21 0 25.71-10.29t10.5-25.5q0-15.21-10.29-25.71t-25.5-10.5q-15.21 0-25.71 10.29t-10.5 25.5q0 15.21 10.29 25.71t25.5 10.5Zm216 0q15.21 0 25.71-10.29t10.5-25.5q0-15.21-10.29-25.71t-25.5-10.5q-15.21 0-25.71 10.29t-10.5 25.5q0 15.21 10.29 25.71t25.5 10.5Z"/></svg>';
const HIVE =
	'<svg viewBox="0 -960 960 960" fill="currentColor"><path d="m390-96-68-116H183L93-364l68-116-69-116 90-152h139l69-116h180l69 116h139l90 152-69 116 68 116-90 152H638L570-96H390Zm249-420h98l47-80-47-80h-98l-48 80 48 80ZM431-400h98l47-80-47-80h-98l-47 80 47 80Zm0-232h98l47-80-47-80h-98l-47 80 47 80ZM223-516h98l48-80-48-80h-98l-47 80 47 80Zm0 232h99l47-80-47-80h-98l-48 80 47 80Zm208 116h98l47-80-47-80h-98l-47 80 47 80Zm208-116h98l47-80-47-80h-98l-48 80 48 80Z"/></svg>';

function put(html: string, x: number, y: number, w: number, h: number, className = ""): HTMLElement {
	const element = document.createElement("div");
	element.className = className;
	element.style.width = `${w}px`;
	element.style.height = `${h}px`;
	element.innerHTML = html;
	element.dataset.at = `${x} ${y}`;
	world.append(element);
	place(element, {});
	return element;
}
type Pose = { x?: number; y?: number; z?: number; s?: number; o?: number; rx?: number; ry?: number };
function place(element: HTMLElement, { x = 0, y = 0, z = 0, s = 1, o = 1, rx = 0, ry = 0 }: Pose): void {
	const [left, top] = element.dataset.at!.split(" ").map(Number) as [number, number];
	const [w, h] = [Number.parseFloat(element.style.width), Number.parseFloat(element.style.height)];
	element.style.transform = `translate3d(${left + x + (w * (1 - s)) / 2}px, ${top + y + (h * (1 - s)) / 2}px, ${z}px) rotateX(${rx}deg) rotateY(${ry}deg) scale(${s})`;
	element.style.opacity = `${o}`;
	element.style.visibility = o <= 0.001 ? "hidden" : "visible";
}

const pill = (is: "idle" | "run" | "done") =>
	({ idle: "<i></i>Ready", run: "<i></i>Running", done: "<i></i>Done" })[is];
/** Shows `html` in `element` only when it changes: a frame costs little then. */
const kept = new WeakMap<Element, string>();
const show = (element: Element, html: string) => {
	if (kept.get(element) === html) return;
	kept.set(element, html);
	element.innerHTML = html;
};
const setPill = (card: HTMLElement, is: "idle" | "run" | "done", t: number) => {
	const element = card.querySelector<HTMLElement>(".pill")!;
	element.dataset.is = is;
	show(element, pill(is));
	const ring = element.querySelector<HTMLElement>("i")!;
	ring.style.transform = is === "run" ? `rotate(${t * 420}deg)` : "";
};

const card = (name: string, role: string, x: number, y: number, w = 380, h = 400, className = "") =>
	put(
		`<header><span class="tile">${ROBOT}</span><div><b>${name}</b><span class="tag">${role}</span></div><span class="pill"></span></header><div class="body"></div><div class="field"></div>`,
		...([x, y, w, h] as const),
		`card ${className}`,
	);
const inside = (element: HTMLElement, selector: string) => element.querySelector<HTMLElement>(selector)!;
/** `text` as far as it was typed `from`, at `speed` letters a second. */
const typed = (text: string, t: number, from: number, speed: number) =>
	text.slice(0, Math.max(0, Math.floor((t - from) * speed)));
const caret = (t: number, on = true) =>
	on && t % 1 < 0.56 ? '<span class="caret"></span>' : '<span class="caret" style="opacity:0"></span>';

// ---- Wires

type Wire = {
	readonly set: (state: { drawn?: number; live?: number; colour?: string }, t: number) => void;
	readonly path: SVGPathElement;
};
const sheet = document.createElementNS(NS, "svg");
sheet.setAttribute("width", "10");
sheet.setAttribute("height", "10");
world.append(sheet);
sheet.style.transform = "translateZ(-2px)";
function wire(points: readonly (readonly [number, number])[], width = 4): Wire {
	const d = rounded(points.map(([x, y]) => ({ x, y })));
	const line = (stroke: string, thick: number) => {
		const path = document.createElementNS(NS, "path");
		path.setAttribute("d", d);
		path.setAttribute("fill", "none");
		path.setAttribute("stroke", stroke);
		path.setAttribute("stroke-width", `${thick}`);
		path.setAttribute("stroke-linecap", "round");
		sheet.append(path);
		return path;
	};
	const glow = line("#35dcff", width * 5.5);
	const base = line("#2f5570", width);
	const flow = line("#35dcff", width * 1.15);
	const length = base.getTotalLength();
	return {
		path: base,
		set({ drawn = 1, live = 0, colour = "#35dcff" }, t) {
			for (const path of [base, glow]) {
				path.style.strokeDasharray = `${length}`;
				path.style.strokeDashoffset = `${length * (1 - drawn)}`;
			}
			base.style.opacity = drawn > 0 ? "1" : "0";
			glow.style.opacity = `${live * drawn * (0.2 + 0.12 * Math.cos(t * Math.PI * 2))}`;
			glow.style.stroke = colour;
			flow.style.stroke = colour;
			flow.style.opacity = `${live}`;
			flow.style.strokeDasharray = `${width * 4.5} ${width * 5}`;
			flow.style.strokeDashoffset = `${-t * 62}`;
		},
	};
}
/** A light that runs along `path` from `a` to `b`: drawn over everything, where it is on the screen (`fx`). */
type Comet = {
	readonly path: SVGPathElement;
	readonly a: number;
	readonly b: number;
	readonly back?: boolean;
	readonly colour: string;
	readonly size: number;
};
const comets: Comet[] = [];
const comet = (of: Wire, a: number, b: number, more: Partial<Comet> = {}) =>
	comets.push({ path: of.path, a, b, colour: "#8df0ff", size: 1, ...more });

// ---- The camera

type View = {
	readonly t: number;
	readonly x: number;
	readonly y: number;
	readonly s: number;
	readonly rx?: number;
	readonly rz?: number;
	readonly ry?: number;
	readonly ease?: (k: number) => number;
};
/** Where it is at each of these moments; between two it goes by the later one's `ease`. */
const VIEWS: readonly View[] = [
	{ t: 0, x: 60, y: 226, s: 1.68 },
	{ t: 5.4, x: 62, y: 230, s: 1.92, ease: (k) => k },
	{ t: 6, x: 100, y: 230, s: 2.3, ease: (k) => k ** 3 },
	{ t: 7.2, x: 210, y: 262, s: 1.9, rx: 14, rz: -4, ry: 9, ease: out },
	{ t: 9.3, x: 214, y: 262, s: 2.02, rx: 11, rz: -2, ry: 5, ease: (k) => k },
	{ t: 10.6, x: 790, y: 300, s: 0.98, rx: 46, rz: -18, ease: inOut },
	{ t: 12.7, x: 800, y: 290, s: 1.06, rx: 41, rz: -9, ease: (k) => k },
	{ t: 13.9, x: 780, y: 250, s: 1.12, rx: 34, rz: 10, ease: inOut },
	{ t: 17, x: 830, y: 240, s: 1.22, rx: 27, rz: 3, ease: (k) => k },
	{ t: 18.5, x: 2_620, y: 196, s: 1.76, rx: 17, rz: -5, ry: 9, ease: inOut },
	{ t: 23.8, x: 2_640, y: 206, s: 1.92, rx: 11, rz: 2, ry: -7, ease: (k) => k },
	{ t: 25.4, x: 4_720, y: 90, s: 0.84, rx: 57, rz: -31, ease: inOut },
	{ t: 29, x: 4_730, y: 70, s: 0.9, rx: 54, rz: -23, ease: (k) => k },
	{ t: 30.2, x: 4_690, y: 160, s: 0.98, rx: 50, rz: -17, ease: inOut },
	{ t: 33, x: 4_680, y: 250, s: 1.2, rx: 40, rz: -9, ease: soft },
	{ t: 34.4, x: 6_700, y: 100, s: 1.28, rx: 12, rz: 3, ry: -8, ease: inOut },
	{ t: 39.6, x: 6_720, y: 110, s: 1.42, rx: 8, rz: -1, ry: 6, ease: (k) => k },
	{ t: 47, x: 3_600, y: 700, s: 0.092, rx: 38, rz: -13, ease: soft },
	{ t: 50.6, x: 3_600, y: 700, s: 0.078, rx: 33, rz: -5, ease: (k) => k },
	{ t: 52, x: 3_600, y: 300, s: 0.7, rx: 0, rz: 10, ease: (k) => k ** 4 },
];
const DEPTH = 1_700;
type Camera = { x: number; y: number; s: number; rx: number; ry: number; rz: number };
function cameraAt(t: number): Camera {
	const next = VIEWS.findIndex((view) => view.t > t);
	const [from, to] = next < 0 ? [VIEWS.at(-1)!, VIEWS.at(-1)!] : [VIEWS[Math.max(0, next - 1)]!, VIEWS[next]!];
	const k = from === to ? 1 : (to.ease ?? soft)(part(t, from.t, to.t));
	// How near it is goes evenly to the eye.
	return {
		x: mix(from.x, to.x, k),
		y: mix(from.y, to.y, k),
		s: from.s * (to.s / from.s) ** k,
		rx: mix(from.rx ?? 0, to.rx ?? 0, k),
		ry: mix(from.ry ?? 0, to.ry ?? 0, k),
		rz: mix(from.rz ?? 0, to.rz ?? 0, k),
	};
}
let matrix = new DOMMatrix();
/** Where a point of the grid is on the screen, and how large something there is. */
function seen(x: number, y: number, z = 0): { x: number; y: number; k: number } {
	const at = matrix.transformPoint(new DOMPoint(x, y, z));
	const k = DEPTH / Math.max(60, DEPTH - at.z);
	return { x: 960 + at.x * k, y: 540 + at.y * k, k };
}

// ---- 1. A chat becomes a crew

const floor = put("", -14_000, -9_000, 36_000, 18_600, "floor");
each((t) => {
	const { s } = cameraAt(t);
	place(floor, { z: -40, o: part(t, 5.9, 7) * clamp((s - 0.09) / 0.3, 0.0, 1) });
});

const chat = card("Chat", "Assistant", 0, 0, 380, 430, "plain");
const nova = card("Nova", "Operator", 0, 0, 380, 430, "lead");
const ASK = "Ship passwordless login.";
each((t) => {
	const turned = part(t, 6, 6.16);
	place(chat, { o: part(t, 0.15, 0.9) * (1 - turned) });
	setPill(chat, t > 2.6 ? "run" : "idle", t);
	show(
		inside(chat, ".body"),
		`${t > 2.1 ? '<div class="me">Can you help me launch this?</div>' : ""}${t > 2.7 ? `<div class="dots">${[0, 1, 2].map((n) => `<i style="opacity:${(0.25 + 0.75 * Math.max(0, Math.sin(t * 7 - n * 0.9))).toFixed(2)}"></i>`).join("")}</div>` : ""}`,
	);
	const words = t < 2.1 ? typed("Can you help me launch this?", t, 0.7, 24) : "";
	show(
		inside(chat, ".field"),
		words === "" ? `${t < 2.1 ? caret(t) : ""}<span class="ghost">Message…</span>` : `${words}${caret(0)}`,
	);

	const land = part(t, 6, 6.9);
	place(nova, { o: turned, s: mix(1.09, 1, spring(land)), z: 26 * (1 - land) });
	const sent = 8.8;
	setPill(nova, t < sent ? "idle" : "run", t);
	nova.classList.toggle("live", t > 6 && t < 7.2 ? true : t > sent);
	show(
		inside(nova, ".body"),
		t < sent
			? ""
			: `<div class="me">${ASK} Keep passwords working.</div>${t > 9.3 ? `<p class="says">${t < 13.1 ? typed("This needs a builder, a designer, a reviewer and a tester.", t, 9.3, 44) : typed("Kaito has the endpoint, Mika has the screen. I’ll put it together.", t, 13.1, 46)}</p>` : ""}`,
	);
	const asks = t > 6.8 && t < sent ? typed(ASK, t, 7, 19) : "";
	show(
		inside(nova, ".field"),
		asks === ""
			? `${t > 6.4 && t < sent ? caret(t) : ""}<span class="ghost">Say what you want</span>`
			: `${asks}${caret(0)}<span class="send" style="scale:${1 + 0.35 * (part(t, 8.6, 8.72) - part(t, 8.72, 8.9))}"></span>`,
	);
});

const CREW = [
	{
		name: "Kaito",
		role: "Builder",
		x: 640,
		y: -270,
		at: 10.5,
		starts: 13.4,
		ends: 40,
		says: ["npm test -- links", "Writing the endpoint"],
		title: "Magic-link endpoint",
	},
	{
		name: "Mika",
		role: "Designer",
		x: 640,
		y: 270,
		at: 11,
		starts: 13.5,
		ends: 40,
		says: ["open screens/sign-in", "Sent, expired, already used"],
		title: "Sign-in screen",
	},
	{
		name: "Iris",
		role: "Reviewer",
		x: 1_250,
		y: -270,
		at: 11.5,
		starts: 15,
		ends: 40,
		says: ["git diff --stat", "One finding: bind the link to the browser"],
		title: "Review it",
	},
	{
		name: "Dex",
		role: "Tester",
		x: 1_250,
		y: 270,
		at: 12,
		starts: 15.3,
		ends: 40,
		says: ["npm test -- replay", "Trying to break it"],
		title: "Break it",
	},
] as const;
const wires = {
	kaito: wire([
		[380, 160],
		[510, 160],
		[510, -70],
		[640, -70],
	]),
	mika: wire([
		[380, 270],
		[510, 270],
		[510, 470],
		[640, 470],
	]),
	iris: wire([
		[1_020, -70],
		[1_250, -70],
	]),
	dex: wire([
		[1_020, 470],
		[1_250, 470],
	]),
	cell: wire([
		[1_630, -70],
		[2_060, -70],
		[2_060, 150],
		[2_500, 150],
	]),
	sectors: wire([
		[3_000, 150],
		[3_600, 150],
		[3_600, 320],
		[4_360, 320],
	]),
	note: wire([
		[5_260, 320],
		[5_900, 320],
		[5_900, 60],
		[6_480, 60],
	]),
};
each((t) => {
	wires.kaito.set({ drawn: out(part(t, 10.12, 10.7)), live: part(t, 12.6, 13) }, t);
	wires.mika.set({ drawn: out(part(t, 10.5, 11.1)), live: part(t, 12.7, 13.1) }, t);
	wires.iris.set({ drawn: out(part(t, 11.1, 11.6)), live: part(t, 14.6, 14.9) }, t);
	wires.dex.set({ drawn: out(part(t, 11.6, 12.1)), live: part(t, 14.9, 15.2) }, t);
	wires.cell.set({ drawn: out(part(t, 12.2, 13.4)), live: part(t, 17, 17.4) }, t);
	wires.sectors.set({ drawn: part(t, 20, 21), live: part(t, 23.8, 24.3) }, t);
	wires.note.set({ drawn: part(t, 30, 31), live: part(t, 32.8, 33.2) }, t);
});
comet(wires.kaito, 10.1, 10.75);
comet(wires.mika, 10.5, 11.15);
comet(wires.iris, 11.05, 11.6);
comet(wires.dex, 11.55, 12.1);
comet(wires.cell, 12.2, 13.5);
comet(wires.kaito, 12.55, 13.4, { size: 1.5 });
comet(wires.mika, 12.6, 13.5, { size: 1.5 });
comet(wires.iris, 14.5, 15, { size: 1.4 });
comet(wires.dex, 14.8, 15.3, { size: 1.4 });
comet(wires.cell, 16.9, 18.2, { size: 1.9 });
comet(wires.sectors, 23.7, 25.1, { size: 1.9 });
comet(wires.note, 32.7, 34.1, { size: 1.9 });
for (const one of CREW) {
	const element = card(one.name, one.role, one.x, one.y);
	each((t) => {
		const k = part(t, one.at, one.at + 0.75);
		place(element, { o: part(t, one.at, one.at + 0.12), s: mix(0.72, 1, spring(k)), z: 90 * (1 - out(k)) });
		const works = t > one.starts;
		setPill(element, works ? "run" : "idle", t);
		element.classList.toggle("live", works || (t > one.at && t < one.at + 0.5));
		show(
			inside(element, ".body"),
			works
				? `<div class="me">${one.title}</div><div class="cmd"><em>›</em> ${typed(one.says[0], t, one.starts + 0.3, 40)}</div>${t > one.starts + 1 ? `<p class="says">${typed(one.says[1], t, one.starts + 1, 34)}</p>` : ""}`
				: "",
		);
		show(inside(element, ".field"), '<span class="ghost">Message…</span>');
	});
}

for (const [text, x, y, at] of [
	["Magic-link endpoint", 510, 45, 13],
	["Sign-in screen", 510, 370, 13.2],
] as const) {
	const element = put(text, x, y, 10, 10, "label");
	element.style.width = "auto";
	element.style.height = "auto";
	each((t) => {
		const k = part(t, at, at + 0.5);
		element.style.transform = `translate3d(${x}px, ${y}px, 16px) translate(-50%, -50%) scale(${spring(k)})`;
		element.style.opacity = `${part(t, at, at + 0.1)}`;
		element.style.visibility = t > at ? "visible" : "hidden";
	});
}

// ---- 2. A cell

const TEAM = [
	["Dex", "Debugger", "Checkout is slow. Find out why."],
	["Kaito", "Builder", "Total the cart once"],
	["Iris", "Reviewer", "Check the sums agree"],
	["Quill", "Writer", "Note what we learned"],
] as const;
const cell = put(
	`<header><span class="tile">${HIVE}</span><div><b>Checkout</b><span>4 agents, one goal</span></div><span class="pill"></span></header><p class="goal">Make checkout fast again.</p><div class="thread" style="top:139px;height:198px"></div>${TEAM.map(([name, role]) => `<div class="member"><span class="tile">${ROBOT}</span><div><b>${name}</b><span class="tag">${role}</span><small></small></div><span class="pill"></span></div>`).join("")}`,
	...([2_500, -40, 500, 392] as const),
	"cell",
);
/** When the light leaves one of them for another: on the beat. */
const HOPS = [
	[19, 0, 1],
	[19.5, 1, 2],
	[20, 2, 0],
	[20.5, 0, 3],
	[21, 3, 1],
	[21.5, 1, 0],
] as const;
each((t) => {
	place(cell, { o: part(t, 12.6, 13.2), z: 14 });
	const pillOf = inside(cell, "header .pill");
	const done = t > 22;
	pillOf.dataset.is = done ? "done" : t > 18.2 ? "run" : "idle";
	show(pillOf, done ? "<i></i>Done" : t > 18.2 ? "<i></i>Working as one" : "<i></i>Ready");
	inside(pillOf, "i").style.transform = !done && t > 18.2 ? `rotate(${t * 420}deg)` : "";
	for (const [n, row] of [...cell.querySelectorAll<HTMLElement>(".member")].entries()) {
		const starts = n === 0 ? 18.4 : (HOPS.find(([, , to]) => to === n)?.[0] ?? 19) + 0.35;
		const ends = [22, 21.6, 20.3, 21.2][n]!;
		const is = t > ends ? "done" : t > starts ? "run" : "idle";
		const mine = inside(row, ".pill");
		mine.dataset.is = is;
		show(mine, "<i></i>");
		inside(mine, "i").style.transform = is === "run" ? `rotate(${t * 420}deg)` : "";
		show(inside(row, "small"), t > starts ? typed(TEAM[n]![2], t, starts, 60) : "No task yet");
		const touched = HOPS.reduce(
			(glow, [at, from, to]) =>
				Math.max(
					glow,
					from === n ? 1 - part(t, at, at + 0.4) : 0,
					to === n && t > at + 0.36 ? 1 - part(t, at + 0.36, at + 0.95) : 0,
				),
			0,
		);
		const live = t > 18.9 && t < 22.5 ? touched : 0;
		inside(row, ".tile").style.boxShadow = `0 0 ${34 * live}px ${4 * live}px rgb(177 140 255 / ${live})`;
		inside(row, ".tile").style.borderColor = live > 0.05 ? "#b18cff" : "";
	}
});
const memberAt = (n: number) => ({ x: 2_500 + 38.5, y: -40 + 111 + 33 + n * 66 });

// ---- 3. Sectors: copies of the project, over it

const LINES = [0.72, 0.5, 0.86, 0.4, 0.64, 0.78, 0.34, 0.6];
const main = put(
	`<div class="rows">${LINES.map((w) => `<i style="width:${w * 100}%"></i>`).join("")}${[0.66, 0.82, 0.5].map((w) => `<i class="new" style="width:${w * 100}%"></i>`).join("")}</div><h4>Your project<code>main</code></h4>`,
	...([4_360, 0, 900, 470] as const),
	"plane",
);
const COPIES = [
	{ name: "Search", branch: "search", hue: "#37f5a0", who: "Juno", at: 25.5, lands: 30.5 },
	{ name: "Reviews", branch: "reviews", hue: "#b18cff", who: "Orin", at: 26, lands: 31 },
	{ name: "Gift cards", branch: "gift-cards", hue: "#ffbf47", who: "Dex", at: 26.5, lands: 31.5 },
] as const;
const landed = (t: number) => COPIES.filter(({ lands }) => t > lands + 0.32).length;
each((t) => {
	const hits = COPIES.reduce((sum, { lands }) => sum + (t > lands + 0.3 ? 1 - part(t, lands + 0.3, lands + 1) : 0), 0);
	place(main, { o: part(t, 22.5, 23.4) });
	main.style.setProperty("--hue", landed(t) > 0 ? "#37f5a0" : "#4a6482");
	main.style.boxShadow = `0 0 ${60 + 160 * hits}px rgb(55 245 160 / ${0.16 + 0.5 * clamp(hits)})`;
	for (const [n, row] of [...main.querySelectorAll<HTMLElement>(".new")].entries())
		row.style.transform = `scaleX(${out(part(t, COPIES[n]!.lands + 0.3, COPIES[n]!.lands + 0.9))})`;
});
for (const [n, copy] of COPIES.entries()) {
	const element = put(
		`<div class="rows">${LINES.map((w) => `<i style="width:${w * 100}%"></i>`).join("")}<i class="new" style="width:${[66, 82, 50][n]}%"></i></div><h4><span>${copy.name}<em>${copy.who} is on it</em></span><code>${copy.branch}</code></h4><div class="bar"><i></i></div>`,
		...([4_360, 0, 900, 470] as const),
		"plane",
	);
	element.style.setProperty("--hue", copy.hue);
	each((t) => {
		const up = inOut(part(t, copy.at, copy.at + 1.1));
		const down = part(t, copy.lands, copy.lands + 0.32) ** 3;
		place(element, {
			o: part(t, copy.at, copy.at + 0.25) * (1 - part(t, copy.lands + 0.3, copy.lands + 0.42)),
			z: (n + 1) * 168 * up * (1 - down) + 1 + Math.sin(t * 1.6 + n) * 5 * up * (1 - down),
		});
		const work = part(t, copy.at + 1, 29.4 - n * 0.2);
		inside(element, ".new").style.transform = `scaleX(${out(work)})`;
		inside(element, ".bar i").style.width = `${soft(work) * 100}%`;
	});
}

// ---- 4. A note, and what else one might ask

const PLAN = [
	"Starts 4 March, mobile only",
	"Day before: new address form",
	"38 tickets name the postcode",
	"Next: test the old form",
];
const note = put(
	`<h3>Why conversion fell</h3>${PLAN.map(() => "<p><span></span></p>").join("")}`,
	6_480,
	-110,
	620,
	372,
	"note",
);
const HANDS = [
	["Haru", "#35dcff"],
	["Suki", "#37f5a0"],
	["Wren", "#b18cff"],
	["You", "#ff4fd2"],
] as const;
const hands = HANDS.map(([name, colour]) => {
	const element = put(name, 6_480, -150, 10, 10, "hand");
	element.style.width = "auto";
	element.style.height = "auto";
	element.style.setProperty("--c", colour);
	return element;
});
each((t) => {
	place(note, { o: part(t, 31, 32) });
	for (const [n, line] of [...note.querySelectorAll<HTMLElement>("p")].entries()) {
		const from = 34.5 + n * 1;
		const words = typed(PLAN[n]!, t, from, 34);
		line.style.opacity = t > from - 0.1 ? "1" : "0";
		show(line.firstElementChild!, words);
		const hand = hands[n]!;
		const at = 84 + words.length * 14.6;
		hand.style.transform = `translate3d(${6_480 + at}px, ${-110 + 118 + n * 58}px, 6px)`;
		const on = part(t, from - 0.2, from) * (1 - part(t, from + 1.6, from + 1.9));
		hand.style.opacity = `${on}`;
		hand.style.visibility = on > 0 ? "visible" : "hidden";
	}
});
const ASKS = [
	{ text: "Why did p95 double?", x: 6_170, y: -225, at: 34, z: 120 },
	{ text: "Migrate us to Postgres 17.", x: 6_830, y: -240, at: 35, z: 50 },
	{ text: "Port the SDK to Rust.", x: 6_850, y: 290, at: 36, z: 40 },
	{ text: "Audit our deps.", x: 6_150, y: 150, at: 37, z: 60 },
] as const;
for (const ask of ASKS) {
	const element = put(ask.text, ask.x, ask.y, 10, 60, "ask");
	element.style.width = "auto";
	each((t) => {
		const k = part(t, ask.at, ask.at + 0.6);
		element.style.transform = `translate3d(${ask.x}px, ${ask.y + 40 * (1 - out(k)) + Math.sin(t + ask.x) * 4}px, ${ask.z}px) scale(${mix(0.8, 1, spring(k))})`;
		element.style.opacity = `${part(t, ask.at, ask.at + 0.12) * (1 - part(t, 40.2, 41))}`;
		element.style.visibility = t > ask.at && t < 41.7 ? "visible" : "hidden";
	});
}

// ---- 5. All of it from above: far cards are drawn, not built

const SKY = { x: -14_400, y: -8_700, w: 36_000, h: 18_000, k: 0.13 };
const sky = document.createElement("canvas");
sky.width = SKY.w * SKY.k;
sky.height = SKY.h * SKY.k;
sky.style.transform = `translate3d(${SKY.x}px, ${SKY.y}px, -6px) scale(${1 / SKY.k})`;
world.append(sky);
const pen = sky.getContext("2d")!;
type Crowd = { readonly x: number; readonly y: number; readonly far: number; readonly n: number };
const crowds: Crowd[] = [];
const HEART = { x: 3_600, y: 300 };
for (let row = -5; row <= 5; row++)
	for (let column = -7; column <= 7; column++) {
		const n = (row + 5) * 15 + column + 7;
		const x = HEART.x + column * 2_330 + (row % 2) * 1_100 + (dice(n) - 0.5) * 520;
		const y = HEART.y + row * 1_610 + (dice(n + 99) - 0.5) * 380;
		// Room for what the film came by.
		if (y > -1_050 && y < 1_250 && x > -1_300 && x < 8_300) continue;
		crowds.push({ x, y, far: Math.hypot((x - HEART.x) * 0.62, y - HEART.y), n });
	}
const HUES = ["#b18cff", "#37f5a0", "#ffbf47", "#2ae8dc", "#58b7ff"];
function drawSky(t: number): void {
	const visible = t > 40.2 && t < 52.1;
	sky.style.visibility = visible ? "visible" : "hidden";
	if (!visible) return;
	pen.setTransform(1, 0, 0, 1, 0, 0);
	pen.clearRect(0, 0, sky.width, sky.height);
	pen.setTransform(SKY.k, 0, 0, SKY.k, -SKY.x * SKY.k, -SKY.y * SKY.k);
	const reach = mix(700, 17_500, part(t, 40.5, 46.8) ** 1.7);
	const gather = part(t, 49.6, 51.4);
	const box = (x: number, y: number, w: number, h: number, hue: string, fill: number, line: number) => {
		pen.globalAlpha = fill;
		pen.fillStyle = hue;
		pen.beginPath();
		pen.roundRect(x, y, w, h, 40);
		pen.fill();
		pen.globalAlpha = line;
		pen.strokeStyle = hue;
		pen.lineWidth = 15;
		pen.stroke();
	};
	// The ways between them.
	for (const crowd of crowds) {
		const on = part(reach, crowd.far - 700, crowd.far + 500);
		if (on <= 0) continue;
		const near = crowds
			.filter((other) => other !== crowd && other.far < crowd.far)
			.sort((a, b) => Math.hypot(a.x - crowd.x, a.y - crowd.y) - Math.hypot(b.x - crowd.x, b.y - crowd.y))[0];
		const to = near ?? HEART;
		const middle = (crowd.x + to.x) / 2;
		pen.globalAlpha = 0.62 * on;
		pen.strokeStyle = "#35dcff";
		pen.lineWidth = 15;
		pen.beginPath();
		pen.moveTo(crowd.x, crowd.y);
		pen.lineTo(middle, crowd.y);
		pen.lineTo(middle, to.y);
		pen.lineTo(to.x, to.y);
		pen.stroke();
		// Work goes over each; at the end all of it comes in.
		const legs = [Math.abs(middle - crowd.x), Math.abs(to.y - crowd.y), Math.abs(to.x - middle)];
		const long = legs[0]! + legs[1]! + legs[2]!;
		const go = gather > 0 ? gather * 1.4 + dice(crowd.n) * 0.2 : (t * 0.55 + dice(crowd.n + 7)) % 1;
		if (go < 1) {
			const left = go * long;
			let [px, py] = [crowd.x, crowd.y];
			if (left < legs[0]!) px += Math.sign(middle - crowd.x) * left;
			else if (left < legs[0]! + legs[1]!)
				[px, py] = [middle, crowd.y + Math.sign(to.y - crowd.y) * (left - legs[0]!)];
			else [px, py] = [middle + Math.sign(to.x - middle) * (left - legs[0]! - legs[1]!), to.y];
			const [size, hue] = gather > 0 ? [330, "120 255 205"] : [230, "150 240 255"];
			const light = pen.createRadialGradient(px, py, 0, px, py, size);
			light.addColorStop(0, `rgb(255 255 255 / ${on})`);
			light.addColorStop(0.16, `rgb(${hue} / ${0.9 * on})`);
			light.addColorStop(1, `rgb(${hue} / 0)`);
			pen.globalAlpha = 1;
			pen.fillStyle = light;
			pen.fillRect(px - size, py - size, size * 2, size * 2);
		}
	}
	for (const crowd of crowds) {
		const on = part(reach, crowd.far - 300, crowd.far + 500);
		if (on <= 0) continue;
		const lands = spring(on);
		const scale = 0.6 + 0.4 * lands;
		pen.save();
		pen.translate(crowd.x, crowd.y);
		pen.scale(scale, scale);
		const beat = 0.62 + 0.38 * Math.sin(t * 3 + crowd.n);
		pen.globalAlpha = 1;
		pen.fillStyle = "#04060a";
		pen.fillRect(-740, -480, 1_480, 960);
		box(-190, -210, 380, 420, "#ff4fd2", 0.42 * on, on);
		const hue = HUES[crowd.n % HUES.length]!;
		const spots = [
			[-690, -430],
			[330, -430],
			[-690, 80],
			[330, 80],
		];
		for (const [n, [x, y]] of spots.entries()) {
			const isCell = (crowd.n + n) % 3 === 0;
			box(
				x!,
				y!,
				360,
				350,
				isCell ? hue : "#35dcff",
				(isCell ? 0.36 : 0.13 + 0.2 * beat) * on,
				(isCell ? 1 : 0.45 + 0.55 * beat) * on,
			);
			pen.globalAlpha = 0.5 * on;
			pen.fillStyle = "#cfe6f7";
			for (let line = 0; line < 3; line++)
				pen.fillRect(x! + 50, y! + 80 + line * 75, 130 + dice(crowd.n * 9 + n * 3 + line) * 130, 24);
		}
		pen.restore();
	}
	pen.globalAlpha = 1;
}

// ---- What is drawn over it: lights, and dust that shows how deep it is

const fx = (document.getElementById("fx") as HTMLCanvasElement).getContext("2d")!;
const DUST = Array.from({ length: 420 }, (_, n) => ({
	x: -1_400 + dice(n) * 10_400,
	y: -1_500 + dice(n + 1_000) * 3_200,
	z: -260 + dice(n + 2_000) * 1_150,
	r: 0.7 + dice(n + 3_000) * 1.9,
	hue: ["#35dcff", "#8fb9d8", "#ff4fd2", "#b18cff"][Math.floor(dice(n + 4_000) * 4)]!,
}));
function glow(x: number, y: number, radius: number, colour: string, alpha: number): void {
	if (alpha <= 0.003 || x < -radius || x > 1_920 + radius || y < -radius || y > 1_080 + radius) return;
	const light = fx.createRadialGradient(x, y, 0, x, y, radius);
	light.addColorStop(0, colour);
	light.addColorStop(1, "transparent");
	fx.globalAlpha = alpha;
	fx.fillStyle = light;
	fx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
function drawLights(t: number): void {
	fx.setTransform(1, 0, 0, 1, 0, 0);
	fx.clearRect(0, 0, 1_920, 1_080);
	fx.globalCompositeOperation = "lighter";
	const { s } = cameraAt(t);
	const dust = part(t, 5.9, 7) * clamp((s - 0.2) / 0.5) * (1 - part(t, 40.5, 43));
	if (dust > 0)
		for (const one of DUST) {
			const at = seen(
				one.x + Math.sin(t * 0.3 + one.r * 9) * 30,
				one.y + Math.cos(t * 0.26 + one.r * 7) * 26,
				one.z,
			);
			if (at.k > 7 || at.k < 0) continue;
			// Near the lens it is large and faint.
			const size = one.r * at.k * (1 + Math.max(0, at.k - 1.6) * 1.7);
			glow(at.x, at.y, Math.max(1.6, size * 2.6), one.hue, dust * clamp(0.72 / (0.6 + size * 0.09)) * 0.75);
		}
	for (const one of comets) {
		if (t < one.a || t > one.b + 0.35) continue;
		const length = one.path.getTotalLength();
		const go = soft(part(t, one.a, one.b));
		for (let tail = 0; tail < 110; tail++) {
			const at = go - tail * (3.8 / length) * one.size;
			if (at < 0 || (go >= 1 && tail === 0)) continue;
			const { x, y } = one.path.getPointAtLength(length * at);
			const on = seen(x, y, 2);
			const fade = (1 - tail / 110) ** 2.2 * (1 - part(t, one.b, one.b + 0.35));
			glow(on.x, on.y, 27 * on.k * one.size * (1 - tail / 220), one.colour, fade * 0.19);
			if (tail < 26) glow(on.x, on.y, 9 * on.k * one.size, "#ffffff", fade * 0.3);
			if (tail === 0) glow(on.x, on.y, 120 * on.k * one.size, one.colour, fade * 0.4);
		}
	}
	// The light that goes round a cell.
	if (t > 18.9 && t < 22.1)
		for (const [at, from, to] of HOPS) {
			const go = part(t, at, at + 0.38);
			if (go <= 0 || t > at + 0.55) continue;
			for (let tail = 0; tail < 12; tail++) {
				const k = inOut(clamp(go - tail * 0.028));
				const [a, b] = [memberAt(from), memberAt(to)];
				const on = seen(a.x, mix(a.y, b.y, k), 20);
				glow(
					on.x,
					on.y,
					34 * on.k * (1 - tail / 18),
					"#cdb4ff",
					(1 - tail / 12) ** 2 * (1 - part(t, at + 0.38, at + 0.55)),
				);
				if (tail < 2) glow(on.x, on.y, 11 * on.k, "#ffffff", 0.9 * (1 - part(t, at + 0.38, at + 0.55)));
			}
		}
	// Each copy that lands lights up the project.
	for (const { lands, hue } of COPIES) {
		const go = part(t, lands + 0.3, lands + 1.1);
		if (go <= 0 || go >= 1) continue;
		const on = seen(4_810, 235, 4);
		glow(on.x, on.y, 620 * on.k * out(go), hue, 0.62 * (1 - go) ** 1.6);
	}
	// The crew's first light.
	const birth = part(t, 6, 6.9);
	if (birth > 0 && birth < 1) {
		const on = seen(190, 215, 10);
		glow(on.x, on.y, 900 * out(birth), "#ff4fd2", 0.75 * (1 - birth) ** 2);
	}
	// All of it, coming in.
	const heart = part(t, 49.8, 52);
	if (heart > 0) {
		const on = seen(HEART.x, HEART.y, 0);
		glow(on.x, on.y, 80 + 1_500 * heart ** 3, "#8df0ff", clamp(heart * 1.3));
		glow(on.x, on.y, 30 + 520 * heart ** 3, "#ffffff", clamp(heart * 1.4));
	}
	fx.globalAlpha = 1;
	fx.globalCompositeOperation = "source-over";
}

// ---- Words

type Title = {
	readonly html: string;
	readonly a: number;
	readonly b: number;
	readonly mid?: boolean;
	readonly small?: string;
	readonly at?: number;
	readonly quick?: boolean;
};
const WORDS: readonly Title[] = [
	{ html: "One AI is a chat.", a: 1, b: 3.4 },
	{ html: "You ask.", a: 3.5, b: 4, quick: true },
	{ html: "You wait.", a: 4, b: 4.5, quick: true },
	{ html: "You copy.", a: 4.5, b: 5, quick: true },
	{ html: "You paste.", a: 5, b: 5.7, quick: true },
	{ html: "Give an operator a goal.", a: 6.6, b: 9.3 },
	{ html: "<em>It builds the crew.</em>", a: 10.1, b: 12.8 },
	{ html: "It delegates.", a: 13.2, b: 15 },
	{ html: "They work in parallel.", a: 15.1, b: 17.2 },
	{ html: "Small teams.", a: 18.6, b: 20.6 },
	{ html: "One answer.", a: 21.9, b: 23.9 },
	{
		html: "A worktree per feature.",
		a: 25.5,
		b: 29.3,
		small: "A branch and a folder each. Your checkout stays as it is.",
	},
	{ html: "Merge it yourself.<br>Or let them.", a: 29.8, b: 33.2 },
	{ html: "Built for long runs.", a: 34.4, b: 39.6 },
	{ html: "Five agents.", a: 41, b: 42.4 },
	{ html: "Fifty.", a: 42.5, b: 43.9 },
	{ html: "As many as it takes.", a: 44, b: 46.4 },
	{ html: "Work with AI the way<br>you work with people.", a: 47, b: 51 },
];
const say = ({ html, a, b, small, quick }: Title, each: (run: Run) => unknown) => {
	const element = document.createElement("h2");
	element.className = quick === true ? "title loud" : "title";
	const lines = html.split("<br>").map((line) => {
		const strong = line.startsWith("<em>");
		const words = line
			.replace(/<\/?em>/g, "")
			.split(" ")
			.map((word) => `<span class="w">${word}</span>`)
			.join(" ");
		return strong ? `<em>${words}</em>` : words;
	});
	element.innerHTML = `${lines.join("<br>")}${small === undefined ? "" : `<small>${small}</small>`}`;
	titles.append(element);
	const words = [...element.querySelectorAll<HTMLElement>(".w")];
	const under = element.querySelector<HTMLElement>("small");
	each((t) => {
		element.style.display = t >= a && t < b + 0.35 ? "block" : "none";
		if (element.style.display === "none") return;
		const leave = quick === true ? part(t, b - 0.02, b) : part(t, b, b + 0.35);
		for (const [n, word] of words.entries()) {
			const k = quick === true ? out(part(t, a, a + 0.16)) : out(part(t, a + n * 0.075, a + n * 0.075 + 0.6));
			word.style.transform = `translateY(${(1 - k) * 70 - leave ** 2 * 40}px)`;
			word.style.opacity = `${k * (1 - leave)}`;
			word.style.filter =
				quick === true || k > 0.995 ? (leave > 0 ? `blur(${leave * 10}px)` : "") : `blur(${(1 - k) * 16}px)`;
		}
		if (under !== null) under.style.opacity = `${part(t, a + 0.7, a + 1.2) * (1 - leave)}`;
	});
};
for (const title of WORDS) say(title, each);

// ---- The app itself: a cut each two seconds

type Shot = {
	film: string;
	words: string;
	/** Where the film starts, in its own seconds, and how fast it runs. */
	start: number;
	speed: number;
	/** What one looks at, in parts of the picture, and how close. */
	x: number;
	y: number;
	near: readonly [number, number];
	turn: readonly [number, number];
};
const SHOTS: readonly Shot[] = [
	{
		film: "build",
		words: "Goal in. Crew out.",
		start: 4.1,
		speed: 2.1,
		x: 0.42,
		y: 0.5,
		near: [1.06, 1.14],
		turn: [15, 8],
	},
	{
		film: "guardrails",
		words: "You set the guardrails.",
		start: 4.7,
		speed: 1.7,
		x: 0.48,
		y: 0.3,
		near: [1.32, 1.44],
		turn: [-14, -7],
	},
	{
		film: "sectors",
		words: "See what’s ready.",
		start: 7.6,
		speed: 5.2,
		x: 0.05,
		y: 0.12,
		near: [1.75, 1.62],
		turn: [13, 6],
	},
	{
		film: "scale",
		words: "Zoom out. It’s all there.",
		start: 0.9,
		speed: 1.7,
		x: 0.5,
		y: 0.45,
		near: [1, 1.04],
		turn: [-9, -3],
	},
];
const reel = document.getElementById("reel")!;
const waits: Promise<unknown>[] = [];
for (const [n, shot] of SHOTS.entries()) {
	const from = REEL.from + (n * REEL.long) / SHOTS.length;
	const to = from + REEL.long / SHOTS.length;
	const frame = document.createElement("div");
	frame.className = "shot";
	const image = new Image();
	image.className = "picture";
	frame.append(image);
	reel.append(frame);
	shots.push((t) => {
		const on = t >= from && t < to;
		frame.style.display = on ? "block" : "none";
		if (!on) return;
		const k = part(t, from, to);
		const land = out(part(t, from, from + 0.45));
		const picture = Math.max(1, Math.round((shot.start + (t - from) * shot.speed) * 30));
		const src = `out/reel/${shot.film}/${String(picture).padStart(4, "0")}.jpg`;
		if (!image.src.endsWith(src)) {
			image.src = src;
			waits.push(image.decode().catch(() => {}));
		}
		image.style.transformOrigin = `${shot.x * 100}% ${shot.y * 100}%`;
		image.style.transform = `scale(${mix(...shot.near, soft(k))})`;
		const side = Math.sign(shot.turn[0]);
		frame.style.transform = `translate3d(${side * (1 - land) * 260}px, 0, ${mix(-420, 0, land) + k * 70}px) rotateX(${mix(9, 5, k)}deg) rotateY(${mix(...shot.turn, k) + side * (1 - land) * 16}deg)`;
		frame.style.opacity = `${part(t, from, from + 0.07)}`;
	});
	say({ html: shot.words, a: from + 0.12, b: to - 0.3 }, (run) => shots.push(run));
}

// ---- The end

const brand = await (await fetch("../brand.json")).json();
const end = document.getElementById("end")!;
end.innerHTML = `<svg class="kuro" viewBox="14 -743 968 750"><path transform="scale(1,-1)" d="M856 196 896 146Q946 85 982 35Q886 22 777 -4Q757 38 734 82Q712 127 686 170Q786 184 844 196H38V304H397V321H80V403H397V420H68V743H934V420H605V403H922V321H605V304H964V196ZM397 641H274V622H397ZM605 622H728V641H605ZM274 545V526H397V545ZM605 526H728V545H605ZM656 185Q676 152 698 104Q719 55 733 6Q644 7 535 -5Q526 41 513 94Q500 147 491 172Q600 178 656 185ZM108 182Q167 177 255 177Q266 176 287 176Q283 118 275 78Q267 39 251 -7Q129 11 14 21Q54 63 73 98Q92 133 108 182ZM467 180 478 128Q495 56 503 6Q404 6 302 -5Q308 121 307 173Q359 172 467 180Z"/></svg><svg class="cord" viewBox="0 0 1920 1080"><path pathLength="1" d="M75 158V912Q75 932 95 932H1940"/></svg><svg class="mark" viewBox="0 0 64 64"><path pathLength="1" d="M12 5V59M12 32H22L44 10H58M22 32L44 54H58"/></svg><h1></h1><p>Run a crew of agents on one grid.</p><div class="pi"><img src="../assets/pi/pi-logo-on-dark.svg" alt="">A plugin for Pi Roam<code>${brand.url.replace(/^https:\/\/|\/$/g, "")}</code></div>`;
end.querySelector("h1")!.innerHTML = [...(brand.name as string)]
	.map((letter) => `<span class="w" style="display:inline-block">${letter}</span>`)
	.join("");
each((t) => {
	end.style.display = t >= 52 ? "block" : "none";
	if (t < 52) return;
	// The character lands on the beat, as heavy as it looks.
	const lands = out(part(t, 51.98, 52.12));
	const shake = Math.exp(-(t - 52.08) * 8) * Math.sin((t - 52.08) * 62);
	const kuro = end.querySelector<SVGElement>(".kuro")!;
	kuro.style.transform = `translateY(${t > 52.08 ? shake * 13 : 0}px) scale(${mix(1.7, 1, lands) + (t - 52) * 0.004})`;
	kuro.style.opacity = `${part(t, 51.98, 52.02)}`;
	end.querySelector<SVGElement>(".mark")!.style.strokeDashoffset = `${1 - out(part(t, 52.3, 53))}`;
	end.querySelector<SVGElement>(".cord")!.style.strokeDashoffset = `${1 - inOut(part(t, 52.7, 54.1))}`;
	for (const [n, letter] of [...end.querySelectorAll<HTMLElement>("h1 .w")].entries()) {
		const k = out(part(t, 52.9 + n * 0.045, 53.6 + n * 0.045));
		letter.style.transform = `translateY(${(1 - k) * 80}px)`;
		letter.style.opacity = `${k}`;
		letter.style.filter = k > 0.995 ? "" : `blur(${(1 - k) * 18}px)`;
	}
	const line = out(part(t, 54, 54.8));
	const under = end.querySelector<HTMLElement>("p")!;
	under.style.opacity = `${line}`;
	under.style.transform = `translateY(${(1 - line) * 30}px)`;
	const from = out(part(t, 55, 55.8));
	const pi = end.querySelector<HTMLElement>(".pi")!;
	pi.style.opacity = `${from}`;
	pi.style.transform = `translateY(${(1 - from) * 30}px)`;
	end.style.opacity = `${1 - part(t, 59.2, 60)}`;
});

const stage = document.getElementById("stage")!;
const scrim = document.getElementById("scrim")!;
const flash = document.getElementById("flash")!;
const red = document.getElementById("red")!;
function seek(real: number): Promise<unknown> {
	const t = real < REEL.from ? real : Math.max(REEL.from, real - REEL.long);
	const filmed = real >= REEL.from && real < REEL.from + REEL.long;
	const { x, y, s, rx, ry, rz } = cameraAt(t);
	// A knock where something lands.
	const knock = [6, 30.8, 31.3, 31.8].reduce(
		(sum, at) => sum + (t > at ? Math.exp(-(t - at) * 9) * Math.sin((t - at) * 70) : 0),
		0,
	);
	const z = DEPTH * (1 - 1 / s);
	matrix = new DOMMatrix()
		.translate(knock * 5, knock * 7, z)
		.rotateAxisAngle(1, 0, 0, rx)
		.rotateAxisAngle(0, 1, 0, ry)
		.rotateAxisAngle(0, 0, 1, rz)
		.translate(-x, -y);
	world.style.transform = matrix.toString();
	for (const run of runs) run(t);
	waits.length = 0;
	for (const run of shots) run(real);
	reel.style.display = filmed ? "block" : "none";
	drawSky(t);
	drawLights(t);
	red.style.display = t >= 3.5 && t < 5.7 ? "block" : "none";
	const dark = t >= 52 || filmed;
	stage.style.display = dark ? "none" : "block";
	scrim.style.opacity = `${filmed ? 1 : dark ? 0 : WORDS.reduce((most, { a, b }) => Math.max(most, part(t, a - 0.1, a + 0.3) * (1 - part(t, b, b + 0.4))), 0)}`;
	document.getElementById("fx")!.style.display = dark ? "none" : "block";
	flash.style.opacity = `${Math.max((t > 51.55 ? part(t, 51.55, 52) ** 2 : 0) * (t < 52 ? 1 : 1 - out(part(t, 52, 52.25))), t >= 6 && t < 6.5 ? 0.55 * (1 - out(part(t, 6, 6.5))) : 0, real >= REEL.from && real < 49 ? 0.34 * (1 - out(part((real - REEL.from) % 2, 0, 0.35))) * (real < 48.4 ? 1 : 0) : 0)}`;
	return Promise.all(waits);
}
await document.fonts.ready;
await Promise.all([...document.images].map((image) => image.decode().catch(() => {})));
await seek(0);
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
