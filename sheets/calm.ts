// The second tap of a double one lands in the sheet that has just come up, on whatever stands there by then: on a button that
// spawns an agent. So nothing is pressed in the first half second of a sheet, and no press counts in it that began before.

/** It has come up by then, and whoever taps twice has. */
const COMES_MS = 500;
/** Not how one ends: whoever has a finger on the map as the sheet comes is told that it is lifted. */
const PRESSES = ["pointerdown", "mousedown", "touchstart", "click"] as const;

/** Has `view` take no press for as long as that: what came in the place of a button one may tap twice. */
export function calmsDown(view: HTMLElement): void {
	const ends = keepsCalm(view);
	setTimeout(() => ends?.(), COMES_MS);
}

/** As the `ref` of a sheet's view. */
export function keepsCalm(view: HTMLElement | null): (() => void) | undefined {
	if (view === null) {
		return undefined;
	}
	let comes = true;
	let hasBegun = false;
	view.dataset.kurowireComes = "";
	const timer = setTimeout(() => {
		comes = false;
		delete view.dataset.kurowireComes;
	}, COMES_MS);
	const onPress = (event: Event) => {
		hasBegun ||= !comes && event.type === "pointerdown";
		// A key presses a button too, and that has no finger to it.
		const isLate = event instanceof MouseEvent && event.type === "click" && event.detail > 0 && !hasBegun;
		if (comes || (isLate && view.contains(event.target as Node))) {
			event.preventDefault();
			event.stopImmediatePropagation();
		}
	};
	// Before all others: the drawer closes at a press beside it, wherever that is stopped later.
	for (const kind of PRESSES) {
		addEventListener(kind, onPress, { capture: true, passive: false });
	}
	return () => {
		clearTimeout(timer);
		for (const kind of PRESSES) {
			removeEventListener(kind, onPress, { capture: true });
		}
	};
}
