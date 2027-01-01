// An uplink on its way: drawn from a card's side to what the pointer is over, in another sector too.

import { inside, nearestSide, OPPOSITE, onCrossing, type Point, portOf, type Side } from "../geometry.ts";
import { elbow } from "../routing/lines.ts";
import { routeOf } from "../routing.ts";
import type { AllSteps } from "./cell-steps.ts";
import type { Gesture } from "./gestures.ts";
import { pointAt, type Scene, sectorUnder } from "./scene.ts";

/** How long one is held over another sector's row before it goes on there. */
const HOLD = 450;
/** How far from the card it left it has to be let go to ask for something new at its end. */
const FAR_ENOUGH = 60;
/** How far above the pointer a new card's upper edge goes. */
const ABOVE = 60;

export function drawUplink(
	scene: Scene,
	{ link }: AllSteps,
	{ id, side }: { readonly id: string; readonly side: Side },
): Gesture {
	const { boxes, camera, mark, now, setDialog, setSector } = scene;
	const started = now().sector;
	let hold: ReturnType<typeof setTimeout> | undefined;
	let held: string | undefined;
	/** The card it would end at, let go at `at`. */
	const endAt = (at: Point) => boxes.drawn().findLast((box) => box.id !== id && inside(box, at))?.id;
	/** Where it comes from: from another sector, in from the side. */
	const start = (): { readonly side: Side; readonly at: Point } => {
		const source = now().sector === started ? boxes.drawnOf(id) : undefined;
		if (source !== undefined) {
			return { side, at: portOf(source, side) };
		}
		const { x, y, h } = camera.view();
		return { side: "right", at: { x, y: y + h / 2 } };
	};
	return {
		move: (event) => {
			const row = sectorUnder(event);
			if (row !== held) {
				clearTimeout(hold);
				held = row;
				if (row !== undefined && row !== now().sector) {
					hold = setTimeout(() => setSector(row), HOLD);
				}
			}
			const at = pointAt(scene, event);
			const target = endAt(at);
			const box = target === undefined ? undefined : boxes.drawnOf(target);
			const from = start();
			const last = box === undefined ? OPPOSITE[from.side] : nearestSide(box, from.at);
			const to = { side: last, at: box === undefined ? at : portOf(box, last) };
			mark({ overSector: row, loose: { path: routeOf("loose", elbow(from, to)).path, target } });
		},
		end: (event) => {
			clearTimeout(hold);
			const at = pointAt(scene, event);
			const target = endAt(at);
			if (target !== undefined) {
				void link(id, target);
				return;
			}
			const left = portOf(boxes.drawnOf(id) ?? { x: 0, y: 0, w: 0, h: 0 }, side);
			// Let go over the empty grid: something new, linked.
			if (sectorUnder(event) === undefined && Math.hypot(at.x - left.x, at.y - left.y) > FAR_ENOUGH) {
				setDialog({ kind: "agent", at: onCrossing({ x: at.x, y: at.y - ABOVE }), linkTo: id });
			}
		},
		drop: () => clearTimeout(hold),
	};
}
