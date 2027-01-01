// Who has the keys: the grid, or the field the person writes in, and no conversation that takes them for its own as it is
// drawn.

import { type KeyboardEvent, type RefObject, useEffect } from "react";
import { focused } from "../writing.ts";
import { type Caret, caretOf } from "./caret-place.ts";
import type { Scene } from "./scene.ts";

/** When the person pressed or typed last, and in which card, or in a menu it opened; `card` left out or empty: in none. */
export interface Intent {
	readonly at: number;
	readonly card?: string | undefined;
	/** Whether it was its message box itself: that was meant however late a slow page gets to it, until the next press or key. */
	readonly stays?: boolean;
}
export const NO_INTENT: Intent = { at: Number.NEGATIVE_INFINITY };

interface Happened {
	readonly currentTarget: Element;
	readonly target: EventTarget;
}

/**
 * Whether `event` is of something on the grid itself. React brings it those of a popup a card opens too (its model's
 * list, a menu), though the popup is drawn elsewhere on the page: a press there is no press on the empty grid.
 */
export const lands = ({ currentTarget, target }: Happened): boolean =>
	target instanceof Node && currentTarget.contains(target);

/** The card `event` is in, `""` where it is in none; `undefined`: it is in a menu or a dialog. */
const cardOf = (event: Happened): string | undefined => {
	if (!lands(event)) {
		return undefined;
	}
	const { target } = event;
	const card = target instanceof Element ? target.closest<HTMLElement>("[data-kurowire-card]") : null;
	return card?.dataset.kurowireCard ?? "";
};

const CARDS = "[data-kurowire-stand] > :is([data-kurowire-card], [data-kurowire-cell], [data-kurowire-group])";

/** Follows what the person means by pressing and typing: the card it is in. In a menu that is still the one that opened it. */
export const intentHandlers = ({ intent, stage }: Pick<Scene, "intent" | "stage">) => {
	const touched = (event: Happened): void => {
		intent.current = { at: performance.now(), card: cardOf(event) ?? intent.current.card };
	};
	return {
		onPointerDownCapture: (event: Happened): void => {
			touched(event);
			const { target } = event;
			if (target instanceof Element && target.closest("[data-composer-field]") !== null) {
				intent.current = { ...intent.current, stays: true };
			}
		},
		onKeyDownCapture: (event: Happened & { readonly key: string }): void => {
			// A key of the grid's own is meant for no card, one that comes by it too. A card Tab came to is of the grid then.
			if (event.target === stage.current || (event.target instanceof Element && event.target.matches(CARDS))) {
				intent.current = NO_INTENT;
			}
			// Any other: a menu's Enter may give the focus back to its composer.
			else if (event.key !== "Escape") {
				touched(event);
			}
		},
		/** On a button these keys press it: they don't open the card that is selected, too. */
		onKeyDown: ({ key, target, nativeEvent }: KeyboardEvent): void => {
			if ((key === "Enter" || key === " ") && target instanceof Element && target.closest("button") !== null) {
				nativeEvent.stopPropagation();
			}
		},
	};
};

type Focusable = HTMLElement | SVGElement;
const isFocusable = (one: unknown): one is Focusable => one instanceof HTMLElement || one instanceof SVGElement;

/** The card whose composer `field` is; `undefined`: it is none. */
const composerCard = (field: Element): string | undefined =>
	field.closest("[data-composer-field]")?.closest<HTMLElement>("[data-kurowire-card]")?.dataset.kurowireCard;

/** How soon after a press or a key in its card a composer may take the focus: it was meant for it. */
const MEANT = 600;

/**
 * Keeps the focus where the person put it. A conversation's composer takes it as it is drawn: here several are, at any
 * time, and the keys are the grid's or those of the field the person writes in.
 */
class FocusKeeper {
	readonly #stage: Scene["stage"];
	readonly #intent: Scene["intent"];
	/**
	 * What has the focus, inside a tree of its own too: a note's editor is in one, and from outside only the element
	 * around it is seen, which takes no focus itself.
	 */
	#inner: Focusable | undefined;
	/**
	 * Where the caret is in it. A field that gets the focus back has it at its start until its editor notices, some
	 * milliseconds later: what is typed meanwhile would stand there. It is gone once another has the focus.
	 */
	#caret: Caret | undefined;
	/** Whether it gives the focus back right now. That is no taking of its own: two composers would pass it on for good. */
	#restoring = false;

