// A card of the grid as it is from afar: who it is, and how it does.
import type { Box } from "../../../geometry.ts";
import { type Mood, SMALL_BODY, SMALL_EYES } from "../../../kuro.ts";
import { block, dot, font, letters, type Pen } from "./pen.ts";
import type { Sheet } from "./sheet.ts";
import type { Kind, Place } from "./talk.ts";

/** What each kind looks like: its ground, the line around it, and its name. */
const LOOK: Readonly<Record<Kind, { readonly fill: string; readonly edge: string; readonly ink: string }>> = {
	lead: { fill: "#2c1030", edge: "#ff4fd2", ink: "#ffe9fb" },
	agent: { fill: "#08101b", edge: "#2b3d52", ink: "#dcecf7" },
	busy: { fill: "#08131f", edge: "#35dcff", ink: "#dcecf7" },
	note: { fill: "#17170f", edge: "#6b5a2a", ink: "#f4ecd2" },
	green: { fill: "#0a211b", edge: "#37f5a0", ink: "#dcfff0" },
	amber: { fill: "#221a0a", edge: "#ffbf47", ink: "#fff1d4" },
	violet: { fill: "#181329", edge: "#b18cff", ink: "#efe6ff" },
};
type Face = readonly [mood: Mood, colour: string];
/** How an agent of that kind looks, and in which colour. A cell has a square in its own colour instead. */
const FACE: Readonly<Partial<Record<Kind, Face>>> = {
	lead: ["waits", "#35dcff"],
	busy: ["works", "#35dcff"],
	agent: ["asleep", "#8ba0b3"],
};
/** How it does; whoever isn't here is at work. */
const DOES: Readonly<Partial<Record<Kind, string>>> = { lead: "Waiting", agent: "Done" };

const KURO = new Path2D(SMALL_BODY);
/** Kuro's width in its own drawing (SMALL_VIEW). */
const KURO_WIDE = 34;

/** What there is of a card before it can be read. The line is thin around whoever has nothing to do. */
export function ground(pen: Pen, kind: Kind, box: Box, radius: number, much: number): void {
	const { fill, edge } = LOOK[kind];
	pen.globalAlpha = much;
	block(pen, box, radius, fill);
	pen.strokeStyle = edge;
	pen.lineWidth = kind === "agent" || kind === "note" ? 1.2 : 2;
	pen.stroke();
}

/** What is written on it. */
export function card(sheet: Sheet, { name, under, kind }: Place, box: Box, much: number, time: number): void {
	const { pen, slim } = sheet;
	const { x, y, w, h } = box;
	const { edge, ink } = LOOK[kind];
	const size = Math.min(slim ? 13 : 17, w * 0.118);
	pen.globalAlpha = much;
	if (kind === "note") {
		font(pen, 700, size * 1.08);
		pen.fillStyle = ink;
		letters(pen, name, x + w * 0.09, y + h / 2 + size * 0.38, w * 0.86);
		pen.globalAlpha = 1;
		return;
	}
	const [left, top, foot] = [x + w * 0.08, y + h * 0.15, y + h * 0.72];
	const looks = FACE[kind];
	if (looks === undefined) {
		pen.globalAlpha = much * 0.28;
		block(pen, { x: left, y: top, w: size * 1.75, h: size * 1.75 }, 4, edge);
		pen.globalAlpha = much;
	} else {
		face(sheet, looks, box, size, time);
	}
	const [beside, most] = [left + size * 2.25, w * 0.84 - size * 2.3];
	font(pen, 700, size);
	pen.fillStyle = ink;
	letters(pen, name, beside, top + size * 0.85, most);
	font(pen, 500, size * 0.78);
	pen.fillStyle = kind === "agent" || kind === "busy" ? "#8298ad" : edge;
	letters(pen, under, beside, top + size * 1.78, most);
	font(pen, 600, size * 0.8);
	dot(pen, left + size * 0.3, foot, size * 0.24, kind === "agent" ? "#37f5a0" : "#35dcff");
	letters(pen, DOES[kind] ?? "Running", left + size * 0.95, foot + size * 0.29, w * 0.7);
	pen.globalAlpha = 1;
}

/** Kuro, in the upper left corner of the card, twice as wide as its letters are high. */
function face({ pen, still }: Sheet, [mood, colour]: Face, { x, y, w, h }: Box, size: number, time: number): void {
	const scale = (size * 2) / KURO_WIDE;
	pen.save();
	pen.translate(x + w * 0.07, y + h * 0.15 + size * 0.05);
	pen.scale(scale, scale);
	pen.fillStyle = "#40566d";
	pen.fill(KURO);
	// It reads while it works.
	if (mood === "works" && !still) {
		pen.translate(1.3 * Math.sin(time * 2.4 + x), 0);
	}
	pen.fillStyle = colour;
	pen.fill(new Path2D(SMALL_EYES[mood]));
	pen.restore();
}
