// A message in a chat: its words in lines, and how they are drawn, up close and from further away.

import { BUBBLE, box, COLUMN, dot, font, INK, MIDDLE, pen, widthOf } from "./pen.ts";
import type { Row, Who } from "./words.ts";

export interface Message {
	readonly who: Who;
	readonly lines: readonly string[];
	/** How wide the longest line is, and how high all of it with the room around it. */
	readonly wide: number;
	readonly high: number;
}
/** How far it is from one line to the next, of words and of code. */
export const LINE = 42;
const CODE_LINE = 33;
const isCode = (who: Who) => who === "code" || who === "err";
/** What the person says ends so far from the right of the column. */
export const RIGHT = COLUMN.x + COLUMN.w - 44;
/** What the assistant says, and its code, begins here. */
const LEFT = COLUMN.x + 92;

const inWords = () => font(500, 31);
const inCode = () => {
	pen.font = "500 23px 'Niphra Mono', monospace";
};
/** `words` in lines no wider than `wide`. */
function wrapped(words: string, wide: number): string[] {
	const lines: string[] = [];
	let line = "";
	for (const word of words.split(" ")) {
		const longer = line === "" ? word : `${line} ${word}`;
		if (line !== "" && widthOf(longer) > wide) {
			lines.push(line);
			line = word;
		} else {
			line = longer;
		}
	}
	return [...lines, line];
}
const widest = (lines: readonly string[]) => Math.max(...lines.map(widthOf));
/** Breaks it into lines; its letters have to be there by then. */
export function lay([who, words]: Row): Message {
	const paragraphs = words.split("\n");
	if (isCode(who)) {
		inCode();
		return { who, lines: paragraphs, wide: widest(paragraphs) + 56, high: paragraphs.length * CODE_LINE + 62 };
	}
	inWords();
	const [wide, room] = who === "me" ? [640, 62] : [760, 44];
	const lines = paragraphs.flatMap((one) => wrapped(one, wide));
	return { who, lines, wide: widest(lines), high: lines.length * LINE + room };
}

/** What of a line of code has a colour of its own: something in quotes, a word of the language, or what went wrong. */
const PIECES =
	/(?<piece>'[^']*'|\b(?:await|async|const|if|throw|new|CREATE|INDEX|CONCURRENTLY|ON|WHERE|ALTER|TABLE|ADD|COLUMN|expected|got|CONFLICT)\b|✗)/u;
const WRONG = /✗|CONFLICT/u;
const WORD = /^(?:await|async|const|if|throw|new|[A-Z]{2,})$/u;
function colourOf(piece: string, who: Who): string {
	if (who === "err") {
		return WRONG.test(piece) ? "#ff7a5e" : "#e9b7ab";
	}
	if (piece.startsWith("'")) {
		return "#8fe3a6";
	}
	return WORD.test(piece) ? "#86b7ff" : "#d6dde6";
}
function drawCode({ who, lines, wide, high }: Message, y: number): void {
	pen.fillStyle = who === "err" ? "#2a1512" : "#1d2229";
	box(LEFT, y + 8, wide, high - 22, 12);
	inCode();
	for (const [n, line] of lines.entries()) {
		let x = LEFT + 28;
		for (const piece of line.split(PIECES)) {
			pen.fillStyle = colourOf(piece, who);
			pen.fillText(piece, x, y + 46 + n * CODE_LINE);
			x += widthOf(piece);
		}
	}
}
const write = (lines: readonly string[], x: number, y: number) => {
	for (const [n, line] of lines.entries()) {
		pen.fillText(line, x, y + n * LINE);
	}
};
/** Draws it at height `y`, as large as life. */
export function drawMessage(message: Message, y: number, alpha: number): void {
	const { who, lines, wide, high } = message;
	pen.globalAlpha = alpha;
	if (isCode(who)) {
		drawCode(message, y);
		return;
	}
	inWords();
	if (who === "me") {
		const left = RIGHT - wide - 52;
		pen.fillStyle = BUBBLE;
		box(left, y + 14, wide + 52, high - 26, 27);
		pen.fillStyle = INK;
		write(lines, left + 26, y + 63);
	} else {
		dot(COLUMN.x + 58, y + 43, 15, "#c9cdd3");
		pen.fillStyle = "#4a4e55";
		write(lines, LEFT, y + 54);
	}
}
/** Draws it from as far away as `z`: its words are bars. */
export function drawFar({ who, lines, wide, high }: Message, y: number, z: number): void {
	const left = MIDDLE + (LEFT - MIDDLE) * z;
	if (isCode(who)) {
		pen.fillStyle = who === "err" ? "#5a2a20" : "#3a424d";
		box(left, y + 8 * z, wide * z, (high - 22) * z, 12 * z);
		return;
	}
	const bars = (from: number) => {
		for (const n of lines.keys()) {
			box(from, y + (36 + n * LINE) * z, wide * z, Math.max(1, 20 * z), 4 * z);
		}
	};
	if (who === "me") {
		const w = (wide + 52) * z;
		const own = MIDDLE + (RIGHT - MIDDLE) * z - w;
		pen.fillStyle = BUBBLE;
		box(own, y + 14 * z, w, (high - 26) * z, 27 * z);
		pen.fillStyle = "#6c7178";
		bars(own + 26 * z);
	} else {
		pen.fillStyle = "#8c929a";
		bars(left);
	}
}
