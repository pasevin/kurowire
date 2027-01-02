// What stands on a phone's keyboard comes up with it. The phone says late how high it is, and in many steps: laid out for
// each of them the box would dip behind it and come up again. So conversation and box rise together by one transform, as high
// as it was last time; what is told on the way is waited out, and the page is laid out once, at the end. Down it is the same
// the other way round. Where nothing is known of it yet, that is left to the phone.

import { type RefObject, useEffect } from "react";
import { keyOf } from "../kept-key.ts";
import { focused, writeIn } from "../writing.ts";
import { keyboard, LEAST } from "./keyboard.ts";

/** The keyboard's own time and curve on an iPhone. */
const RISE = { duration: 250, easing: "cubic-bezier(0.38, 0.7, 0.125, 1)" } as const;
/** How long nothing new came before what was told last counts. */
const TOLD_MS = 120;
/** How long one waits for a keyboard that was expected: with keys of metal none comes. */
const NONE_MS = 900;
/** Kept in place of a height: this phone has the page come up by itself, and it is left to that. */
const MOVES = -1;
/** So near where it stands already, nothing is moved. */
const SAME = 1;
/** How far a finger may move, and how long it may stay, and still have tapped. */
const TAP = { px: 10, ms: 400 } as const;
/** What stands on it keeps clear of it by so much, and by a line of the phone's own small letters: a browser lays one over the page there, and tells nobody. */
const CLEAR = 8;
const SMALL_LETTERS = "font: -apple-system-caption1; line-height: normal;";
/** What Pi's own box keeps clear of its foot. */
const OWN = 6;

const FIELD = "[data-composer-field]";
const WRITES = "input:not([type=checkbox], [type=radio]), textarea, [contenteditable=''], [contenteditable=true]";
const HERE = "[data-kurowire-page]:not([inert])";
const RIDES = `${HERE} [data-kurowire-rides]`;
/** What is said for a moment goes along. */
const GOES = `${RIDES}, [data-kurowire-said]`;
/** What stands on the keyboard, the first of them that is there: the box one writes in, or else all of the page. */
const FEET = [`${HERE} [data-way]:not([data-behind]) ${FIELD}`, `${HERE} ${FIELD}`, RIDES];

const isWritten = (target: EventTarget | null | undefined): boolean =>
	target instanceof HTMLElement && target.matches(WRITES);
/** Whether one writes now, in a note's own tree too. */
const writes = (): boolean => isWritten(focused());
/** In a frame, as inside Radius's page: some browsers tell nothing of a keyboard there. */
const isFramed = (): boolean => globalThis.parent !== globalThis.self;
const keptAs = () => keyOf(`keyboard.${innerWidth}`);
/** How high it was last; 0: none is expected, or nothing is known of it; or `MOVES`. */
const known = (): number => Number(localStorage.getItem(keptAs()) ?? 0);
/** Whether a word comes of it here: never yet in a frame where none did. */
export const isTold = (): boolean => !isFramed() || known() > 0;

/** How much what stands on it keeps clear of it. It grows with the letters the person has in their phone. */
function airOf(): number {
	const line = document.createElement("div");
	line.style.cssText = `position: fixed; visibility: hidden; ${SMALL_LETTERS}`;
	line.textContent = "x";
	document.body.append(line);
	const { height } = line.getBoundingClientRect();
	line.remove();
	return CLEAR + Math.ceil(height) - OWN;
}

interface Touched {
	readonly x: number;
	readonly y: number;
	readonly t: number;
}

class Riding {
	readonly #root: HTMLElement;
	readonly #air = airOf();
	/** How high the page is without a keyboard, and how high the browser lays all of it out then. */
	#full = 0;
	#high = 0;
	/**
	 * `up`: what is written in stands over a keyboard, or is on its way there; `down`: on its way to the foot of the page
	 * again. Left out: the page is as high as the phone has it.
	 */
	#way: "up" | "down" | undefined;
	/** Whether the phone has told of the keyboard since it is up: before that, none is no news. */
	#isSeen = false;
	#rides: readonly Animation[] = [];
	#told: ReturnType<typeof setTimeout> | undefined;
	#none: ReturnType<typeof setTimeout> | undefined;
	#touch: Touched | undefined;

	constructor(root: HTMLElement) {
		this.#root = root;
	}

