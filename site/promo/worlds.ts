// Which of the film's worlds is in the picture: the grid, or what lies over it.

import { BEATS } from "./beats.ts";
import { LEAD } from "./snap.ts";

/** When the way back begins, and when the tool has opened over it. */
const [BACK, OPENED] = [BEATS.rewind[0], BEATS.tool + 0.6];
/** The opening: before there is a grid. */
export const isOpening = (t: number) => t < BACK;
/** The way back over all of it, until the tool with the threads has opened over that. */
export const isBack = (t: number) => t >= BACK && t < OPENED;
/** The tool with the threads: until snap.ts has it. */
export const isTool = (t: number) => t >= BEATS.tool && t < BEATS.snap - LEAD;
/** The app's own picture. */
export const isApp = (t: number) => t >= BEATS.app && t < BEATS.stamps[0];
/** The grid, but while the tool or the app covers it. */
export const isGrid = (t: number) => t >= BACK && t < BEATS.end && !(t >= OPENED && t < BEATS.snap - LEAD) && !isApp(t);
