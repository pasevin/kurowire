// `main`, the wire that time runs along, and now, the red dot at its end.

import { BEATS } from "../beats.ts";
import { RED } from "../colours.ts";
import { inOut, mix, part, soft } from "../easing.ts";
import { appears, find } from "../page.ts";
import { type Point, trace } from "../pen.ts";
import { seen } from "../stage/camera.ts";
import { under as pen } from "../stage/canvas.ts";
import { glow } from "../stage/lights.ts";
import type { Line } from "../stage/line.ts";
import { dot, halo, stroke } from "../stage/marks.ts";
import {
	AGAIN,
	ALONE,
	alongMain,
	backAt,
	backTo,
	backwards,
	CATCHES,
	CAUGHT,
	DAYS_OFF,
	dayAt,
	ENDS,
	GOES_ON,
	isApart,
	main,
	nowAt,
	tipAt,
} from "../way.ts";
import { power, WAKES } from "./power.ts";

function drawWire(of: Line, much: number, from: number, to: number): void {
	stroke(of, "#dcecf7", 20, 0.1 * much, from, to);
	stroke(of, "#e8f2f9", 6.5, much, from, to);
}
/** It beats. */
function drawNow(t: number, { x, y }: Point): void {
	const beat = 1 - part(t % 1, 0, 0.45);
	halo(x, y, 13 + 34 * (1 - beat), RED, 0.5 * beat, 3);
	dot(x, y, 13, RED);
}
/** `main`, up to now. As everything stops the light runs out of it, and it comes back the same way. */
export function drawMain(t: number): void {
	const tip = tipAt(t);
	if (!isApart(t)) {
		drawWire(main, 1, 0, tip);
		if (tip > 0) {
			drawNow(t, nowAt(t));
		}
		return;
	}
	const far = alongMain(AGAIN - 700);
	stroke(main, "#5b6f82", 6.5, 0.32, 0, alongMain(ENDS));
	if (t < BEATS.stop + 1) {
		const from = mix(far, tip, inOut(part(t, BEATS.stop + 0.1, BEATS.stop + 0.75)));
		drawWire(main, power(t, 0.5, Number.POSITIVE_INFINITY, 0), from, tip);
	} else if (t >= WAKES) {
		drawWire(main, 1, far, mix(far, tip, inOut(part(t, WAKES, CATCHES + 0.12))));
	}
}

/** The days nobody works: a mark each, and now goes from one to the next. */
export function drawDaysOff(t: number): void {
	if (t < BEATS.stop + 0.4 || t >= BEATS.app) {
		return;
	}
	const there = part(t, BEATS.stop + 0.5, ALONE) * (1 - part(t, CAUGHT, CAUGHT + 1.2));
	const today = dayAt(t);
	for (let day = 0; day <= DAYS_OFF; day++) {
		const x = mix(ENDS, GOES_ON, day / DAYS_OFF);
		const [top, foot] = [seen(x, 16), seen(x, day % 7 === 0 ? 56 : 38)];
		const mark = (colour: string, much: number, wide: number) => {
			trace(pen, [top, foot]);
			pen.globalAlpha = much * there;
			pen.strokeStyle = colour;
			pen.lineWidth = wide * top.k;
			pen.lineCap = "round";
			pen.stroke();
		};
		const since = today - day;
		mark("#5f7488", since < 0 ? 0.32 : 0.75, 3.4);
		const fresh = since < 0 ? 0 : Math.exp(-since * 0.75);
		if (fresh > 0.02) {
			mark("#ff5a3d", fresh, 4.6);
		}
	}
}

const spot = find("#now");
/** While there is no light only now is left: it breathes, as what sleeps does. */
export function drawAlone(t: number): void {
	const on = isApart(t);
	appears(spot, on);
	if (!on) {
		return;
	}
	const now = nowAt(t);
	const { x, y } = seen(now.x, now.y);
	const breath = 0.86 + 0.14 * Math.cos((t - BEATS.stop) * Math.PI * 2);
	const large =
		mix(0.62, 1, soft(part(t, BEATS.stop, BEATS.stop + 0.5))) * mix(1, 0.62, soft(part(t, CATCHES - 0.2, CAUGHT)));
	spot.style.transform = `translate(${x}px, ${y}px) scale(${large * (0.94 + 0.06 * breath)})`;
	spot.style.opacity = `${breath}`;
	// It is all the light there is.
	glow(x, y, 420 * large, RED, 0.3 * breath ** 2);
	glow(x, y, 130 * large, "#ff5a3d", 0.6 * breath ** 2);
}

/** The way back: now runs along `main` to where it began. Of what `drawRest` draws only that is left which came before it. */
export function drawBack(t: number, drawRest: () => void): void {
	const now = backAt(t);
	pen.save();
	trace(pen, [seen(now.x, -2600), seen(now.x, 1600), { x: -400, y: 1800 }, { x: -400, y: -700 }]);
	pen.clip();
	drawRest();
	pen.restore();
	drawWire(backwards, 1, 0, backTo(t));
	drawNow(t, now);
}
/** The light it throws on the way. */
export function drawBackLight(t: number): void {
	const now = backAt(t);
	const { x, y } = seen(now.x, now.y);
	glow(x, y, 120, RED, 0.5);
}
