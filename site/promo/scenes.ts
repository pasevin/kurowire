// All that plays on the grid, scene by scene (scenes/): put there once, and drawn at every moment.

import { BEATS } from "./beats.ts";
import { shakenAt } from "./blows.ts";
import { type Pair, part } from "./easing.ts";
import { drawBranch, drawMerge } from "./scenes/branch.ts";
import { drawBug, drawHops, putBug } from "./scenes/bug.ts";
import { drawUplinks, putCrew } from "./scenes/crew.ts";
import { DOZEN, putDozen } from "./scenes/dozen.ts";
import { drawEmbers, putGold } from "./scenes/gold.ts";
import { drawBeams, drawShine, putHouse } from "./scenes/house.ts";
import { putHand, putNotes } from "./scenes/knowledge.ts";
import { drawBack, drawBackLight, drawDaysOff, drawMain } from "./scenes/main.ts";
import { putNights } from "./scenes/nights.ts";
import { drawBeacon, putOperator } from "./scenes/operator.ts";
import { ALL, power } from "./scenes/power.ts";
import { drawReaders, putReaders } from "./scenes/readers.ts";
import { drawRestart, putRestart } from "./scenes/restart.ts";
import { drawFrames, drawRoad, putRoad } from "./scenes/road.ts";
import { drawTrails, putTrails } from "./scenes/trails.ts";
import { putWorktrees, WORKTREES } from "./scenes/worktrees.ts";
import { LEAD } from "./snap.ts";
import { look } from "./stage/camera.ts";
import { drawGround } from "./stage/ground.ts";
import { cull, moveAll } from "./stage/items.ts";
import { drawLights } from "./stage/lights.ts";
import { viewAt } from "./views.ts";
import { backAt, ENDS, GOES_ON, HOME } from "./way.ts";
import { isBack } from "./worlds.ts";

/** One after the other as they come: where two cards meet, the later one lies over the other. */
export function putScenes(): void {
	putOperator();
	putCrew();
	putWorktrees();
	putBug();
	const ideas = putNotes();
	putReaders();
	putTrails();
	putHand(ideas);
	putNights();
	putRestart();
	const dozen = putDozen();
	putHouse();
	putRoad();
	putGold(dozen);
}

const BRANCHES = [...WORKTREES, ...DOZEN];
/** All the lines but `main`. */
function drawLines(t: number): void {
	for (const one of BRANCHES) {
		drawMerge(one, t);
	}
	drawBeacon(t);
	drawRoad(t);
	drawUplinks(t);
	for (const one of BRANCHES) {
		drawBranch(one, t);
	}
	drawBug(t);
	drawTrails(t);
	drawReaders(t);
	drawRestart(t);
	drawDaysOff(t);
}
/** For how long the threads are gone, as long as one sees the grid open. */
const openedAt = (t: number) => (t >= BEATS.snap - LEAD && t < BEATS.crew[0] ? Math.max(0, t - BEATS.snap) : undefined);
/** How much light is on in the room. */
const powerAt = (t: number) => (t >= BEATS.stop && t < ALL + 0.4 ? power(t, 0.12, ALL, 0) : 1);
/** Where `main` has no days of its own: those nobody works have marks they are counted by. */
const bareAt = (t: number): Pair => (t >= BEATS.stop && t < BEATS.app ? [ENDS - 50, GOES_ON + 50] : [0, 0]);

/** The way back goes over all that is there just before the road. */
const BEFORE_ROAD = BEATS.stamps[11] + 2.6;
export function drawScenes(t: number): void {
	const back = isBack(t);
	const now = back ? BEFORE_ROAD : t;
	const view = viewAt(t);
	look(view, back ? 0 : shakenAt(t));
	moveAll(now);
	// On the way back what lies ahead of now isn't there any more.
	const spot = backAt(t);
	cull(view, back ? spot.x - 760 * part(spot.y, 0, HOME.y) + 30 : undefined);
	const light = powerAt(t);
	drawGround(view, t, { opened: openedAt(t), power: light, bare: bareAt(t) });
	if (back) {
		drawBack(t, () => drawLines(now));
	} else {
		drawBeams(t);
		drawMain(t);
		drawLines(t);
	}
	drawLights(now, t, light);
	if (back) {
		drawBackLight(t);
	} else {
		drawHops(t);
	}
	drawFrames(t);
	drawEmbers(t);
	drawShine(t);
}
