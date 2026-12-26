// The pointer on the grid: which press starts what, and one gesture at a time.

import type { PointerEvent } from "react";
import type { Grab } from "../kurowire.ts";
import { sure } from "../sure.ts";
import type { AllSteps } from "./cell-steps.ts";
import { lands, NO_INTENT } from "./focus.ts";
import { type Gesture, marquee, moveCards, pan, pullOut, resize } from "./gestures.ts";
import { NO_MARKS } from "./marks.tsx";
import { NONE, type Scene, takeKeys } from "./scene.ts";
import { drawUplink } from "./uplinks.ts";

/** What the pointer does on the stage, and what a press on a card starts. */
export class Pointer {
	readonly #scene: Scene;
	readonly #steps: AllSteps;
	#going: Gesture | undefined;

	constructor(scene: Scene, steps: AllSteps) {
		this.#scene = scene;
		this.#steps = steps;
	}

	/** Whether something is dragged now. */
	get busy(): boolean {
		return this.#going !== undefined;
	}

	/** A press on a card, a cell or a port. */
	readonly grab = (grab: Grab, event: PointerEvent): void => {
		const { edit, tool } = this.#scene.now();
		if (event.button !== 0 || tool === "hand") {
			return;
		}
		event.stopPropagation();
		if (edit === undefined) {
			return;
		}
		event.preventDefault();
		takeKeys(this.#scene);
		// The keys are the grid's now: a conversation that is there only after the press doesn't take them for its field.
		if (grab.kind !== "pull") {
			this.#scene.intent.current = NO_INTENT;
		}
		// Held by what was pressed, so a click or a double click is still that one's. A link may go on in another sector,
		// where its own card isn't drawn: the grid holds that.
		const holder = grab.kind === "link" ? this.#scene.stage.current : event.target;
		if (holder instanceof Element) {
			holder.setPointerCapture(event.pointerId);
		}
		this.#going = this.#start(grab, event);
	};

	#start(grab: Grab, event: PointerEvent): Gesture | undefined {
		const { boxes, now, setSelected } = this.#scene;
		switch (grab.kind) {
			case "link":
				return drawUplink(this.#scene, this.#steps, grab);
			case "size":
				return resize(this.#scene, this.#steps, event, sure(boxes.of(grab.id)));
			case "pull":
			case "move": {
				if (event.shiftKey) {
					select(this.#scene, [grab.id], true);
					return undefined;
				}
				if (grab.kind === "pull") {
					return pullOut(this.#scene, this.#steps, event, grab.id);
				}
				const { selected } = now();
				const ids = selected.has(grab.id) ? [...selected] : [grab.id];
				if (!selected.has(grab.id)) {
					setSelected(new Set(ids));
				}
				return moveCards(this.#scene, this.#steps, event, { ids, press: grab.id });
			}
		}
	}

	/** A press on the stage itself: it moves the view, or selects. */
	readonly down = (event: PointerEvent): void => {
		const { now, setPicked, setSelected, space, stage } = this.#scene;
		if (!lands(event)) {
			return;
		}
		const { selected, tool } = now();
		const hand = tool === "hand" || event.button === MIDDLE || space.current;
		if (event.button > MIDDLE || (!hand && isOnSomething(event.target))) {
			return;
		}
		event.preventDefault();
		takeKeys(this.#scene);
		stage.current?.setPointerCapture(event.pointerId);
		setPicked(undefined);
		if (hand) {
			this.#going = pan(this.#scene, event);
			return;
		}
		if (!event.shiftKey) {
			setSelected(NONE);
		}
		this.#going = marquee(this.#scene, event, event.shiftKey ? selected : NONE);
	};

	readonly move = (event: PointerEvent): void => this.#going?.move(event);

	readonly up = (event: PointerEvent): void => this.#letGo()?.end(event);

	/** The browser took the pointer: nothing comes of what was dragged. */
	readonly cancel = (): void => {
		this.#letGo()?.drop?.();
		this.#scene.boxes.drop();
	};

	#letGo(): Gesture | undefined {
		const was = this.#going;
		this.#going = undefined;
		this.#scene.mark(NO_MARKS);
		return was;
	}
}

/** The middle button of a mouse: with it, one moves the view with any tool. */
const MIDDLE = 1;

/** Whether a press is on something that stands on the grid, or floats over it. */
const isOnSomething = (target: EventTarget): boolean =>
	target instanceof Element &&
	target.closest("[data-kurowire-solid], [data-kurowire-card], [data-kurowire-cell]") !== null;

/** Selects cards, instead of what is selected or, with `add`, each the other way than it was. */
export function select({ setPicked, setSelected }: Scene, ids: readonly string[], add = false): void {
	setPicked(undefined);
	setSelected((before) => {
		if (!add) {
			return new Set(ids);
		}
		const next = new Set(before);
		for (const id of ids) {
			if (!next.delete(id)) {
				next.add(id);
			}
		}
		return next;
	});
}
