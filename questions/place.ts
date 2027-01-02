// The end of a conversation, where what the agent asks stands: after Pi's last row, in the very element that scrolls them.
// Pi's transcript has no place for a part of others, so this one is put into its page. All of it is here: how it is found,
// how one gets to the form, and that Pi follows the end again once it was sent.
//
// Pi's list leaves the end when it is moved up from there, by a person or by us, and follows it again at the end. Where the
// browser keeps no row in place (Safari before 27) it stands on its head: its first child is the last on the page.

import { type RefObject, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import styles from "./questions.module.css";

const STILL = "[data-kurowire-still]";
const SCROLLER = `[data-transcript-scroller], ${STILL}`;

/** The part of the page around `from` with one conversation in it, and what scrolls there. */
function scrollerBy(from: HTMLElement): HTMLElement | undefined {
	// On a card one that comes is made ready behind the one that goes (`cards/either.tsx`), and what scrolls in that isn't its.
	const own = from.closest("[data-way]");
	for (let around = from.parentElement; around !== null; around = around.parentElement) {
		const found = around.querySelector<HTMLElement>(SCROLLER);
		if (found !== null || around.querySelectorAll("[data-composer]").length > 1) {
			return around.querySelectorAll(SCROLLER).length === 1 ? (found ?? undefined) : undefined;
		}
		if (around === own) {
			return undefined;
		}
	}
	return undefined;
}

export interface End {
	readonly scroller: HTMLElement;
	/** After the last row. */
	readonly last: HTMLElement;
	/** Over the lower edge, wherever one has scrolled to. */
	readonly edge: HTMLElement;
}

/** How often it is looked whether the conversation is there, and still the same one. */
const LOOK_MS = 300;

/** The end of the conversation that stands with `by`, once it is there; only while `wanted`. */
export function useEnd(by: RefObject<HTMLElement | null>, wanted: boolean): End | undefined {
	const [end, setEnd] = useState<End>();
	useEffect(() => {
		if (!wanted) {
			return;
		}
		let now: End | undefined;
		const leave = () => {
			now?.last.remove();
			now?.edge.remove();
			now = undefined;
		};
		const look = () => {
			const scroller = by.current === null ? undefined : scrollerBy(by.current);
			if (scroller === now?.scroller) {
				return;
			}
			leave();
			if (scroller?.parentElement) {
				const [last, edge] = [document.createElement("div"), document.createElement("div")];
				last.className = styles.last ?? "";
				edge.className = styles.edge ?? "";
				scroller.append(last);
				scroller.parentElement.append(edge);
				now = { scroller, last, edge };
			}
			setEnd(now);
		};
		look();
		const timer = setInterval(look, LOOK_MS);
		return () => {
			clearInterval(timer);
			leave();
			setEnd(undefined);
		};
	}, [by, wanted]);
	return end;
}

/** How much of what was said before the form stays in sight over it, clear of the fade at the top. */
const BEFORE = 52;
/** The room its buttons take at the lower edge. */
const FOOT = 60;
/** This close to the end one is at it. */
const NEAR = 40;

/** Where `element` is in what `scroller` shows, in its own pixels: a card may be zoomed. */
function placeIn(scroller: HTMLElement, element: HTMLElement) {
	const [outer, inner] = [scroller.getBoundingClientRect(), element.getBoundingClientRect()];
	const scale = outer.width / scroller.offsetWidth || 1;
	return { top: (inner.top - outer.top) / scale, bottom: (inner.bottom - outer.top) / scale };
}

/**
 * Moves `scroller` at once, for good. Pi's list takes a move that nobody made for the browser's slip where its rows have just
 * changed, and goes back to its end (from 1.12 on): so it is told that this one is meant, as Pi's own page tells it.
 */
export function moveBy(scroller: HTMLElement, top: number): void {
	if (!scroller.matches(STILL)) {
		scroller.dataset.restoring = "";
		requestAnimationFrame(() => {
			delete scroller.dataset.restoring;
		});
	}
	scroller.scrollBy({ top, behavior: "instant" });
}

/**
 * Told to what scrolls once it was put where it is for good, as by a person: a question that settles moves it no more. With the
 * line one opened something at: that stays where it is until one moves on, also where its letters come late (`cards/stays.ts`).
 */
export const STANDS = "kurowire-stands";
/** What a person moves a conversation by. */
export const BY_HAND = ["wheel", "touchmove", "pointerdown", "keydown"] as const;

/**
 * Does `change`, which opens or closes what belongs to the line `part` of a conversation, right below it. The line stays where
 * it is, though that conversation stands on its end. What opened below one in the lower half of the view would be out of
 * sight: that one goes up as far as it must, to the middle at most.
 */
export function openAt(part: HTMLElement, change: () => void): void {
	const scroller = part.closest<HTMLElement>(SCROLLER);
	if (scroller === null) {
		change();
		return;
	}
	const before = placeIn(scroller, part).top;
	const high = part.offsetHeight;
	flushSync(change);
	const { top, bottom } = placeIn(scroller, part);
	const { clientHeight } = scroller;
	const hidden =
		part.offsetHeight > high ? Math.min(before + bottom - top - clientHeight, before - clientHeight / 2) : 0;
	moveBy(scroller, top - before + Math.max(0, hidden));
	scroller.dispatchEvent(new CustomEvent(STANDS, { detail: part }));
}

/** Shows the form from its beginning, or all of it where there is room. `isSmooth`: as one asked for it, not by itself. */
export function showForm({ scroller, last }: Pick<End, "scroller" | "last">, isSmooth = false): void {
	const { top, bottom } = placeIn(scroller, last);
	const by = Math.min(top - BEFORE, bottom - scroller.clientHeight);
	if (isSmooth) {
		scroller.scrollBy({ top: by, behavior: "smooth" });
	} else {
		moveBy(scroller, by);
	}
}

/** Whether one was at the end before the form came there. */
export function wasAtEnd({ scroller, last }: End): boolean {
	return placeIn(scroller, last).top - scroller.clientHeight <= NEAR;
}

/** Whether `scroller` shows the very end. */
export function isAtBottom(scroller: HTMLElement): boolean {
	const last = scroller.querySelector<HTMLElement>(`:scope > .${styles.last}`);
	return last !== null && placeIn(scroller, last).bottom - scroller.clientHeight <= NEAR;
}

/** Brings `field` of a form into sight, as far as it must. Nothing around the conversation moves. */
export function bringIntoSight(field: HTMLElement): void {
	const scroller = field.closest<HTMLElement>(SCROLLER);
	if (scroller === null) {
		return;
	}
	const { top, bottom } = placeIn(scroller, field.closest<HTMLElement>("li") ?? field);
	const under = bottom + FOOT - scroller.clientHeight;
	if (top < BEFORE || under > 0) {
		moveBy(scroller, top < BEFORE ? top - BEFORE : Math.min(under, top - BEFORE));
	}
}

/**
 * Has Pi's list go to its end and follow it, as when it is put back there (`data-restoring`, docs/page.md). The end of one
 * that sleeps stands on its head, and its agent's own conversation comes as far down as that is.
 */
export function followEnd(scroller: HTMLElement): void {
	if (scroller.matches(STILL)) {
		scroller.scrollTop = 0;
		return;
	}
	scroller.dataset.restoring = "end";
	requestAnimationFrame(() => {
		delete scroller.dataset.restoring;
	});
}

/**
 * Whether what sticks to the edge of a scroller does so on a card that is zoomed. WebKit takes the scroller for as high as
 * it looks then, and lets go of it too far up. Tried once, on something nobody sees.
 */
function sticksZoomed(): boolean {
	const zoomed = boxed({ position: "fixed", top: "0", left: "0", visibility: "hidden", transform: "scale(0.5)" });
	const scroller = boxed({ height: "100px", width: "100px", overflow: "auto", scrollbarWidth: "none" });
	// What sticks to the lower edge stands at the end of what is longer than it.
	const long = boxed({ height: "300px", display: "flex", flexDirection: "column", justifyContent: "flex-end" });
	const foot = boxed({ position: "sticky", bottom: "0", height: "10px", flexShrink: "0" });
	zoomed.append(scroller);
	scroller.append(long);
	long.append(foot);
	document.body.append(zoomed);
	const by = scroller.getBoundingClientRect().bottom - foot.getBoundingClientRect().bottom;
	zoomed.remove();
	return Math.abs(by) < 1;
}
const boxed = (style: Partial<CSSStyleDeclaration>): HTMLElement => {
	const box = document.createElement("div");
	Object.assign(box.style, style);
	return box;
};
let sticks: boolean | undefined;

/** Has the buttons of the form at `end` stick to the lower edge at `zoom`, until the returned call. */
export function stickFoot({ scroller, last }: End, zoom: number): (() => void) | undefined {
	sticks ??= sticksZoomed();
	if (sticks) {
		return undefined;
	}
	const place = () => last.style.setProperty("--asks-foot", `${scroller.clientHeight * (zoom - 1)}px`);
	place();
	const sized = new ResizeObserver(place);
	sized.observe(scroller);
	return () => sized.disconnect();
}
