// Keeps what one reads further up in the still end of a conversation where it is, whatever comes or goes around it: a row, a
// question, the answer to one. It stands on its end (`still.module.css`), so without this all of it would move up as more is
// said. Chrome keeps a row in place by itself, but not everywhere; Safari doesn't at all before 27.

import { type RefObject, useEffect, useRef } from "react";
import { BY_HAND, STANDS } from "../questions/place.ts";

/** This close to the end one is at it, and stays there. */
const NEAR = 40;

/**
 * What one reads: a paragraph or a line of a list in a row, or its questions, which stand in a part of their own after the rows
 * (`questions/place.ts`). Not the row itself: an answer gets longer at its end while it is written, and at its beginning once
 * all of it is drawn (`still.tsx`).
 */
const WORDS = "p, li, pre, tr, h1, h2, h3, h4, h5, h6";
const PARTS = `[data-kurowire-rows] :is(${WORDS}), [data-kurowire-rows] > *, :scope > :not(:first-child)`;
/** Where that is, in pixels of the card's own: it may be zoomed. */
interface Read {
	readonly part: Element;
	/** How a line of text begins: with more above it the same element may be another line, and what one reads is as far from the end. */
	readonly says: string;
	/** How far under the upper edge it begins. */
	readonly under: number;
	/** How far it is scrolled. */
	readonly at: number;
}

const LETTERS = 40;
/** A question is the same one whatever it says, as it is answered or taken back. */
const saysOf = (part: Element): string => (part.matches(WORDS) ? (part.textContent ?? "").slice(0, LETTERS) : "");

const underIn = (scroller: HTMLElement, part: Element): number => {
	const all = scroller.getBoundingClientRect();
	return (part.getBoundingClientRect().top - all.top) / (all.width / scroller.offsetWidth || 1);
};

const readAt = (scroller: HTMLElement, part: Element): Read => ({
	part,
	says: saysOf(part),
	under: underIn(scroller, part),
	at: scroller.scrollTop,
});

/** What is in the middle of `scroller`; `undefined`: one is at the end. */
function readIn(scroller: HTMLElement): Read | undefined {
	if (scroller.scrollTop > -NEAR) {
		return undefined;
	}
	const { top, height } = scroller.getBoundingClientRect();
	// One that isn't drawn is nowhere, which a browser calls the corner of the page.
	const part = [...scroller.querySelectorAll(PARTS)].findLast((each) => {
		const box = each.getBoundingClientRect();
		return box.height > 0 && box.top <= top + height / 2;
	});
	return part && readAt(scroller, part);
}

/** How far what one `read` was moved by something else than one's own scrolling. */
function movedIn(scroller: HTMLElement, read: Read | undefined): number {
	if (read?.part.isConnected !== true || saysOf(read.part) !== read.says) {
		return 0;
	}
	// Where there is less than there was, the browser scrolls by itself: as far up as it goes now.
	const from = Math.max(read.at, scroller.clientHeight - scroller.scrollHeight);
	return underIn(scroller, read.part) - read.under + scroller.scrollTop - from;
}

/** For what scrolls. */
export function useStays(): RefObject<HTMLDivElement | null> {
	const scroller = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const box = scroller.current;
		if (box === null) {
			return;
		}
		// One is at the end as it comes. To ask here would have the browser lay it all out for each card.
		let read: Read | undefined;
		/** What one opened something at, until one moves on. */
		let opened: Element | undefined;
		const look = () => {
			read = opened?.isConnected === true ? readAt(box, opened) : readIn(box);
		};
		// By a scroll as well: something may have come right before it.
		const stay = () => {
			const moved = movedIn(box, read);
			if (Math.abs(moved) >= 1) {
				box.scrollTop += moved;
			}
			look();
		};
		const sized = new ResizeObserver(stay);
		const observe = () => {
			for (const part of box.children) {
				sized.observe(part);
			}
		};
		observe();
		// The part with its questions comes and goes with them.
		const parts = new MutationObserver(() => {
			observe();
			stay();
		});
		parts.observe(box, { childList: true });
		box.addEventListener("scroll", stay, { passive: true });
		const stands = (event: Event) => {
			opened = event instanceof CustomEvent ? (event.detail as Element) : undefined;
			look();
		};
		const moves = () => {
			opened = undefined;
		};
		box.addEventListener(STANDS, stands);
		for (const move of BY_HAND) {
			box.addEventListener(move, moves, { passive: true });
		}
		return () => {
			sized.disconnect();
			parts.disconnect();
			box.removeEventListener("scroll", stay);
			box.removeEventListener(STANDS, stands);
			for (const move of BY_HAND) {
				box.removeEventListener(move, moves);
			}
		};
	}, []);
	return scroller;
}
