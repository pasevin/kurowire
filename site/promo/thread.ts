// The wrong way to go about it: a tool as everybody knows it, with a list of threads on the left. The project is asked for
// there. Its thread gets long, there is a new one, and another; nobody finds what was decided. One steps back, and there
// are nine of them; each becomes a string. They are wound up until they snap (snap.ts).

import type { Run } from "./beats.ts";
import { PAPER } from "./colours.ts";
import { appears } from "./page.ts";
import { wipe } from "./pen.ts";
import { frameAt, placeAt, zoomAt } from "./thread/away.ts";
import { drawBar, drawScroll } from "./thread/bar.ts";
import { type Chats, layChats, stringAt } from "./thread/chat.ts";
import { areLookedAt, drawColumn, drawOthers, heightAt } from "./thread/column.ts";
import { drawField } from "./thread/field.ts";
import { drawList } from "./thread/list.ts";
import { drawPointer } from "./thread/notice.ts";
import { canvas, LIST, pen, WHITE } from "./thread/pen.ts";
import { drawStrings } from "./thread/strings.ts";
import { isTool } from "./worlds.ts";

/** What lies below all of it: paper, and on that the white of the tool, `frame` of it. */
function drawPage(frame: number): void {
	pen.fillStyle = PAPER;
	pen.fillRect(0, 0, 1920, 1080);
	if (frame > 0) {
		pen.globalAlpha = frame;
		pen.fillStyle = WHITE;
		pen.fillRect(LIST - 300 * (1 - frame), 0, 1920, 1080);
		pen.globalAlpha = 1;
	}
}
/** The tool's own parts, over what scrolls below them. */
function drawTool({ own }: Chats, t: number, frame: number): void {
	if (!areLookedAt(t)) {
		drawScroll(t, heightAt(own, t), frame);
	}
	drawBar(t, frame);
	drawField(own.say(0), t, frame);
	drawList(t, frame);
	drawPointer(t);
}
export function thread(): Run {
	const chats = layChats();
	return (t) => {
		appears(canvas, isTool(t));
		if (!isTool(t)) {
			return;
		}
		const frame = frameAt(t);
		wipe(pen);
		drawPage(frame);
		drawOthers(chats, t);
		drawColumn(chats, t);
		if (frame > 0) {
			drawTool(chats, t, frame);
		}
		drawStrings(t, stringAt(zoomAt(t)) ** 1.2, (k) => placeAt(t, k));
	};
}
