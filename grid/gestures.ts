// What a press on the grid goes on to be: each kind of drag is an object of its own, which knows what a move of the
// pointer does and what letting go does. They paint through the stores and the marks; the server hears of one at its end.

import type { PointerEvent } from "react";
import { groupWith } from "../board.ts";
import {
	between,
	boundsOf,
	inside as isIn,
	onCrossing,
	onUnit,
	overlapping,
	type Placed,
	type Point,
	snapped,
	UNIT,
} from "../geometry.ts";
import { SMALLEST } from "../shapes.ts";
import { sure } from "../sure.ts";
import type { AllSteps } from "./cell-steps.ts";
import { Edges } from "./edges.ts";
import { JoinTarget } from "./joining.ts";
import { cellUnder, pointAt, type Scene, sectorUnder } from "./scene.ts";

export interface Gesture {
	readonly move: (event: PointerEvent) => void;
	readonly end: (event: PointerEvent) => void;
	/** Lets go of whatever else it holds, when it is given up. */
	readonly drop?: () => void;
}

/** The view, moved by the pointer. */
export function pan({ camera, mark }: Scene, from: PointerEvent): Gesture {
	let last = { x: from.clientX, y: from.clientY };
	mark({ panning: true });
	return {
		move: ({ clientX: x, clientY: y }) => {
			camera.panBy(x - last.x, y - last.y);
			last = { x, y };
		},
		end: () => undefined,
	};
}

/** A rectangle that selects what it touches, on top of `before`. */
export function marquee(scene: Scene, event: PointerEvent, before: ReadonlySet<string>): Gesture {
	const from = pointAt(scene, event);
	return {
		move: (moved) => {
			const box = between(from, pointAt(scene, moved));
			scene.mark({ marquee: box });
			const hit = scene.boxes.drawn().filter((each) => overlapping(each, box));
			const next = new Set([...before, ...hit.map(({ id }) => id)]);
			// The same ones as in the picture before: nothing is drawn for that.
			scene.setSelected((now) => (now.size === next.size && [...next].every((id) => now.has(id)) ? now : next));
		},
		end: () => undefined,
	};
}

/** How far a press moves, in screen pixels, before it is a drag. */
export const SLACK = 4;

/** How far a drag has come, and where the pointer is. */
interface Dragged {
	readonly dx: number;
	readonly dy: number;
	readonly at: Point;
	readonly event: PointerEvent;
}

interface Dragging {
	readonly move: (by: Dragged) => void;
	readonly end: (event: PointerEvent, at: Point) => void;
	readonly press: () => void;
}

/** A drag that begins once the pointer went a little way. Let go before, it was a press. `aims`: what counts is so far off it. */
function drag(scene: Scene, pressed: PointerEvent, doing: Dragging, aims: Point = { x: 0, y: 0 }): Gesture {
	const aimed = ({ clientX, clientY }: PointerEvent): Point =>
		pointAt(scene, { clientX: clientX + aims.x, clientY: clientY + aims.y });
	const from = aimed(pressed);
	const edges = new Edges(scene, pressed);
	let moved = false;
	const goes = (event: PointerEvent): void => {
		const at = aimed(event);
		const [dx, dy] = [at.x - from.x, at.y - from.y];
		moved ||= Math.hypot(dx, dy) * scene.camera.value.zoom >= SLACK;
		if (moved) {
			doing.move({ dx, dy, at, event });
		}
	};
	return {
		drop: edges.letGo,
		move: (event) => {
			goes(event);
			edges.follow(event, goes);
		},
		end: (event) => {
			edges.letGo();
			if (moved) {
				doing.end(event, aimed(event));
			} else {
				doing.press();
			}
		},
	};
}

/** A card made larger or smaller by its corner. */
export function resize(scene: Scene, { place }: AllSteps, event: PointerEvent, id: string): Gesture {
	const { boxes } = scene;
	const stood = sure(boxes.of(id));
	boxes.hold([id]);
	const box = sure(boxes.of(id));
	return drag(scene, event, {
		move: ({ dx, dy, event: { altKey } }) => {
			// Alt sizes freely.
			const round = altKey ? Math.round : onUnit;
			boxes.drag([
				{ ...box, w: Math.max(SMALLEST.w, round(box.w + dx)), h: Math.max(SMALLEST.h, round(box.h + dy)) },
			]);
		},
		end: () => void place([boxes.of(id) ?? box], [stood], "Resize"),
		press: () => boxes.drop(),
	});
}

