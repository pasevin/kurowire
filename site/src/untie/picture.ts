// The whole picture, by how far the reader is: a chat, a list of chats, columns of grey, and the grid.
import type { Box } from "../../../geometry.ts";
import { sure } from "../../../sure.ts";
import { mix, out, part, soft } from "../easing.ts";
import { bars, beyond, FOUND, label, others } from "./afar.ts";
import { card, ground } from "./card.ts";
import { threads, tool } from "./chat.ts";
import { dark, homeOf, links } from "./grid.ts";
import { block, font, INK, type Pen, WHITE } from "./pen.ts";
import { LINE, type Message, type Sheet, seen, type View, viewOf } from "./sheet.ts";
import { ASKED } from "./talk.ts";

/** Draws it `p` of the way, and as it is at second `time`: some of it moves by itself. */
export function draw(sheet: Sheet, p: number, time: number): void {
	const view = viewOf(sheet, p, time);
	const { away, z } = view;
	paper(sheet, view);
	const answer = away > 0 && p < 0.9 ? others(sheet, view) : undefined;
	const opens = out(part(p, 0.63, 0.87));
	if (away > 0 && opens < 1) {
		beyond(sheet, view);
	}
	// Asked in this one, said in that one.
	const marked = part(away, 0.92, 1) * (1 - part(p, 0.62, 0.65));
	if (answer !== undefined) {
		label(sheet, "Decided on day 3", answer, FOUND, marked);
	}
	dark(sheet, opens);
	const flights = sheet.column.map((message, n) => flightOf(sheet, view, message, n));
	links(sheet, homesOf(flights), view);
	for (const flight of flights) {
		show(sheet, view, flight);
	}
	if (answer !== undefined) {
		const { x, y, w } = seen(view, sure(sheet.column[ASKED]));
		label(sheet, "Asked in this one", { x: x + w / 2, y: y + sheet.size * 0.6 * z }, INK, marked);
	}
	sheet.pen.globalAlpha = 1;
	tool(sheet, view);
	threads(sheet, view);
}

/** What it all stands on: the tool's own page at first, then a column among others. */
function paper({ pen, width, height, list, wide }: Sheet, { away, z }: View): void {
	const left = mix(list, width / 2 - (wide / 2) * z, away);
	const right = mix(width, width / 2 + (wide / 2) * z, away);
	pen.globalAlpha = 1;
	pen.fillStyle = "#e6e8eb";
	pen.fillRect(0, 0, width, height);
	pen.fillStyle = WHITE;
	pen.fillRect(left, 0, right - left, height);
}

/** A message on its way from the chat to where it belongs, if it does anywhere; `k`: how far it is, 0 to 1. */
interface Flight {
	readonly message: Message;
	readonly k: number;
	readonly box: Box;
	readonly home: Box | undefined;
}

function flightOf(sheet: Sheet, view: View, message: Message, n: number): Flight {
	const { place } = message.row;
	const home = place === undefined ? undefined : homeOf(sheet, place);
	// They leave one after the other, but not in their order.
	const late = 0.0035 * ((n * 11) % sheet.column.length);
	const k = soft(part(view.p, 0.65 + late, 0.82 + late));
	const start = seen(view, message);
	if (home === undefined) {
		return { message, k, box: start, home };
	}
	// In an arc, as something that is thrown.
	const lift = Math.sin(k * Math.PI) * sheet.height * 0.06;
	const box = {
		x: mix(start.x, home.x, k),
		y: mix(start.y, home.y, k) - lift,
		w: mix(start.w, home.w, k),
		h: mix(start.h, home.h, k),
	};
	return { message, k, box, home };
}

/** Where everything on the grid is in the end, by its name. */
function homesOf(flights: readonly Flight[]): ReadonlyMap<string, Box> {
	const homes = new Map<string, Box>();
	for (const { message, home } of flights) {
		if (message.row.place !== undefined && home !== undefined) {
			homes.set(message.row.place.name, home);
		}
	}
	return homes;
}

/** A message: its words up close, grey bars from afar, and at last the card it becomes. */
function show(sheet: Sheet, { p, z, time }: View, { message, k, box, home }: Flight): void {
	const { pen, height } = sheet;
	const { me, place } = message.row;
	// What has no place of its own was only ever there because it had to be typed.
	const there = home === undefined ? 1 - part(p, 0.63, 0.74) : 1;
	if (there <= 0 || box.y > height + 40 || box.y + box.h < -40) {
		return;
	}
	const radius = mix(Math.min(17, 17 * z + 2), 3, k);
	pen.globalAlpha = there;
	if (me || k > 0) {
		block(pen, box, radius, "#e3e5e9");
	}
	if (place !== undefined && k > 0) {
		ground(pen, place.kind, box, radius, there * soft(part(k, 0.05, 0.6)));
	}
	// Too small to be read, there is grey where words were.
	const read = part(z, 0.42, 0.62) * (1 - part(k, 0, 0.25));
	if (read > 0) {
		pen.globalAlpha = there * read;
		words(pen, sheet.size, z, box, message);
	}
	if (read < 1 && k < 0.5) {
		pen.globalAlpha = there * (1 - read) * (1 - part(k, 0, 0.4));
		bars(sheet, z, box, message.lines.length, me ? "#7b8088" : "#a5aab1");
	}
	if (place !== undefined && home !== undefined && k > 0.5) {
		card(sheet, place, box, soft(part(k, 0.55, 1)), time);
	}
}

function words(pen: Pen, size: number, z: number, { x, y }: Box, { row, lines }: Message): void {
	font(pen, 500, size * z);
	pen.fillStyle = row.me ? INK : "#4a4e55";
	for (const [n, line] of lines.entries()) {
		pen.fillText(line, x + (row.me ? 15 : 4) * z, y + (size * 1.28 + n * size * LINE) * z);
	}
}
