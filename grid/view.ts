// What moves the view: a card shown wherever it is, a conversation opened in its cell, all of a sector fitted.

import { membersOf } from "../board.ts";
import { foldCrews, foldedCrews, isCollapsed, readCell, readIn } from "../collapsed.ts";
import { centreOf, fitted, isWithin, type Placed, toShow } from "../geometry.ts";
import type { Data } from "../kurowire.ts";
import { INSETS } from "../stores/camera.ts";
import { NO_INTENT } from "./focus.ts";
import type { Scene } from "./scene.ts";

/** What the map in the corner covers: a fit keeps clear of it on one side of it or the other. */
const MAP = { right: 230, bottom: 190 };
/** The view comes at least this close to a card it shows. */
const NEAR = 0.7;
/** For how many frames a card asked for is waited for: its grid may only be opening. */
const PATIENCE = 300;
/** How long the caret is waited for: a conversation may only now be loaded. */
const CARET = 6000;

export type View = ReturnType<typeof viewOf>;

export function viewOf(scene: Scene) {
	const { boxes, camera, intent, now, setDialog, setFocused, setSector, setSelected } = scene;
	const agentAt = (id: string) => now().data.agents.find((agent) => agent.id === id);

	/** Shows all of the sector, or the cards `ids`. */
	const showAll = (ids?: readonly string[], glide = true): void => {
		const all = boxes.all().filter((box) => ids === undefined || ids.includes(box.id));
		if (all.length === 0) {
			return;
		}
		// Clear of the map in the corner: beside it or above it, whichever shows the cards larger.
		const beside = fitted(all, camera.size, { ...INSETS, right: MAP.right });
		const above = fitted(all, camera.size, { ...INSETS, bottom: MAP.bottom });
		const to = beside.zoom >= above.zoom ? beside : above;
		if (glide) {
			camera.glide(to);
		} else {
			camera.jump(to);
		}
	};

	/** Where `at` is on sector `sector`, in its cell if it is in one; `undefined`: not there yet. */
	const boxIn = (sector: string, at: string): Placed | undefined => {
		const cell = agentAt(at)?.cell ?? undefined;
		if (cell !== undefined && readIn(cell) !== at) {
			readCell(cell, at);
		}
		// No size yet: the grid itself is only being opened.
		return now().sector === sector && camera.size.width > 0 ? boxes.of(cell ?? at) : undefined;
	};

	/** Brings the card of `at` into view as soon as it is there: for so many frames it is waited for. */
	const bringIntoView = (sector: string, at: string, frames: number): void => {
		const box = boxIn(sector, at);
		if (box === undefined) {
			if (frames > 0) {
				requestAnimationFrame(() => bringIntoView(sector, at, frames - 1));
			}
			return;
		}
		if (camera.value.zoom >= NEAR && isWithin(box, camera.view())) {
			return;
		}
		const zoom = Math.min(1, Math.max(camera.value.zoom, NEAR));
		const { width, height } = camera.size;
		const middle = centreOf(box);
		camera.glide({ x: middle.x - width / 2 / zoom, y: middle.y - height / 2 / zoom, zoom });
	};

	/** Shows sector `to`, and `at` on it when given. */
	const show = (to: string, at?: string): void => {
		setFocused(undefined);
		if (to !== now().sector) {
			setSector(to);
		}
		if (at === undefined) {
			return;
		}
		// Folded away, it comes back with those it is folded with.
		const over = foldedCrews().filter((id) => now().crews.get(id)?.includes(at) === true);
		if (over.length > 0) {
			foldCrews(over, false);
		}
		// One in a cell is read there.
		const cell = agentAt(at)?.cell ?? undefined;
		if (cell !== undefined) {
			readCell(cell, at);
		}
		setSelected(new Set([at]));
		// Once its card is there: a new one arrives with the grid's next state.
		requestAnimationFrame(() => bringIntoView(to, at, PATIENCE));
	};

	/** Shows a cell, with the crews unfolded that its agents went out of sight with. */
	const showCell = ({ id, sector }: Data["cells"][number]): void => {
		const inIt = membersOf(now().data, id);
		const over = foldedCrews().filter((operator) =>
			now()
				.crews.get(operator)
				?.some((each) => inIt.some((agent) => agent.id === each)),
		);
		if (over.length > 0) {
			foldCrews(over, false);
		}
		show(sector, id);
	};

	/** Shows an agent's conversation in its cell, or none there. */
	const read = (cell: string, agent: string | undefined): void => {
		readCell(cell, agent);
		// Opened to be read: it doesn't take the caret as it comes.
		intent.current = NO_INTENT;
		if (agent === undefined) {
			return;
		}
		// The conversation opens beside the rows: at the edge of the window the view goes along, as far as it must.
		requestAnimationFrame(() => {
			const box = boxes.of(cell);
			if (box === undefined) {
				return;
			}
			const { x, y, zoom } = camera.value;
			const by = toShow(box, camera.view(), zoom, INSETS);
			if (by.x !== 0 || by.y !== 0) {
				camera.glide({ x: x + by.x, y: y + by.y, zoom });
			}
		});
	};

	/** Puts the caret in the composer of agent `id` once it is there, unless the person goes on to something else. */
	const putCaret = (id: string): void => {
		const asked = performance.now();
		intent.current = { at: asked, card: id };
		const look = () => {
			if (intent.current.at > asked || performance.now() - asked > CARET) {
				return;
			}
			const field = document.querySelector<HTMLElement>(
				`[data-kurowire-card="${CSS.escape(id)}"] [data-composer-field] [contenteditable]`,
			);
			// From far away it is there, but takes no focus until its card is near.
			field?.focus({ preventScroll: true });
			if (field?.contains(document.activeElement) !== true) {
				requestAnimationFrame(look);
			}
		};
		look();
	};

	/** Has the person write to agent or cell `id`. */
	const write = (id: string): void => {
		const { data, sector } = now();
		if (data.cells.some((cell) => cell.id === id)) {
			const ids = membersOf(data, id).map((agent) => agent.id);
			if (ids.length > 0) {
				setDialog({ kind: "write", ids, cell: id });
			}
			return;
		}
		const inCell = (agentAt(id)?.cell ?? null) !== null;
		// A collapsed card has nothing to write in: its session opens large.
		if (!inCell && isCollapsed({ id, kind: "agent" })) {
			setFocused(id);
			return;
		}
		show(sector, id);
		putCaret(id);
	};

	return { showAll, show, showCell, read, write };
}
