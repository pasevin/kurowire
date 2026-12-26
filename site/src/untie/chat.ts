// The tool around the chat, as everybody knows it: the chat's name above, the field one writes in below, and the list of
// all the others beside it. On a phone the list comes in over the chat.
import { sure } from "../../../sure.ts";
import { part, soft } from "../easing.ts";
import { block, dot, font, INK, letters, WHITE } from "./pen.ts";
import type { Sheet, View } from "./sheet.ts";
import { FIRST, THREADS } from "./talk.ts";

/** What every chat has above and below. It goes as soon as one steps back. */
export function tool({ pen, width, height, slim, wide, size, list }: Sheet, { p, away, middle }: View): void {
	const much = 1 - part(away, 0, 0.1);
	if (much <= 0) {
		return;
	}
	const left = middle - wide / 2;
	const [head, foot] = slim ? [42, 54] : [54, 72];
	pen.globalAlpha = much;
	pen.fillStyle = WHITE;
	pen.fillRect(list, 0, width - list, head);
	pen.fillRect(list, height - foot, width - list, foot);
	pen.fillStyle = "#dcdfe4";
	pen.fillRect(list, head - 1, width - list, 1);
	font(pen, 650, size);
	pen.fillStyle = INK;
	// Soon one writes in the second of them.
	pen.fillText(p > 0.2 ? sure(THREADS.at(-1)) : FIRST, left + 18, head / 2 + size * 0.34);
	const field = { x: left + 14, y: height - foot + 8, w: wide - 28, h: foot - 22 };
	block(pen, field, 40, "#eceef1");
	font(pen, 500, size);
	pen.fillStyle = "#6c7178";
	pen.fillText("Message", left + 34, height - foot / 2 + size * 0.2);
	// The button that sends it, at the end of the field.
	dot(pen, field.x + field.w - field.h / 2, field.y + field.h / 2, field.h / 2 - 5, INK);
	pen.globalAlpha = 1;
}

/** The list, which gets a new one again and again. */
export function threads({ pen, width, height, slim, list }: Sheet, { p, away }: View): void {
	const open = slim ? soft(part(p, 0.2, 0.25)) * (1 - soft(part(p, 0.38, 0.43))) : 1 - soft(part(away, 0, 0.5));
	if (open <= 0) {
		return;
	}
	const w = slim ? width * 0.68 : list;
	const x = (open - 1) * w;
	if (slim) {
		pen.fillStyle = `rgb(20 24 30 / ${Math.round(32 * open)}%)`;
		pen.fillRect(0, 0, width, height);
	}
	pen.fillStyle = "#eceef1";
	pen.fillRect(x, 0, w, height);
	pen.fillStyle = "#d9dce1";
	pen.fillRect(x + w - 1, 0, 1, height);
	const [pad, line, size, head, top] = slim ? [14, 29, 13, 27, 50] : [16, 32, 14.5, 34, 64];
	font(pen, 600, size);
	pen.fillStyle = INK;
	pen.fillText("+  New thread", x + pad, head);
	const more = Math.floor(part(p, slim ? 0.24 : 0.19, 0.36) * THREADS.length);
	const names = [...THREADS.slice(THREADS.length - more), FIRST];
	for (const [n, name] of names.entries()) {
		const y = top + n * line;
		if (y > height - 10) {
			break;
		}
		// The one that is open: the first there was, until it is asked in another.
		const on = n === Math.max(0, names.length - 2);
		if (on) {
			block(pen, { x: x + pad - 8, y: y - line * 0.02, w: w - pad * 2 + 16, h: line * 0.92 }, 6, "#dadde2");
		}
		font(pen, on ? 650 : 500, size);
		pen.fillStyle = on ? "#1d1f23" : "#5c626b";
		letters(pen, name, x + pad, y + line * 0.6, w - pad * 2);
	}
}
