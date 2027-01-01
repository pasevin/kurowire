// How far away one looks from, for the few things that are to look as large from anywhere: a card's edge, an uplink, the
// letters of what is seen from afar. Each has it written on itself. On the stage, above them all, it would be handed down to
// every conversation too, and each step of a zoom would have the browser style all of those anew: up to a second on a phone.

import { type RefObject, useLayoutEffect } from "react";
import { overlapping } from "../geometry.ts";
import type { Tint } from "../shapes.ts";
import type { BoxStore } from "./boxes.ts";
import type { CameraStore } from "./camera.ts";
import { Signal } from "./signal.ts";

/** How finely it follows the zoom: by 5%, too little to see. */
const FINE = 1.05;
const STEP = Math.log(FINE);
/** Under way by 12%: nobody sees that of an edge that moves, and all that take it are styled anew each time. */
const UNDER_WAY = 1.12;
const DIGITS = 3;
/** How many take their turn in one picture (`inTurn`): each is styled anew by it, and there may be hundreds. */
const A_PICTURE = 12;

/** How much larger than near something has to be drawn at `zoom` to look as large. */
export const unzoomAt = (zoom: number): string =>
	Math.exp(Math.round(Math.log(1 / zoom) / STEP) * STEP).toFixed(DIGITS);

/** Takes the value; `isAtRest`: whether it has to, else it may say that it needn't. */
type Turn = (value: string, isAtRest: boolean) => boolean;

/** The same, for what follows the view. */
export class Unzoom extends Signal {
	value = "1";
	/** Those that take turns, each with the value it has. The one that had its turn last is the last of them. */
	readonly #turns = new Map<Turn, string>();

	/** `isUnderWay`: the view still moves. As it rests this is told once more. */
	follow(zoom: number, isUnderWay = false): void {
		if (!isUnderWay || Math.abs(Math.log(zoom * Number(this.value))) >= Math.log(UNDER_WAY)) {
			const next = unzoomAt(zoom);
			if (next !== this.value) {
				this.value = next;
				this.tell();
			}
		}
		this.#giveTurns(!isUnderWay);
	}

	/** Has `turn` told of it under way by a few at a time, and as the view rests; `has`: the value it has. Until what it returns is called. */
	inTurn(turn: Turn, has: string): () => void {
		this.#turns.set(turn, has);
		return () => this.#turns.delete(turn);
	}
	#giveTurns(isAtRest: boolean): void {
		const most = isAtRest ? this.#turns.size : A_PICTURE;
		let given = 0;
		for (const [turn, has] of this.#turns) {
			if (given < most && has !== this.value && turn(this.value, isAtRest)) {
				this.#turns.delete(turn);
				this.#turns.set(turn, this.value);
				given += 1;
			}
		}
	}
}

/** Keeps it written on `element`; `there`: whether that is drawn at all. One out of sight has it from where the view rested. */
export function useUnzoom(unzoom: Unzoom, element: RefObject<HTMLElement | SVGElement | null>, there = true): void {
	useLayoutEffect(() => {
		const { current } = element;
		if (current === null || !there) {
			return;
		}
		const write = () => current.style.setProperty("--kurowire-unzoom", unzoom.value);
		write();
		return unzoom.subscribe(write);
	}, [unzoom, element, there]);
}

/**
 * Keeps it written on card `id`. One with nothing on it, which may be one of hundreds, is told only as the view rests. Tinted it takes
 * its turn on the way as well: else all of them would change their colour at once in the end.
 */
export function useCardUnzoom(
	{ boxes, camera }: { readonly boxes: BoxStore; readonly camera: CameraStore },
	{ id, tint, isBare, there = true }: Seen,
	element: RefObject<HTMLElement | null>,
): void {
	useUnzoom(isBare ? camera.resting : camera.unzoom, element, there);
	const isInTurn = isBare && there && tint !== undefined;
	useLayoutEffect(() => {
		if (!isInTurn) {
			return;
		}
		const turn: Turn = (value, isAtRest) => {
			const box = boxes.drawnOf(id);
			const isMeant = isAtRest || (box !== undefined && overlapping(box, camera.view()));
			if (isMeant) {
				element.current?.style.setProperty("--kurowire-unzoom", value);
			}
			return isMeant;
		};
		return camera.unzoom.inTurn(turn, camera.resting.value);
	}, [boxes, camera, element, id, isInTurn]);
}
interface Seen {
	readonly id: string;
	readonly tint: Tint | undefined;
	readonly isBare: boolean;
	/** Whether it is drawn at all. */
	readonly there?: boolean;
}
