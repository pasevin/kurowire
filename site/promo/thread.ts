// The wrong way to go about it: a tool as everybody knows it, with a list of threads on the left. The project is asked for
// there. Its thread gets long, there is a new one, and another; nobody finds what was decided. One steps back, and there
// are nine of them; each becomes a string. They are wound up until they snap (snap.ts).
import { clamp, dice, held, inOut, mix, out, part, soft } from "./easing.ts";

/** Who says it, and what: the person, the assistant, its code, or what went wrong. */
type Row = readonly ["me" | "ai" | "code" | "err", string];
export interface Beats {
	/** The tool opens; the prompt is written, in two goes, and sent. */
	readonly tool: number;
	readonly typing: readonly number[];
	readonly twist: readonly number[];
	readonly send: number;
	readonly rows: readonly number[];
	readonly notice: number;
	/** A new thread at each. */
	readonly threads: readonly number[];
	readonly asks: readonly number[];
	/** One steps back: until there are many of them, and then further and further. */
	readonly away: number;
	/** What is left of each is a string, and it is plucked. */
	readonly string: number;
	readonly snap: number;
}
const PROJECT = "ticket-shop";
export const PROMPT = "Let’s build a ticket shop\nthat survives opening day.\n";
export const TWIST = "No mistakes.";
/** The threads in the list, the first of them last. The question at the end is asked in the third. */
const THREADS = [
	"Build a ticket shop",
	"Double booking",
	"Seat holds",
	"Stripe webhooks",
	"Double booking (2)",
	"Continue: payments",
	"CI is red",
	"Refunds",
	"Slow checkout",
	"Double booking (3)",
	"CI is red, again",
	"Merge conflict",
	"Which migration?",
] as const;
const ASKED_IN = 2;
/** It starts with these, one on each beat and then more and more. */
const ROWS: readonly Row[] = [
	["me", `${PROMPT}${TWIST}`],
	["ai", "On it. Postgres, a seat map, and Stripe at the checkout."],
	[
		"code",
		"await db.tx(async (tx) => {\n  const seat = await tx.seats.find(id);\n  if (seat.status !== 'free') throw new SeatTaken(id);\n  await tx.seats.hold(id, buyer);\n});",
	],
	["me", "Two buyers got seat 14C. How?"],
	["ai", "Race condition in holdSeat(). Both reads see status = 'free'."],
	["code", "const seat = await tx.seats.forUpdate(id);\nif (seat.heldUntil > now) throw new SeatTaken(id);"],
	["me", "Postgres or Redis for the holds?"],
	["ai", "Postgres. One source of truth, and SKIP LOCKED is enough."],
	["me", "p95 is 840 ms under load."],
	["ai", "The index on (event_id, status) is missing."],
	["code", "CREATE INDEX CONCURRENTLY seats_free\n  ON seats (event_id) WHERE status = 'free';"],
	["me", "CI is red."],
	["err", "✗ checkout.test.ts:88\n  expected 1 order, got 2"],
	["ai", "Stripe sends the webhook twice. The handler has to be idempotent."],
	["me", "Didn’t we fix that on Tuesday?"],
	["ai", "I don’t see that in this thread."],
	["me", "Rebase it onto main first."],
	["err", "CONFLICT (content): src/seats/hold.ts"],
	["me", "Which migration was the last one?"],
	["ai", "0042_holds.sql, as far as I can tell."],
	["code", "ALTER TABLE seats\n  ADD COLUMN held_until timestamptz;"],
];
/** One a beat: where it all comes to a halt. */
const ASK = ["What did we decide about the holds?", "I can’t see that in this thread.", "Which one was it?"] as const;
const NOTICE = "This thread is getting long. Start a new one?";
/** The list on the left, and how far right of the middle the column stands because of it. */
const LIST = { w: 440, row: 60, top: 292 } as const;
const BESIDE = LIST.w / 2;
/** Where one writes before there is anything: large, in the middle. */
const FIELD = { x: 390, y: 312, w: 1140, h: 392, size: 53, line: 74 } as const;
/** The column: where it stands, how wide, and the middle of it, where the thread will be. */
const COLUMN = { x: 490, w: 940 } as const;
/** Where the first of them ends up as a string: on the right, so there is room for a word on the left. */
const SIDE = 530;
/** The other chats, left and right of it, and how far apart they all stand once they are strings. */
const OTHERS = [-4, -3, -2, -1, 1, 2, 3, 4] as const;
const APART = 90;
/** One after the other they are plucked, from the middle outwards. */
const PLUCKED = 0.035;
const MIDDLE = COLUMN.x + COLUMN.w / 2;
const HEAD = 92;
/** Above the field one writes in. */
const FOOT = 918;
const FONT = "'Mona Sans', sans-serif";
/** As many as it takes until it is one line from the top of the picture to its foot. */
const MANY = 9000;
/** How small it gets: four dots wide. */
const LEAST = 0.0052;
const [INK, DIM, FAINT, PAPER, WHITE] = ["#26282c", "#8a9099", "#dcdfe4", "#e6e8eb", "#fbfbfc"];
export { PAPER };

