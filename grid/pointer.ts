// The pointer on the grid: which press starts what, and one gesture at a time.

import type { MouseEvent, PointerEvent } from "react";
import { groupWith } from "../board.ts";
import type { Grab } from "../kurowire.ts";
import { byFinger } from "../press.ts";
import { sure } from "../sure.ts";
import type { AllSteps } from "./cell-steps.ts";
import { Finger, type Fingering, isHeldText } from "./finger.ts";
import { lands, NO_INTENT } from "./focus.ts";
import { type Gesture, marquee, moveCards, pan, pullOut, resize, swallowClick, takeOut } from "./gestures.ts";
import { NO_MARKS } from "./marks.tsx";
import { NONE, pointAt, type Scene, takeKeys } from "./scene.ts";
import { insideOf, scrollerIn } from "./stage.ts";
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
		const { edit, isPhone, tool } = this.#scene.now();
		if (isPhone) {
			// There the fingers on the map have it all (`phone/hand.ts`), and inside of a card nothing is carried.
			return;
		}
		if (event.pointerType === "touch" && grab.kind !== "link" && grab.kind !== "size") {
			this.#fingerOn(grab, event);
			return;
		}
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
		if (grab.kind !== "pull" && grab.kind !== "take") {
			this.#scene.intent.current = NO_INTENT;
		}
		// Held by what was pressed, so a click or a double click is still that one's. A link may go on in another sector,
		// where its own card isn't drawn: the grid holds that.
		const holder = grab.kind === "link" ? this.#scene.stage.current : event.target;
		if (holder instanceof Element) {
			holder.setPointerCapture(event.pointerId);
		}
		this.#begin(this.#start(grab, event));
	};

	/** A finger on what one takes a card by, or a row: it moves the grid, unless it is held. */
	#fingerOn(grab: Grab, event: PointerEvent): void {
		event.stopPropagation();
		event.preventDefault();
		const mayEdit = this.#scene.now().edit !== undefined;
		const takes = () => {
			takeKeys(this.#scene);
			if (grab.kind === "move") {
				this.#scene.intent.current = NO_INTENT;
			}
			return this.#start(grab, event);
		};
		const inside = insideOf(event.nativeEvent.composedPath(), this.#scene.stage.current);
		this.#touch(event, {
			tap: () => (mayEdit ? takes()?.end(event) : undefined),
			hold: () => (mayEdit ? this.#lifts(grab.id, takes) : undefined),
			scrolls: (sideways) => scrollerIn(inside, sideways) !== undefined,
		});
	}

	/** Lifts `id` once a finger was held on it, and goes on as `takes` says. */
	#lifts(id: string, takes: () => Gesture | undefined): Gesture | undefined {
		const { selected } = this.#scene.now();
		this.#lift(id);
		return this.#held(takes(), selected);
	}

	/** What a finger held on the text of a note lifts: that note, or the group it is open in. One it is written in keeps it. */
	#noteAt(target: Element): string | undefined {
		const id = isHeldText(target)
			? target.closest<HTMLElement>("[data-kurowire-note]")?.dataset.kurowireNote
			: undefined;
		const { data, edit } = this.#scene.now();
		return id === undefined || edit === undefined ? undefined : (groupWith(data, id)?.id ?? id);
	}

	/** A finger on the bare grid, on an uplink, or on what a card holds. */
	#fingerDown(event: PointerEvent): void {
		const { now, setPicked, setSelected, stage } = this.#scene;
		const { target } = event;
		const inside = insideOf(event.nativeEvent.composedPath(), stage.current);
		// A board draws by one, and a slider is moved by it.
		if (!(target instanceof Element) || inside.some(takesFingers)) {
			return;
		}
		const isOn = isOnSomething(target);
		const isLink = target.closest("[data-kurowire-link]") !== null;
		if (!isOn) {
			event.preventDefault();
		}
		const { selected } = now();
		const press = () => {
			takeKeys(this.#scene);
			setPicked(undefined);
			setSelected(NONE);
		};
		const frame = () => {
			takeKeys(this.#scene);
			setPicked(undefined);
			const { mark } = this.#scene;
			const { x, y } = pointAt(this.#scene, event);
			const half = FINGER / 2 / this.#scene.camera.value.zoom;
			mark({ marquee: { x: x - half, y: y - half, w: 2 * half, h: 2 * half } });
			return this.#held(marquee(this.#scene, event, NONE), selected);
		};
		const note = this.#noteAt(target);
		const lift = () => {
			const id = sure(note);
			return this.#lifts(id, () => {
				takeKeys(this.#scene);
				this.#scene.intent.current = NO_INTENT;
				return this.#start({ kind: "move", id }, event);
			});
		};
		const onCard = note === undefined ? undefined : lift;
		const hold = isOn ? onCard : frame;
		this.#touch(event, {
			tap: () => (isOn ? undefined : press()),
			hold: isLink ? () => undefined : hold,
			scrolls: (sideways) => scrollerIn(inside, sideways) !== undefined,
		});
	}

	#touch(event: PointerEvent, doing: Omit<Fingering, "menu">): void {
		// One that only stops the grid does nothing else.
		const tap = this.#stopped ? () => undefined : doing.tap;
		this.#finger = new Finger(this.#scene, event, { ...doing, tap, menu: (at) => askMenu(event.target, at) });
		this.#begin(this.#finger);
	}

	/** `gesture`, which leaves nothing behind once it is dropped: `selected` is again what was before. */
	#held(gesture: Gesture | undefined, selected: ReadonlySet<string>): Gesture | undefined {
		return (
			gesture && {
				move: gesture.move,
				end: gesture.end,
				drop: () => {
					gesture.drop?.();
					this.#scene.mark(NO_MARKS);
					this.#scene.setSelected(selected);
					this.#putDown();
				},
			}
		);
	}

	#putDown(): void {
		this.#lifted?.removeAttribute("data-held");
		standOf(this.#lifted)?.style.removeProperty("z-index");
		this.#lifted = undefined;
	}

	/** Shows that something is held: it stands above the others until it is let go. */
	#lift(id: string | undefined): void {
		const of = ["card", "cell", "group", "member-id", "note-id"].map((name) => `[data-kurowire-${name}="${id}"]`);
		this.#lifted = this.#scene.stage.current?.querySelector<HTMLElement>(of.join()) ?? undefined;
		// A row in a card has it from nobody.
		this.#lifted?.style.setProperty("--kurowire-unzoom", this.#scene.camera.unzoom.value);
		this.#lifted?.setAttribute("data-held", "");
		standOf(this.#lifted)?.style.setProperty("z-index", HELD);
	}
	#lifted: HTMLElement | undefined;
	#finger: Finger | undefined;
	#stopped = false;

	/** A finger came down: the grid stands still. Whether it was going on by itself: nothing else comes of that finger then. */
	readonly halt = (): boolean => {
		this.#finger = undefined;
		this.#stopped = this.#scene.camera.halt();
		return this.#stopped;
	};
	/** Whether the browser is to keep off the finger that is down, or was just lifted: the grid has it. */
	get hasFinger(): boolean {
		return this.#finger?.isOurs === true;
	}

	/** Moves what `from` was a press on something in the head of: the pointer has gone on since, so it is no press on that. */
	readonly carry = (grab: Grab, from: Pick<PointerEvent, "clientX" | "clientY" | "pointerId" | "shiftKey">): void => {
		const { edit, tool } = this.#scene.now();
		if (edit === undefined || tool === "hand" || this.busy) {
			return;
		}
		takeKeys(this.#scene);
		this.#scene.intent.current = NO_INTENT;
		this.#scene.stage.current?.setPointerCapture(from.pointerId);
		this.#begin(this.#start(grab, from as PointerEvent));
		this.#isNoPress = true;
	};
	/** Whether the button went down on something that would be clicked as it comes up. */
	#isNoPress = false;

	#begin(gesture: Gesture | undefined): void {
		this.#isNoPress = false;
		this.#going = gesture;
		this.#gaveUp = false;
		addEventListener("keydown", this.#onKey, true);
	}
	/** Whether Escape ended the drag, and the button is still down: letting go of it is no press then. */
	#gaveUp = false;
	readonly #onKey = (event: KeyboardEvent): void => {
		if (event.key === "Escape" && this.busy) {
			event.preventDefault();
			event.stopPropagation();
			this.cancel();
			this.#gaveUp = true;
		}
	};

	#start(grab: Grab, event: PointerEvent): Gesture | undefined {
		const { boxes, now, setSelected } = this.#scene;
		switch (grab.kind) {
			case "link":
				return drawUplink(this.#scene, this.#steps, grab);
			case "size":
				return resize(this.#scene, this.#steps, event, sure(boxes.of(grab.id)));
			case "take":
			case "pull":
			case "move": {
				if (event.shiftKey) {
					select(this.#scene, [grab.id], true);
					return undefined;
				}
				if (grab.kind === "pull") {
					return pullOut(this.#scene, this.#steps, event, grab.id);
				}
				if (grab.kind === "take") {
					return takeOut(this.#scene, this.#steps, event, grab.id);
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
		if (event.pointerType === "touch") {
			this.#fingerDown(event);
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
			this.#begin(pan(this.#scene, event));
			return;
		}
		if (!event.shiftKey) {
			setSelected(NONE);
		}
		this.#begin(marquee(this.#scene, event, event.shiftKey ? selected : NONE));
	};

	/** With the hand a press anywhere on the grid moves it, and is one on nothing. A finger does that by itself. */
	readonly take = (event: PointerEvent): void => {
		if (this.#isHand(event) && event.pointerType !== "touch" && event.button === 0) {
			event.stopPropagation();
			this.down(event);
		}
	};
	readonly takeClick = (event: MouseEvent): void => {
		if (this.#isHand(event) && !byFinger()) {
			event.preventDefault();
			event.stopPropagation();
		}
	};
	#isHand(event: MouseEvent): boolean {
		return this.#scene.now().tool === "hand" && event.target !== event.currentTarget && lands(event);
	}

	/** Where the pointer went last, until a picture is made of it. */
	#moved: PointerEvent | undefined;
	#picture = 0;

	/** Some browsers tell of a mouse many times for one picture: only the last place counts, once as that is made. */
	readonly move = (event: PointerEvent): void => {
		if (this.#going === this.#finger && !this.hasFinger) {
			// Whose the finger is has to be known at once: the browser asks right after this (`onTouch` in `pinch.ts`).
			this.#going?.move(event);
		} else if (this.busy) {
			this.#moved = event;
			this.#picture ||= requestAnimationFrame(this.#follow);
		}
	};
	readonly #follow = (): void => {
		cancelAnimationFrame(this.#picture);
		this.#picture = 0;
		const moved = this.#moved;
		this.#moved = undefined;
		if (moved !== undefined) {
			this.#going?.move(moved);
		}
	};

	readonly up = (event: PointerEvent): void => {
		// It is let go where it went last, though no picture showed that yet.
		this.#follow();
		if (this.#gaveUp || this.#isNoPress) {
			this.#gaveUp = false;
			this.#isNoPress = false;
			swallowClick();
		}
		this.#letGo()?.end(event);
		// What was pressed says now what it holds.
		this.#scene.sight.look();
	};

	/** The browser took the pointer, or the person thought better of it: nothing comes of what was dragged. */
	readonly cancel = (): void => {
		this.#letGo()?.drop?.();
		this.#scene.boxes.drop();
	};

	#letGo(): Gesture | undefined {
		const was = this.#going;
		this.#going = undefined;
		this.#moved = undefined;
		removeEventListener("keydown", this.#onKey, true);
		this.#scene.mark(NO_MARKS);
		this.#putDown();
		return was;
	}
}

/** How far above all others a card stands that a finger holds. */
const HELD = "5";
const standOf = (card: HTMLElement | undefined) => card?.closest<HTMLElement>("[data-kurowire-stand]");
/** How large what a finger holds is shown at least, on the screen: it would lie under the finger. */
const FINGER = 56;

/** What on a card has fingers for itself. */
const takesFingers = (one: EventTarget): boolean =>
	one instanceof Element && (one.matches("input[type=range]") || getComputedStyle(one).touchAction === "none");

/** Asks for the menu of what a finger was held on, as a right click there does. */
function askMenu(on: EventTarget, { clientX, clientY }: PointerEvent): void {
	const there = on instanceof Element && on.isConnected ? on : document.elementFromPoint(clientX, clientY);
	there?.dispatchEvent(
		new globalThis.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX, clientY }),
	);
}

/** The middle button of a mouse: with it, one moves the view with any tool. */
const MIDDLE = 1;

/** Whether a press is on something that stands on the grid, or floats over it. */
const isOnSomething = (target: EventTarget): boolean =>
	target instanceof Element &&
	target.closest("[data-kurowire-solid], [data-kurowire-card], [data-kurowire-cell], [data-kurowire-group]") !== null;

/** Selects cards, instead of what is selected or, with `add`, each the other way than it was. */
export function select({ setPicked, setSelected, sight }: Scene, ids: readonly string[], add = false): void {
	setPicked(undefined);
	sight.choose(add ? undefined : ids[0]);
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
