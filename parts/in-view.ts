// Whether a card can be seen: what can't isn't loaded.

import { type RefObject, useEffect, useState } from "react";

/** How far from the view's edge a card counts as seen already. */
const SOON = "240px";

/** Whether `element` is in the grid's view, or nearly; `there`: whether it is drawn at all. */
export function useInView(element: RefObject<HTMLElement | null>, there = true): boolean {
	const [inView, setInView] = useState(false);
	useEffect(() => {
		const { current } = element;
		if (current === null || !there) {
			return;
		}
		const seen = new IntersectionObserver(([entry]) => setInView(entry?.isIntersecting === true), {
			root: current.closest("[data-kurowire-stage]"),
			rootMargin: SOON,
		});
		seen.observe(current);
		return () => seen.disconnect();
	}, [element, there]);
	return inView;
}
