// What the same project is in a chat: message below message, faster and faster, until what is left of it is a thread. It
// is wound up, it snaps, and the two halves of the picture go apart: the grid was behind it all along.
import { clamp, dice, inOut, mix, out, part, soft } from "./easing.ts";

/** Who says it, and what. `day`: a day begins. */
type Row = readonly ["me" | "ai" | "day", string];
export type Chat = {
	readonly name: string;
	/** It starts with these, one on each beat and then more and more. */
	readonly rows: readonly Row[];
	/** Two questions and their answers, one a beat: where it all comes to a halt. */
	readonly ask: readonly [string, string, string, string];
};
type Beats = {
	readonly rows: readonly number[];
	readonly asks: readonly number[];
	readonly notice: number;
	/** One steps back, further and further. */
	readonly away: number;
	/** What is left is a string, and it is plucked. */
	readonly string: number;
	readonly snap: number;
};
const NOTICE = "This chat is getting long. Start a new one?";
/** The column: where it stands, how wide, and the middle of it, where the thread will be. */
const COLUMN = { x: 1_030, w: 780 } as const;
export const MIDDLE = COLUMN.x + COLUMN.w / 2;
const HEAD = 92;
/** Above the field one writes in. */
const FOOT = 918;
const FONT = "'Mona Sans', sans-serif";
/** As many as it takes until it is one line from the top of the picture to its foot. */
const MANY = 9_000;
/** How small it gets: four dots wide. */
const LEAST = 0.0052;

