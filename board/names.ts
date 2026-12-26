// What agents, sectors and branches are called, so that each name on a grid is there once.

import { invalid } from "@earendil-works/pi-roam/v1";
import type { Board } from "../board.ts";
import { sure } from "../sure.ts";

/** A name, however it is written: two that differ in capitals or in the space around them are one. */
export const folded = (name: string) => name.trim().toLowerCase();

/** Refuses `name` for an agent other than `but`: agents address each other by name, so each is there once. */
export function checkName(board: Board, name: string, but?: string): void {
	if (board.agents.some((agent) => agent.id !== but && folded(agent.name) === folded(name))) {
		throw invalid("args", `kurowire: there is an agent named ${name} on this grid already; pick another name`);
	}
}

/** `name`, or `name 2`, `name 3`…: the first no agent has. */
export function freeName(taken: readonly string[], name: string): string {
	const names = new Set(taken.map(folded));
	if (!names.has(folded(name))) {
		return name;
	}
	for (let n = 2; ; n++) {
		if (!names.has(folded(`${name} ${n}`))) {
			return `${name} ${n}`;
		}
	}
}

/** What agents are called when nobody says: a name of their own, as the role stands beside it on their card. */
const CALLED = [
	"Nova",
	"Kaito",
	"Iris",
	"Rook",
	"Juno",
	"Vex",
	"Mika",
	"Orin",
	"Sable",
	"Dex",
	"Wren",
	"Echo",
	"Haru",
	"Lyra",
	"Quill",
	"Onyx",
	"Tamsin",
	"Zuri",
	"Pixel",
	"Ash",
	"Suki",
	"Bram",
	"Cleo",
	"Jax",
	"Noor",
	"Koda",
	"Vera",
	"Milo",
	"Ren",
	"Astra",
];

/** A name nobody of `taken` has, for an agent of `role`: each role starts at its own, so a grid's differ. */
export function calledFor(taken: readonly string[], role: string): string {
	const names = new Set(taken.map(folded));
	const start = startOf(role);
	const inTurn = [...CALLED.slice(start), ...CALLED.slice(0, start)];
	return inTurn.find((name) => !names.has(folded(name))) ?? freeName(taken, sure(inTurn[0]));
}

/** Any two numbers without a factor in common would do: what counts is that roles come out apart, and always the same. */
const SPREAD = { from: 7, by: 31, below: 9973 };

/** Where in `CALLED` the names for `role` start. Who leads is Nova wherever nobody is yet. */
function startOf(role: string): number {
	if (folded(role) === "operator") {
		return 0;
	}
	let at = SPREAD.from;
	for (const letter of folded(role)) {
		at = (at * SPREAD.by + sure(letter.codePointAt(0))) % SPREAD.below;
	}
	return at % CALLED.length;
}

/** `name`, or where it is taken another: one of Kurowire's own names gives way to the next of them, not to "Nova 2". */
export const agentName = (taken: readonly string[], name: string, role: string): string =>
	CALLED.includes(name) && taken.some((each) => folded(each) === folded(name))
		? calledFor(taken, role)
		: freeName(taken, name);

/** `text` with agent `from` called `to`, wherever it is named. */
export function recalled(text: string, from: string, to: string): string {
	const name = from.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
	return text.replace(new RegExp(`(?<![\\p{L}\\p{N}_])${name}(?![\\p{L}\\p{N}_])`, "gu"), () => to);
}

/** The most letters of a sector's name its branch takes. */
const BRANCH_MAX = 60;

/** A branch name from a sector's name: `Fix login!` is `fix-login`. */
export function branchName(name: string): string {
	const slug = name
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/gu, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/gu, "-")
		.replace(/^-+|-+$/gu, "")
		.slice(0, BRANCH_MAX);
	return slug === "" ? "sector" : slug;
}
