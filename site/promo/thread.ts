// What the same work is in chats: message below message, faster and faster. One steps back, and there are nine of them;
// each becomes a string. They are wound up, and they snap: the grid was behind them all along.
import { clamp, dice, inOut, mix, out, part, soft } from "./easing.ts";

/** Who says it, and what: the person, the assistant, its code, or what went wrong. */
type Row = readonly ["me" | "ai" | "code" | "err", string];
type Beats = {
	readonly rows: readonly number[];
	readonly asks: readonly number[];
	readonly notice: number;
	/** One steps back: until there are many of them, and then further and further. */
	readonly away: number;
	/** What is left of each is a string, and it is plucked. */
	readonly string: number;
	readonly snap: number;
};
const NAME = "ticket-shop";
/** It starts with these, one on each beat and then more and more. */
const ROWS: readonly Row[] = [
	["me", "Two buyers got seat 14C. How?"],
	["ai", "Race condition in holdSeat(). Both reads see status = 'free'."],
	[
		"code",
		"await db.tx(async (tx) => {\n  const seat = await tx.seats.forUpdate(id);\n  if (seat.heldUntil > now) throw new SeatTaken(id);\n  await tx.seats.hold(id, buyer, minutes(10));\n});",
	],
	["me", "Postgres or Redis for the holds?"],
	["ai", "Postgres. One source of truth, and SKIP LOCKED is enough."],
	["me", "p95 is 840 ms under load."],
	["ai", "The index on (event_id, status) is missing."],
	["code", "CREATE INDEX CONCURRENTLY seats_free\n  ON seats (event_id) WHERE status = 'free';"],
	["me", "CI is red."],
	["err", "✗ checkout.test.ts:88\n  expected 1 order, got 2"],
	["ai", "Stripe sends the webhook twice. The handler has to be idempotent."],
	["me", "Didn’t we fix that on Tuesday?"],
	["ai", "I don’t see that in this conversation."],
	["me", "Rebase it onto main first."],
	["err", "CONFLICT (content): src/seats/hold.ts"],
	["me", "Which migration was the last one?"],
	["ai", "0042_holds.sql, as far as I can tell."],
	["code", "ALTER TABLE seats\n  ADD COLUMN held_until timestamptz;"],
];
/** Two questions and their answers, one a beat: where it all comes to a halt. */
const ASK = ["What did we decide about the holds?", "Further up.", "How far up?", "4,112 messages."] as const;
const NOTICE = "This chat is getting long. Start a new one?";
/** The column: where it stands, how wide, and the middle of it, where the thread will be. */
const COLUMN = { x: 490, w: 940 } as const;
/** Where the first of them ends up as a string: on the right, so there is room for a word on the left. */
const SIDE = 530;
/** The other chats, left and right of it, and how far apart they all stand once they are strings. */
const OTHERS = [-4, -3, -2, -1, 1, 2, 3, 4] as const;
const APART = 90;
/** One after the other they are plucked, and one after the other they snap, from the middle outwards. */
const [PLUCKED, AFTER] = [0.035, 0.028];
const MIDDLE = COLUMN.x + COLUMN.w / 2;
const HEAD = 92;
/** Above the field one writes in. */
const FOOT = 918;
const FONT = "'Mona Sans', sans-serif";
/** As many as it takes until it is one line from the top of the picture to its foot. */
const MANY = 9_000;
/** How small it gets: four dots wide. */
const LEAST = 0.0052;

/** How far the two halves of the paper go to their sides, and how much they turn. */
const [LEAVES, TURNS] = [2_120, 0.07];
/** How far apart the paper is at `s`, `late` after the first string. */
const torn = (beats: Beats, s: number, late: number) =>
	1 - (1 - part(s, beats.snap + late, beats.snap + late + 0.95)) ** 1.9;
/** The middle of the left half of the paper. */
const LEFT = (MIDDLE + SIDE - 4 * APART - 400) / 2;
/** Moves something that lies on the left half of the paper along with it. */
export const onLeft = (beats: Beats, s: number) => (el: HTMLElement) => {
	const apart = torn(beats, s, (OTHERS.length / 2) * AFTER);
	el.style.transformOrigin = `${LEFT - el.offsetLeft}px ${540 - el.offsetTop}px`;
	el.style.transform = `translateX(${-apart * LEAVES}px) rotate(${-apart * TURNS}rad) ${el.style.transform}`;
};

