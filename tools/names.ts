// What agents call things by, found on the desk of the one that calls: they never see an id.

import { described, invalid, oneOf, type SessionId, str } from "@earendil-works/pi-roam/v1";
import { ThinkingLevel } from "@earendil-works/pi-roam/v1/harness";
import { folded } from "../board/names.ts";
import { type Desk, type ModelWish, Name } from "../shapes.ts";
import { sure } from "../sure.ts";

const names = (list: readonly { readonly name: string }[]) =>
	list.length === 0 ? "none" : list.map(({ name }) => name).join(", ");

/** The agent named `name` the calling one reaches. */
export function peerNamed(desk: Desk, name: string): SessionId {
	const peer = desk.peers.find((each) => folded(each.name) === folded(name));
	if (peer !== undefined) {
		return peer.id;
	}
	if (folded(name) === folded(desk.me.name)) {
		throw invalid("args", "kurowire: that is you");
	}
	throw invalid("args", `kurowire: you reach no agent named ${name}. You reach: ${names(desk.peers)}`);
}

export function sectorNamed(desk: Desk, name: string): string {
	const sector = desk.sectors.find(
		(each) => folded(each.name) === folded(name) || each.branch === name || each.id === name,
	);
	if (sector === undefined) {
		throw invalid("args", `kurowire: there is no sector named ${name}. There are: ${names(desk.sectors)}`);
	}
	return sector.id;
}

const cellNamed = (desk: Desk, name: string) => desk.cells.find((cell) => folded(cell.name) === folded(name));

/** Whom a task or a message goes to by its name: an agent, or a whole cell. */
export const targetNamed = (desk: Desk, name: string): string => cellNamed(desk, name)?.id ?? peerNamed(desk, name);

/** An agent by its name, the calling one too. */
export const agentNamed = (desk: Desk, name: string) =>
	folded(name) === folded(desk.me.name) ? desk.me.id : peerNamed(desk, name);

/** An end of an uplink by its name: an agent, the calling one, a cell or a note. */
export function endNamed(desk: Desk, name: string): string {
	if (folded(name) === folded(desk.me.name)) {
		return desk.me.id;
	}
	return cellNamed(desk, name)?.id ?? noteNamed(desk, name)?.id ?? peerNamed(desk, name);
}

/** The note named `name` on this grid; `undefined`: none is, by that name. */
function noteNamed(desk: Desk, name: string) {
	const notes = desk.notes.filter((each) => folded(each.name) === folded(name));
	const here = notes.find(({ id }) => id !== "");
	if (here === undefined && notes.length > 0) {
		throw invalid(
			"args",
			`kurowire: ${name} is a global note that isn't shown on this grid. Everyone here sees it already; a person can put it on the grid`,
		);
	}
	return here;
}

/** As `noteNamed`; refused, with those there are. */
export function noteOf(desk: Desk, name: string): string {
	const note = noteNamed(desk, name);
	if (note === undefined) {
		throw invalid(
			"args",
			`kurowire: there is no note named ${name}. There are: ${names(desk.notes.filter(({ id }) => id !== ""))}`,
		);
	}
	return note.id;
}

/** A cell by its name; refused, with those there are. */
export function cellIn(desk: Desk, name: string): string {
	const cell = cellNamed(desk, name);
	if (cell === undefined) {
		throw invalid("args", `kurowire: there is no cell named ${name}. There are: ${names(desk.cells) || "none"}`);
	}
	return cell.id;
}

export const AgentName = described(Name, "The agent's name, as you were told it.");

export const Target = described(Name, "An agent's name, or a cell's: then one of it answers for all.");

export const EndName = described(Name, "An agent's, a cell's or a note's name.");

export const CellName = described(Name, "The cell's name.");

export const ModelName = described(
	str({ min: 1, max: 200 }),
	"The model it runs on, by name or id (scripts list them: pi__providers__model_provider__models); left out: the project's own. " +
		"A small one does for simple work, and costs the person less.",
);

export const Effort = described(ThinkingLevel, "How hard it thinks; left out: as the project's own.");

/** A model and an effort as the grid takes them. */
export const wished = (model: string | undefined, effort: ModelWish["effort"]) =>
	model === undefined && effort === undefined
		? {}
		: { wish: { ...(model === undefined ? {} : { model }), ...(effort === undefined ? {} : { effort }) } };

export const SectorName = described(str({ min: 1, max: 200 }), "The sector's name.");

export const Scope = described(
	oneOf("linked", "grid"),
	"Which agents see it: all on the grid (`grid`, as when left out), or those an uplink joins to it, and operators (`linked`). A person can make one global, for every grid in every project.",
);

/** The first words of a task, for one nobody gave a title. */
export const inShort = (task: string) => {
	const line = sure(task.trim().split(SENTENCE_ENDS)[0]);
	return line.length > TITLE.most ? `${line.slice(0, TITLE.cut).trimEnd()}…` : line;
};
const SENTENCE_ENDS = /\n|(?<=[.!?]) /u;
/** How long a title made of a task may get, and where a longer one is cut. */
const TITLE = { most: 60, cut: 57 };
