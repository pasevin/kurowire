// Where the last two presses went down. The browser calls two clicks a double click by their place on the screen alone:
// one that closes a list and one that then lands on what was under it would be one too.

import { useEffect } from "react";

let last: EventTarget | null = null;
let before: EventTarget | null = null;
let seen: Event | undefined;

/** Follows the presses while a grid is on the page. */
export function usePresses(): void {
	useEffect(() => {
		const onDown = (event: PointerEvent) => {
			// Several grids may be on the page, one of them shown: each press counts once.
			if (event === seen) {
				return;
			}
			seen = event;
			before = last;
			last = event.target;
		};
		document.addEventListener("pointerdown", onDown, true);
		return () => document.removeEventListener("pointerdown", onDown, true);
	}, []);
}

/** Whether both presses of a double click went down on `element` itself. */
export const twiceOn = (element: Element): boolean => last === element && before === element;

/** Whether both presses of a double click went down in `element`. */
export const twiceIn = (element: Element): boolean =>
	[last, before].every((target) => target instanceof Node && element.contains(target));
