// The sheet all of it is drawn on, with what is measured once for that: how large it is, and where each message of the chat
// stands. And how the chat is looked at: from close by at first, then from further and further away.
import type { Box } from "../../../geometry.ts";
import { sure } from "../../../sure.ts";
import { mix, part, soft } from "../easing.ts";
import { font, type Pen } from "./pen.ts";
import { ASKED, ROWS, type Row } from "./talk.ts";

/** A message as large as life: `x` counts from the middle of the chat, `y` from its top. */
export type Message = Box & { readonly row: Row; readonly lines: readonly string[] };
export interface Sheet {
	readonly pen: Pen;
	readonly width: number;
	readonly height: number;
	/** As narrow as a phone. */
	readonly slim: boolean;
	/** Whether nothing is to move on it by itself. */
	readonly still: boolean;
	/** How wide the list beside the chat is; on a phone there is no room for one. */
	readonly list: number;
	/** The chat: how wide and how long it is, how large its letters are, and its messages. */
	readonly wide: number;
	readonly long: number;
	readonly size: number;
	readonly column: readonly Message[];
}
/** In letters: from one line of a message to the next, and between two messages. */
export const [LINE, GAP] = [1.3, 0.72] as const;

/** Makes the canvas as sharp as the screen, and measures what stands on it. */
export function sheetOf(canvas: HTMLCanvasElement, pen: Pen, still: boolean): Sheet {
	const { width, height } = canvas.getBoundingClientRect();
	const sharp = Math.min(2, devicePixelRatio);
	canvas.width = Math.round(width * sharp);
	canvas.height = Math.round(height * sharp);
	pen.setTransform(sharp, 0, 0, sharp, 0, 0);
	const slim = width < 520;
	const wide = Math.min(width * (slim ? 0.86 : 0.64), 470);
	const size = slim ? 14 : 17;
	font(pen, 500, size);
	const column: Message[] = [];
	let y = 0;
	for (const row of ROWS) {
		const lines = broken(pen, row.words, wide * 0.74 - 30);
		const w = Math.max(...lines.map((line) => pen.measureText(line).width)) + 30;
		const h = lines.length * size * LINE + size * 1.05;
		// The person's own stand on the right.
		column.push({ row, lines, x: row.me ? wide / 2 - 14 - w : -wide / 2 + 14, y, w, h });
		y += h + size * GAP;
	}
	const list = slim ? 0 : Math.min(210, width * 0.27);
	return { pen, width, height, slim, still, list, wide, long: y, size, column };
}

/** `words` in lines that are no longer than `most`. */
function broken(pen: Pen, words: string, most: number): readonly string[] {
	const lines: string[] = [];
	let line = "";
	for (const word of words.split(" ")) {
		const longer = line === "" ? word : `${line} ${word}`;
		if (pen.measureText(longer).width > most && line !== "") {
			lines.push(line);
			line = word;
		} else {
			line = longer;
		}
	}
	return [...lines, line];
}

/** How the sheet is looked at. */
export interface View {
	/** How far the picture is, 0 to 1, and the time in seconds for what moves on it by itself. */
	readonly p: number;
	readonly time: number;
	/** How far one has stepped back from the chat, 0 to 1, and how large it is from there. */
	readonly away: number;
	readonly z: number;
	/** Where its middle is on the sheet, and its first message. */
	readonly middle: number;
	readonly top: number;
}

export function viewOf(sheet: Sheet, p: number, time: number): View {
	const { width, height, slim, list, long, column } = sheet;
	const away = soft(part(p, 0.4, 0.58));
	// So small that several of them stand side by side.
	const least = Math.min(slim ? 0.2 : 0.21, (height * 0.94) / long);
	const z = Math.exp(Math.log(least) * away);
	// Up close one reads down, until what was asked has its answer; from afar the middle of it is in the middle.
	const answer = sure(column[ASKED + 1]);
	const reach = Math.max(0, answer.y + answer.h - height * (slim ? 0.68 : 0.72));
	const top = mix(height * 0.12 - reach * soft(part(p, 0.02, 0.33)), height / 2 - (long / 2) * z, away);
	return { p, time, away, z, middle: mix((width + list) / 2, width / 2, away), top };
}

/** Where a message is on the sheet as it is looked at. */
export const seen = ({ middle, top, z }: View, { x, y, w, h }: Box): Box => ({
	x: middle + x * z,
	y: top + y * z,
	w: w * z,
	h: h * z,
});