/** How near an edge aligns, in screen pixels. */
const SNAP = 7;
const NO_SNAP = { dx: 0, dy: 0, guides: [] };

/** Cards moved together: about the grid, into a cell, or onto another sector's row. `aims`: how far off the pointer counts. */
export function moveCards(
	scene: Scene,
	steps: AllSteps,
	event: PointerEvent,
	{ ids, press, aims }: { readonly ids: readonly string[]; readonly press: string; readonly aims?: Point },
): Gesture {
	const { boxes, camera, mark, now, sight } = scene;
	const isMoved = ({ id }: Placed) => ids.includes(id);
	/** Where the grid has them: one caught on its way is moved from where that was. */
	const stood = boxes.all().filter(isMoved);
	boxes.hold(ids);
	const moving = boxes.all().filter(isMoved);
	const others = boxes.all().filter((box) => !isMoved(box));
	const which = new Set(moving.map(({ id }) => id));
	const agents = () => now().data.agents.filter(({ id }) => which.has(id));
	/** Whether only notes and groups are moved. What isn't agents alone, or that, stays in its sector. */
	const areNotes = () => {
		const { groups, pins } = now().data;
		return moving.every(({ id }) => [...pins, ...groups].some((each) => each.id === id));
	};
	const joins = new JoinTarget(scene, which, press);
	const doing: Dragging = {
		move: ({ dx, dy, at, event: moved }) => {
			sight.pass(press);
			const bounds = boundsOf(moving);
			// Alt moves freely.
			const near =
				moved.altKey || bounds === undefined
					? NO_SNAP
					: snapped(
							{ ...bounds, x: bounds.x + dx, y: bounds.y + dy },
							others.filter((box) => overlapping(box, camera.view())),
							UNIT,
							SNAP / camera.value.zoom,
						);
			boxes.drag(
				moving.map((box) => ({
					...box,
					x: Math.round(box.x + dx + near.dx),
					y: Math.round(box.y + dy + near.dy),
				})),
			);
			const row = sectorUnder(moved);
			const goes = row !== now().sector && (agents().length === which.size || areNotes());
			joins.follow(moved, at);
			mark({
				guides: joins.now === undefined ? near.guides : [],
				overSector: goes ? row : undefined,
				overCell: row === undefined ? cellUnder(scene, at, which) : undefined,
			});
		},
		end: (released, at) => {
			const placed = moving.map((box) => boxes.of(box.id) ?? box);
			const row = sectorUnder(released);
			const chosen = agents();
			if (row !== undefined && row !== now().sector && chosen.length === placed.length) {
				boxes.drop();
				steps.move(
					chosen.map(({ id }) => id),
					row,
				);
				return;
			}
			if (row !== undefined && row !== now().sector && areNotes()) {
				boxes.drop();
				void steps.moveNotes([...which], row);
				return;
			}
			const group = joins.end(released, at);
			if (group !== undefined) {
				// They stay where they were let go until the grid has them in it.
				void steps.groupNotes([...ids], group).finally(() => boxes.drop([...which]));
				return;
			}
			const into = row === undefined ? cellUnder(scene, at, which) : undefined;
			if (into === undefined) {
				void steps.place(placed, stood, "Move");
				return;
			}
			const joining = chosen.filter(({ operator }) => !operator);
			const isJoining = ({ id }: Placed) => joining.some((agent) => agent.id === id);
			// Those that join are where they were let go until they are in it. An operator and a note stay where they were.
			boxes.drop(placed.flatMap((box) => (isJoining(box) ? [] : [box.id])));
			void dropOn(steps, into, { which, joins: joining }).finally(() => boxes.drop([...which]));
		},
		// A press without a move on one of several selects it alone.
		press: () => {
			sight.choose(press);
			const { selected } = now();
			if (selected.size > 1 && selected.has(press)) {
				scene.setSelected(new Set([press]));
			}
			boxes.drop();
		},
	};
	return drag(scene, event, doing, aims);
}

