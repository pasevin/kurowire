// Who has the keys: the grid, or the field the person writes in, and no conversation that takes them for its own as it is
// drawn.

import { type RefObject, useEffect } from "react";
import { focused } from "../writing.ts";
import type { Scene } from "./scene.ts";

/** When the person pressed or typed last, and in which card, or in a menu it opened; `card` left out or empty: in none. */
export interface Intent {
	readonly at: number;
	readonly card?: string | undefined;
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

/** Follows what the person means by pressing and typing: the card it is in. In a menu that is still the one that opened it. */
export const intentHandlers = ({ intent, stage }: Pick<Scene, "intent" | "stage">) => {
	const touched = (event: Happened): void => {
		intent.current = { at: performance.now(), card: cardOf(event) ?? intent.current.card };
	};
	return {
		onPointerDownCapture: touched,
		onKeyDownCapture: (event: Happened & { readonly key: string }): void => {
			// A key of the grid's own is meant for no card, one that comes by it too.
			if (event.target === stage.current) {
				intent.current = NO_INTENT;
			}
			// Any other: a menu's Enter may give the focus back to its composer.
			else if (event.key !== "Escape") {
				touched(event);
			}
		},
	};
};

type Focusable = HTMLElement | SVGElement;
const isFocusable = (one: unknown): one is Focusable => one instanceof HTMLElement || one instanceof SVGElement;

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

	readonly onBlur = (event: FocusEvent): void => this.#keepCaret(event.composedPath()[0]);
	readonly onSelection = (): void => this.#keepCaret(focused());

	readonly onFocus = (event: FocusEvent): void => {
		const { target: field, relatedTarget: before } = event;
		if (this.#restoring || !(field instanceof Element)) {
			return;
		}
		const card = field.closest("[data-composer-field]")?.closest<HTMLElement>("[data-kurowire-card]") ?? null;
		if (card === null) {
			const [inner] = event.composedPath();
			this.#inner = isFocusable(inner) ? inner : undefined;
			return;
		}
		const { at, card: meant } = this.#intent.current;
		if (performance.now() - at >= MEANT || meant !== card.dataset.kurowireCard) {
			this.#giveBack(field, before);
		}
	};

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
		return () => {
			element.removeEventListener("focusin", keeper.onFocus);
			element.removeEventListener("focusout", keeper.onBlur);
			document.removeEventListener("selectionchange", keeper.onSelection);
		};
	}, [root, stage, intent]);
}

interface Caret {
	readonly field: Element;
	readonly putBack: () => void;
}

/** Where the caret is in `field`, or the selection, to put it back there; `undefined`: not in it, or none to write in. */
function caretOf(field: Element): Caret | undefined {
	// The grid holds every card's field: a selection in one of those is no caret of its own.
	if (!(field instanceof HTMLElement && field.isContentEditable)) {
		return undefined;
	}
	const found = selectionAt(field);
	if (found === undefined || !found.ends.every(({ node }) => field.contains(node))) {
		return undefined;
	}
	const { selection, ends } = found;
	const holds = ({ node, at }: End) =>
		field.contains(node) && at <= (node instanceof CharacterData ? node.length : node.childNodes.length);
	return {
		field,
		putBack: () => {
			const [from, to] = ends;
			if (holds(from) && holds(to)) {
				selection.setBaseAndExtent(from.node, from.at, to.node, to.at);
			}
		},
	};
}

/** One end of a selection: in which node, and how far in it. */
interface End {
	readonly node: Node;
	readonly at: number;
}
type Tree = (Document | ShadowRoot) & { readonly getSelection?: () => Selection | null };

/** What is selected in the tree `field` is in. Chromium asks that tree, the others the document, WebKit naming the tree. */
function selectionAt(
	field: Element,
): { readonly selection: Selection; readonly ends: readonly [End, End] } | undefined {
	const tree = field.getRootNode() as Tree;
	const asksTree = "getSelection" in tree;
	const selection = asksTree ? (tree.getSelection?.() ?? null) : document.getSelection();
	if (selection === null) {
		return undefined;
	}
	const range =
		!asksTree && tree instanceof ShadowRoot ? selection.getComposedRanges?.({ shadowRoots: [tree] })[0] : undefined;
	const [from, start, to, end] =
		range === undefined
			? [selection.anchorNode, selection.anchorOffset, selection.focusNode, selection.focusOffset]
			: [range.startContainer, range.startOffset, range.endContainer, range.endOffset];
	return from === null || to === null
		? undefined
		: {
				selection,
				ends: [
					{ node: from, at: start },
					{ node: to, at: end },
				],
			};
}
