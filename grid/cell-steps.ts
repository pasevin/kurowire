// What a person does with cells, and can take back: agents grouped into one, let in and out, notes and operators given to it.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { cellHue } from "../board/hues.ts";
import { membersOf, sameLink } from "../board.ts";
import type { Point } from "../geometry.ts";
import type { Data } from "../kurowire.ts";
import { inTurn } from "../lists.ts";
import { sure } from "../sure.ts";
import type { Scene } from "./scene.ts";
import type { Steps } from "./steps.ts";

type Agents = readonly Data["agents"][number][];
const nameOf = (agents: Agents) => (agents.length === 1 ? sure(agents[0]).name : `${agents.length} agents`);

export type AllSteps = Steps & ReturnType<typeof cellStepsOf>;

export function cellStepsOf({ boxes, now, say, setSelected }: Scene, { call, link, step, undoable }: Steps) {
	/** Groups agents into a new cell. */
	const group = async (ids: readonly SessionId[]): Promise<void> => {
		if (ids.length === 0) {
			return;
		}
		const { cells } = now().data;
		const were = boxes.all().filter((box) => ids.some((id) => id === box.id));
		let made: string | undefined;
		const done = await step(
			"Group into a cell",
			() =>
				call(async (edit, ctx) => {
					({ id: made } = await edit.makeCell(
						{ name: freeCell(cells), members: [...ids], hue: cellHue(cells.length + 1) },
						ctx,
					));
				}),
			() =>
				call(async (edit, ctx) => {
					await edit.dissolveCell({ id: sure(made) }, ctx);
					await edit.place({ boxes: were.map(({ id, x, y }) => ({ id, x, y })) }, ctx);
				}),
		);
		if (done && made !== undefined) {
			setSelected(new Set([made]));
		}
	};

	/** Dissolves cell `id`; its agents stay. */
	const ungroup = async (id: string): Promise<void> => {
		const { data } = now();
		const cell = data.cells.find((each) => each.id === id);
		if (cell === undefined) {
			return;
		}
		const members = membersOf(data, id).map((agent) => agent.id);
		const links = data.links.filter(({ a, b }) => a === id || b === id);
		await step(
			"Dissolve the cell",
			() => call((edit, ctx) => edit.dissolveCell({ id }, ctx)),
			() => call((edit, ctx) => edit.putBack({ agents: [], pins: [], links, cells: [{ cell, members }] }, ctx)),
		);
	};

	/** `agents` join cell `into`; taken back, each is where it was. */
	const join = async (agents: Agents, into: string): Promise<void> => {
		const cell = now().data.cells.find(({ id }) => id === into);
		const done = await step(
			"Join the cell",
			() => call((edit, ctx) => inTurn(agents, ({ id }) => edit.updateAgent({ id, cell: into }, ctx))),
			() =>
				call((edit, ctx) =>
					inTurn(agents, ({ id, cell: was, x, y }) =>
						edit.updateAgent({ id, cell: was, ...(was === null ? { x, y } : {}) }, ctx),
					),
				),
		);
		if (done) {
			say(`${nameOf(agents)} joined ${cell?.name ?? "the cell"}`, undoable);
		}
	};
	/** `agents` leave their cell, for `at` when given, else beside it. */
	const leave = async (agents: Agents, at?: Point): Promise<void> => {
		const cell = now().data.cells.find(({ id }) => id === agents[0]?.cell);
		const done = await step(
			"Leave the cell",
			() => call((edit, ctx) => inTurn(agents, ({ id }) => edit.updateAgent({ id, cell: null, ...at }, ctx))),
			() => call((edit, ctx) => inTurn(agents, ({ id, cell: was }) => edit.updateAgent({ id, cell: was }, ctx))),
		);
		if (done) {
			say(`${nameOf(agents)} left ${cell?.name ?? "the cell"}`, undoable);
		}
	};
	/** Uplinks an operator or a note dropped on cell `into` to it. */
	const give = (id: string, into: string): void => {
		const { agents, cells, links, pins } = now().data;
		const cell = cells.find((each) => each.id === into)?.name ?? "the cell";
		const agent = agents.find((each) => each.id === id);
		if (!links.some((each) => sameLink(each, id, into))) {
			void link(id, into);
		}
		const note = pins.find((pin) => pin.id === id)?.name ?? "";
		say(
			agent === undefined
				? `All of ${cell} reads and edits ${note} now`
				: `${agent.name} is an operator: it leads ${cell}`,
		);
	};

	return { group, ungroup, join, leave, give };
}

/** The first of `Cell 1`, `Cell 2`… after as many as there are that none has. */
function freeCell(cells: Data["cells"]): string {
	const names = new Set(cells.map((cell) => cell.name));
	let n = cells.length + 1;
	while (names.has(`Cell ${n}`)) {
		n += 1;
	}
	return `Cell ${n}`;
}
