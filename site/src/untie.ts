// Why a grid, as the film tells it: a chat with a list of others beside it. As one scrolls it gets longer, and the list
// does, until one steps back and there are only columns of grey. Then they come apart, and each message goes to its place.
// Drawn on a canvas by how far the reader is; for whoever asked for less motion, only the end of it.
import { type Mood, SMALL_BODY, SMALL_EYES } from "../../kuro.ts";

const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const part = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const soft = (k: number) => k * k * (3 - 2 * k);
const out = (k: number) => 1 - (1 - k) ** 3;

type Kind = "lead" | "agent" | "busy" | "note" | "green" | "amber" | "violet";
/** What becomes of a message: who or what it is on the grid, and where; `slim`: where on a narrow screen. */
interface Place {
	readonly name: string;
	readonly under: string;
	readonly kind: Kind;
	readonly at: readonly [number, number, number, number];
	readonly slim?: readonly [number, number, number, number];
}
interface Row {
	readonly me: boolean;
	readonly words: string;
	readonly place?: Place;
}
const me = (words: string, place?: Place): Row => ({ me: true, words, ...(place === undefined ? {} : { place }) });
const it = (words: string, place?: Place): Row => ({ me: false, words, ...(place === undefined ? {} : { place }) });
const as = (name: string, under: string, kind: Kind, at: Place["at"], slim?: Place["at"]): Place => ({
	name,
	under,
	kind,
	at,
	...(slim === undefined ? {} : { slim }),
});

