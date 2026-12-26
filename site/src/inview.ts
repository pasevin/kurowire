/** Tells `run` whether `much` of `element` is in view (0: any of it), now and each time that changes. */
export function inView(element: Element, run: (seen: boolean) => void, much = 0): void {
	new IntersectionObserver(
		(entries) => {
			// While the page loads and moves, two changes can come at once: the last of them holds.
			run(entries.at(-1)?.isIntersecting === true);
		},
		{ threshold: much },
	).observe(element);
}
