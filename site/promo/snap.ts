// The paper gives way. It was a cloth all along, held by the nine strings. As these are wound up, it trembles with them and
// opens a little beside them; then the middle string goes, and from there the cloth tears to both sides. It flies back to
// the edges it hangs from, the torn end first and the rest after it, in folds: fastest where a string pulls at it. What
// was printed on it goes along. The light from behind catches the edge, and a few loose threads trail after that.

import { sure } from "../../sure.ts";
import { BEATS, type Run } from "./beats.ts";
import { PAPER } from "./colours.ts";
import { part } from "./easing.ts";
import { appears, find } from "./page.ts";
import { SHARP } from "./pen.ts";
import { addCloth, CLOTH_CORNERS } from "./snap/cloth.ts";
import { glassOn } from "./snap/glass.ts";
import { Strips } from "./snap/strips.ts";
import { addThreads, THREAD_CORNERS } from "./snap/threads.ts";

/** A word on the paper: where its first letter stands, and in which font. */
export interface Printed {
	readonly words: string;
	readonly x: number;
	readonly y: number;
	readonly font: string;
	readonly spaced: string;
}
/** From how long before the snap on the paper is drawn here. */
export const LEAD = 0.9;
/** How long after the snap the last of it is gone. */
export const GONE = 1.6;

/** The paper with what is printed on it. */
function paperWith(printed: readonly Printed[]): HTMLCanvasElement {
	const paper = document.createElement("canvas");
	paper.width = 1920 * SHARP;
	paper.height = 1080 * SHARP;
	const pen = sure(paper.getContext("2d"));
	pen.scale(SHARP, SHARP);
	pen.fillStyle = PAPER;
	pen.fillRect(0, 0, 1920, 1080);
	pen.fillStyle = "#0a0a0c";
	for (const { words, x, y, font, spaced } of printed) {
		pen.font = font;
		pen.letterSpacing = spaced;
		pen.fillText(words, x, y);
	}
	return paper;
}
/** `slidAt`: how far what is printed has moved on the paper at a second of the film. */
export function snap(printed: readonly Printed[], slidAt: (t: number) => number): Run {
	const canvas = find<HTMLCanvasElement>("#snap");
	const strips = new Strips(CLOTH_CORNERS + THREAD_CORNERS);
	const draw = glassOn(canvas, strips, paperWith(printed));
	return (t) => {
		const since = t - BEATS.snap;
		const on = since >= -LEAD && since < GONE;
		appears(canvas, on);
		if (!on) {
			return;
		}
		strips.clear();
		addCloth(strips, { t: since, pulled: part(since, -0.62, 0) ** 1.7, slid: slidAt(t) });
		addThreads(strips, since);
		draw();
	};
}
