// Who is at work as everything stops. No light, no work: they are where they were as it is back, and go on in the middle of
// a line.

import { BEATS } from "../beats.ts";
import { agent, mini } from "../cards/agent.ts";
import { note } from "../cards/note.ts";
import { AMBER, CYAN, GREEN, PINK, TASK } from "../colours.ts";
import { part } from "../easing.ts";
import { each } from "../stage/items.ts";
import { flashes, lights } from "../stage/lights.ts";
import { type Line, line } from "../stage/line.ts";
import { uplink } from "../stage/marks.ts";
import { AGAIN, CAUGHT, GOES_ON } from "../way.ts";
import { LOAD_TESTER } from "./crew.ts";
import { power, REMEMBERS, RIGHT, WAKES, work } from "./power.ts";

/** An answer that is halfway as everything stops, and arrives when it is back; then the next tasks go out. */
const [SENT, ARRIVES] = [BEATS.pending[0], work(BEATS.pending[1])];
const [TO_SUKI, TO_JUNO] = [work(BEATS.next[0]), work(BEATS.next[1])];
/** When the one beside the operator is done with what it does. */
const DEX_DONE = BEATS.stop + 1.8;
const WIRES = {
	context: line([
		[AGAIN + 380, -340],
		[AGAIN + 500, -340],
	]),
	dex: line([
		[AGAIN + 920, -350],
		[AGAIN + 1110, -350],
	]),
	suki: line([
		[AGAIN + 710, -560],
		[AGAIN + 710, -698],
		[AGAIN + 1730, -698],
	]),
	juno: line([
		[AGAIN + 710, -80],
		[AGAIN + 710, -44],
		[AGAIN + 1625, -44],
		[AGAIN + 1625, -244],
		[AGAIN + 1730, -244],
	]),
} as const;

/** `there`: whether they are in this part of the film at all. While others are at work elsewhere, they aren't. */
const there = (t: number) => ((t >= 66 && t < BEATS.app) || t > BEATS.app + 5 ? 1 : 0);
/** What they know is the first to be back. */
function putContext(): void {
	const context = note(
		"Context",
		"context",
		[AGAIN, -540, 380, 360],
		[0, 0, 0, 0, 0, BEATS.stop + 1.6],
		[0.94, 0.7, 0.86, 0.6, 0.78, 0.9],
	);
	each((t) => context.set(work(t), { o: there(t) * power(t, 0.42, REMEMBERS) }));
}
function putNova(): void {
	const nova = agent(
		"Nova",
		[AGAIN + 500, -560, 420, 480],
		[
			{ at: 0, kind: "asks", lines: [0.8, 0.5] },
			{ at: 0, kind: "says", lines: [0.9, 0.62] },
			{ at: BEATS.stop + 1, kind: "asks", lines: [0.7] },
			{ at: BEATS.stop + 1.3, kind: "says", lines: [0.86, 0.94] },
		],
		{ lead: true, role: { words: "Operator", at: -1, hue: PINK } },
	);
	each((t) => {
		const now = work(t);
		nova.set(now, {
			is: now < ARRIVES ? "wait" : "run",
			on: now >= ARRIVES && now < ARRIVES + 0.5,
			pose: { o: there(t) * power(t, 0.3, WAKES) },
		});
	});
}
function putDex(): void {
	const dex = agent(
		"Dex",
		[AGAIN + 1110, -560, 420, 410],
		[
			{ at: 0, kind: "asks", lines: [0.66] },
			{ at: 0, kind: "adds", lines: [0.8, 0.55] },
			// It is in the middle of its last line as the light goes, and goes on in the middle of it.
			{ at: BEATS.stop - 1.9, kind: "adds", lines: [0.92, 0.98, 0.7], long: 1.2 },
		],
		{ role: { ...LOAD_TESTER, at: -1 } },
	);
	each((t) => {
		const [now, light] = [work(t), power(t, 0.16, RIGHT)];
		dex.set(now, {
			is: now < DEX_DONE ? "run" : "done",
			on: now < DEX_DONE && light > 0.5,
			pose: { o: there(t) * light },
		});
	});
}
function putOthers(): void {
	const suki = mini("Suki", AGAIN + 1730, -772);
	const juno = mini("Juno", AGAIN + 1730, -318);
	each((t) => {
		const now = work(t);
		suki.set(now, now < SENT || now > TO_SUKI + 0.45 ? "run" : "done", {
			o: there(t) * power(t, 0.06, RIGHT + 0.12),
		});
		juno.set(now, now < TO_JUNO - 0.6 || now > TO_JUNO + 0.45 ? "run" : "done", {
			o: there(t) * power(t, 0, RIGHT + 0.25),
		});
	});
}
export function putRestart(): void {
	putContext();
	putNova();
	putDex();
	putOthers();
	const { suki, juno, context } = WIRES;
	const late = (t: number) => power(t, 0.05, BEATS.resume, 0);
	lights.push(
		{ of: suki, a: SENT, b: ARRIVES, colour: GREEN, size: 2.4, back: true, clock: work, power: late },
		{ of: suki, a: TO_SUKI, b: TO_SUKI + 0.45, colour: TASK, size: 1.8, clock: work },
		{ of: juno, a: TO_JUNO - 0.6, b: TO_JUNO - 0.15, colour: GREEN, size: 1.8, back: true, clock: work },
		{ of: juno, a: TO_JUNO, b: TO_JUNO + 0.45, colour: TASK, size: 1.8, clock: work },
		// What they know goes to the operator, as at every start.
		{ of: context, a: REMEMBERS + 0.3, b: WAKES + 0.35, colour: AMBER, size: 1.6 },
	);
	flashes.push(
		{ x: AGAIN + 710, y: -560, at: BEATS.pending[1], colour: GREEN, size: 760 },
		{ x: AGAIN + 190, y: -360, at: REMEMBERS, colour: AMBER, size: 560 },
		{ x: GOES_ON, y: 0, at: CAUGHT, colour: "#ff5a3d", size: 620 },
	);
}
/** Their uplinks: without light they are as faint as the cards. */
export function drawRestart(t: number): void {
	if (t <= BEATS.nights + 2) {
		return;
	}
	const now = work(t);
	const wire = (of: Line, live: number, colour: string, late: number, comes: number, back = false) =>
		uplink(now, {
			of,
			live: live * power(t, late, comes, 0),
			colour,
			back,
			light: power(t, late, comes, 0.22),
		});
	const answers = now >= SENT && now < TO_SUKI;
	wire(WIRES.context, 0.7, AMBER, 0.4, REMEMBERS + 0.1);
	wire(WIRES.dex, 1 - part(now, DEX_DONE, DEX_DONE + 0.4), CYAN, 0.2, RIGHT);
	wire(WIRES.suki, 1, answers ? GREEN : CYAN, 0.05, RIGHT + 0.1, answers);
	wire(WIRES.juno, 1, CYAN, 0, RIGHT + 0.2);
}
