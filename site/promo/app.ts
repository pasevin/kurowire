// The app's own picture (reel.ts says which of its shots): from close by, and over that from afar.

import { BEATS } from "./beats.ts";
import { mix, part, soft } from "./easing.ts";
import { appears, find } from "./page.ts";
import { farBy, type Layer, shotAt } from "./reel.ts";
import { isApp } from "./worlds.ts";

const reel = find("#reel");
/** Shows `much` of `layer` as it is at its second `s`. */
async function showLayer(layer: Layer, s: number, much: number): Promise<void> {
	const picture = find<HTMLImageElement>(`.${layer}`, reel);
	const shot = much > 0 ? shotAt(layer, s) : undefined;
	picture.style.opacity = `${shot === undefined ? 0 : much}`;
	if (shot === undefined) {
		return;
	}
	const src = `/reel/${layer}/${String(shot + 1).padStart(5, "0")}.jpg`;
	if (!picture.src.endsWith(src)) {
		picture.src = src;
		await picture.decode();
	}
}
/** Answers when its pictures are there. */
export async function drawApp(t: number): Promise<void> {
	const on = isApp(t);
	appears(reel, on);
	if (!on) {
		return;
	}
	// Dim behind the title; as the view goes out, the light comes up.
	reel.style.filter = `brightness(${mix(0.34, 1.2, soft(part(t, BEATS.zoom - 0.45, BEATS.zoom + 0.75)))})`;
	const s = t - BEATS.app;
	const far = farBy(s);
	await Promise.allSettled([showLayer("near", s, far < 1 ? 1 : 0), showLayer("far", s, far)]);
}
