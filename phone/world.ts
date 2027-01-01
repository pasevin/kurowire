// The map as it follows the view on a phone. The cards are laid out as large as they are shown, not at the grid's size and
// then made smaller: from afar a layer of that size has many times the pixels of the screen. So a move is a shift of one
// layer. Two fingers stretch it, letters and all, and nothing else happens; as they rest it is laid out anew, and sharp.
// Nothing that is handed down is ever set while a finger is down: all the cards would be looked at again.

import { type RefObject, useLayoutEffect } from "react";
import { type Placed, UNIT } from "../geometry.ts";
import type { Scene } from "../grid/scene.ts";
import { useMeasured, useSight } from "../grid/stage.ts";
import type { BoxStore } from "../stores/boxes.ts";
import { measure } from "../stores/measures.ts";
import { onPhone } from "../stores/sight.ts";

type Ref = RefObject<HTMLElement | null>;

/** The least a square of the ground is wide on the screen: finer, one only sees a grey. */
const FINE = 16;
/** So little it is stretched that it isn't. */
const SAME = 0.0005;

/** How wide a square of the ground is at `zoom`, in pixels: they double as they get too fine. */
function squareAt(zoom: number): number {
	let square = UNIT * zoom;
	while (square < FINE) {
		square *= 2;
	}
	return square;
}
const scaled = (by: number): string => (Math.abs(by - 1) < SAME ? "" : ` scale(${by})`);

/** Has the cards in `world`, and the ground under them, follow the view. */
export function useMap(world: Ref, ground: Ref, scene: Scene): void {
	const { camera, sight } = scene;
	// Before the first look: it goes by what there is room for here.
	useLayoutEffect(() => {
		camera.layOut(true);
		sight.goBy(onPhone);
		return () => {
			camera.layOut(false);
			sight.goBy();
		};
	}, [camera, sight]);
	useMeasured(scene);
	useLayoutEffect(() => {
		const [cards, floor] = [world.current, ground.current];
		if (cards === null || floor === null) {
			return;
		}
		/** The size the cards are laid out for, and the letters. */
		let laid = 0;
		let told = 0;
		const paint = () => {
			const { x, y, zoom } = camera.value;
			cards.style.transform = `translate3d(${-x * zoom}px, ${-y * zoom}px, 0)${scaled(zoom / laid)}`;
			// The ground is a sheet larger than the screen, shifted by less than a square: it isn't painted anew either.
			const square = squareAt(zoom);
			const shift = (at: number) => -((((at * zoom) % square) + square) % square);
			floor.style.transform = `translate3d(${shift(x)}px, ${shift(y)}px, 0)${scaled(square / squareAt(laid))}`;
		};
		const lay = () => {
			const { letters } = measure(cards);
			if (letters !== told) {
				told = letters;
				cards.style.setProperty("--l", String(letters));
			}
			if (laid !== camera.value.zoom) {
				laid = camera.value.zoom;
				cards.style.setProperty("--z", String(laid));
				floor.style.backgroundSize = `${squareAt(laid)}px ${squareAt(laid)}px`;
				paint();
			}
		};
		lay();
		const heard = [camera.subscribe(paint), camera.rests.subscribe(lay)];
		return () => {
			for (const leave of heard) {
				leave();
			}
		};
	}, [world, ground, camera]);
	useSight(scene);
}

/** The element of card `id` on the map. */
export function elementOf(stage: Ref, id: string | undefined): HTMLElement | undefined {
	const of = ["card", "cell", "group"].map((kind) => `[data-kurowire-${kind}="${id}"]`);
	return stage.current?.querySelector<HTMLElement>(of.join()) ?? undefined;
}

/** Marks `card` as held, or as the one that takes what is held: then it stands above the others, by the element it stands in. */
export function raise(card: HTMLElement | undefined, as: "data-held" | "data-takes", isOn = true): void {
	card?.toggleAttribute(as, isOn);
	card?.parentElement?.style.setProperty("z-index", isOn ? ABOVE[as] : "");
}
export const ABOVE = { "data-held": "5", "data-takes": "4" };

/**
 * Keeps `element`, in which card `id` stands (`cards/stand.tsx` says why), where that is drawn, in the grid's own units: how large
 * those are the map says (`--z`). `there`: whether it is drawn at all.
 */
export function useStandsOn(boxes: BoxStore, id: string, element: Ref, there: boolean): void {
	useLayoutEffect(() => {
		const { current } = element;
		if (current === null || !there) {
			return;
		}
		let last: Placed | undefined;
		const stand = () => {
			const box = boxes.drawnOf(id);
			if (box !== undefined && (box.x !== last?.x || box.y !== last.y)) {
				last = box;
				current.style.setProperty("translate", `calc(${box.x}px * var(--z)) calc(${box.y}px * var(--z))`);
			}
		};
		stand();
		return boxes.onDrawn(stand);
	}, [boxes, id, element, there]);
}