	constructor({ stage, intent }: Pick<Scene, "stage" | "intent">) {
		this.#stage = stage;
		this.#intent = intent;
	}

	/**
	 * Hears first that something loses the focus. A menu would close on that, though it has the focus back at once: so
	 * nobody is told where a composer only takes it for itself.
	 */
	readonly onLeave = (event: FocusEvent): void => {
		const { relatedTarget: field, target } = event;
		if (!this.#restoring && field instanceof Element && this.#isTaking(field, target)) {
			this.onBlur(event);
			event.stopPropagation();
		}
	};

	readonly onBlur = (event: FocusEvent): void => this.#keepCaret(event.composedPath()[0]);
	readonly onSelection = (): void => this.#keepCaret(focused());

	readonly onFocus = (event: FocusEvent): void => {
		const { target: field, relatedTarget: before } = event;
		if (this.#restoring || !(field instanceof Element)) {
			return;
		}
		if (composerCard(field) === undefined) {
			const [inner] = event.composedPath();
			this.#inner = isFocusable(inner) ? inner : undefined;
		} else if (this.#isTaking(field, before)) {
			this.#giveBack(field, before);
		}
	};

	/**
	 * Whether `field` is a composer the person didn't mean, taking the focus from what is in `from`. On a card two may be
	 * there: the one behind isn't meant, and the one that comes to the front goes on with what the other was given.
	 */
	#isTaking(field: Element, from: EventTarget | null): boolean {
		const card = composerCard(field);
		if (field.closest("[data-behind]") !== null) {
			return true;
		}
		if (card !== undefined && from instanceof Element && composerCard(from) === card) {
			return false;
		}
		const { at, card: meant, stays } = this.#intent.current;
		const isMeant = meant === card && (stays === true || performance.now() - at < MEANT);
		return card !== undefined && !isMeant;
	}

	#keepCaret(field: EventTarget | null | undefined): void {
		if (!this.#restoring && field instanceof Element) {
			this.#caret = caretOf(field) ?? this.#caret;
		}
	}

	/** Gives the focus back to `before`, from which `field` took it; to the grid where that can't have it any more. */
	#giveBack(field: Element, before: EventTarget | null): void {
		this.#restoring = true;
		const had = this.#innermost(before);
		if (had?.isConnected === true) {
			had.focus({ preventScroll: true });
			if (this.#caret?.field === had) {
				this.#caret.putBack();
			}
		}
		if (field.contains(document.activeElement)) {
			this.#stage.current?.focus({ preventScroll: true });
		}
		this.#restoring = false;
	}

	/** What had the focus where `before` did, inside its own tree if it has one. */
	#innermost(before: EventTarget | null): Focusable | undefined {
		if (!isFocusable(before)) {
			return undefined;
		}
		const { shadowRoot } = before;
		return shadowRoot !== null && this.#inner?.getRootNode() === shadowRoot ? this.#inner : before;
	}
}

/** Has the focus kept in the grid at `root`. Listeners of its own: React hears no focus while it draws, which is when they take it. */
export function useKeptFocus(root: RefObject<HTMLElement | null>, { stage, intent }: Scene): void {
	useEffect(() => {
		const element = root.current;
		if (element === null) {
			return;
		}
		const keeper = new FocusKeeper({ stage, intent });
		element.addEventListener("focusin", keeper.onFocus);
		element.addEventListener("focusout", keeper.onBlur);
		document.addEventListener("selectionchange", keeper.onSelection);
		// Menus and dialogs are beside the grid on the page.
		document.addEventListener("focusout", keeper.onLeave, true);
		return () => {
			element.removeEventListener("focusin", keeper.onFocus);
			element.removeEventListener("focusout", keeper.onBlur);
			document.removeEventListener("selectionchange", keeper.onSelection);
			document.removeEventListener("focusout", keeper.onLeave, true);
		};
	}, [root, stage, intent]);
}
