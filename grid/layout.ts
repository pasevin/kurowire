// Cards arranged all at once: tidied up, moved by the arrows, collapsed and folded away.

import { collapse, collapseAll, foldCrews, readCell, readIn, type Which } from "../collapsed.ts";
import { overlapping, tidied } from "../geometry.ts";
import { NO_INTENT } from "./focus.ts";
import type { Scene } from "./scene.ts";
import type { Steps } from "./steps.ts";
import type { View } from "./view.ts";

/** How far the arrows move the view, in steps of a card's, while nothing is selected. */
const VIEW_STEPS = 3;

export type Layout = ReturnType<typeof layoutOf>;

export function layoutOf(scene: Scene, { showAll }: View, { place }: Steps) {
	const { boxes, camera, intent, now, say, setHinting, setSelected, stage } = scene;

	const tidy = async (): Promise<void> => {
		const { agents, links } = now().data;
		const all = boxes.all();
		if (all.length < 2) {
			return;
		}
		// A link of an agent in a cell counts as the cell's.
		const cellOf = new Map<string, string | null>(agents.map(({ id, cell }) => [id, cell]));
		const at = (id: string) => cellOf.get(id) ?? id;
		const joins = links.map(({ a, b }) => ({ a: at(a), b: at(b) })).filter(({ a, b }) => a !== b);
		const operators = new Set<string>(agents.filter(({ operator }) => operator).map(({ id }) => id));
		const to = tidied(all, joins, operators);
		await place(
			all.map((box) => ({ ...box, ...to.get(box.id) })),
			all,
			"Tidy up",
		);
		showAll();
	};

	/** Moves what is selected, or the view the other way. */
	const nudge = (dx: number, dy: number): void => {
		const { selected } = now();
		const chosen = boxes.all().filter((box) => selected.has(box.id));
		if (chosen.length === 0) {
			camera.panBy(-dx * VIEW_STEPS, -dy * VIEW_STEPS);
			return;
		}
		void place(
			chosen.map((box) => ({ ...box, x: box.x + dx, y: box.y + dy })),
			chosen,
			"Move",
		);
	};

	/** Opened, cards may reach over their neighbours: says so, with the way out. */
	const checkOverlap = (isOpened: (id: string) => boolean): void => {
		afterDrawing(() => {
			const all = boxes.all();
			const over = all.some(
				(box) => isOpened(box.id) && all.some((other) => other.id !== box.id && overlapping(box, other)),
			);
			if (over && now().edit !== undefined) {
				say("Cards lie over each other now", { undo: () => void tidy(), act: "Tidy up" });
			}
		});
	};

	/** Collapses cards to how their agents do, or opens them again. */
	const collapseCards = (ids: readonly string[], collapsed: boolean): void => {
		const { agents, cells, pins } = now().data;
		// A cell is small as it is: what goes is the conversation read in it.
		for (const { id } of cells) {
			if (collapsed && (ids.includes(id) || ids.includes(readIn(id) ?? ""))) {
				readCell(id, undefined);
			}
		}
		const isOne = ({ id }: { readonly id: string }) => ids.includes(id);
		const which: readonly Which[] = [
			...agents
				.filter((agent) => agent.cell === null && isOne(agent))
				.map(({ id }) => ({ id, kind: "agent" as const })),
			...pins.filter(isOne).map(({ id }) => ({ id, kind: "pin" as const })),
		];
		collapse(which, collapsed);
		// Opened to be read: none of them takes the caret as it comes.
		intent.current = NO_INTENT;
		if (collapsed) {
			// The caret may have been in what is gone now.
			stage.current?.focus({ preventScroll: true });
		} else {
			checkOverlap((id) => ids.includes(id));
		}
	};
	const collapseEvery = (collapsed: boolean): void => {
		collapseAll(collapsed);
		intent.current = NO_INTENT;
		if (!collapsed) {
			checkOverlap(() => true);
		}
	};

	/** Folds an operator's crew away behind its card, or shows it again. */
	const foldCrew = (operator: string, folded: boolean): void => {
		foldCrews([operator], folded);
		const crew = now().crews.get(operator) ?? [];
		if (folded) {
			setSelected((before) => {
				const left = [...before].filter((id) => !crew.includes(id));
				return left.length === before.size ? before : new Set(left);
			});
		} else {
			checkOverlap((id) => crew.includes(id));
		}
		setHinting(undefined);
	};

	return { tidy, nudge, collapseCards, collapseEvery, foldCrew };
}

/** Does `then` once what was just changed is drawn: two frames on. */
export const afterDrawing = (then: () => void): void => {
	requestAnimationFrame(() => requestAnimationFrame(then));
};
