// What a press on the grid goes on to be: each kind of drag is an object of its own, which knows what a move of the
// pointer does and what letting go does. They paint through the stores and the marks; the server hears of one at its end.

import type { PointerEvent } from "react";
import {
	between,
	boundsOf,
	onCrossing,
	onUnit,
	overlapping,
	type Placed,
	type Point,
	snapped,
	UNIT,
} from "../geometry.ts";
import type { AllSteps } from "./cell-steps.ts";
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
			const hit = scene.boxes.all().filter((each) => overlapping(each, box));
			scene.setSelected(new Set([...before, ...hit.map(({ id }) => id)]));
		},
		end: () => undefined,
	};
}

/** How far a press moves, in screen pixels, before it is a drag. */
const SLACK = 4;

/** How far a drag has come, and where the pointer is. */
interface Dragged {
	readonly dx: number;
	readonly dy: number;
	readonly at: Point;
	readonly event: PointerEvent;
}

/** A drag that begins once the pointer went a little way. Let go before, it was a press. */
function drag(
	scene: Scene,
	pressed: PointerEvent,
	doing: {
		readonly move: (by: Dragged) => void;
		readonly end: (event: PointerEvent) => void;
		readonly press: () => void;
	},
): Gesture {
	const from = pointAt(scene, pressed);
	let moved = false;
	return {
		move: (event) => {
			const at = pointAt(scene, event);
			const [dx, dy] = [at.x - from.x, at.y - from.y];
			moved ||= Math.hypot(dx, dy) * scene.camera.value.zoom >= SLACK;
			if (moved) {
				doing.move({ dx, dy, at, event });
			}
		},
		end: (event) => {
			if (moved) {
				doing.end(event);
			} else {
				doing.press();
			}
		},
	};
}

const SMALLEST = { w: 300, h: 220 };

/** A card made larger or smaller by its corner. */
export function resize(scene: Scene, { place }: AllSteps, event: PointerEvent, box: Placed): Gesture {
	const { boxes } = scene;
	return drag(scene, event, {
		move: ({ dx, dy, event: { altKey } }) => {
			// Alt sizes freely.
			const round = altKey ? Math.round : onUnit;
			boxes.drag([
				{ ...box, w: Math.max(SMALLEST.w, round(box.w + dx)), h: Math.max(SMALLEST.h, round(box.h + dy)) },
			]);
		},
		end: () => void place([boxes.of(box.id) ?? box], [box], "Resize"),
		press: () => boxes.drop(),
	});
}

/** How near an edge aligns, in screen pixels. */
const SNAP = 7;
const NO_SNAP = { dx: 0, dy: 0, guides: [] };

/** Cards moved together: about the grid, into a cell, or onto another sector's row. */
export function moveCards(
	scene: Scene,
	steps: AllSteps,
	event: PointerEvent,
	{ ids, press }: { readonly ids: readonly string[]; readonly press: string },
): Gesture {
	const { boxes, camera, mark, now } = scene;
	const moving = boxes.all().filter((box) => ids.includes(box.id));
	const others = boxes.all().filter((box) => !ids.includes(box.id));
	const which = new Set(moving.map(({ id }) => id));
	const agents = () => now().data.agents.filter(({ id }) => which.has(id));
	return drag(scene, event, {
		move: ({ dx, dy, at, event: moved }) => {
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
			// Only agents go to another sector.
			const goes = row !== now().sector && agents().length === which.size;
			mark({
				guides: near.guides,
				overSector: goes ? row : undefined,
				overCell: row === undefined ? cellUnder(scene, at, which) : undefined,
			});
		},
		end: (released) => {
			const placed = moving.map((box) => boxes.of(box.id) ?? box);
			const row = sectorUnder(released);
			const chosen = agents();
			if (row !== undefined && row !== now().sector && chosen.length === placed.length) {
				boxes.drop();
				void steps.move(
					chosen.map(({ id }) => id),
					row,
				);
				return;
			}
			const into = row === undefined ? cellUnder(scene, pointAt(scene, released), which) : undefined;
			if (into === undefined) {
				void steps.place(placed, moving, "Move");
				return;
			}
			boxes.drop();
			dropOn(steps, into, { which, joins: chosen.filter(({ operator }) => !operator) });
		},
		// A press without a move on one of several selects it alone.
		press: () => {
			const { selected } = now();
			if (selected.size > 1 && selected.has(press)) {
				scene.setSelected(new Set([press]));
			}
			boxes.drop();
		},
	});
}

/** What is dropped on a cell: agents join it. An operator leads it and a note is given to it, each from where it was. */
function dropOn(
	{ join, give }: AllSteps,
	into: string,
	{ which, joins }: { readonly which: ReadonlySet<string>; readonly joins: Parameters<AllSteps["join"]>[0] },
): void {
	if (joins.length > 0) {
		void join(joins, into);
	}
	for (const id of which) {
		if (!joins.some((agent) => agent.id === id)) {
			give(id, into);
		}
	}
}

/** Where a card stands by the pointer that let it go: its head under it. */
const HELD = { x: 60, y: 20 };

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
					void steps.move([agent.id], row);
				}
				return;
			}
			const at = pointAt(scene, released);
			const into = cellUnder(scene, at, new Set([id]));
			if (into === undefined) {
				void steps.leave([agent], onCrossing({ x: at.x - HELD.x, y: at.y - HELD.y }));
			} else if (into !== agent.cell) {
				void steps.join([agent], into);
			}
		},
		press: () => undefined,
	});
}

/** What a row is let go of after a drag is no press on it. */
function swallowClick(): void {
	const swallow = (click: MouseEvent) => click.stopPropagation();
	addEventListener("click", swallow, { capture: true, once: true });
	setTimeout(() => removeEventListener("click", swallow, { capture: true }));
}
