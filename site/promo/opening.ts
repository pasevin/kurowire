// The start of "Opening day", a bar for each: the tests pass, it goes to production, it is live, and thanks.

import { BEATS, type Run } from "./beats.ts";
import { RED } from "./colours.ts";
import { putDeploy } from "./opening/deploy.ts";
import { putLive } from "./opening/live.ts";
import { putTests } from "./opening/tests.ts";
import { appears, find } from "./page.ts";
import { penOn, wipe } from "./pen.ts";
import { isOpening } from "./worlds.ts";

export function opening(): Run {
	const into = find("#opening");
	into.innerHTML = `<div class="road"></div><div class="page"></div><canvas></canvas>
<b class="count"></b><p class="passed-words">tests passed.</p>
<h2 class="deployed">Deployed to<br>production.</h2>
<h2 class="launched">We’re<br>live.</h2><p class="thanks"></p>`;
	const pen = penOn(find<HTMLCanvasElement>(":scope > canvas", into));
	const bars = [putTests(into, pen), putDeploy(into, pen), putLive(into, pen)];
	return (t) => {
		appears(into, isOpening(t));
		if (!isOpening(t)) {
			return;
		}
		into.style.background = t >= BEATS.opening.live ? RED : "#04070b";
		wipe(pen);
		for (const draw of bars) {
			draw(t);
		}
	};
}