/** The nine strings, from the left to the right: how far each is from the middle one, and where it hangs. */
export const STRINGS = [...OTHERS, 0]
	.sort((one, other) => one - other)
	.map((k) => ({ k, x: MIDDLE + SIDE + k * APART }));
/** How far string `k` is off its place at height `y`: it is plucked, then wound up until it can't be any more. */
export const swing = (beats: Beats, s: number, y: number, k_: number) => {
	const since = s - beats.string - Math.abs(k_) * PLUCKED;
	if (since < 0) {
		return 0;
	}
	const plucked = 34 * Math.exp(-since * 6.5) * Math.cos(since * 82);
	const tight = 9 * part(s, beats.string + 0.12, beats.snap) ** 2 * Math.sin(s * 410 + k_ * 2);
	const k = y / 1080;
	return (
		(k_ % 2 === 0 ? 1 : -1) * plucked * Math.sin(Math.PI * k) +
		tight * (Math.sin(Math.PI * k) + 0.4 * Math.sin(Math.PI * 3 * k))
	);
};

/** Draws it until `until`, when snap.ts has it. */
export function thread(canvas: HTMLCanvasElement, beats: Beats, until: number): (t: number) => void {
	const sharp = window.devicePixelRatio;
	canvas.width = 1920 * sharp;
	canvas.height = 1080 * sharp;
	const pen = canvas.getContext("2d")!;
	const font = (weight: number, size: number) => {
		pen.font = `${weight} ${size}px ${FONT}`;
	};
	const wrapped = (words: string, wide: number): string[] =>
		words.split("\n").flatMap((all) => {
			const lines: string[] = [];
			let line = "";
			for (const word of all.split(" ")) {
				const longer = line === "" ? word : `${line} ${word}`;
				if (pen.measureText(longer).width > wide && line !== "") {
					lines.push(line);
					line = word;
				} else {
					line = longer;
				}
			}
			return [...lines, line];
		});
	font(500, 31);
	const SIZE = 42;
	const MONO = "500 23px 'Niphra Mono', monospace";
	const laid = (row: Row) => {
		if (row[0] === "code" || row[0] === "err") {
			pen.font = MONO;
			const lines = row[1].split("\n");
			const wide = Math.max(...lines.map((line) => pen.measureText(line).width)) + 56;
			font(500, 31);
			return { row, lines, wide, high: lines.length * 33 + 62 };
		}
		const lines = wrapped(row[1], row[0] === "me" ? 640 : 760);
		return {
			row,
			lines,
			wide: Math.max(...lines.map((line) => pen.measureText(line).width)),
			high: lines.length * SIZE + (row[0] === "me" ? 62 : 44),
		};
	};
	type Laid = ReturnType<typeof laid>;
	// What is said is said again and again: nobody can read it any more, and that is the point.
	const said = ROWS.map(laid);
	const asked = ASK.map((words, n) => laid([n % 2 === 0 ? "me" : "ai", words]));
	/** How many there are when it comes to a halt: what is asked comes after them, and then it goes on and on. */
	const HALT = 420;
	const loop = said.slice(4);
	const at = (n: number) =>
		n < said.length ? said[n]! : n >= HALT && n < HALT + ASK.length ? asked[n - HALT]! : loop[(n * 7) % loop.length]!;
	const tops = new Float64Array(MANY + 1);
	for (let n = 0; n < MANY; n++) {
		tops[n + 1] = tops[n]! + at(n).high;
	}
	/** What the other chats say: the same kind of thing, in another order. */
	const others = OTHERS.map((k) => {
		// None comes twice before all have.
		const say = (n: number) =>
			loop[(n * (k % 2 === 0 ? 7 : 8) + k * 4 + 60 + Math.floor(n / loop.length) * 4) % loop.length]!;
		const tops = new Float64Array(MANY + 1);
		for (let n = 0; n < MANY; n++) {
			tops[n + 1] = tops[n]! + say(n).high;
		}
		return { k, say, tops };
	});
	const topOf = (n: number) => {
		const whole = Math.min(MANY - 1, Math.floor(n));
		return mix(tops[whole]!, tops[whole + 1]!, clamp(n - whole));
	};
	/** When the prompt is a message, and what follows it. */
	const slow = [beats.send + 0.3, ...beats.rows];
	/** How many messages are there at `s`, with a part of one while it comes. */
	const count = (s: number) => {
		if (s < slow.at(-1)!) {
			const n = slow.findLastIndex((when) => s >= when);
			return n + 1 + (n < 0 ? 0 : out(part(s, slow[n]!, slow[n]! + 0.13)));
		}
		// The last ones come so fast that they are a blur; then it stands still.
		if (s < beats.notice) {
			return mix(slow.length, HALT, inOut(part(s, slow.at(-1)!, beats.notice)));
		}
		const n = beats.asks.findLastIndex((when) => s >= when);
		return n < 0 ? HALT : HALT + n + out(part(s, beats.asks[n]!, beats.asks[n]! + 0.13));
	};
	const round = (x: number, y: number, w: number, h: number, r: number) => {
		pen.beginPath();
		pen.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
		pen.fill();
	};
	const dot = (x: number, y: number, r: number, colour: string) => {
		pen.fillStyle = colour;
		pen.beginPath();
		pen.arc(x, y, r, 0, Math.PI * 2);
		pen.fill();
	};
	const path = (points: readonly (readonly [number, number])[], colour: string, width: number) => {
		pen.strokeStyle = colour;
		pen.lineWidth = width;
		pen.lineCap = pen.lineJoin = "round";
		pen.beginPath();
		for (const [n, [x, y]] of points.entries()) {
			pen[n === 0 ? "moveTo" : "lineTo"](x, y);
		}
		pen.stroke();
	};
	/** What sends it: a circle with an arrow up. */
	const sender = (x: number, y: number, r: number, ready: number) => {
		dot(x, y, r, "#cfd3d9");
		if (ready > 0) {
			pen.globalAlpha *= ready;
			dot(x, y, r, INK);
			pen.globalAlpha /= ready;
		}
		const k = r / 27;
		path(
			[
				[x, y + 12 * k],
				[x, y - 11 * k],
			],
			WHITE,
			4 * k,
		);
		path(
			[
				[x - 10 * k, y - k],
				[x, y - 11 * k],
				[x + 10 * k, y - k],
			],
			WHITE,
			4 * k,
		);
	};
	/** One message at `y`, as large as life. */
	const draw = ({ row: [who], lines, wide, high }: Laid, y: number, alpha: number) => {
		pen.globalAlpha = alpha;
		if (who === "code" || who === "err") {
			pen.fillStyle = who === "err" ? "#2a1512" : "#1d2229";
			round(COLUMN.x + 92, y + 8, wide, high - 22, 12);
			pen.font = MONO;
			for (const [n, line] of lines.entries()) {
				let x = COLUMN.x + 120;
				for (const piece of line.split(
					/('[^']*'|\b(?:await|async|const|if|throw|new|CREATE|INDEX|CONCURRENTLY|ON|WHERE|ALTER|TABLE|ADD|COLUMN|expected|got|CONFLICT)\b|✗)/,
				)) {
					pen.fillStyle =
						who === "err"
							? /✗|CONFLICT/.test(piece)
								? "#ff7a5e"
								: "#e9b7ab"
							: /^'/.test(piece)
								? "#8fe3a6"
								: /^(await|async|const|if|throw|new|[A-Z]{2,})$/.test(piece)
									? "#86b7ff"
									: "#d6dde6";
					pen.fillText(piece, x, y + 46 + n * 33);
					x += pen.measureText(piece).width;
				}
			}
			return;
		}
		font(500, 31);
		if (who === "me") {
			const w = wide + 52;
			pen.fillStyle = "#e3e5e9";
			round(COLUMN.x + COLUMN.w - 44 - w, y + 14, w, high - 26, 27);
			pen.fillStyle = INK;
			for (const [n, line] of lines.entries()) {
				pen.fillText(line, COLUMN.x + COLUMN.w - 44 - w + 26, y + 63 + n * SIZE);
			}
			return;
		}
		dot(COLUMN.x + 58, y + 43, 15, "#c9cdd3");
		pen.fillStyle = "#4a4e55";
		for (const [n, line] of lines.entries()) {
			pen.fillText(line, COLUMN.x + 92, y + 54 + n * SIZE);
		}
	};
	/** A message from further away: its words are lines. */
	const bars = ({ row: [who], lines, wide, high }: Laid, y: number, z: number) => {
		if (who === "code" || who === "err") {
			pen.fillStyle = who === "err" ? "#5a2a20" : "#3a424d";
			round(MIDDLE - (COLUMN.w / 2 - 92) * z, y + 8 * z, wide * z, (high - 22) * z, 12 * z);
			return;
		}
		const bar = (wide + (who === "me" ? 52 : 0)) * z;
		const left = who === "me" ? MIDDLE + (COLUMN.w / 2 - 44) * z - bar : MIDDLE - (COLUMN.w / 2 - 92) * z;
		if (who === "me") {
			pen.fillStyle = "#e3e5e9";
			round(left, y + 14 * z, bar, (high - 26) * z, 27 * z);
		}
		pen.fillStyle = who === "me" ? "#6c7178" : "#8c929a";
		for (const [n_, _] of lines.entries()) {
			const inset = who === "me" ? 26 * z : 0;
			round(left + inset, y + (36 + n_ * SIZE) * z, bar - inset * 2, Math.max(1, 20 * z), 4 * z);
		}
	};
	/** A chat from as far away as `z`: `topOf` of each of its messages, scrolled down by `down`. */
	const column = (
		z: number,
		w: number,
		white: number,
		say: (n: number) => Laid,
		topOf: (n: number) => number,
		down: number,
	) => {
		if (white > 0) {
			pen.globalAlpha = white;
			pen.fillStyle = WHITE;
			pen.fillRect(MIDDLE - w / 2, -10, w, 1100);
			pen.globalAlpha = 1;
		}
		const toY = (y: number) => 540 + (y - down - 540) * z;
		if (z <= 0.045) {
			const grain = 1 - part(z, 0.02, LEAST);
			for (let y = 0; y < 1080 && grain > 0; y += 2) {
				const one = Math.floor((y - 540 + down) / z / 90);
				pen.globalAlpha = (0.35 + 0.3 * dice(one)) * grain;
				pen.fillStyle = "#6c7178";
				pen.fillRect(dice(one + 900) < 0.42 ? MIDDLE : MIDDLE - w / 2, y, w / 2, 1.4);
			}
			pen.globalAlpha = 1;
			return;
		}
		let first = 0;
		while (first < MANY && toY(topOf(first + 1)) < 0) {
			first++;
		}
		if (z > 0.28) {
			pen.save();
			pen.translate(MIDDLE, 540);
			pen.scale(z, z);
			pen.translate(-MIDDLE, -540);
			for (let one = first; one < MANY && toY(topOf(one)) < 1080; one++) {
				draw(say(one), topOf(one) - down, 1);
			}
			pen.restore();
			pen.globalAlpha = 1;
			return;
		}
		for (let one = first; one < MANY && toY(topOf(one)) < 1080; one++) {
			bars(say(one), toY(topOf(one)), z);
		}
	};

	// ---- The tool around it

	/** When each thread is in the list, the first as its prompt is sent. */
	const comes = [beats.send + 0.12, ...beats.threads];
	const newest = (s: number) => comes.findLastIndex((when) => s >= when);
	const open = (s: number) => (s >= beats.asks[0]! - 0.06 ? ASKED_IN : Math.max(0, newest(s)));
	const short = (words: string, wide: number) => {
		if (pen.measureText(words).width <= wide) {
			return words;
		}
		let fits = words;
		while (pen.measureText(`${fits}…`).width > wide) {
			fits = fits.slice(0, -1);
		}
		return `${fits.trimEnd()}…`;
	};
	/** The list on the left, `there` of it: as one steps back it goes off to its side. */
	const list = (s: number, there: number) => {
		pen.save();
		pen.translate(-LIST.w * 1.2 * (1 - there), 0);
		pen.fillStyle = "#eceef1";
		pen.fillRect(-60, 0, LIST.w + 60, 1080);
		pen.fillStyle = FAINT;
		pen.fillRect(LIST.w - 2, 0, 2, 1080);
		for (const n of [0, 1, 2]) {
			dot(48 + n * 34, 48, 9.5, "#c8ccd3");
		}
		// To start a new one: pressed again and again.
		const pressed = Math.max(0, ...beats.threads.map((when) => (s >= when ? 1 - part(s, when, when + 0.16) : 0)));
		pen.globalAlpha = 0.55 + 0.45 * pressed;
		pen.fillStyle = pressed > 0 ? "#cfd4db" : "#e1e4e8";
		round(20, 100, LIST.w - 42, 64, 14);
		pen.globalAlpha = 1;
		path(
			[
				[50, 132],
				[72, 132],
			],
			INK,
			3.4,
		);
		path(
			[
				[61, 121],
				[61, 143],
			],
			INK,
			3.4,
		);
		font(650, 28);
		pen.fillStyle = INK;
		pen.fillText("New thread", 92, 142);
		// The project they are all in.
		path(
			[
				[49, 219],
				[49, 238],
				[73, 238],
				[73, 223],
				[61, 223],
				[57, 218],
				[49, 218],
			],
			DIM,
			2.8,
		);
		font(600, 25);
		pen.fillStyle = DIM;
		pen.fillText(PROJECT, 90, 238);
		const now = open(s);
		for (const [n, name] of THREADS.entries()) {
			const own = comes[n]!;
			const first = n === 0;
			if (s < own && !first) {
				continue;
			}
			// Those that came after it push it down.
			const below = comes.reduce((sum, when, one) => sum + (one > n ? out(part(s, when, when + 0.16)) : 0), 0);
			const y = LIST.top + below * LIST.row;
			if (y > 1110) {
				continue;
			}
			const k = first ? 1 : out(part(s, own, own + 0.16));
			pen.globalAlpha = k;
			if (n === now) {
				pen.fillStyle = "#d9dde2";
				round(20, y - 36, LIST.w - 42, 54, 13);
			}
			font(n === now ? 600 : 500, 27);
			pen.fillStyle = n === now ? INK : "#5a606a";
			pen.fillText(short(first && s < own ? "New thread" : name, 292), 48, y);
			// Something is going on in it, or was, and nobody has looked.
			const busy = n === now ? s > beats.send : (n * 5) % 4 === 0;
			if (busy) {
				const turn = s * 7 + n;
				pen.strokeStyle = n === now ? "#7d838d" : "#a9aeb7";
				pen.lineWidth = 3;
				pen.lineCap = "round";
				pen.beginPath();
				pen.arc(LIST.w - 56, y - 9, 9, turn, turn + 4.4);
				pen.stroke();
			} else if (n !== now) {
				dot(LIST.w - 56, y - 9, 6.5, "#3f7df6");
			}
			pen.globalAlpha = 1;
		}
		pen.restore();
	};
	/** The bar above it, with the name of the thread. */
	const bar = (name: string, there: number) => {
		pen.globalAlpha = there;
		pen.fillStyle = WHITE;
		pen.fillRect(LIST.w, 0, 1920 - LIST.w, HEAD);
		pen.fillStyle = FAINT;
		pen.fillRect(LIST.w, HEAD - 2, 1920 - LIST.w, 2);
		font(650, 29);
		pen.fillStyle = INK;
		pen.fillText(name, LIST.w + 48, 57);
		for (const spot of [0, 1, 2]) {
			dot(1834 + spot * 14, 47, 3.6, "#9aa0a8");
		}
		pen.globalAlpha = 1;
	};
	/** What is written so far: a line each, and whether it is being written just then. */
	const written = (s: number) => {
		const [[a, b], [c, d]] = [beats.typing, beats.twist] as unknown as [[number, number], [number, number]];
		const first = PROMPT.slice(0, Math.round(PROMPT.length * part(s, a, b)));
		const then = TWIST.slice(0, Math.round(TWIST.length * part(s, c, d)));
		return { lines: `${first}${then}`.split("\n"), busy: (s > a && s < b) || (s > c && s < d) };
	};
	/** Where one writes: large and in the middle; once it is sent it goes to the foot, and what was written to its place. */
	const field = (s: number, there: number) => {
		const k = inOut(part(s, beats.send, beats.send + 0.46));
		const foot = { x: COLUMN.x + 36 + BESIDE, y: FOOT + 18, w: COLUMN.w - 72, h: 84 };
		const from = { ...FIELD, x: FIELD.x + BESIDE };
		const [x, y, w, h] = [
			mix(from.x, foot.x, k),
			mix(from.y, foot.y, k),
			mix(from.w, foot.w, k),
			mix(from.h, foot.h, k),
		];
		pen.globalAlpha = there;
		if (k > 0.9) {
			// Nothing is seen below it.
			pen.fillStyle = WHITE;
			pen.fillRect(LIST.w, FOOT, 1920 - LIST.w, 1080 - FOOT);
		}
		pen.save();
		pen.shadowColor = `rgb(30 40 60 / ${11 * (1 - k)}%)`;
		pen.shadowBlur = 70 * sharp;
		pen.shadowOffsetY = 22 * sharp;
		pen.fillStyle = k < 0.5 ? "#ffffff" : "#eef0f2";
		round(x, y, w, h, mix(36, 42, k));
		pen.restore();
		pen.globalAlpha = there * (1 - k);
		pen.strokeStyle = "#d6dadf";
		pen.lineWidth = 2;
		pen.beginPath();
		pen.roundRect(x, y, w, h, 36);
		pen.stroke();
		pen.globalAlpha = there * k;
		pen.fillStyle = "#eef0f2";
		round(x, y, w, h, 42);
		const { lines, busy } = written(held(s));
		const empty = lines.length === 1 && lines[0] === "";
		pen.globalAlpha = there;
		sender(mix(x + w - 66, x + w - 44, k), mix(y + h - 62, y + h / 2, k), mix(32, 27, k), empty ? 0 : 1);
		pen.globalAlpha = there * (1 - k);
		path(
			[
				[x + 48, y + h - 62],
				[x + 76, y + h - 62],
			],
			DIM,
			3.6,
		);
		path(
			[
				[x + 62, y + h - 76],
				[x + 62, y + h - 48],
			],
			DIM,
			3.6,
		);
		pen.globalAlpha = there * k;
		font(500, 29);
		pen.fillStyle = "#9aa0a8";
		pen.fillText("Message", x + 36, y + 52);
		if (k >= 1) {
			return;
		}
		// What was written: on its way it is a message.
		const row = said[0]!;
		const bubble = { w: row.wide + 52, y: HEAD + 10 };
		const to = { x: COLUMN.x + COLUMN.w - 44 - bubble.w + 26 + BESIDE, y: bubble.y + 63 };
		pen.globalAlpha = there * part(k, 0.35, 1);
		pen.fillStyle = "#e3e5e9";
		const start = { x: from.x + 50, y: from.y + 92 };
		round(
			mix(start.x - 30, to.x - 26, k),
			mix(start.y - 66, bubble.y + 14, k),
			mix(900, bubble.w, k),
			mix(250, row.high - 26, k),
			27,
		);
		pen.globalAlpha = there;
		const size = mix(FIELD.size, 31, k);
		font(500, size);
		const line = mix(FIELD.line, SIZE, k);
		const [tx, ty] = [mix(start.x, to.x, k), mix(start.y, to.y, k)];
		if (empty) {
			pen.fillStyle = "#a9afb8";
			pen.fillText("Ask for anything", tx + 14, ty);
		}
		pen.fillStyle = INK;
		for (const [n, words] of lines.entries()) {
			pen.fillText(words, tx, ty + n * line);
		}
		if (s < beats.send && (busy || s % 0.5 < 0.27)) {
			const last = lines.length - 1;
			const right = pen.measureText(lines[last]!).width;
			pen.fillRect(tx + right + 5, ty + last * line - size * 0.82, 3.6, size * 1.08);
		}
		pen.globalAlpha = 1;
	};
	/** Whose tool it is: a pointer that goes to what the tool says, and then only to "New thread". */
	const pointer = (s: number) => {
		const [says, first, gone] = [beats.notice + 0.6, beats.threads[0]!, beats.asks[0]!];
		if (s < beats.notice + 0.05 || s > gone + 0.2) {
			return;
		}
		const start = [1620, 1010] as const;
		const pill = [1390, 838] as const;
		const fresh = [262, 146] as const;
		const [a, b, c] = [
			soft(part(s, beats.notice + 0.05, says - 0.06)),
			inOut(part(s, says + 0.1, first - 0.04)),
			soft(part(s, gone - 0.1, gone + 0.2)),
		];
		const x = mix(mix(mix(start[0], pill[0], a), fresh[0], b), 330, c);
		const y = mix(mix(mix(start[1], pill[1], a), fresh[1], b), 330, c);
		const down = Math.max(0, ...[says, ...beats.threads].map((when) => 1 - Math.abs(s - when) / 0.05));
		pen.save();
		pen.globalAlpha = part(s, beats.notice + 0.05, beats.notice + 0.2) * (1 - c);
		pen.translate(x, y);
		pen.scale(1.9 - 0.24 * down, 1.9 - 0.24 * down);
		pen.shadowColor = "rgb(0 0 0 / 30%)";
		pen.shadowBlur = 9 * sharp;
		pen.shadowOffsetY = 3 * sharp;
		pen.beginPath();
		for (const [px, py] of [
			[0, 0],
			[0, 22.5],
			[5.3, 17.7],
			[8.7, 25.4],
			[12.2, 23.9],
			[8.9, 16.4],
			[16, 16],
		] as const) {
			pen.lineTo(px, py);
		}
		pen.closePath();
		pen.fillStyle = "#111317";
		pen.fill();
		pen.shadowColor = "transparent";
		pen.strokeStyle = "#ffffff";
		pen.lineWidth = 1.5;
		pen.lineJoin = "round";
		pen.stroke();
		pen.restore();
	};

	return (s) => {
		canvas.style.display = s < beats.tool || s >= until ? "none" : "block";
		if (s < beats.tool || s >= until) {
			return;
		}
		pen.setTransform(sharp, 0, 0, sharp, 0, 0);
		pen.globalAlpha = 1;
		pen.clearRect(0, 0, 1920, 1080);
		pen.textBaseline = "alphabetic";
		pen.fillStyle = PAPER;
		pen.fillRect(0, 0, 1920, 1080);

		// Evenly to the eye: as many times smaller in each moment as in the one before.
		// In two moves: until there are many of them, and then until each is a string.
		const [near, far] = [beats.away + 0.9, beats.string - 0.95];
		const z = Math.exp(
			Math.log(0.25) * soft(part(s, beats.away, near)) +
				Math.log(0.84) * part(s, near - 0.25, far + 0.25) +
				Math.log(LEAST / 0.25 / 0.84) * inOut(part(s, far, beats.string)),
		);
		/** How much of the tool is there: it is gone as soon as one steps back. */
		const frame = part(z, 0.78, 1);
		const sideways = SIDE * soft(part(s, far - 0.1, beats.string)) + BESIDE * soft(frame);
		if (frame > 0) {
			pen.globalAlpha = frame;
			pen.fillStyle = WHITE;
			pen.fillRect(LIST.w - 300 * (1 - frame), 0, 1920, 1080);
			pen.globalAlpha = 1;
		}
		const n = count(s);
		const there = topOf(n);
		const noticed = out(part(s, beats.notice, beats.notice + 0.2));
		const goes = Math.max(0, s - beats.away - 0.15);
		const asking = s >= beats.asks[0]!;
		// The notice takes its room below the last of them; what is said after it, further down.
		const shift = Math.min(HEAD + 10, FOOT - 16 - there - (asking ? 0 : 92 * noticed)) - 420 * goes ** 1.3;
		/** How far from the middle of the picture a message is, from as far away as one stands. */
		const toY = (y: number) => 540 + (y + shift - 540) * z;
		const w = Math.max(5, COLUMN.w * z);
		const white = 1 - part(z, 0.05, LEAST);
		/** From one of them to the next: they come in from the sides as one steps back, and don't quite meet. */
		const step = 1060 * z + APART * (1 - z) + 1500 * z ** 5;
		for (const { k, say, tops: own } of z < 1 ? others : []) {
			const x = MIDDLE + sideways + k * step;
			if (x < -w || x > 1920 + w) {
				continue;
			}
			pen.save();
			pen.translate(x - MIDDLE, 0);
			column(
				z,
				w,
				white,
				say,
				(one) => own[one]!,
				own[HALT + k * 9]! - FOOT + 200 + (520 + 260 * dice(k + 40)) * goes ** 1.3,
			);
			pen.restore();
		}
		pen.save();
		pen.translate(sideways, 0);
		if (white > 0) {
			pen.globalAlpha = white;
			pen.fillStyle = WHITE;
			pen.fillRect(MIDDLE - w / 2, -10, w, 1100);
			pen.globalAlpha = 1;
		}
		/** The new threads are looked at one after the other, each for a moment. */
		const looks = s >= beats.threads[0]! && !asking ? newest(s) : -1;
		if (s >= beats.send + 0.46 && looks < 0) {
			// Up close there are as many as were said; from further away it goes on below as well: there is no end to it.
			const last = z < 1 ? MANY : Math.ceil(n);
			let first = 0;
			while (first < last && toY(tops[first + 1]!) < (z === 1 ? HEAD : 0)) {
				first++;
			}
			if (z > 0.28) {
				pen.save();
				pen.beginPath();
				pen.rect(-900, z === 1 ? HEAD : 0, 3720, z === 1 ? FOOT - HEAD : 1080);
				pen.clip();
				pen.translate(MIDDLE, 540);
				pen.scale(z, z);
				pen.translate(-MIDDLE, -540);
				const fast =
					part(s, beats.rows.at(-1)!, beats.rows.at(-1)! + 0.2) * (1 - part(s, beats.notice - 0.06, beats.notice));
				for (let one = first; one < last; one++) {
					if (toY(tops[one]!) > 1080) {
						break;
					}
					const comes = z === 1 && one > 0 && one === Math.ceil(n) - 1 ? clamp(n - one) : 1;
					draw(at(one), tops[one]! + shift, comes * (1 - 0.35 * fast));
				}
				if (noticed > 0 && !asking) {
					font(650, 28);
					const wide = pen.measureText(NOTICE).width + 64;
					const y = there + shift + 14 + 14 * (1 - noticed);
					const pressed = 1 - Math.min(1, Math.abs(s - beats.notice - 0.6) / 0.07);
					pen.globalAlpha = noticed;
					pen.fillStyle = pressed > 0 ? "#4a4e55" : INK;
					round(MIDDLE - wide / 2 + 5 * pressed, y + 1.5 * pressed, wide - 10 * pressed, 68 - 3 * pressed, 34);
					pen.fillStyle = WHITE;
					pen.fillText(NOTICE, MIDDLE - wide / 2 + 32, y + 44);
					pen.globalAlpha = 1;
				}
				pen.restore();
			} else if (z > 0.045) {
				for (let one = first; one < last; one++) {
					const y = toY(tops[one]!);
					if (y > 1080) {
						break;
					}
					bars(at(one), y, z);
				}
			} else {
				const grain = 1 - part(z, 0.02, LEAST);
				for (let y = 0; y < 1080 && grain > 0; y += 2) {
					const one = Math.floor((y - 540) / z / 90);
					pen.globalAlpha = (0.35 + 0.3 * dice(one)) * grain;
					pen.fillStyle = "#6c7178";
					pen.fillRect(dice(one + 900) < 0.42 ? MIDDLE : MIDDLE - w / 2, y, w / 2, 1.4);
				}
				pen.globalAlpha = 1;
			}
		}
		if (looks > 0) {
			const { say, tops: own } = others[(looks * 3) % others.length]!;
			const k = out(part(s, comes[looks]!, comes[looks]! + 0.12));
			pen.save();
			pen.beginPath();
			pen.rect(-900, HEAD, 3720, FOOT - HEAD);
			pen.clip();
			pen.globalAlpha = 1;
			column(1, COLUMN.w, 0, say, (one) => own[one]!, own[30 + looks * 17]! - 150 - 90 * (1 - k));
			pen.restore();
		}
		pen.restore();

		// The tool's own parts, over what scrolls below them.
		if (frame > 0) {
			const long = Math.max(20, 780 * (780 / (780 + there * (1 + 9 * part(s, beats.rows[4]!, beats.notice)))));
			if (s > beats.rows[2]! && looks < 0) {
				pen.globalAlpha = frame * part(s, beats.rows[2]!, beats.rows[2]! + 0.3);
				pen.fillStyle = "#b9bec6";
				round(1898, FOOT - 6 - long, 9, long, 5);
			}
			const now = open(s);
			bar(s < comes[0]! ? "New thread" : THREADS[now]!, frame);
			field(s, frame);
			list(s, soft(frame));
			pointer(s);
		}
		// The threads.
		const thin = part(z, 0.05, LEAST) ** 1.2;
		if (thin > 0) {
			pen.globalAlpha = thin;
			pen.strokeStyle = "#0c0d10";
			pen.lineWidth = 5;
			pen.beginPath();
			for (const k of [0, ...OTHERS]) {
				for (let y = -10; y <= 1090; y += 20) {
					const x = MIDDLE + sideways + k * step + swing(beats, s, y, k);
					if (y < 0) {
						pen.moveTo(x, y);
					} else {
						pen.lineTo(x, y);
					}
				}
			}
			pen.stroke();
		}
		pen.globalAlpha = 1;
	};
}