export function thread(canvas: HTMLCanvasElement, chat: Chat, beats: Beats): (s: number) => void {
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
	const laid = (row: Row) => {
		const lines = wrapped(row[1], row[0] === "me" ? 520 : 640);
		return {
			row,
			lines,
			wide: Math.max(...lines.map((line) => pen.measureText(line).width)),
			high: row[0] === "day" ? 74 : lines.length * SIZE + (row[0] === "me" ? 62 : 44),
		};
	};
	// What is said is said again and again: nobody can read it any more, and that is the point.
	const said = chat.rows.map(laid);
	const asked = chat.ask.map((words, n) => laid([n % 2 === 0 ? "me" : "ai", words]));
	/** How many there are when it comes to a halt: the four come after them, and then it goes on and on. */
	const HALT = 420;
	const loop = said.slice(6).filter(({ row: [who] }) => who !== "day");
	const at = (n: number) =>
		n < said.length ? said[n]! : n >= HALT && n < HALT + 4 ? asked[n - HALT]! : loop[(n * 7) % loop.length]!;
	const tops = new Float64Array(MANY + 1);
	for (let n = 0; n < MANY; n++) tops[n + 1] = tops[n]! + at(n).high;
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
		if (who === "day") {
			font(600, 23);
			pen.fillStyle = "#9aa0a8";
			pen.textAlign = "center";
			pen.fillText(lines[0]!, MIDDLE, y + 45);
			pen.textAlign = "left";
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

	/** The string: where it is at height `y`. */
	const swing = (s: number, y: number) => {
		const since = s - beats.string;
		if (since < 0) return 0;
		const plucked = 34 * Math.exp(-since * 6.5) * Math.cos(since * 82);
		// It is wound up until it can't be any more.
		const tight = 9 * part(s, beats.string + 0.12, beats.snap) ** 2 * Math.sin(s * 410);
		const k = y / 1_080;
		return plucked * Math.sin(Math.PI * k) + tight * (Math.sin(Math.PI * k) + 0.4 * Math.sin(Math.PI * 3 * k));
	};

	return (s) => {
		const gone = s >= beats.snap;
		const apart = gone ? 1 - (1 - part(s, beats.snap, beats.snap + 0.5)) ** 3.4 : 0;
		canvas.style.display = s < 0 || apart >= 1 ? "none" : "block";
		if (s < 0 || apart >= 1) return;
		pen.setTransform(sharp, 0, 0, sharp, 0, 0);
		pen.globalAlpha = 1;
		pen.clearRect(0, 0, 1_920, 1_080);
		pen.textBaseline = "alphabetic";

		if (gone) {
			// Two halves of paper, with the edge the string had, and what is left of the string.
			for (const side of [-1, 1]) {
				const away = side * apart * (side < 0 ? MIDDLE + 90 : 1_920 - MIDDLE + 90);
				pen.save();
				pen.translate(away, 0);
				pen.rotate(side * apart * 0.05);
				pen.shadowColor = "rgb(0 0 0 / 55%)";
				pen.shadowBlur = 90 * sharp;
				pen.fillStyle = "#e6e8eb";
				pen.beginPath();
				pen.moveTo(MIDDLE, -200);
				// Pulled apart from where the string was: the middle goes first.
				for (let y = -200; y <= 1_280; y += 40)
					pen.lineTo(MIDDLE + side * 260 * apart * (1 - apart) * Math.sin(Math.PI * clamp((y + 200) / 1_480)), y);
				pen.lineTo(side < 0 ? -400 : 2_320, 1_280);
				pen.lineTo(side < 0 ? -400 : 2_320, -200);
				pen.fill();
				pen.restore();
			}
			const since = s - beats.snap;
			const back = 1 - (1 - part(since, 0, 0.3)) ** 2;
			// Over the dark it is a thread of light.
			pen.strokeStyle = "#dff3fd";
			pen.shadowColor = "#35dcff";
			pen.shadowBlur = 26 * sharp;
			pen.lineWidth = 5;
			pen.lineCap = "round";
			for (const side of [-1, 1]) {
				pen.beginPath();
				const end = side < 0 ? 0 : 1_080;
				for (let n = 0; n <= 40; n++) {
					const k = n / 40;
					const y = mix(end, mix(540, end, back), k);
					const curl = 95 * back * k ** 2 * Math.sin(k * 9 - since * 46 * side);
					if (n === 0) pen.moveTo(MIDDLE + curl, y);
					else pen.lineTo(MIDDLE + curl, y);
				}
				pen.globalAlpha = 1 - part(since, 0.16, 0.3);
				pen.stroke();
			}
			pen.globalAlpha = 1;
			pen.shadowBlur = 0;
			return;
		}

		pen.fillStyle = "#e6e8eb";
		pen.fillRect(0, 0, 1_920, 1_080);
		// Evenly to the eye: as many times smaller in each moment as in the one before.
		const z = Math.exp(Math.log(LEAST) * soft(part(s, beats.away, beats.string)));
		const n = count(s);
		const there = topOf(n);
		const noticed = out(part(s, beats.notice, beats.notice + 0.2));
		// The notice takes its room below the last of them; what is said after it, further down.
		const shift = Math.min(HEAD + 10, FOOT - 16 - there) - 92 * noticed;
		/** How far from the middle of the picture a message is, from as far away as one stands. */
		const toY = (y: number) => 540 + (y + shift - 540) * z;
		const topAt = (one: number) => tops[one]! + (one >= HALT + 4 ? 92 : 0);
		const w = Math.max(5, COLUMN.w * z);
		const white = 1 - part(z, 0.05, LEAST);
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
			pen.rect(0, z === 1 ? HEAD : 0, 1_920, z === 1 ? FOOT - HEAD : 1_080);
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
				const {
					row: [who],
					lines,
					wide,
					high,
				} = at(one);
				if (who === "day") continue;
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
			const long = Math.max(16, 780 * (780 / (780 + there * (1 + 9 * part(s, 1, 2)))));
			pen.fillStyle = "#b9bec6";
			round(COLUMN.x + COLUMN.w - 15, FOOT - 6 - long, 8, long, 4);
			pen.fillStyle = "#fbfbfc";
			pen.fillRect(COLUMN.x, 0, COLUMN.w, HEAD);
			pen.fillRect(COLUMN.x, FOOT, COLUMN.w, 1_080 - FOOT);
			pen.fillStyle = "#dcdfe4";
			pen.fillRect(COLUMN.x, HEAD - 2, COLUMN.w, 2);
			font(650, 29);
			pen.fillStyle = "#26282c";
			pen.fillText(chat.name, COLUMN.x + 44, 57);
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
		// The thread.
		const thin = part(z, 0.05, LEAST) ** 1.2;
		if (thin > 0) {
			pen.globalAlpha = thin;
			pen.strokeStyle = "#0c0d10";
			pen.lineWidth = 5;
			pen.beginPath();
			for (let y = -10; y <= 1_090; y += 20) {
				const x = MIDDLE + swing(s, y);
				if (y < 0) pen.moveTo(x, y);
				else pen.lineTo(x, y);
			}
			pen.stroke();
		}
		pen.globalAlpha = 1;
	};
}