/** The ticket shop of the film, as one would have typed it; most of it has a place of its own. */
const ROWS: readonly Row[] = [
	me(
		"Build a ticket shop that survives opening day.",
		as("Nova", "Lead", "lead", [-170, -150, 460, 400], [-210, -110, 420, 300]),
	),
	it("On it. Postgres, a seat map, and Stripe at the checkout."),
	me("Start with the seat map."),
	it("Here it is. 340 lines.", as("Kaito", "Builder", "busy", [-1020, -890, 420, 320], [-600, -620, 400, 270])),
	me("Hold a seat for ten minutes.", as("Context", "", "note", [-1560, -960, 420, 290], [-600, -1010, 400, 270])),
	it("Race condition in holdSeat(). Fixed."),
	it("One finding: a hold never expired.", as("Iris", "Reviewer", "agent", [-1560, -560, 380, 280])),
	me("How does it look on a phone?", as("Mika", "Designer", "agent", [-1060, -440, 380, 280])),
	me("Now the orders.", as("Orders", "4 agents", "green", [-1600, 20, 350, 330], [-600, 330, 400, 270])),
	it("Done. 212 lines."),
	me("CI is red."),
	it("Stripe sends the webhook twice."),
	me("What is still open?", as("Tasks", "", "note", [-1090, 130, 430, 320], [-600, 730, 400, 270])),
	it("The front rows sell first.", as("Ash", "Analyst", "agent", [-1500, 560, 380, 280])),
	me("Can you do both at the same time?"),
	it("One after the other."),
	me("How long do we hold a seat? We decided that on day 3."),
	it("I can’t see that in this thread."),
	it("Payments work.", as("Juno", "Builder", "busy", [720, -930, 420, 320], [200, -620, 400, 270])),
	me("Do we store any card number?", as("Vera", "Security", "agent", [1280, -980, 390, 290])),
	me("What about tickets as a present?", as("Ideas", "", "note", [1330, -560, 390, 280], [200, -1010, 400, 270])),
	me("Say it in nine words.", as("Quill", "Writer", "agent", [700, -450, 390, 280])),
	me("Try it with 40,000 buyers.", as("Rehearsal", "5 agents", "amber", [620, 0, 350, 340], [200, 330, 400, 270])),
	it("I can’t do anything else until then."),
	me("Look at it every night.", as("Wren", "Watch", "agent", [1160, -130, 390, 280])),
	me("Rebase it onto main first."),
	me("We need a launch page.", as("Launch page", "3 agents", "violet", [1100, 330, 350, 300])),
	it("This thread is getting long."),
	me("What is left before opening day?", as("Roadmap", "", "note", [-190, 480, 460, 300], [200, 730, 400, 270])),
];
/** Where what one looks for was said: the one colour among the grey. */
const FOUND = "#e0480b";
/** What is asked in here was said in another one: the row that asks. */
const ASKED = ROWS.findIndex(({ words }) => words.startsWith("How long do we hold"));
/** The chats beside this one, the newest first, as in the film: each new one goes on top. */
const THREADS = [
	"Which migration?",
	"Merge conflict",
	"CI is red, again",
	"Double booking (3)",
	"Slow checkout",
	"Refunds",
	"CI is red",
	"Continue: payments",
	"Double booking (2)",
	"Stripe webhooks",
	"Double booking",
	"Seat holds",
] as const;
/** Who reaches whom, by the names above; `true`: there is work on it. `wide`, `slim`: only on such a screen. */
const LINES: readonly (readonly [string, string, boolean?, ("wide" | "slim")?])[] = [
	["Nova", "Kaito", true],
	["Kaito", "Context"],
	["Kaito", "Iris"],
	["Kaito", "Mika"],
	["Nova", "Orders", true],
	["Orders", "Tasks"],
	["Orders", "Ash"],
	["Nova", "Roadmap", false, "wide"],
	["Rehearsal", "Roadmap", false, "slim"],
	["Nova", "Juno", true],
	["Juno", "Vera"],
	["Vera", "Ideas"],
	["Juno", "Quill"],
	["Nova", "Rehearsal", true],
	["Rehearsal", "Wren"],
	["Nova", "Launch page", true],
];
const LOOK: Record<Kind, { readonly fill: string; readonly edge: string; readonly ink: string }> = {
	lead: { fill: "#2c1030", edge: "#ff4fd2", ink: "#ffe9fb" },
	agent: { fill: "#08101b", edge: "#2b3d52", ink: "#dcecf7" },
	busy: { fill: "#08131f", edge: "#35dcff", ink: "#dcecf7" },
	note: { fill: "#17170f", edge: "#6b5a2a", ink: "#f4ecd2" },
	green: { fill: "#0a211b", edge: "#37f5a0", ink: "#dcfff0" },
	amber: { fill: "#221a0a", edge: "#ffbf47", ink: "#fff1d4" },
	violet: { fill: "#181329", edge: "#b18cff", ink: "#efe6ff" },
};
/** How an agent of that kind looks, and in which colour. */
const FACE: Partial<Record<Kind, readonly [Mood, string]>> = {
	lead: ["waits", "#35dcff"],
	busy: ["works", "#35dcff"],
	agent: ["asleep", "#8ba0b3"],
};
interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

