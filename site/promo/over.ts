// What lies over the grid, from the opening to the end: each has a file of its own.

import { drawApp } from "./app.ts";
import { BEATS, type Run } from "./beats.ts";
import { flashAt, sparkAt } from "./blows.ts";
import { drawDays } from "./days.ts";
import { mix, out, part } from "./easing.ts";
import { opening } from "./opening.ts";
import { find } from "./page.ts";
import { red } from "./red.ts";
import { snap } from "./snap.ts";
import { look, seen } from "./stage/camera.ts";
import { thread } from "./thread.ts";
import { titles } from "./titles.ts";
import { rewinding } from "./views.ts";
import { HOME } from "./way.ts";
import { isBack } from "./worlds.ts";

/** The tool opens out of the place where the first card will stand: the wrong way begins where the right one will. */
function opener(): Run {
	const tool = find("#thread");
	look(rewinding(BEATS.rewind[1] - 0.001));
	const { x, y } = seen(HOME.x, HOME.y);
	tool.style.transformOrigin = `${x}px ${y}px`;
	return (t) => {
		const k = out(part(t, BEATS.tool, BEATS.tool + 0.55));
		const [opens, large] = [t >= BEATS.tool && k < 1, mix(0.012, 1, k)];
		tool.style.transform = opens ? `scale(${large})` : "";
		tool.style.borderRadius = opens ? `${mix(60, 0, k ** 3) / large}px` : "";
	};
}
/** Puts all of it there, and answers what draws it; that in turn answers when the pictures in it are there. */
export function putOver(): (t: number) => Promise<void> {
	const drawOpening = opening();
	const drawThread = thread();
	const open = opener();
	const words = titles();
	const drawSnap = snap(words.printed, words.slidAt);
	const drawEnd = red();
	const [scrim, flash, spark] = [find("#scrim"), find("#flash"), find("#spark")];
	return (t) => {
		drawOpening(t);
		drawDays(t);
		drawThread(t);
		open(t);
		drawSnap(t);
		drawEnd(t);
		const dark = words.draw(t);
		scrim.style.opacity = `${isBack(t) ? 1 : dark}`;
		flash.style.opacity = `${flashAt(t)}`;
		spark.style.opacity = `${sparkAt(t)}`;
		return drawApp(t);
	};
}
