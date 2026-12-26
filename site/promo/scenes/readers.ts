// Who reads what the project knows, and adds to it: on both sides of the notes. One of them joins later, and is told all
// of it at once.

import { sure } from "../../../sure.ts";
import { BEATS } from "../beats.ts";
import { type Mini, mini } from "../cards/agent.ts";
import { AMBER, CYAN } from "../colours.ts";
import { out, part } from "../easing.ts";
import { each, lands } from "../stage/items.ts";
import { flashes, lights } from "../stage/lights.ts";
import { type Line, line } from "../stage/line.ts";
import { uplink } from "../stage/marks.ts";
import { KNOWS } from "../way.ts";

interface Reader {
	readonly name: string;
	readonly x: number;
	readonly y: number;
	readonly comes: number;
	/** Its uplink to the notes. */
	readonly of: Line;
	/** It has just joined. */
	readonly fresh: boolean;
}
/** `row`: how far down, from 0 to 2. */
function reader(name: string, side: "left" | "right", row: 0 | 1 | 2, comes: number): Reader {
	const towards = side === "left" ? -1 : 1;
	const y = KNOWS.y - 398 + row * 280;
	// Where its line leaves the card, turns, and arrives at the notes.
	const [foot, middle, edge] = [KNOWS.x + towards * 860, KNOWS.x + towards * 700, KNOWS.x + towards * 540];
	const into = KNOWS.y + ([-230, -170, 220] as const)[row];
	const of = line([
		[foot, y + 74],
		[middle, y + 74],
		[middle, into],
		[edge, into],
	]);
	return { name, x: side === "left" ? foot - 330 : foot, y, comes, of, fresh: comes === BEATS.joins };
}
const NOVA = reader("Nova", "left", 0, 56.4);
const KAITO = reader("Kaito", "left", 1, 56.9);
const IRIS = reader("Iris", "left", 2, 57.4);
const SUKI = reader("Suki", "right", 0, 56.65);
const DEX = reader("Dex", "right", 1, 57.15);
const JUNO = reader("Juno", "right", 2, BEATS.joins);
const READERS = [NOVA, KAITO, IRIS, SUKI, DEX, JUNO];

/** All that is known, on its way to who has just come. */
function teach({ x, y, comes, of }: Reader, { el }: Mini): void {
	const told = comes + 1.25;
	each((t) => el.classList.toggle("told", t > told));
	for (const after of [0.5, 0.65, 0.8, 0.95]) {
		lights.push({ of, a: comes + after, b: comes + after + 0.45, colour: AMBER, size: 1.8, back: true });
	}
	flashes.push(
		{ x: x + 165, y: y + 74, at: comes, colour: CYAN, size: 420 },
		{ x: x + 165, y: y + 74, at: told, colour: AMBER, size: 720 },
	);
}
/** Whatever is added comes from somebody: a light for each. `from`: who, one after the other. */
function add(lines: readonly number[], from: readonly Reader[]): void {
	for (const [n, when] of lines.entries()) {
		const { of, comes } = sure(from[n % from.length]);
		if (when > comes + 0.9) {
			lights.push({ of, a: when - 0.5, b: when - 0.05, colour: "#ffd98a", size: 0.8 });
		}
	}
}
export function putReaders(): void {
	for (const one of READERS) {
		const card = mini(one.name, one.x, one.y, one.name === "Nova");
		each((t) => card.set(t, one.fresh && t > one.comes + 1.3 ? "run" : "idle", lands(t, one.comes)));
		if (one.fresh) {
			teach(one, card);
		}
	}
	add(BEATS.roadmap, [NOVA, KAITO, IRIS]);
	add(BEATS.todo, [SUKI, DEX]);
	add(BEATS.context, [DEX, KAITO, SUKI, NOVA, IRIS]);
}
export function drawReaders(t: number): void {
	for (const { of, comes, fresh } of READERS) {
		uplink(t, {
			of,
			drawn: out(part(t, comes + 0.05, comes + 0.45)),
			live: (fresh ? 1 : 0.62) * part(t, comes + 0.3, comes + 0.7),
			colour: AMBER,
			back: fresh,
		});
	}
}