	attach(): () => void {
		const heard = new AbortController();
		const { signal } = heard;
		addEventListener("resize", this.#onSize, { signal });
		visualViewport?.addEventListener("resize", this.#onSize, { signal });
		addEventListener("scroll", this.#onScroll, { signal });
		this.#root.addEventListener("focusin", this.#onFocus, { signal });
		this.#root.addEventListener("focusout", this.#onBlur, { signal });
		this.#root.addEventListener("touchstart", this.#onTouch, { signal, passive: true });
		this.#root.addEventListener("touchend", this.#onTap, { signal, passive: false });
		return () => {
			heard.abort();
			clearTimeout(this.#told);
			clearTimeout(this.#none);
			this.#release();
		};
	}

	/** Where the foot of what is written in is on the screen, as it is seen just now. */
	#foot(): number {
		for (const each of FEET) {
			const foot = this.#root.querySelector(each);
			if (foot !== null) {
				return foot.getBoundingClientRect().bottom;
			}
		}
		return 0;
	}
	/** Lays the page out by `change`, and has what rides go on from where it was seen, to `up` pixels over where it stands then. */
	#lay(change: () => void, up = 0): void {
		const was = this.#foot();
		for (const each of this.#rides) {
			each.cancel();
		}
		change();
		const from = this.#foot() - was;
		if (Math.abs(from - up) < SAME) {
			this.#rides = [];
			return;
		}
		const frames = [from, up].map((by) => ({ transform: `translateY(${-by}px)` }));
		this.#rides = [...this.#root.querySelectorAll(GOES)].map((each) =>
			each.animate(frames, { ...RISE, fill: up === 0 ? "none" : "forwards" }),
		);
	}
	/** Once what rides has arrived, `then`; not where it was sent elsewhere meanwhile. */
	#arrived(then: () => void): void {
		const rides = this.#rides;
		void Promise.allSettled(rides.map((each) => each.finished)).then(() => {
			if (this.#rides === rides) {
				then();
			}
		});
	}

	/** The page as high as it is, with a keyboard of `height` or none, whatever the phone makes of it on the way. */
	#set(height: number, isUp = height > 0): void {
		this.#root.style.blockSize = `${this.#full - height}px`;
		this.#say(isUp);
	}
	/** What stands on it keeps its air, and what gives up its room while one writes is told so. */
	#say(isUp: boolean): void {
		this.#root.style.setProperty("--air", `${this.#air}px`);
		this.#root.toggleAttribute("data-keyboard", isUp);
	}
	#release(isUp = false): void {
		this.#way = undefined;
		this.#isSeen = false;
		for (const each of this.#rides) {
			each.cancel();
		}
		this.#rides = [];
		this.#root.style.removeProperty("block-size");
		this.#say(isUp);
	}

	/**
	 * Pi's page itself never scrolls. Safari on an iPhone (27.3), in a page of its own, makes it as low as it has to be at once
	 * and has it come up with the keyboard; only it scrolls it then, by as much as its own bar over that is high. That is put
	 * back, and from now on the rest is left to it.
	 */
	readonly #onScroll = (): void => {
		if (scrollY !== 0 && this.#high - document.documentElement.clientHeight > LEAST) {
			scrollTo(0, 0);
			localStorage.setItem(keptAs(), String(MOVES));
			this.#release(writes());
		}
	};

	readonly #onFocus = (event: FocusEvent): void => {
		if (!isWritten(event.composedPath()[0]) || this.#way === "up" || !matchMedia("(pointer: coarse)").matches) {
			return;
		}
		const { height } = keyboard();
		if (height === 0) {
			this.#high = document.documentElement.clientHeight;
		}
		if (this.#way === undefined) {
			this.#full = this.#root.clientHeight + height;
		}
		const expected = height > 0 ? 0 : known();
		if (expected > 0) {
			this.#way = "up";
			this.#lay(() => this.#set(0, true), expected);
		}
		clearTimeout(this.#none);
		this.#none = setTimeout(() => {
			if (keyboard().height === 0 && this.#way === "up" && !this.#isSeen) {
				// Until one is seen, none is expected.
				localStorage.setItem(keptAs(), "0");
				this.#fall();
			}
		}, NONE_MS);
		this.#onSize();
	};

	/** The phone says something of the page's height: what it said last counts. */
	readonly #onSize = (): void => {
		clearTimeout(this.#told);
		this.#told = setTimeout(() => this.#arrived(this.#settle), TOLD_MS);
	};
	readonly #settle = (): void => {
		const { height } = keyboard();
		const isHere = writes() && this.#root.contains(document.activeElement);
		if (known() === MOVES) {
			this.#say(isHere && height > 0);
			return;
		}
		if (height > 0) {
			localStorage.setItem(keptAs(), String(height));
		}
		if (isHere && height > 0) {
			// It may come back without a word of the caret, which has been there all along.
			this.#full = this.#way === undefined ? this.#root.clientHeight + height : this.#full;
			this.#way = "up";
			this.#isSeen = true;
			this.#lay(() => this.#set(height));
		} else if (this.#way === "down" && height === 0) {
			this.#release();
		} else if (this.#way === "up" && (!isHere || this.#isSeen)) {
			// One left the field, or sent the keyboard down and kept the caret.
			this.#fall();
		}
	};

	/** It goes: what stood on it goes down with it. */
	#fall(): void {
		if (this.#way === "up") {
			this.#way = "down";
			this.#isSeen = false;
			this.#lay(() => this.#set(0));
			this.#onSize();
		}
	}

	readonly #onBlur = (): void => {
		// To another field: the keyboard stays.
		setTimeout(() => {
			if (!writes()) {
				clearTimeout(this.#none);
				this.#fall();
			}
		});
	};

	readonly #onTouch = ({ touches, timeStamp: t }: TouchEvent): void => {
		const [touch] = touches;
		this.#touch = touches.length === 1 && touch ? { x: touch.clientX, y: touch.clientY, t } : undefined;
	};
	/**
	 * The first tap into the box begins the writing by ourselves: the phone would move the whole page to the field first. In the
	 * end of a touch, so that the keyboard comes. Once one writes, where the caret goes is the browser's.
	 */
	readonly #onTap = (event: TouchEvent): void => {
		const [touch] = event.changedTouches;
		const from = this.#touch;
		const { target } = event;
		if (!(from && touch && target instanceof Element) || target.closest("button, a, label") !== null) {
			return;
		}
		const box = target.closest(FIELD);
		const isTap =
			Math.hypot(touch.clientX - from.x, touch.clientY - from.y) <= TAP.px && event.timeStamp - from.t <= TAP.ms;
		// Where nothing is known of its keyboard, the phone does it its own way.
		if (box !== null && isTap && known() > 0 && !box.contains(document.activeElement)) {
			event.preventDefault();
			writeIn(box);
		}
	};
}

/** Has what is written in inside `root` stand on the keyboard. */
export function useRiding(root: RefObject<HTMLElement | null>): void {
	useEffect(() => (root.current === null ? undefined : new Riding(root.current).attach()), [root]);
}
