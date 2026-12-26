// "Opening day": one project on one grid, from the prompt that starts it to day 184. Time runs along the grid from left
// to right, `main` is the wire it runs on, and `seek(t)` puts everything where it is at second `t`.
//
// beats.json says when things happen, and score.py plays to the same sheet. render.ts takes the pictures. The project
// and everybody in it are made up; what is said among them is drawn as bars, and one title a scene says what it is about.
//
// scenes.ts has what plays on the grid, scene by scene; stage/ is what they play on: the ground, the camera, the lights.
// over.ts has what lies over that: the opening, the tool with its threads, the cloth that tears, the titles, the end.
// way.ts says where things are, views.ts where one looks from, and worlds.ts which of all this is in the picture.

import { BEATS } from "./beats.ts";
import { putOver } from "./over.ts";
import { pace } from "./pace.ts";
import { appears, find } from "./page.ts";
import { drawAlone } from "./scenes/main.ts";
import { drawScenes, putScenes } from "./scenes.ts";
import { grain, over, under } from "./stage/canvas.ts";
import { isGrid } from "./worlds.ts";

// What is written is measured, so its letters have to be there first.
await document.fonts.ready;
await Promise.all(
	[
		"600 20px 'Niphra Sans'",
		"750 20px 'Niphra Sans'",
		"500 20px 'Niphra Mono'",
		"400 20px 'Dela Gothic One'",
		"600 20px Saira",
		"700 20px Saira",
		"500 20px 'Mona Sans'",
		"800 20px 'Mona Sans'",
	].map((font) => document.fonts.load(font)),
);

putScenes();
const drawOver = putOver();
const grid = [find("#stage"), under.canvas, over.canvas];
/** Answers when the pictures in it are there. */
function seek(t: number): Promise<void> {
	const there = isGrid(t);
	for (const el of grid) {
		appears(el, there);
	}
	if (there) {
		drawScenes(t);
	}
	drawAlone(t);
	if (there) {
		grain(under, t);
		grain(over, t);
	}
	return drawOver(t);
}
await seek(0);
// For render.ts.
Object.assign(globalThis, { seek, pace, ready: true });
// Opened by itself it plays.
if (!location.search.includes("still")) {
	const began = performance.now();
	const play = () => {
		void seek(((performance.now() - began) / 1000) % BEATS.length);
		requestAnimationFrame(play);
	};
	play();
}
