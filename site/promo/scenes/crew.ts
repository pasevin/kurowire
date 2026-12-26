// The crew: who joins, what the operator has each of them for, what each is given, and the answers.

import { BEATS } from "../beats.ts";
import { agent, type Role, type Said } from "../cards/agent.ts";
import { CYAN, GREEN, TASK } from "../colours.ts";
import { out, part, stepped } from "../easing.ts";
import { each, lands } from "../stage/items.ts";
import { flashes, lights } from "../stage/lights.ts";
import { type Line, line } from "../stage/line.ts";
import { ring, uplink } from "../stage/marks.ts";

interface Member {
	readonly name: string;
	readonly x: number;
	readonly y: number;
	/** Any words will do: a role is what its operator writes. */
	readonly role: Role;
	/** When it joins, when it is given its task, and when it answers. */
	readonly at: number;
	readonly given: number;
	readonly done: number;
	readonly said: readonly Said[];
	/** Its uplink to who has it work. */
	readonly of: Line;
}
/** When each of them is given its task. */
const [KAITO, SUKI, DEX, IRIS] = BEATS.tasks;
export const LOAD_TESTER: Role = { words: "Load tester", at: BEATS.roles[3], hue: "#93f0c4" };
const CREW: readonly Member[] = [
	{
		name: "Kaito",
		x: 760,
		y: -910,
		role: { words: "Booking engineer", at: BEATS.roles[0], hue: "#7fd4ff" },
		at: BEATS.crew[0],
		given: KAITO,
		done: BEATS.answers[1],
		said: [
			{ at: KAITO + 0.35, kind: "asks", lines: [0.72] },
			{ at: KAITO + 0.7, kind: "says", lines: [0.9, 0.55] },
			{ at: KAITO + 1.3, kind: "drops", lines: [0.7] },
			{ at: KAITO + 1.5, kind: "adds", lines: [0.86, 0.6] },
		],
		of: line([
			[440, -580],
			[600, -580],
			[600, -715],
			[760, -715],
		]),
	},
	{
		name: "Iris",
		x: 1340,
		y: -910,
		role: { words: "Bug hunter", at: BEATS.roles[1], hue: "#ffb27a" },
		at: BEATS.crew[1],
		given: IRIS,
		done: BEATS.answers[0] + 0.25,
		said: [
			{ at: IRIS + 0.35, kind: "asks", lines: [0.6] },
			{ at: IRIS + 0.6, kind: "says", lines: [0.94, 0.8] },
		],
		of: line([
			[1180, -715],
			[1340, -715],
		]),
	},
	{
		name: "Suki",
		x: 760,
		y: -460,
		role: { words: "Seat map artist", at: BEATS.roles[2], hue: "#cdb0ff" },
		at: BEATS.crew[2],
		given: SUKI,
		done: BEATS.answers[3],
		said: [
			{ at: SUKI + 0.35, kind: "asks", lines: [0.64] },
			{ at: SUKI + 0.7, kind: "adds", lines: [0.8, 0.92] },
			{ at: SUKI + 1.5, kind: "says", lines: [0.86, 0.5] },
		],
		of: line([
			[440, -400],
			[600, -400],
			[600, -265],
			[760, -265],
		]),
	},
	{
		name: "Dex",
		x: 1340,
		y: -460,
		role: LOAD_TESTER,
		at: BEATS.crew[3],
		given: DEX,
		done: BEATS.answers[2],
		said: [
			{ at: DEX + 0.35, kind: "asks", lines: [0.7] },
			{ at: DEX + 0.65, kind: "says", lines: [0.6] },
			{ at: DEX + 0.95, kind: "adds", lines: [0.9, 0.7, 0.84] },
		],
		of: line([
			[1180, -265],
			[1340, -265],
		]),
	},
];

function join({ name, x, y, role, at, given, done, said, of }: Member): void {
	const card = agent(name, [x, y, 420, 390], said, { role });
	const begins = given + 0.35;
	each((t) =>
		card.set(t, {
			is: stepped(t, "idle", [begins, "run"], [done, "done"]),
			on: (t > at && t < at + 0.5) || (t > begins && t < done),
			since: t - stepped(t, role.at, [begins, begins], [done, done]),
			pose: lands(t, at),
		}),
	);
	lights.push(
		{ of, a: at - 0.35, b: at + 0.05, colour: TASK },
		// The operator has the word: from it to the one, and from there on to the other.
		{ of, a: role.at - 0.3, b: role.at, colour: "#ff6bd8", size: 1.5 },
		{ of, a: given, b: given + 0.4, colour: TASK, size: 1.4 },
		{ of, a: done, b: done + 0.45, colour: GREEN, size: 1.7, back: true },
	);
	flashes.push(
		{ x: x + 60, y: y + 56, at: role.at, colour: role.hue, size: 300 },
		{ x: x + 210, y: y + 190, at, colour: CYAN, size: 520 },
	);
}
export function putCrew(): void {
	for (const member of CREW) {
		join(member);
	}
	// Two answers each arrive at the operator by the same line.
	flashes.push(
		{ x: 440, y: -580, at: BEATS.answers[1] + 0.45, colour: GREEN, size: 340 },
		{ x: 440, y: -400, at: BEATS.answers[3] + 0.45, colour: GREEN, size: 340 },
	);
}
export function drawUplinks(t: number): void {
	for (const { x, y, of, at, given, done } of CREW) {
		ring(x + 210, y + 195, t, at, CYAN, 520, 0.5);
		const back = t >= done;
		uplink(t, {
			of,
			drawn: out(part(t, at - 0.35, at + 0.05)),
			live: back ? 1 - part(t, done + 0.3, done + 1) : part(t, given, given + 0.3),
			colour: back ? GREEN : CYAN,
			back,
		});
	}
}
