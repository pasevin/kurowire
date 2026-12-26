// What a person does to the grid and can take back. Each goes to the server at once, and says so where it isn't plain to
// see. What it needs of the grid it reads as it runs.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { Placed } from "../geometry.ts";
import type { Data } from "../kurowire.ts";
import { inTurn } from "../lists.ts";
import { CORE, type NoteScope } from "../shapes.ts";
import { sure } from "../sure.ts";
import { NONE, run, type Scene } from "./scene.ts";
import type { View } from "./view.ts";

export type Steps = ReturnType<typeof stepsOf>;

export function stepsOf(scene: Scene, { show }: View) {
	const { boxes, history, now, say, setDialog, setSelected } = scene;
	const call = (doIt: Parameters<typeof run>[1]) => run(scene, doIt);
	/** Does `doIt`, and keeps it to take back. */
	const step = (label: string, doIt: () => Promise<boolean>, back: () => Promise<unknown>) =>
		history.do({ label, undo: back, redo: doIt });

	const undo = async (): Promise<void> => {
		const label = await history.undo();
		say(label === undefined ? "Nothing to undo" : `Undone: ${label}`);
	};
	const redo = async (): Promise<void> => {
		const label = await history.redo();
		say(label === undefined ? "Nothing to redo" : `Done again: ${label}`);
	};
	const undoable = { undo: () => void undo() };

	/** Puts cards where they were dragged, for good; shown there meanwhile. */
	const place = async (
		to: readonly Placed[],
		from: readonly Placed[],
		label: "Move" | "Resize" | "Tidy up",
	): Promise<void> => {
		// Its size goes along only where that is what changed: a collapsed card keeps the one it opens at.
		const put = (all: readonly Placed[]) =>
			call((edit, ctx) =>
				edit.place(
					{ boxes: all.map(({ id, x, y, w, h }) => (label === "Resize" ? { id, x, y, w, h } : { id, x, y })) },
					ctx,
				),
			);
		boxes.drag(to);
		await step(
			label,
			() => put(to),
			() => put(from),
		);
		boxes.drop(to.map(({ id }) => id));
	};

	/** Takes agents, cells and notes off the grid; `archive`: the agents' sessions are put away too. */
	const remove = async (ids: readonly string[], archive = true): Promise<void> => {
		const { data } = now();
		const { gone, name, back } = removal(data, ids);
		if (gone.length === 0) {
			return;
		}
		const done = await step(
			`Remove ${name}`,
			() =>
				call(async (edit, ctx) => {
					await edit.remove({ ids: [...gone], archive }, ctx);
					await inTurn(back.cells, ({ cell }) => edit.dissolveCell({ id: cell.id }, ctx));
				}),
			() => call((edit, ctx) => edit.putBack(back, ctx)),
		);
		if (done) {
			setSelected(NONE);
			say(`${name} removed`, undoable);
		}
	};

	const link = (a: string, b: string) =>
		step(
			"Uplink",
			() => call((edit, ctx) => edit.link({ a, b }, ctx)),
			() => call((edit, ctx) => edit.unlink({ a, b }, ctx)),
		);
	const unlink = (a: string, b: string) =>
		step(
			"Cut uplink",
			() => call((edit, ctx) => edit.unlink({ a, b }, ctx)),
			() => call((edit, ctx) => edit.link({ a, b }, ctx)),
		);
	/** Uplinks all of `ids` with each other. */
	const linkAll = (ids: readonly string[]): void => {
		for (const [index, a] of ids.entries()) {
			for (const b of ids.slice(index + 1)) {
				void link(a, b);
			}
		}
	};

	/** Says who sees note `id`; asks first where other projects' grids would lose it, unless told to `leave` them. */
	const setScope = async (id: string, to: NoteScope, leave = false): Promise<void> => {
		const pin = now().data.pins.find((each) => each.id === id);
		if (pin === undefined || pin.scope === to) {
			return;
		}
		const { scope: from, name } = pin;
		let others = 0;
		const put = async (next: NoteScope, gone: boolean) => {
			const done = await call(async (edit, ctx) => {
				({ others } = await edit.setScope({ id, scope: next, leave: gone }, ctx));
			});
			return done && others === 0;
		};
		const done = await step(
			"Change who sees it",
			() => put(to, leave),
			// Taken back, it leaves the grids it was put on meanwhile.
			() => put(from, true),
		);
		if (others > 0) {
			setDialog({ kind: "scope", id, scope: to, others });
		} else if (done) {
			say(SEEN[to](name), undoable);
		}
	};

	/** Moves agents to sector `to`. */
	const move = async (ids: readonly SessionId[], to: string): Promise<void> => {
		const { agents, sectors } = now().data;
		const from = agents.find((agent) => agent.id === ids[0])?.sector ?? CORE;
		const name = sectors.find((each) => each.id === to)?.name ?? "the sector";
		const put = (sector: string) => call((edit, ctx) => edit.moveAgents({ ids: [...ids], sector }, ctx));
		const done = await step(
			"Move to sector",
			() => put(to),
			() => put(from),
		);
		if (done) {
			say(`${ids.length === 1 ? "Moved" : `${ids.length} agents moved`} to ${name}`, {
				undo: () => show(to, ids[0]),
				act: "Show",
			});
		}
	};

	return { undo, redo, undoable, call, step, place, remove, link, unlink, linkAll, setScope, move };
}

/** What goes off the grid with the cards `ids`, what it is called, and how it is put back. */
function removal({ agents, cells, links, pins }: Data, ids: readonly string[]) {
	const goes = ({ id }: { readonly id: string }) => ids.includes(id);
	const goneCells = cells.filter(goes);
	// A cell goes with who is in it.
	const inCell = ({ cell }: Data["agents"][number]) => goneCells.some(({ id }) => id === cell);
	const goneAgents = agents.filter((agent) => goes(agent) || inCell(agent));
	const gonePins = pins.filter(goes);
	const gone = [...goneAgents, ...gonePins, ...goneCells].map(({ id }): string => id);
	const cards = [...goneCells, ...goneAgents.filter((agent) => !inCell(agent)), ...gonePins];
	return {
		gone,
		name: cards.length === 1 ? sure(cards[0]).name : `${cards.length} cards`,
		back: {
			agents: goneAgents,
			pins: gonePins,
			links: links.filter(({ a, b }) => gone.includes(a) || gone.includes(b)),
			cells: goneCells.map((cell) => ({ cell, members: [] })),
		},
	};
}

/** What is said of a note once others see it. */
const SEEN: Readonly<Record<NoteScope, (name: string) => string>> = {
	global: (name) => `Agents on every grid can read ${name} now`,
	grid: (name) => `Every agent on this grid sees ${name} now`,
	linked: (name) => `Only linked agents see ${name} now`,
};
