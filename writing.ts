// Whether the person writes: the caret is in a text field, a composer or a note's editor. The keys are that one's then,
// Select all and Undo included, and none of the grid's. A note's editor is in a tree of its own (a shadow root), where
// the page's own look for a field doesn't reach, so this one looks inside.

import { useEffect, useState } from "react";

const NO_TEXT = new Set(["button", "checkbox", "color", "file", "image", "radio", "range", "reset", "submit"]);

/** What has the focus, inside a tree of its own too. */
export function focused(): Element | null {
	let at = document.activeElement;
	while (at?.shadowRoot?.activeElement != null) {
		at = at.shadowRoot.activeElement;
	}
	return at;
}

function writes(): boolean {
	const at = focused();
	// Pi's command menu lists what can be done where one was: its own field is no writing on the grid.
	if (at === null || at.closest("[data-command-menu]") !== null) {
		return false;
	}
	if (at instanceof HTMLInputElement) {
		return !NO_TEXT.has(at.type);
	}
	return at instanceof HTMLTextAreaElement || (at instanceof HTMLElement && at.isContentEditable);
}

export function useWriting(): boolean {
	const [writing, setWriting] = useState(writes);
	useEffect(() => {
		// A focus that moves tells both ends; the element has it only once the event is over.
		const look = () => queueMicrotask(() => setWriting(writes()));
		look();
		window.addEventListener("focusin", look, true);
		window.addEventListener("focusout", look, true);
		return () => {
			window.removeEventListener("focusin", look, true);
			window.removeEventListener("focusout", look, true);
		};
	}, []);
	return writing;
}
