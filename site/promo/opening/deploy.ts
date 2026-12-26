// What has passed goes out to production: the dots fall onto a road, and what comes by takes them along, from stage to
// stage.

import { sure } from "../../../sure.ts";
import { BEATS, type Run } from "../beats.ts";
import { GREEN } from "../colours.ts";
import { clamp, inOut, mix, out, part, soft } from "../easing.ts";
import { appears, find, findAll } from "../page.ts";
import type { Pen } from "../pen.ts";
import { DOTS, type Dot, drawDot, drawRing } from "./dots.ts";

const { deploy, live } = BEATS.opening;
const [BUILD, TESTS, STAGING, PRODUCTION] = BEATS.opening.stages;
/** It goes along the foot of the picture. */
export const ROAD = { from: 116, to: 1790, y: 866 } as const;
const STAGES = [
	{ name: "Build", at: BUILD, x: ROAD.from },
	{ name: "Tests", at: TESTS, x: mix(ROAD.from, ROAD.to, 1 / 3) },
	{ name: "Staging", at: STAGING, x: mix(ROAD.from, ROAD.to, 2 / 3) },
	{ name: "Production", at: PRODUCTION, x: ROAD.to },
];

/** How far it has gone out: a stretch for each stage, a breath at each. */
function headAt(t: number): number {
	const gone = (from: number, to: number) => inOut(part(t, from, to)) / 3;
	return mix(ROAD.from, ROAD.to, gone(BUILD, TESTS) + gone(TESTS, STAGING) + gone(STAGING, PRODUCTION));
}
/** How fast it goes just then, 0 to 1: it is long on its way, and gathers at every stage. */
const rushAt = (t: number) => clamp((headAt(t + 0.02) - headAt(t - 0.02)) / 0.04 / 4200);

function drawFalling(pen: Pen, { x, y, settled, shade, back, off }: Dot, t: number, head: number, fast: number): void {
	const falls = inOut(part(t, deploy - 0.02 + 0.1 * back, deploy + 0.3 + 0.12 * back));
	// Where it comes down it lies, until what goes out has got there.
	const own = clamp(x, ROAD.from, ROAD.to);
	const taken = head > own;
	const to = {
		x: taken ? head - back * mix(120, 330, fast) : own,
		y: ROAD.y + off * mix(44, 24, fast) * (1 - 0.5 * back),
	};
	drawDot(pen, mix(x, to.x, falls), mix(y, to.y, falls), {
		size: mix(4.4, 3.4, falls),
		colour: GREEN,
		alpha: mix(settled * shade, taken ? 0.75 : 0.3, falls),
	});
}
/** The light it goes out with, brighter as it has arrived. */
function drawLight(pen: Pen, t: number, head: number): void {
	const arrived = part(t, PRODUCTION, live);
	const wide = 420 + 260 * soft(arrived);
	const [x, y] = [head - 40, ROAD.y];
	const light = pen.createRadialGradient(x, y, 0, x, y, wide);
	light.addColorStop(0, `rgb(55 245 160 / ${55 + 30 * arrived}%)`);
	light.addColorStop(0.5, "rgb(55 245 160 / 15%)");
	light.addColorStop(1, "rgb(55 245 160 / 0%)");
	pen.globalAlpha = 1;
	pen.fillStyle = light;
	pen.fillRect(x - wide, y - wide, wide * 2, wide * 2);
}
/** A ring at every stage, as it gets there. */
function drawRings(pen: Pen, t: number): void {
	for (const { x, at } of STAGES) {
		const k = part(t, at, at + 0.5);
		if (t >= at && k < 1) {
			const look = { size: 21 + 110 * out(k), colour: GREEN, alpha: (1 - k) ** 1.5 };
			drawRing(pen, x, ROAD.y, look, 7 * (1 - k) + 1);
		}
	}
}

export function putDeploy(into: HTMLElement, pen: Pen): Run {
	const [road, words] = [find(".road", into), find(".deployed", into)];
	road.innerHTML = `<div></div>${STAGES.map(
		({ name, x }) =>
			`<span style="left:${x}px"><i></i><b${name === "Production" ? ' class="far"' : ""}>${name}</b></span>`,
	).join("")}`;
	const [done, marks] = [find("div", road), findAll("span", road)];
	return (t) => {
		const on = t >= deploy && t < live;
		appears(road, on);
		appears(words, on);
		if (!on) {
			return;
		}
		const [head, fast] = [headAt(t), rushAt(t)];
		const k = out(part(t, deploy, deploy + 0.3));
		words.style.transform = `scale(${1.07 - 0.07 * k + 0.012 * part(t, deploy, live)})`;
		done.style.transform = `scaleX(${(head - ROAD.from) / (ROAD.to - ROAD.from)})`;
		for (const [n, { at }] of STAGES.entries()) {
			const mark = sure(marks[n]);
			mark.classList.toggle("on", t >= at);
			const pop = t >= at ? 1 + 0.7 * (1 - out(part(t, at, at + 0.3))) : 1;
			find("i", mark).style.transform = `translate(-50%, -50%) scale(${pop})`;
		}
		pen.globalCompositeOperation = "lighter";
		for (const dot of DOTS) {
			drawFalling(pen, dot, t, head, fast);
		}
		drawLight(pen, t, head);
		drawRings(pen, t);
	};
}