/** What is dropped on a cell: agents join it. An operator leads it and a note is given to it, each from where it was. */
async function dropOn(
	{ join, give }: AllSteps,
	into: string,
	{ which, joins }: { readonly which: ReadonlySet<string>; readonly joins: Parameters<AllSteps["join"]>[0] },
): Promise<void> {
	for (const id of which) {
		if (!joins.some((agent) => agent.id === id)) {
			give(id, into);
		}
	}
	if (joins.length > 0) {
		await join(joins, into);
	}
}

/** Where a card stands by the pointer that let it go: its head under it. */
const HELD = { x: 60, y: 20 };

/** Has what was in a cell or a group stand where it was let go, as `box`, from when it has a card of its own: it doesn't go there. */
function land({ boxes }: Scene, { id, x, y, w, h }: Placed, done: Promise<unknown>): void {
	boxes.drag([{ id, x, y, w, h }]);
	void done.finally(() => boxes.drop([id]));
}

/** An agent's row on its way out of its cell. */
export function pullOut(scene: Scene, steps: AllSteps, event: PointerEvent, id: string): Gesture {
	const { mark, now } = scene;
	const itself = () => now().data.agents.find((agent) => agent.id === id);
	return drag(scene, event, {
		move: ({ at, event: moved }) => {
			const agent = itself();
			if (agent === undefined) {
				return;
			}
			const row = sectorUnder(moved);
			mark({
				pulled: { name: agent.name, at },
				overSector: row === now().sector ? undefined : row,
				overCell: row === undefined ? cellUnder(scene, at, new Set([id])) : undefined,
			});
		},
		end: (released) => {
			swallowClick();
			const agent = itself();
			if (agent === undefined) {
				return;
			}
			const row = sectorUnder(released);
			if (row !== undefined) {
				if (row !== now().sector) {
					steps.move([agent.id], row);
				}
				return;
			}
			const at = pointAt(scene, released);
			const into = cellUnder(scene, at, new Set([id]));
			if (into === undefined) {
				const spot = onCrossing({ x: at.x - HELD.x, y: at.y - HELD.y });
				land(scene, { ...agent, ...spot }, steps.leave([agent], spot));
			} else if (into !== agent.cell) {
				void steps.join([agent], into);
			}
		},
		press: () => undefined,
	});
}

/** A note's row: to another place in its group, out of it, or into another one. */
export function takeOut(scene: Scene, steps: AllSteps, event: PointerEvent, id: string): Gesture {
	const { mark, now } = scene;
	const joins = new JoinTarget(scene, new Set([id]), id);
	const itself = () => {
		const { data } = now();
		return { note: data.pins.find((pin) => pin.id === id), group: groupWith(data, id) };
	};
	const landingAt = (at: Point) => onCrossing({ x: at.x - HELD.x, y: at.y - HELD.y });
	return drag(scene, event, {
		move: ({ at, event: moved }) => {
			const { note, group } = itself();
			if (note === undefined || group === undefined) {
				return;
			}
			joins.follow(moved, at);
			const row = sectorUnder(moved);
			const inside = scene.boxes.drawnOf(group.id);
			const stays = row !== undefined || joins.now !== undefined || (inside !== undefined && isIn(inside, at));
			mark({
				overSector: row === now().sector ? undefined : row,
				pulled: { name: note.name, at },
				landing: stays ? undefined : { ...landingAt(at), w: note.w, h: note.h },
			});
		},
		end: (released) => {
			swallowClick();
			const { note, group } = itself();
			if (note === undefined || group === undefined) {
				return;
			}
			const row = sectorUnder(released);
			if (row !== undefined) {
				void (row === now().sector ? undefined : steps.moveNotes([id], row));
				return;
			}
			const at = pointAt(scene, released);
			const into = joins.end(released, at);
			if (into === undefined) {
				const spot = landingAt(at);
				land(scene, { ...note, ...spot }, steps.takeOutNotes([id], spot));
			} else if (into.into !== group.id || into.before !== id) {
				void steps.groupNotes([id], into);
			}
		},
		press: () => undefined,
	});
}

/** What a row is let go of after a drag is no press on it. */
export function swallowClick(): void {
	const swallow = (click: MouseEvent) => click.stopPropagation();
	addEventListener("click", swallow, { capture: true, once: true });
	setTimeout(() => removeEventListener("click", swallow, { capture: true }));
}
