// The caret on its way to an agent's message box that takes none yet: it was pressed while the view moves, asked for with
// Enter, the agent was opened large, or one wrote in the card shown large, which is closed. Until it is there the keys are
// nobody's: the grid does nothing at them, and letters go into the box as soon as it takes them.

import { type MouseEvent, type RefObject, useEffect } from "react";
import type { Point } from "../geometry.ts";
import { bringIntoSight } from "../questions/place.ts";
import { hasKeysOnScreen, PIS_FORM, writeIn, writes } from "../writing.ts";
import type { Scene } from "./scene.ts";

/** How long it is waited for: a conversation may only now be loaded. */
const PATIENCE = 6000;

/** One caret on its way, with what was typed since. */
class Awaited {
	typed = "";
	readonly until = performance.now() + PATIENCE;
}

/** There is one on a page, however many grids. */
let awaited: Awaited | undefined;

export const isCaretAwaited = (): boolean => awaited !== undefined;

/** The card of `id`, which on a phone is on the map too: the one that is open there. */
const cardWith = (id: string): string => {
	const card = `[data-kurowire-card="${CSS.escape(id)}"]`;
	const open = `[data-kurowire-page]${card}`;
	return document.querySelector(open) === null ? card : open;
};

/** The message box in `place`, once it is to be seen: under its cover, or far away, it is there and takes no focus. */
function boxIn(place: Element | null): HTMLElement | undefined {
	const box = place?.querySelector<HTMLElement>("[data-composer-field]:not([data-behind] *)");
	return box?.checkVisibility() === true ? box : undefined;
}

/** Has the caret on its way: `arrives` is asked in each picture, and says whether that is over. What ends it sooner. */
function awaits(arrives: (mine: Awaited) => boolean): () => void {
	const mine = new Awaited();
	awaited = mine;
	const look = () => {
		if (awaited !== mine) {
			return;
		}
		if (arrives(mine) || performance.now() > mine.until) {
			awaited = undefined;
		} else {
			requestAnimationFrame(look);
		}
	};
	look();
	return () => {
		awaited = awaited === mine ? undefined : awaited;
	};
}

/** Puts the caret in the message box of agent `id` as soon as that takes it; with `at`, only if the box is at that place in the card. */
export function putCaret({ intent, live }: Pick<Scene, "intent" | "live">, id: string, at?: Point): void {
	live.hurry(id);
	awaits(({ typed }) => {
		const card = document.querySelector<HTMLElement>(cardWith(id));
		const box = boxIn(card);
		if (!(card && box)) {
			return false;
		}
		if (at !== undefined && !isAt(box, card, at)) {
			return true;
		}
		intent.current = { at: performance.now(), card: id, stays: true };
		return writeIn(box, typed);
	});
}

/**
 * Has the caret in the message box of agent `of`, opened in `place`, from the first key on. Pi puts it there only where
 * nothing was pressed since the page came (since 1.12), and here somebody always has: the grid would take for its own keys
 * what they write. Not where a keyboard would come up on the screen for it.
 */
export function useCaretIn(place: RefObject<HTMLElement | null>, of: string | undefined): void {
	useEffect(() => {
		if (of === undefined || hasKeysOnScreen()) {
			return;
		}
		const end = awaits(({ typed }) => {
			const box = boxIn(place.current);
			return box !== undefined && writeIn(box, typed);
		});
		return () => {
			end();
			// What had the keys went with it: they are the grid's again, unless they are on their way to somebody.
			if (awaited === undefined && document.activeElement === document.body) {
				document.querySelector<HTMLElement>("[data-kurowire-stage]")?.focus({ preventScroll: true });
			}
		};
	}, [place, of]);
}

/** Puts the keys on the first question of agent `id` as soon as its card is there, open or collapsed. */
export function putOnQuestion({ intent, live }: Pick<Scene, "intent" | "live">, id: string): void {
	const mine = new Awaited();
	awaited = mine;
	live.hurry(id);
	const look = () => {
		if (awaited !== mine) {
			return;
		}
		const card = cardWith(id);
		// Collapsed, it has the form beside it, which takes the keys itself.
		const answer = document.querySelector<HTMLElement>(
			`${card}[data-collapsed]:not([data-far]) [data-kurowire-answer]`,
		);
		if (answer !== null) {
			awaited = undefined;
			answer.click();
			return;
		}
		const fields = document.querySelectorAll<HTMLElement>(
			`${card} :is([data-question], ${PIS_FORM}) :is(input, textarea)`,
		);
		const first = [...fields].find((field) => field.checkVisibility() && field.closest("[data-behind]") === null);
		if (first !== undefined) {
			intent.current = { at: performance.now(), card: id, stays: true };
			first.focus({ preventScroll: true });
			bringIntoSight(first);
		}
		if ((first !== undefined && document.activeElement === first) || performance.now() > mine.until) {
			awaited = undefined;
		} else {
			requestAnimationFrame(look);
		}
	};
	look();
}

/** A press in the card of agent `id` where its conversation isn't drawn yet: it is one on what comes there. */
export function pressUndrawn(scene: Scene, id: string, event: MouseEvent<HTMLElement>): void {
	const { currentTarget: card, target, clientX, clientY } = event;
	const body = card.querySelector("[data-shows]");
	// What covers it meanwhile is a handle to drag the card by, as its head.
	if (!(target === card || target === body) || body?.getAttribute("data-shows") === "shown") {
		return;
	}
	const { left, top, width } = card.getBoundingClientRect();
	const scale = width / card.offsetWidth;
	putCaret(scene, id, { x: (clientX - left) / scale, y: (clientY - top) / scale });
}

/** Whether `box` is at `at` in `card`. */
function isAt(box: HTMLElement, card: HTMLElement, at: Point): boolean {
	const [inner, outer] = [box.getBoundingClientRect(), card.getBoundingClientRect()];
	const scale = outer.width / card.offsetWidth;
	const [x, y] = [outer.left + at.x * scale, outer.top + at.y * scale];
	return x >= inner.left && x <= inner.right && y >= inner.top && y <= inner.bottom;
}

/** Keeps for `mine` what key `event` writes, and gives it up where it is somebody else's. */
function take(mine: Awaited, event: KeyboardEvent): void {
	const { key, altKey, ctrlKey, metaKey } = event;
	if (key === "Escape" || writes()) {
		awaited = undefined;
		return;
	}
	if (altKey || ctrlKey || metaKey || !(key.length === 1 || key === "Backspace")) {
		return;
	}
	mine.typed = key === "Backspace" ? mine.typed.slice(0, -1) : mine.typed + key;
	event.preventDefault();
	event.stopPropagation();
}

/** Keeps what is typed while the caret is on its way, and gives it up where one presses or writes elsewhere. */
export function useAwaitedCaret(): void {
	useEffect(() => {
		const onPress = () => {
			awaited = undefined;
		};
		const onKey = (event: KeyboardEvent) => {
			if (awaited !== undefined) {
				take(awaited, event);
			}
		};
		globalThis.addEventListener("pointerdown", onPress, true);
		globalThis.addEventListener("keydown", onKey, true);
		return () => {
			globalThis.removeEventListener("pointerdown", onPress, true);
			globalThis.removeEventListener("keydown", onKey, true);
		};
	}, []);
}
