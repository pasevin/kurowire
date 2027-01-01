// The phone's own way back closes a sheet: each is a step in the page's history, by Pi's `useSheet`. All that are open are
// one step there, so the way back would close all of them. It leads to the one below: that takes a step of its own again.

import { useSheet } from "@earendil-works/pi-roam/v1/web";
import { type RefObject, useEffect, useInsertionEffect, useLayoutEffect, useRef } from "react";

/** Those that are open, Pi's own too, the topmost last; not one that only goes down still. */
const OPEN = '[role="dialog"][data-open]:not([inert] *)';
const isTop = (sheet: HTMLElement | null): boolean => [...document.querySelectorAll(OPEN)].at(-1) === sheet;

/** When somebody began to go back or forth; a step can be lost by other ways too, and then the sheet stays. */
let went = Number.NEGATIVE_INFINITY;
/** At the latest by then one is there. */
const GOES_MS = 2000;
const isGoing = (): boolean => performance.now() - went < GOES_MS;
const onNavigate = ({ navigationType }: NavigateEvent): void => {
	if (navigationType === "traverse") {
		went = performance.now();
	}
};
/** Comes last, and is all there is where a browser tells a page in a frame no more. */
const onPop = (): void => {
	went = performance.now();
	setTimeout(() => {
		went = Number.NEGATIVE_INFINITY;
	});
};
/** How soon a step is asked for again that wasn't to be had, as another was on its way; twice as late each time, so often. */
const AGAIN = { ms: 60, times: 6 };

/** `onClose`: as for a frame. One that stays though the history has left it gets a step of its own again. */
export function useWayBack(sheet: RefObject<HTMLElement | null>, onClose: () => unknown): void {
	const { open } = useSheet();
	const close = useRef(onClose);
	const isGone = useRef(false);
	useInsertionEffect(() => {
		close.current = onClose;
	});
	// Before Pi lets go of the step as the sheet goes: that isn't somebody going back.
	useLayoutEffect(() => {
		isGone.current = false;
		return () => {
			isGone.current = true;
		};
	}, []);
	useEffect(() => {
		// Heard before Pi's sheets hear of it, and tell these. Each has its own: one for all would go with the first that goes.
		const heard = new AbortController();
		const how = { capture: true, signal: heard.signal };
		navigation.addEventListener("navigate", (event) => onNavigate(event), how);
		addEventListener("popstate", () => onPop(), how);
		let again: ReturnType<typeof setTimeout> | undefined;
		let tries = 0;
		const enter = () => open("sheet", { ended });
		const ended = () => {
			if (isGone.current) {
				return;
			}
			if (isGoing()) {
				tries = 0;
				if (!isTop(sheet.current) || close.current() === false) {
					enter();
				}
			} else if (tries < AGAIN.times) {
				again = setTimeout(enter, AGAIN.ms * 2 ** tries);
				tries += 1;
			}
		};
		enter();
		return () => {
			clearTimeout(again);
			heard.abort();
		};
	}, [open, sheet]);
}
