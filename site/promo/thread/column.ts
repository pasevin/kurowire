// The chats in the picture: the thread between the bar above it and the field below, the new ones that are looked at in
// its place, and the others beside it as one steps back.

import { sure } from "../../../sure.ts";
import { BEATS } from "../beats.ts";
import { clamp, dice, out, part } from "../easing.ts";
import { goneOn, placeAt, zoomAt } from "./away.ts";
import {
	type Chat,
	type Chats,
	canBeSeen,
	countAt,
	drawChat,
	drawPaper,
	HALT,
	inSight,
	topOf,
	widthAt,
} from "./chat.ts";
import { drawMessage } from "./message.ts";
import { drawNotice, noticeAt } from "./notice.ts";
import { FOOT, HEAD, MIDDLE, pen } from "./pen.ts";
import { newestAt, THREADS } from "./words.ts";

/** What `draw` draws between the bar and the field, and nothing beside that. */
function between(draw: () => void): void {
	pen.save();
	pen.beginPath();
	pen.rect(-900, HEAD, 3720, FOOT - HEAD);
	pen.clip();
	draw();
	pen.restore();
}
/** What `draw` draws, in the column that stands at `x`. */
function at(x: number, draw: () => void): void {
	pen.save();
	pen.translate(x - MIDDLE, 0);
	draw();
	pen.restore();
}

/** How high the thread is by `t`. */
export const heightAt = (own: Chat, t: number) => topOf(own, countAt(t));
/** How far it is scrolled: the last of it stands above the field, and the notice takes its room below that. */
const scrolledAt = (own: Chat, t: number) => -Math.min(HEAD + 10, FOOT - 16 - heightAt(own, t) - 92 * noticeAt(t));
function drawThread(own: Chat, t: number): void {
	const [count, down, last] = [countAt(t), scrolledAt(own, t), sure(BEATS.rows.at(-1))];
	/** They come so fast that they are a blur. */
	const fast = part(t, last, last + 0.2) * (1 - part(t, BEATS.notice - 0.06, BEATS.notice));
	between(() => {
		for (const [n] of inSight(own, { z: 1, down, top: HEAD, count: Math.ceil(count) })) {
			// The last is still coming. But the first is there at once: it comes from the field.
			const comes = n > 0 ? clamp(count - n) : 1;
			drawMessage(own.say(n), topOf(own, n) - down, comes * (1 - 0.35 * fast));
		}
		if (noticeAt(t) > 0) {
			drawNotice(heightAt(own, t) - down, t);
		}
	});
}
/** From further away there is no end to the thread: it goes on above and below. */
function drawAway(own: Chat, t: number): void {
	const z = zoomAt(t);
	// As it becomes a string it stands still.
	drawChat(own, { z, down: canBeSeen(z) ? scrolledAt(own, t) + goneOn(t, 420) : 0 });
}

/** The new threads are looked at one after the other, each for a moment. */
export const areLookedAt = (t: number) => t >= BEATS.threads[0] && t < BEATS.asks[0];
/** They are the others: another one each time. */
function drawNew(others: readonly Chat[], t: number): void {
	const n = newestAt(t);
	const [other, { comes }] = [sure(others[(n * 3) % others.length]), sure(THREADS[n])];
	const up = 90 * (1 - out(part(t, comes, comes + 0.12)));
	between(() => drawChat(other, { z: 1, down: topOf(other, 30 + n * 17) - 150 - up }));
}
export function drawColumn({ own, others }: Chats, t: number): void {
	const z = zoomAt(t);
	at(placeAt(t, 0), () => {
		drawPaper(z);
		if (areLookedAt(t)) {
			drawNew(others, t);
		} else if (z < 1) {
			drawAway(own, t);
		} else if (t >= BEATS.send + 0.46) {
			drawThread(own, t);
		}
	});
}
/** Those beside it, once one steps back. */
export function drawOthers({ others }: Chats, t: number): void {
	const z = zoomAt(t);
	if (z === 1) {
		return;
	}
	const w = widthAt(z);
	for (const other of others) {
		const x = placeAt(t, other.k);
		if (x >= -w && x <= 1920 + w) {
			const down = topOf(other, HALT + other.k * 9) - FOOT + 200 + goneOn(t, 520 + 260 * dice(other.k + 40));
			at(x, () => {
				drawPaper(z);
				drawChat(other, { z, down });
			});
		}
	}
}
