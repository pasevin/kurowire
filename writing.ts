// Whether the person writes: the caret is in a text field, a composer or a note's editor. The keys are that one's then,
// Select all and Undo included, and none of the grid's. A note's editor is in a tree of its own (a shadow root), where
// the page's own look for a field doesn't reach, so this one looks inside.

import { useEffect, useState } from "react";

const NO_TEXT = new Set(["button", "checkbox", "color", "file", "image", "radio", "range", "reset", "submit"]);

/** What has the focus in `tree`, inside a tree of its own too. */
export function focused(tree: DocumentOrShadowRoot = document): Element | null {
	const at = tree.activeElement;
	const inside = at?.shadowRoot;
	return inside?.activeElement ? focused(inside) : at;
}

export function writes(): boolean {
	const at = focused();
	// Pi's command menu lists what can be done where one was: its own field is no writing on the grid.
	if (at === null || at.closest("[data-command-menu]") !== null) {
		return false;
	}
	// Numbers and letters answer there.
	if (at.closest("[data-kurowire-questions]") !== null) {
		return true;
	}
	if (at instanceof HTMLInputElement) {
		return !NO_TEXT.has(at.type);
	}
	return at instanceof HTMLTextAreaElement || (at instanceof HTMLElement && at.isContentEditable);
}

/** The form in a conversation of what its agent asks by Pi's own way, asleep or not. Our questions stand after the rows. */
export const PIS_FORM = ":is([data-row-key], [data-kurowire-rows]) form";
/** Whether somebody answers in such a form in `box`, or has begun to: that is kept in its field alone. In ours it is saved. */
export const answersPi = (box: Element | null): boolean =>
	[...(box?.querySelectorAll<HTMLTextAreaElement>(`${PIS_FORM} textarea`) ?? [])].some(
		(field) => field.value !== "" || field === document.activeElement,
	);

/** Whether one points with a finger, and so writes on keys the browser shows while a field has the caret. */
export const hasKeysOnScreen = (): boolean => matchMedia("(pointer: coarse)").matches;

/** Whether somebody writes in `box` on keys on the screen: they would go down as the caret is taken to another field. */
export const writesOnScreen = (box: Element | null): boolean =>
	hasKeysOnScreen() && writes() && box?.contains(document.activeElement) === true;

/** Takes the keys off the screen. */
export function keysDown(): void {
	const at = focused();
	if (hasKeysOnScreen() && at instanceof HTMLElement) {
		at.blur();
	}
}

/** Whether there is something in the field one writes in: it was begun, and isn't sent. */
export function hasDraft(): boolean {
	const at = focused();
	if (at === null || !writes()) {
		return false;
	}
	return (
		(at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement
			? at.value
			: (at.textContent ?? "")
		).trim() !== ""
	);
}

/** Puts the caret at the end of what is in `box`, and `text` there; `false`: it takes no focus. */
export function writeIn(box: Element, text = ""): boolean {
	const field = box.querySelector<HTMLElement>("[contenteditable]");
	field?.focus({ preventScroll: true });
	if (field?.contains(document.activeElement) !== true) {
		return false;
	}
	getSelection()?.selectAllChildren(field);
	getSelection()?.collapseToEnd();
	if (text !== "") {
		// The one way to write that every editor takes for typing.
		document.execCommand("insertText", false, text);
	}
	return true;
}

/** Whether one has the caret in the box of the conversation one is in, not in another field there. */
export const writesInBox = (): boolean => writes() && focused()?.closest("[data-main-foot]") !== null;

/**
 * Leaves a key that writes a character to a field in a tree of its own, a note's editor. Pi leaves it to a field it can
 * see; this one it can't, and would take `-`, or `ß` where `-` lies elsewhere, for a command's.
 */
export function useKeysOfHiddenField(): void {
	useEffect(() => {
		const keep = (event: KeyboardEvent) => {
			const { key, altKey, ctrlKey, metaKey } = event;
			// A dead key, as a German ´, is the beginning of one.
			const isTyped = (key.length === 1 || key === "Dead") && !(altKey || ctrlKey || metaKey);
			if (isTyped && focused() !== document.activeElement && writes()) {
				event.stopPropagation();
			}
		};
		// After the editor has had it, before Pi's commands.
		document.addEventListener("keydown", keep);
		return () => document.removeEventListener("keydown", keep);
	}, []);
}

/** `is`: what counts for writing. It is asked again each time the caret moves. */
export function useWriting(is = writes): boolean {
	const [writing, setWriting] = useState(is);
	useEffect(() => {
		// A focus that moves tells both ends; the element has it only once the event is over.
		const look = () => queueMicrotask(() => setWriting(is()));
		look();
		globalThis.addEventListener("focusin", look, true);
		globalThis.addEventListener("focusout", look, true);
		return () => {
			globalThis.removeEventListener("focusin", look, true);
			globalThis.removeEventListener("focusout", look, true);
		};
	}, [is]);
	return writing;
}