export function thread(canvas: HTMLCanvasElement, beats: Beats): (t: number) => void {
	const sharp = window.devicePixelRatio;
	canvas.width = 1_920 * sharp;
	canvas.height = 1_080 * sharp;
	const pen = canvas.getContext("2d")!;
	const font = (weight: number, size: number) => {
		pen.font = `${weight} ${size}px ${FONT}`;
	};
	const wrapped = (words: string, wide: number): string[] => {
		const lines: string[] = [];
		let line = "";
		for (const word of words.split(" ")) {
			const longer = line === "" ? word : `${line} ${word}`;
			if (pen.measureText(longer).width > wide && line !== "") {
				lines.push(line);
				line = word;
			} else line = longer;
		}
		return [...lines, line];
	};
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
	// What is said is said again and again: nobody can read it any more, and that is the point.
	const said = ROWS.map(laid);
	const asked = ASK.map((words, n) => laid([n % 2 === 0 ? "me" : "ai", words]));
	/** How many there are when it comes to a halt: the four come after them, and then it goes on and on. */
	const HALT = 420;
	const loop = said.slice(3);
	const at = (n: number) =>
		n < said.length ? said[n]! : n >= HALT && n < HALT + 4 ? asked[n - HALT]! : loop[(n * 7) % loop.length]!;
	const tops = new Float64Array(MANY + 1);
	for (let n = 0; n < MANY; n++) tops[n + 1] = tops[n]! + at(n).high;
	/** What the other chats say: the same kind of thing, in another order. */
	const others = OTHERS.map((k) => {
		// Seven and eight have nothing in common with how many there are: none comes twice before all have.
		const say = (n: number) =>
			loop[(n * (k % 2 === 0 ? 7 : 8) + k * 4 + 60 + Math.floor(n / loop.length) * 4) % loop.length]!;
		const tops = new Float64Array(MANY + 1);
		for (let n = 0; n < MANY; n++) tops[n + 1] = tops[n]! + say(n).high;
		return { k, say, tops };
	});
	const topOf = (n: number) => {
		const whole = Math.min(MANY - 1, Math.floor(n));
		return mix(tops[whole]!, tops[whole + 1]!, clamp(n - whole));
	};
	/** How many messages are there at `s`, with a part of one while it comes. */
	const count = (s: number) => {
		const slow = beats.rows;
		if (s < slow.at(-1)!) {
			const n = slow.findLastIndex((when) => s >= when);
			return n + 1 + (n < 0 ? 0 : out(part(s, slow[n]!, slow[n]! + 0.13)));
		}
		const first = beats.asks[0]!;
		// The last ones come so fast that they are a blur; then it stands still.
		if (s < first) return mix(slow.length, HALT, inOut(part(s, slow.at(-1)!, first)));
		const n = beats.asks.findLastIndex((when) => s >= when);
		return HALT + n + out(part(s, beats.asks[n]!, beats.asks[n]! + 0.13));
	};
	const round = (x: number, y: number, w: number, h: number, r: number) => {
		pen.beginPath();
		pen.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
		pen.fill();
	};
	/** One message at `y`, as large as life; `blur`: how fast it goes by. */
	const draw = ({ row: [who], lines, wide, high }: ReturnType<typeof laid>, y: number, alpha: number) => {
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
			pen.fillStyle = "#26282c";
			for (const [n, line] of lines.entries())
				pen.fillText(line, COLUMN.x + COLUMN.w - 44 - w + 26, y + 56 + n * SIZE);
			return;
		}
		pen.fillStyle = "#c9cdd3";
		pen.beginPath();
		pen.arc(COLUMN.x + 58, y + 43, 15, 0, Math.PI * 2);
		pen.fill();
		pen.fillStyle = "#4a4e55";
		for (const [n, line] of lines.entries()) pen.fillText(line, COLUMN.x + 92, y + 54 + n * SIZE);
	};

	/** The string `k` beside the first: where it is at height `y`. They are plucked one after the other. */
	const swing = (s: number, y: number, k_: number) => {
		const since = s - beats.string - Math.abs(k_) * PLUCKED;
		if (since < 0) return 0;
		const plucked = 34 * Math.exp(-since * 6.5) * Math.cos(since * 82);
		// It is wound up until it can't be any more.
		const tight = 9 * part(s, beats.string + 0.12, beats.snap) ** 2 * Math.sin(s * 410 + k_ * 2);
		const k = y / 1_080;
		return (
			(k_ % 2 === 0 ? 1 : -1) * plucked * Math.sin(Math.PI * k) +
			tight * (Math.sin(Math.PI * k) + 0.4 * Math.sin(Math.PI * 3 * k))
		);
	};

	/** Another chat, from as far away as `z`: `topOf` of each of its messages, scrolled down by `down`. */
	const column = (
		z: number,
		w: number,
		white: number,
		say: (n: number) => ReturnType<typeof laid>,
		topOf: (n: number) => number,
		down: number,
	) => {
		if (white > 0) {
			pen.globalAlpha = white;
			pen.fillStyle = "#fbfbfc";
			pen.fillRect(MIDDLE - w / 2, -10, w, 1_100);
			pen.globalAlpha = 1;
		}
		const toY = (y: number) => 540 + (y - down - 540) * z;
		if (z <= 0.045) {
			const grain = 1 - part(z, 0.02, LEAST);
			for (let y = 0; y < 1_080 && grain > 0; y += 2) {
				const one = Math.floor((y - 540 + down) / z / 90);
				pen.globalAlpha = (0.35 + 0.3 * dice(one)) * grain;
				pen.fillStyle = "#6c7178";
				pen.fillRect(dice(one + 900) < 0.42 ? MIDDLE : MIDDLE - w / 2, y, w / 2, 1.4);
			}
			pen.globalAlpha = 1;
			return;
		}
		let first = 0;
		while (first < MANY && toY(topOf(first + 1)) < 0) first++;
		if (z > 0.28) {
			pen.save();
			pen.translate(MIDDLE, 540);
			pen.scale(z, z);
			pen.translate(-MIDDLE, -540);
			for (let one = first; one < MANY && toY(topOf(one)) < 1_080; one++) draw(say(one), topOf(one) - down, 1);
			pen.restore();
			pen.globalAlpha = 1;
			return;
		}
		for (let one = first; one < MANY && toY(topOf(one)) < 1_080; one++) bars(say(one), toY(topOf(one)), z);
	};
	/** A message from further away: its words are lines. */
	const bars = ({ row: [who], lines, wide, high }: ReturnType<typeof laid>, y: number, z: number) => {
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

	const start = beats.rows[0]!;
	return (s) => {
		const gone = s >= beats.snap;
		const apart = gone ? part(s, beats.snap, beats.snap + 1.1) : 0;
		canvas.style.display = s < start || apart >= 1 ? "none" : "block";
		if (s < start || apart >= 1) return;
		pen.setTransform(sharp, 0, 0, sharp, 0, 0);
		pen.globalAlpha = 1;
		pen.clearRect(0, 0, 1_920, 1_080);
		pen.textBaseline = "alphabetic";

		if (gone) {
			// Every string snaps, and what was between them is strips of paper: they fly apart, the outer ones first out.
			const ks = [...OTHERS, 0].sort((one, other) => one - other);
			const xs = ks.map((k) => MIDDLE + SIDE + k * APART);
			for (let n = 0; n <= xs.length; n++) {
				const [left, right] = [xs[n - 1] ?? -400, xs[n] ?? 2_320];
				const side = n - xs.length / 2;
				const late = (Math.abs(side) - 0.5) * AFTER;
				// Off with a jerk, and on until they are out of the picture.
				const apart = torn(beats, s, late);
				const from = clamp((left + right) / 2, 0, 1_920);
				const outer = n === 0 || n === xs.length;
				// The two halves of the paper go to their sides; every strip between two strings goes its own way.
				const away = apart * (outer ? (n === 0 ? -LEAVES : LEAVES) : (side / (xs.length / 2 - 1)) * 1_050 - 260);
				const falls = outer ? 0 : apart * (n % 2 === 0 ? 1 : -1) * (1_250 + 420 * dice(n + 7));
				pen.save();
				pen.translate(from + away, 540 + falls);
				pen.rotate(
					apart *
						(outer
							? n === 0
								? -TURNS
								: TURNS
							: (n % 2 === 0 ? 1 : -1) * (side < 0 ? -1 : 1) * (0.5 + 0.9 * dice(n + 3))),
				);
				pen.translate(-from, -540);
				pen.shadowColor = "rgb(0 0 0 / 55%)";
				pen.shadowBlur = 60 * sharp;
				pen.fillStyle = n % 2 === 0 ? "#e6e8eb" : "#dcdfe3";
				pen.beginPath();
				pen.moveTo(left, -200);
				const bend = 60 * apart * (1 - apart) * 4;
				for (let y = -200; y <= 1_280; y += 40)
					pen.lineTo(left + (n === 0 ? 0 : bend * Math.sin((y + n * 200) / 260)), y);
				for (let y = 1_280; y >= -200; y -= 40)
					pen.lineTo(right + (n === xs.length ? 0 : bend * Math.sin((y + n * 200 + 200) / 260)), y);
				pen.fill();
				pen.restore();
			}
			const since = s - beats.snap;
			// Over the dark they are threads of light.
			pen.strokeStyle = "#dff3fd";
			pen.shadowColor = "#35dcff";
			pen.shadowBlur = 26 * sharp;
			pen.lineWidth = 5;
			pen.lineCap = "round";
			for (const [n, x] of xs.entries()) {
				const own = since - Math.abs(ks[n]!) * AFTER;
				if (own <= 0) {
					// Not yet: as tight as before.
					pen.globalAlpha = 1;
					pen.shadowBlur = 0;
					pen.strokeStyle = "#0c0d10";
					pen.beginPath();
					for (let y = -10; y <= 1_090; y += 20) pen.lineTo(x + swing(s, y, ks[n]!), y);
					pen.stroke();
					pen.strokeStyle = "#dff3fd";
					pen.shadowBlur = 26 * sharp;
					continue;
				}
				const back = 1 - (1 - part(own, 0, 0.3)) ** 2;
				const cut = 540 + (dice(n + 20) - 0.5) * 520;
				for (const side of [-1, 1]) {
					pen.beginPath();
					const end = side < 0 ? 0 : 1_080;
					for (let step = 0; step <= 40; step++) {
						const k = step / 40;
						const y = mix(end, mix(cut, end, back), k);
						const curl = 95 * back * k ** 2 * Math.sin(k * 9 - own * 46 * side + n);
						if (step === 0) pen.moveTo(x + curl, y);
						else pen.lineTo(x + curl, y);
					}
					pen.globalAlpha = 1 - part(own, 0.16, 0.3);
					pen.stroke();
				}
			}
			pen.globalAlpha = 1;
			pen.shadowBlur = 0;
			return;
		}

		pen.fillStyle = "#e6e8eb";
		pen.fillRect(0, 0, 1_920, 1_080);
		// Evenly to the eye: as many times smaller in each moment as in the one before.
		// In two moves: until there are many of them, and then until each is a string.
		const [near, far] = [beats.away + 0.9, beats.string - 0.95];
		const z = Math.exp(
			Math.log(0.25) * soft(part(s, beats.away, near)) +
				Math.log(0.84) * part(s, near - 0.25, far + 0.25) +
				Math.log(LEAST / 0.25 / 0.84) * inOut(part(s, far, beats.string)),
		);
		const sideways = SIDE * soft(part(s, far - 0.1, beats.string));
		const n = count(s);
		const there = topOf(n);
		const noticed = out(part(s, beats.notice, beats.notice + 0.2));
		// The notice takes its room below the last of them; what is said after it, further down.
		const goes = Math.max(0, s - beats.away - 0.15);
		const shift = Math.min(HEAD + 10, FOOT - 16 - there) - 92 * noticed - 420 * goes ** 1.3;
		/** How far from the middle of the picture a message is, from as far away as one stands. */
		const toY = (y: number) => 540 + (y + shift - 540) * z;
		const topAt = (one: number) => tops[one]! + (one >= HALT + 4 ? 92 : 0);
		const w = Math.max(5, COLUMN.w * z);
		const white = 1 - part(z, 0.05, LEAST);
		/** From one of them to the next: they come in from the sides as one steps back, and don't quite meet. */
		const step = 1_060 * z + APART * (1 - z) + 1_500 * z ** 5;
		for (const { k, say, tops: own } of z < 1 ? others : []) {
			const x = MIDDLE + sideways + k * step;
			if (x < -w || x > 1_920 + w) continue;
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
			pen.fillStyle = "#fbfbfc";
			pen.fillRect(MIDDLE - w / 2, -10, w, 1_100);
			pen.globalAlpha = 1;
		}
		// Up close there are as many as were said; from further away it goes on below as well: there is no end to it.
		const last = z < 1 ? MANY : Math.ceil(n);
		let first = 0;
		while (first < last && toY(topAt(first + 1)) < (z === 1 ? HEAD : 0)) first++;
		if (z > 0.28) {
			pen.save();
			pen.beginPath();
			pen.rect(-500, z === 1 ? HEAD : 0, 2_920, z === 1 ? FOOT - HEAD : 1_080);
			pen.clip();
			pen.translate(MIDDLE, 540);
			pen.scale(z, z);
			pen.translate(-MIDDLE, -540);
			const fast =
				part(s, beats.rows.at(-1)!, beats.rows.at(-1)! + 0.2) *
				(1 - part(s, beats.asks[0]! - 0.06, beats.asks[0]!));
			for (let one = first; one < last; one++) {
				if (toY(topAt(one)) > 1_080) break;
				const comes = z === 1 && one === Math.ceil(n) - 1 ? clamp(n - one) : 1;
				draw(at(one), topAt(one) + shift, comes * (1 - 0.35 * fast));
			}
			if (noticed > 0) {
				font(650, 28);
				const wide = pen.measureText(NOTICE).width + 64;
				const y = there + shift + 14 + 14 * (1 - noticed);
				pen.globalAlpha = noticed;
				pen.fillStyle = "#26282c";
				round(MIDDLE - wide / 2, y, wide, 68, 34);
				pen.fillStyle = "#fbfbfc";
				pen.fillText(NOTICE, MIDDLE - wide / 2 + 32, y + 44);
				pen.globalAlpha = 1;
			}
			pen.restore();
		} else if (z > 0.045) {
			for (let one = first; one < last; one++) {
				const y = toY(topAt(one));
				if (y > 1_080) break;
				bars(at(one), y, z);
			}
		} else {
			const grain = 1 - part(z, 0.02, LEAST);
			for (let y = 0; y < 1_080 && grain > 0; y += 2) {
				const one = Math.floor((y - 540) / z / 90);
				pen.globalAlpha = (0.35 + 0.3 * dice(one)) * grain;
				pen.fillStyle = "#6c7178";
				pen.fillRect(dice(one + 900) < 0.42 ? MIDDLE : MIDDLE - w / 2, y, w / 2, 1.4);
			}
		}
		// Its head and its foot, like every other's: they are gone as soon as one steps back.
		const frame = part(z, 0.72, 1);
		if (frame > 0) {
			pen.globalAlpha = frame;
			const long = Math.max(16, 780 * (780 / (780 + there * (1 + 9 * part(s, start + 2, start + 3)))));
			pen.fillStyle = "#b9bec6";
			round(COLUMN.x + COLUMN.w - 15, FOOT - 6 - long, 8, long, 4);
			pen.fillStyle = "#fbfbfc";
			pen.fillRect(COLUMN.x, 0, COLUMN.w, HEAD);
			pen.fillRect(COLUMN.x, FOOT, COLUMN.w, 1_080 - FOOT);
			pen.fillStyle = "#dcdfe4";
			pen.fillRect(COLUMN.x, HEAD - 2, COLUMN.w, 2);
			font(650, 29);
			pen.fillStyle = "#26282c";
			pen.fillText(NAME, COLUMN.x + 44, 57);
			pen.fillStyle = "#9aa0a8";
			for (const spot of [0, 1, 2]) {
				pen.beginPath();
				pen.arc(COLUMN.x + COLUMN.w - 78 + spot * 14, 47, 3.6, 0, Math.PI * 2);
				pen.fill();
			}
			pen.fillStyle = "#eef0f2";
			round(COLUMN.x + 36, FOOT + 18, COLUMN.w - 72, 84, 42);
			font(500, 29);
			pen.fillStyle = "#9aa0a8";
			pen.fillText("Message", COLUMN.x + 72, FOOT + 70);
			pen.fillStyle = "#26282c";
			pen.beginPath();
			pen.arc(COLUMN.x + COLUMN.w - 80, FOOT + 60, 27, 0, Math.PI * 2);
			pen.fill();
			pen.strokeStyle = "#fbfbfc";
			pen.lineWidth = 4;
			pen.lineCap = pen.lineJoin = "round";
			pen.beginPath();
			pen.moveTo(COLUMN.x + COLUMN.w - 80, FOOT + 72);
			pen.lineTo(COLUMN.x + COLUMN.w - 80, FOOT + 49);
			pen.moveTo(COLUMN.x + COLUMN.w - 90, FOOT + 59);
			pen.lineTo(COLUMN.x + COLUMN.w - 80, FOOT + 49);
			pen.lineTo(COLUMN.x + COLUMN.w - 70, FOOT + 59);
			pen.stroke();
			pen.globalAlpha = 1;
		}
		pen.restore();
		// The threads.
		const thin = part(z, 0.05, LEAST) ** 1.2;
		if (thin > 0) {
			pen.globalAlpha = thin;
			pen.strokeStyle = "#0c0d10";
			pen.lineWidth = 5;
			pen.beginPath();
			for (const k of [0, ...OTHERS])
				for (let y = -10; y <= 1_090; y += 20) {
					const x = MIDDLE + sideways + k * step + swing(s, y, k);
					if (y < 0) pen.moveTo(x, y);
					else pen.lineTo(x, y);
				}
			pen.stroke();
		}
		pen.globalAlpha = 1;
	};
}
