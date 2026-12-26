// The tests run, in a wave over all of the picture. One of them fails; it is looked at, and then it passes as well.

import { BEATS, type Run } from "../beats.ts";
import { GREEN, RED } from "../colours.ts";
import { held, mix, out, part, shake, thousands, upTo } from "../easing.ts";
import { SEATS } from "../hall.ts";
import { appears, find } from "../page.ts";
import type { Pen } from "../pen.ts";
import { DOTS, type Dot, drawDot, drawRing, type Look, STUBBORN } from "./dots.ts";

const { tests, fails, last, deploy } = BEATS.opening;

const WAITS: Look = { size: 3.6, colour: "#33506c", alpha: 0.7 };
/** It has passed `since` a moment: it flares up, and settles. */
function passed({ settled }: Dot, since: number): Look {
	const k = part(since, 0, 0.32);
	return { size: mix(8.5, 4.6, out(k)), colour: GREEN, alpha: mix(1, settled, k) };
}
/** The one that fails at first, with a ring each as it does and as it passes. */
function drawStubborn(pen: Pen, dot: Dot, t: number): void {
	const { x, y } = dot;
	if (t < fails) {
		drawDot(pen, x, y, WAITS);
		return;
	}
	const from = t < last ? fails : last;
	const since = t - from;
	const failed: Look = { size: 9 + 3 * Math.abs(Math.sin(since * 14)), colour: RED, alpha: 1 };
	const look = t < last ? failed : passed(dot, since);
	const k = part(t, from, from + 0.5);
	drawRing(pen, x, y, { size: 14 + 120 * out(k), colour: look.colour, alpha: 1 - k }, 5 * (1 - k) + 1);
	drawDot(pen, x, y, look);
}
function drawAll(pen: Pen, t: number): void {
	pen.globalCompositeOperation = "lighter";
	for (const [n, dot] of DOTS.entries()) {
		if (n === STUBBORN) {
			drawStubborn(pen, dot, t);
		} else {
			const look = t < dot.runs ? WAITS : passed(dot, t - dot.runs);
			drawDot(pen, dot.x, dot.y, { ...look, alpha: look.alpha * dot.shade });
		}
	}
}

export function putTests(into: HTMLElement, pen: Pen): Run {
	const [count, words] = [find(".count", into), find(".passed-words", into)];
	const runs = DOTS.map((dot) => dot.runs).sort((a, b) => a - b);
	return (t) => {
		const on = t < deploy;
		appears(count, on);
		appears(words, on);
		if (!on) {
			return;
		}
		// All of them only as the last has passed.
		const all = t >= last;
		count.textContent = thousands(all ? SEATS : Math.min(upTo(runs, held(t)), SEATS - 1));
		const bump = all ? 0.045 * (1 - out(part(t, last, last + 0.25))) : 0;
		count.style.transform = `translateY(${shake(t - tests) * 14}px) scale(${1 + bump})`;
		words.style.opacity = t >= tests + 0.12 ? "1" : "0";
		drawAll(pen, t);
	};
}