export function untie(): void {
	const section = document.querySelector<HTMLElement>("[data-why]");
	const canvas = section?.querySelector("canvas");
	const pen = canvas?.getContext("2d");
	if (section == null || canvas == null || pen == null) {
		return;
	}
	const steps = [...section.querySelectorAll<HTMLElement>("[data-step]")];
	const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
	let [W, H, slim] = [0, 0, false];

	const font = (weight: number, size: number) => {
		pen.font = `${weight} ${size}px Saira, sans-serif`;
	};
	const round = (x: number, y: number, w: number, h: number, r: number) => {
		pen.beginPath();
		pen.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, Math.min(r, w / 2, h / 2)));
	};
	const letters = (words: string, x: number, y: number, most: number) => {
		let short = words;
		while (short.length > 3 && pen.measureText(short).width > most) {
			short = `${short.slice(0, -2).trimEnd()}…`;
		}
		pen.fillText(short, x, y);
	};

	/** Each message in the column, as large as life. */
	let column: { row: Row; x: number; y: number; w: number; h: number; lines: string[] }[] = [];
	let [wide, long, size, list] = [0, 0, 16, 0];
	const lay = () => {
		const box = canvas.getBoundingClientRect();
		const sharp = Math.min(2, devicePixelRatio);
		[W, H] = [box.width, box.height];
		slim = W < 520;
		canvas.width = Math.round(W * sharp);
		canvas.height = Math.round(H * sharp);
		pen.setTransform(sharp, 0, 0, sharp, 0, 0);
		list = slim ? 0 : Math.min(210, W * 0.27);
		wide = Math.min(W * (slim ? 0.86 : 0.64), 470);
		size = slim ? 14 : 17;
		font(500, size);
		let y = 0;
		column = ROWS.map((row) => {
			const most = wide * 0.74 - 30;
			const lines: string[] = [];
			let line = "";
			for (const word of row.words.split(" ")) {
				const longer = line === "" ? word : `${line} ${word}`;
				if (pen.measureText(longer).width > most && line !== "") {
					lines.push(line);
					line = word;
				} else {
					line = longer;
				}
			}
			lines.push(line);
			const w = Math.max(...lines.map((each) => pen.measureText(each).width)) + 30;
			const h = lines.length * size * 1.3 + size * 1.05;
			const at = { row, lines, x: row.me ? wide / 2 - 14 - w : -wide / 2 + 14, y, w, h };
			y += h + size * 0.72;
			return at;
		});
		long = y;
	};

	/** Where a place is on the picture. */
	const boxOf = ({ at, slim: narrow }: Place): Box | undefined => {
		const spot = slim ? narrow : at;
		if (spot === undefined) {
			return undefined;
		}
		const [w, h, x0, y0] = slim ? [1360, 2200, 0, 0] : [3440, 2060, 60, -70];
		const k = Math.min(W / w, H / h);
		// Where the picture is taller than the grid, that has more room between its rows.
		const down = Math.min(H / h, k * 1.3);
		// A little larger than in the app: it is small enough here.
		const [wide_, high] = [spot[2] * k * 1.1, spot[3] * mix(k, down, 0.5) * 1.1];
		return {
			x: W / 2 + (spot[0] + spot[2] / 2 - x0) * k - wide_ / 2,
			y: H / 2 + (spot[1] + spot[3] / 2 - y0) * down - high / 2,
			w: wide_,
			h: high,
		};
	};

	const kuro = new Path2D(SMALL_BODY);
	/** A card as it is from afar: who it is, and how it does. */
	const face = ({ name, under, kind }: Place, { x, y, w, h }: Box, alpha: number, time: number) => {
		const look = LOOK[kind];
		const text = Math.min(slim ? 13 : 17, w * 0.118);
		pen.globalAlpha = alpha;
		pen.fillStyle = kind === "note" ? "#ffbf47" : look.edge;
		if (kind === "note") {
			font(700, text * 1.08);
			pen.fillStyle = look.ink;
			const words = name.split(" ");
			const half = pen.measureText(name).width > w * 0.84 ? Math.ceil(words.length / 2) : words.length;
			const two = [words.slice(0, half).join(" "), words.slice(half).join(" ")].filter((each) => each !== "");
			for (const [n, line] of two.entries()) {
				letters(line, x + w * 0.09, y + h / 2 + (n - (two.length - 1) / 2) * text * 1.35 + text * 0.38, w * 0.86);
			}
			pen.globalAlpha = 1;
			return;
		}
		const looks = FACE[kind];
		if (looks === undefined) {
			round(x + w * 0.08, y + h * 0.15, text * 1.75, text * 1.75, 4);
			pen.globalAlpha = alpha * 0.28;
			pen.fill();
			pen.globalAlpha = alpha;
		} else {
			const [mood, colour] = looks;
			const across = (text * 2) / 34;
			pen.save();
			pen.translate(x + w * 0.07, y + h * 0.15 + text * 0.05);
			pen.scale(across, across);
			pen.fillStyle = "#40566d";
			pen.fill(kuro);
			// It reads while it works.
			if (mood === "works" && !still) {
				pen.translate(1.3 * Math.sin(time * 2.4 + x), 0);
			}
			pen.fillStyle = colour;
			pen.fill(new Path2D(SMALL_EYES[mood]));
			pen.restore();
		}
		font(700, text);
		pen.fillStyle = look.ink;
		letters(name, x + w * 0.08 + text * 2.25, y + h * 0.15 + text * 0.85, w * 0.84 - text * 2.3);
		font(500, text * 0.78);
		pen.fillStyle = kind === "agent" || kind === "busy" ? "#8298ad" : look.edge;
		letters(under, x + w * 0.08 + text * 2.25, y + h * 0.15 + text * 1.78, w * 0.84 - text * 2.3);
		const works = kind !== "agent";
		font(600, text * 0.8);
		pen.fillStyle = works ? "#35dcff" : "#37f5a0";
		pen.beginPath();
		pen.arc(x + w * 0.08 + text * 0.3, y + h * 0.72, text * 0.24, 0, Math.PI * 2);
		pen.fill();
		letters(
			kind === "lead" ? "Waiting" : works ? "Running" : "Done",
			x + w * 0.08 + text * 0.95,
			y + h * 0.72 + text * 0.29,
			w * 0.7,
		);
		pen.globalAlpha = 1;
	};

	const drawLine = (a: Box, b: Box, much: number, live: boolean, time: number) => {
		// Out of the side that looks at the other, round one corner and into it.
		const [ax, ay, bx, by] = [a.x + a.w / 2, a.y + a.h / 2, b.x + b.w / 2, b.y + b.h / 2];
		const over = Math.abs(bx - ax) > (a.w + b.w) / 2 + 6;
		const points: [number, number][] = over
			? [
					[ax + (Math.sign(bx - ax) * a.w) / 2, ay],
					[bx - (Math.sign(bx - ax) * b.w) / 2, by],
				]
			: [
					[ax, ay + (Math.sign(by - ay) * a.h) / 2],
					[bx, by - (Math.sign(by - ay) * b.h) / 2],
				];
		const [[sx, sy], [ex, ey]] = points as [[number, number], [number, number]];
		const [mx, my] = [(sx + ex) / 2, (sy + ey) / 2];
		const turn = Math.min(9, Math.abs(ex - sx) / 2, Math.abs(ey - sy) / 2);
		pen.beginPath();
		pen.moveTo(sx, sy);
		if (over) {
			pen.arcTo(mx, sy, mx, my, turn);
			pen.arcTo(mx, ey, ex, ey, turn);
		} else {
			pen.arcTo(sx, my, mx, my, turn);
			pen.arcTo(ex, my, ex, ey, turn);
		}
		pen.lineTo(ex, ey);
		const far = Math.abs(ex - sx) + Math.abs(ey - sy);
		pen.lineCap = "butt";
		if (live) {
			pen.setLineDash([far * much, far * 2]);
			pen.strokeStyle = "rgb(53 220 255 / 30%)";
			pen.lineWidth = slim ? 5 : 8;
			pen.stroke();
			if (much === 1) {
				pen.setLineDash([10, 6]);
				pen.lineDashOffset = -time * 34;
			}
			pen.strokeStyle = "#35dcff";
			pen.lineWidth = slim ? 1.6 : 2.4;
			pen.stroke();
			pen.lineDashOffset = 0;
		} else {
			pen.setLineDash([far * much, far * 2]);
			pen.strokeStyle = "#35506a";
			pen.lineWidth = slim ? 1.4 : 2;
			pen.stroke();
		}
		pen.setLineDash([]);
	};

	/** The whole picture, `p` of the way: a chat, a list of chats, columns of grey, and the grid. */
	const draw = (p: number, time: number) => {
		pen.globalAlpha = 1;
		pen.fillStyle = "#e6e8eb";
		pen.fillRect(0, 0, W, H);
		const away = soft(part(p, 0.4, 0.58));
		// So small that several of them stand side by side.
		const least = Math.min(slim ? 0.2 : 0.21, (H * 0.94) / long);
		const z = Math.exp(Math.log(least) * away);
		const reach = Math.max(0, column[ASKED + 1]!.y + column[ASKED + 1]!.h - H * (slim ? 0.68 : 0.72));
		// Up close one reads down; from afar the middle of it is in the middle.
		const from = mix(H * 0.12 - reach * soft(part(p, 0.02, 0.33)), H / 2 - (long / 2) * z, away);
		const beside = slim ? 0 : list;
		const middle = mix((W + beside) / 2, W / 2, away);
		const place = (n: number): Box => {
			const { x, y, w, h } = column[n]!;
			return { x: middle + x * z, y: from + y * z, w: w * z, h: h * z };
		};
		// The tool's own page at first, then a column among others.
		const [left, right] = [mix(beside, W / 2 - (wide / 2) * z, away), mix(W, W / 2 + (wide / 2) * z, away)];
		pen.fillStyle = "#fbfbfc";
		pen.fillRect(left, 0, right - left, H);
		const said = away > 0 && p < 0.9 ? others(z, away) : undefined;
		let asks = 0;
		const opens = out(part(p, 0.63, 0.87));
		const spread = Math.hypot(W, H) * 0.62 * opens;

		// It goes on above and below: that is the trouble with it.
		if (away > 0 && opens < 1) {
			pen.globalAlpha = away * 0.8;
			for (const side of [-1, 1]) {
				for (let n = 0; n < 60; n++) {
					const one = column[(n * 5) % column.length]!;
					const y = side < 0 ? from - (n + 1) * long * 0.036 * z : from + long * z + n * long * 0.036 * z;
					if (y < -20 || y > H) {
						break;
					}
					pen.fillStyle = one.row.me ? "#c4c8ce" : "#d6d9de";
					round(middle + one.x * z, y, one.w * z, 11 * z, 4);
					pen.fill();
				}
			}
			pen.globalAlpha = 1;
		}

		// Asked in this one, said in that one.
		const marked = part(away, 0.92, 1) * (1 - part(p, 0.62, 0.65));
		if (said !== undefined && marked > 0) {
			asks = marked;
			label("Decided on day 3", said.x, said.y, FOUND, marked);
		}

		// The dark opens from the middle, with a grid on it.
		if (spread > 0) {
			pen.save();
			pen.beginPath();
			pen.arc(W / 2, H / 2, spread, 0, Math.PI * 2);
			pen.clip();
			pen.fillStyle = "#05070b";
			pen.fillRect(0, 0, W, H);
			pen.lineWidth = 1;
			const gap = slim ? 22 : 30;
			for (let x = (W / 2) % gap; x < W; x += gap) {
				pen.strokeStyle = "rgb(127 180 220 / 9%)";
				pen.beginPath();
				pen.moveTo(x, 0);
				pen.lineTo(x, H);
				pen.stroke();
			}
			for (let y = (H / 2) % gap; y < H; y += gap) {
				pen.beginPath();
				pen.moveTo(0, y);
				pen.lineTo(W, y);
				pen.stroke();
			}
			pen.restore();
			if (opens < 1) {
				pen.strokeStyle = `rgb(53 220 255 / ${Math.round(70 * (1 - opens))}%)`;
				pen.lineWidth = 3;
				pen.beginPath();
				pen.arc(W / 2, H / 2, spread, 0, Math.PI * 2);
				pen.stroke();
			}
		}

		const boxes = new Map<string, Box>();
		const flights = column.map(({ row }, n) => {
			const home = row.place === undefined ? undefined : boxOf(row.place);
			const k = soft(
				part(p, 0.65 + 0.0035 * ((n * 11) % column.length), 0.82 + 0.0035 * ((n * 11) % column.length)),
			);
			const start = place(n);
			if (home === undefined) {
				return { row, box: start, k, home };
			}
			// In an arc, as something that is thrown.
			const lift = Math.sin(k * Math.PI) * H * 0.06;
			const box = {
				x: mix(start.x, home.x, k),
				y: mix(start.y, home.y, k) - lift,
				w: mix(start.w, home.w, k),
				h: mix(start.h, home.h, k),
			};
			boxes.set(row.place!.name, home);
			return { row, box, k, home };
		});
		const drawn = part(p, 0.88, 0.98);
		if (drawn > 0) {
			for (const [n, [a, b, live, only]] of LINES.entries()) {
				if (only !== undefined && (only === "slim") !== slim) {
					continue;
				}
				const [one, two] = [boxes.get(a), boxes.get(b)];
				if (one === undefined || two === undefined) {
					continue;
				}
				drawLine(one, two, soft(part(drawn, (n % 6) * 0.08, 0.6 + (n % 6) * 0.08)), live === true, time);
			}
		}
		for (const [n, { row, box, k, home }] of flights.entries()) {
			const { lines } = column[n]!;
			// What has no place of its own was only ever there because it had to be typed.
			const gone = home === undefined ? 1 - part(p, 0.63, 0.74) : 1;
			if (gone <= 0 || box.y > H + 40 || box.y + box.h < -40) {
				continue;
			}
			const look = row.place === undefined ? undefined : LOOK[row.place.kind];
			const read = part(z, 0.42, 0.62) * (1 - part(k, 0, 0.25));
			pen.globalAlpha = gone;
			const radius = mix(Math.min(17, 17 * z + 2), 3, k);
			if (row.me || k > 0) {
				pen.fillStyle = "#e3e5e9";
				round(box.x, box.y, box.w, box.h, radius);
				pen.fill();
			}
			if (look !== undefined && k > 0) {
				pen.globalAlpha = soft(part(k, 0.05, 0.6));
				pen.fillStyle = look.fill;
				round(box.x, box.y, box.w, box.h, radius);
				pen.fill();
				pen.strokeStyle = look.edge;
				pen.lineWidth = row.place!.kind === "agent" || row.place!.kind === "note" ? 1.2 : 2;
				pen.stroke();
			}
			if (read > 0) {
				pen.globalAlpha = gone * read;
				font(500, size * z);
				pen.fillStyle = row.me ? "#26282c" : "#4a4e55";
				for (const [m, line] of lines.entries()) {
					pen.fillText(line, box.x + (row.me ? 15 : 4) * z, box.y + (size * 1.28 + m * size * 1.3) * z);
				}
			}
			// Too small to be read: grey where words were.
			if (read < 1 && k < 0.5) {
				pen.globalAlpha = gone * (1 - read) * (1 - part(k, 0, 0.4));
				pen.fillStyle = row.me ? "#7b8088" : "#a5aab1";
				for (const [m] of lines.entries()) {
					round(
						box.x + 15 * z,
						box.y + (size * 0.8 + m * size * 1.3) * z,
						box.w - 30 * z,
						Math.max(1.6, size * 0.55 * z),
						2,
					);
					pen.fill();
				}
			}
			if (row.place !== undefined && home !== undefined && k > 0.5) {
				face(row.place, box, soft(part(k, 0.55, 1)), time);
			}
		}
		if (asks > 0) {
			const { x, y, w } = place(ASKED);
			label("Asked in this one", x + w / 2, y + size * 0.6 * z, "#26282c", asks);
		}
		pen.globalAlpha = 1;
		tool(1 - part(away, 0, 0.1), middle);
		threads(p, away);
	};

	/** The other chats, once one has stepped back: as long as they got, and none knows of the one beside it. */
	const others = (z: number, away: number) => {
		const [across, gap] = [wide * z, Math.max(7, 40 * z)];
		const there = part(away, 0.15, 0.75);
		const bar = Math.max(1.6, size * 0.55 * z);
		let said: { readonly x: number; readonly y: number } | undefined;
		for (let side = 1; side <= Math.ceil((W / 2 + across) / (across + gap)); side++) {
			for (const way of [-1, 1]) {
				const n = side * 2 + (way > 0 ? 1 : 0);
				// They come in from where they were: beside it, out of sight.
				const x = W / 2 + way * side * (across + gap) + way * (1 - soft(there)) * across * 0.8;
				pen.globalAlpha = there;
				pen.fillStyle = "#fbfbfc";
				pen.fillRect(x - across / 2, 0, across, H);
				const ends = H * (0.5 + ((n * 37) % 50) / 100);
				let y = -((n * 53) % 40);
				for (let at = n * 7; y < ends; at++) {
					const { row, w, h, x: off, lines } = column[at % column.length]!;
					const found = said === undefined && way === 1 && side === (slim ? 1 : 2) && y > H * 0.3;
					pen.fillStyle = found ? FOUND : row.me ? "#a9aeb6" : "#c9cdd3";
					for (const [m] of lines.entries()) {
						round(
							x + (off + 15) * z,
							y + (size * 0.8 + m * size * 1.3) * z,
							(w - 30) * z,
							bar * (found ? 1.7 : 1),
							2,
						);
						pen.fill();
					}
					if (found) {
						said = { x: x + (off + w / 2) * z, y: y + size * 0.8 * z };
					}
					y += (h + size * 0.72) * z;
				}
			}
		}
		pen.globalAlpha = 1;
		return said;
	};

	/** What a line of grey was: `words` above it, in the colour of that line. */
	const label = (words: string, x: number, y: number, colour: string, much: number) => {
		if (much <= 0) {
			return;
		}
		pen.globalAlpha = much;
		const [text, high, stem] = [slim ? 12 : 15, slim ? 24 : 30, slim ? 9 : 13];
		font(700, text);
		const w = pen.measureText(words).width + text * 1.3;
		const left = clamp(x - w / 2, 6, W - w - 6);
		pen.fillStyle = colour;
		round(left, y - stem - high, w, high, 4);
		pen.fill();
		pen.fillRect(x - 1, y - stem - 1, 2, stem);
		pen.fillStyle = "#fff";
		pen.fillText(words, left + text * 0.65, y - stem - high / 2 + text * 0.36);
		pen.globalAlpha = 1;
	};

	/** The list beside the chat, which gets a new one again and again; on a phone it comes in over it. */
	const threads = (p: number, away: number) => {
		const drawer = slim ? soft(part(p, 0.2, 0.25)) * (1 - soft(part(p, 0.38, 0.43))) : 1 - soft(part(away, 0, 0.5));
		if (drawer <= 0) {
			return;
		}
		const w = slim ? W * 0.68 : list;
		const x = (drawer - 1) * w;
		if (slim) {
			pen.fillStyle = `rgb(20 24 30 / ${Math.round(32 * drawer)}%)`;
			pen.fillRect(0, 0, W, H);
		}
		pen.fillStyle = "#eceef1";
		pen.fillRect(x, 0, w, H);
		pen.fillStyle = "#d9dce1";
		pen.fillRect(x + w - 1, 0, 1, H);
		const [pad, high, letter] = [slim ? 14 : 16, slim ? 29 : 32, slim ? 13 : 14.5];
		font(600, letter);
		pen.fillStyle = "#26282c";
		pen.fillText("+  New thread", x + pad, slim ? 27 : 34);
		const count = 1 + Math.floor(part(p, slim ? 0.24 : 0.19, 0.36) * THREADS.length);
		const top = slim ? 50 : 64;
		for (let n = 0; n < count; n++) {
			const name = n === count - 1 ? "Build a ticket shop" : THREADS[THREADS.length - (count - 1) + n]!;
			const y = top + n * high;
			if (y > H - 10) {
				break;
			}
			// The one that is open: the first there was, until it is asked in another.
			const open = n === Math.max(0, count - 2) || count === 1;
			if (open) {
				pen.fillStyle = "#dadde2";
				round(x + pad - 8, y - high * 0.02, w - pad * 2 + 16, high * 0.92, 6);
				pen.fill();
			}
			font(open ? 650 : 500, letter);
			pen.fillStyle = open ? "#1d1f23" : "#5c626b";
			letters(name, x + pad, y + high * 0.6, w - pad * 2);
		}
	};

	/** What every chat has: its name above, and below the field one writes in. */
	const tool = (much: number, middle: number) => {
		if (much <= 0) {
			return;
		}
		const beside = slim ? 0 : list;
		const [left, head, foot] = [middle - wide / 2, slim ? 42 : 54, slim ? 54 : 72];
		pen.globalAlpha = much;
		pen.fillStyle = "#fbfbfc";
		pen.fillRect(beside, 0, W - beside, head);
		pen.fillRect(beside, H - foot, W - beside, foot);
		pen.fillStyle = "#dcdfe4";
		pen.fillRect(beside, head - 1, W - beside, 1);
		font(650, size);
		pen.fillStyle = "#26282c";
		pen.fillText(now > 0.2 ? "Seat holds" : "Build a ticket shop", left + 18, head / 2 + size * 0.34);
		pen.fillStyle = "#eceef1";
		round(left + 14, H - foot + 8, wide - 28, foot - 22, 40);
		pen.fill();
		font(500, size);
		pen.fillStyle = "#6c7178";
		pen.fillText("Message", left + 34, H - foot / 2 + size * 0.2);
		pen.fillStyle = "#26282c";
		pen.beginPath();
		pen.arc(left + wide - 14 - (foot - 22) / 2, H - foot + 8 + (foot - 22) / 2, (foot - 22) / 2 - 5, 0, Math.PI * 2);
		pen.fill();
		pen.globalAlpha = 1;
	};

	/** How far the reader is: each step has its part of the picture as it is in the middle of the window. */
	const wanted = () => {
		if (still) {
			return 1;
		}
		const middles = steps.map((step) => {
			const { top, height } = step.getBoundingClientRect();
			return (top + height / 2 - innerHeight / 2) / innerHeight;
		});
		const [one, two, three, four] = middles as [number, number, number, number];
		const marks: readonly (readonly [number, number, number])[] = [
			// The step, how far it is from the middle, and what is to be seen then.
			[one, 0.7, 0],
			[one, -0.1, 0.16],
			[two, 0.45, 0.2],
			[two, 0, 0.36],
			[two, -0.12, 0.38],
			[three, 0.45, 0.42],
			[three, 0, 0.6],
			[four, 0.55, 0.64],
			[four, 0.02, 0.97],
			[four, -0.12, 1],
		];
		let p = 0;
		for (const [n, [step, at, value]] of marks.entries()) {
			const next = marks[n + 1];
			if (step > at) {
				break;
			}
			if (next === undefined) {
				return 1;
			}
			// From this mark to the next, by how far the page still has to go to it.
			const gone = at - step;
			const left = next[0] - next[1];
			p = mix(value, next[2], clamp(gone / Math.max(0.001, gone + Math.max(0, left))));
		}
		return p;
	};

	let [now, seen, frame] = [wanted(), false, 0];
	const tick = (time: number) => {
		frame = 0;
		const to = wanted();
		now = Math.abs(to - now) < 0.0006 ? to : now + (to - now) * 0.2;
		draw(now, time / 1000);
		// Once it stands there, its lines go on: there is work on them.
		if (seen && !still && (now !== to || now > 0.95)) {
			go();
		}
	};
	const go = () => {
		if (frame === 0 && seen) {
			frame = requestAnimationFrame(tick);
		}
	};
	new IntersectionObserver(([entry]) => {
		seen = entry?.isIntersecting === true;
		go();
	}).observe(canvas);
	addEventListener("scroll", go, { passive: true });
	new ResizeObserver(() => {
		lay();
		draw(now, 0);
		go();
	}).observe(canvas);
	void document.fonts.load("500 16px Saira").then(() => {
		lay();
		go();
	});
}
