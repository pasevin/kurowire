// Cards on their way: where somebody else, or an undo, has put them they glide to, so that one sees what went where. The grid has them
// at their new place at once. Only where they are drawn follows, picture by picture, and once all are there nothing runs any more.

import type { Point } from "../geometry.ts";

/** How long it takes, in milliseconds. */
const GLIDES = 600;
/** How softly they come to their end: one that sets off, which begins softly, too, and one that was under way and goes on. */
const SOFT = { off: 4, on: 3 };
const setsOff = (part: number): number => 1 - (1 - part) ** SOFT.off * (1 + SOFT.off * part);
const goesOn = (part: number): number => 1 - (1 - part) ** SOFT.on;

interface Way {
	readonly from: Point;
	readonly to: Point;
	readonly ease: (part: number) => number;
	/** When its first picture was drawn: what takes long before that takes nothing from the way. */
	began: number | undefined;
}

export class Glides {
	readonly #ways = new Map<string, Way>();
	readonly #at = new Map<string, Point>();
	#frame = 0;
	readonly #draw: (isSomeThere: boolean) => void;

	/** `draw`: called in each picture in which cards are on their way; `isSomeThere`: some of them have come there. */
	constructor(draw: (isSomeThere: boolean) => void) {
		this.#draw = draw;
	}

	/** Where each of them is drawn now. */
	get at(): ReadonlyMap<string, Point> {
		return this.#at;
	}

	/** Sends card `id` from `from`, where it is drawn, to `to`. */
	send(id: string, { x, y }: Point, to: Point): void {
		this.#ways.set(id, { from: { x, y }, to, ease: this.#ways.has(id) ? goesOn : setsOff, began: undefined });
		this.#at.set(id, { x, y });
		this.#frame ||= requestAnimationFrame(this.#step);
	}

	/** `ids`, or all of them, are no longer on their way. */
	stop(ids: Iterable<string> = [...this.#ways.keys()]): void {
		for (const id of ids) {
			this.#ways.delete(id);
			this.#at.delete(id);
		}
		if (this.#ways.size === 0) {
			cancelAnimationFrame(this.#frame);
			this.#frame = 0;
		}
	}

	readonly #step = (now: number): void => {
		const there: string[] = [];
		for (const [id, way] of this.#ways) {
			way.began ??= now;
			const part = (now - way.began) / GLIDES;
			if (part >= 1) {
				there.push(id);
				continue;
			}
			const [{ from, to }, by] = [way, way.ease(Math.max(0, part))];
			this.#at.set(id, { x: from.x + (to.x - from.x) * by, y: from.y + (to.y - from.y) * by });
		}
		this.#frame = requestAnimationFrame(this.#step);
		this.stop(there);
		this.#draw(there.length > 0);
	};
}
