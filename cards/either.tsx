// An agent's conversation on its card, in one of two ways: alive, which is Pi's own and runs the agent's process, or its last
// rows as still text (`still.tsx`), whether the agent works or not. It is alive while somebody is with it. Each is made
// ready behind the other and takes its place within one picture: as far down as the other was, the caret where it was.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { type ReactNode, type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { carryCaret } from "../grid/caret-place.ts";
import { useStill } from "../kurowire.ts";
import { isPressed } from "../press.ts";
import { followEnd, moveBy, STANDS } from "../questions/place.ts";
import { PATIENCE, useAsked } from "../stores/awake.ts";
import { useStatus } from "../stores/statuses.ts";
import { answersPi, writesOnScreen } from "../writing.ts";
import styles from "./cards.module.css";
import { Conversation } from "./conversation.tsx";
import { WithOpened } from "./from-agent.tsx";
import { hasAll, twinOf } from "./onward.ts";
import { StillConversation } from "./still.tsx";

type Way = "alive" | "still";
type Body = HTMLElement | null;

/** What scrolls in a conversation: Pi's, or that of its end. */
const SCROLLER = "[data-transcript-scroller], [data-kurowire-still]";
/** Its place is counted from the end then. */
const isOnHead = (scroller: Element): boolean => getComputedStyle(scroller).flexDirection === "column-reverse";

/** How far up from its end the conversation in `body` is. */
function upIn(body: Body): number {
	const scroller = body?.querySelector(SCROLLER);
	if (!scroller) {
		return 0;
	}
	const { scrollTop, scrollHeight, clientHeight } = scroller;
	return isOnHead(scroller) ? -scrollTop : scrollHeight - clientHeight - scrollTop;
}
/** This close to its end it stands at it, and stays there as more is said: moved by us, Pi's wouldn't. */
const NEAR = 40;

/** What an agent asks, at the end of its conversation; and each question of it, or why it is over. */
const DOCK = "[data-kurowire-dock]";
const ASKED = "[data-question], [data-kurowire-ended]";
const askedIn = (body: Body): number => body?.querySelectorAll(ASKED).length ?? 0;
/** Whether `body` has all that is asked in `other`: that is put into it a moment after the rest. */
const asksAs = (body: Body, other: Body): boolean => askedIn(body) >= askedIn(other);

/** How much further down what is asked stands in `body` than in `other`, in pixels of the card's own. */
function lowerIn(body: Body, other: Body): number {
	const [here, there] = [body, other].map((one) => one?.querySelector(DOCK)?.getBoundingClientRect().top);
	const scale = body ? body.getBoundingClientRect().width / body.offsetWidth || 1 : 1;
	return here === undefined || there === undefined ? 0 : (here - there) / scale;
}

/** Puts the conversation in `body` as far up as the one in `other` is, and what is asked there where that stood. */
function standAs(other: Body, body: Body): void {
	const scroller = body?.querySelector<HTMLElement>(SCROLLER);
	// Without its question it stays at its end: from there that comes into sight by itself (`questions/dock.tsx`).
	if (scroller && asksAs(body, other)) {
		const up = upIn(other);
		const isUp = up > NEAR;
		const by = upIn(body) - (isUp ? up : 0);
		if (Math.abs(by) >= 1) {
			moveBy(scroller, by);
		}
		if (isUp) {
			moveBy(scroller, lowerIn(body, other));
		} else if (by >= 1) {
			followEnd(scroller);
		}
		scroller.dispatchEvent(new Event(STANDS));
	}
	alignTo(other, body);
}

const LAST = "[data-row-key]:last-child, [data-kurowire-last]";
/** Moves the still text onto the very lines the other stood on: that one's scroller stops at whole pixels. */
function alignTo(other: Body, body: Body): void {
	const rows = body?.querySelector<HTMLElement>("[data-kurowire-still] [data-kurowire-rows]");
	const [there, here] = [other, body].map((one) => one?.querySelector(LAST)?.getBoundingClientRect().bottom);
	if (rows && body && there !== undefined && here !== undefined) {
		const by = ((there - here) * body.offsetWidth) / body.getBoundingClientRect().width;
		rows.style.translate = Math.abs(by) < 2 ? `0 ${by}px` : "";
	}
}

const FIELD = "[data-composer-field]";
const WORDS = "[data-row-key], [data-kurowire-still]:not([data-older])";
const has = (body: Body, what: string): boolean => (body?.querySelector(what) ?? null) !== null;

/** Whether what is in `body` can take the place of what is in `other`: it has its words, and a field if that has one. */
const isReady = (body: Body, other: Body): boolean => has(body, WORDS) && (has(body, FIELD) || !has(other, FIELD));
const OPEN_MENU = "[data-composer] [aria-expanded='true']";
/** Whether somebody has words selected in `body`. */
function hasSelected(body: Body): boolean {
	const words = document.getSelection();
	return words?.isCollapsed === false && body?.contains(words.anchorNode) === true;
}
/** How long it is waited for the rest of it once it is ready: what is in it is drawn as text first. */
const REST = 1000;

interface Asks {
	readonly isReady: () => boolean;
	/** Whether the rest of it is there too. */
	readonly isWhole: () => boolean;
	/** Whether it has to wait, however long. */
	readonly isHeld: () => boolean;
	/** How long it is waited for until it comes as it is. */
	readonly patience: number;
	readonly onReady: () => void;
}

/** Calls `onReady` in the first picture in which all is there, or after a while. */
function useOnce(wanted: boolean, asks: Asks): void {
	const latest = useRef(asks);
	useLayoutEffect(() => {
		latest.current = asks;
	});
	useEffect(() => {
		if (!wanted) {
			return;
		}
		let until = performance.now() + latest.current.patience;
		let isNear = false;
		let frame = 0;
		const look = () => {
			const now = latest.current;
			if (!isNear && now.isReady()) {
				isNear = true;
				until = performance.now() + REST;
			}
			if (!now.isHeld() && ((isNear && now.isWhole()) || performance.now() > until)) {
				now.onReady();
			} else {
				frame = requestAnimationFrame(look);
			}
		};
		frame = requestAnimationFrame(look);
		return () => cancelAnimationFrame(frame);
	}, [wanted]);
}

/** Agent `id`'s conversation; `children`: what stands there while nothing is known of it. */
export function Either({
	id,
	isSeen,
	children,
}: {
	readonly id: SessionId;
	readonly isSeen: boolean;
	readonly children: ReactNode;
}) {
	const { awake, statuses } = useStill();
	const { runs } = useStatus(statuses, id);
	const isAsked = useAsked(awake, id);
	/** Its end can't be had: then it is alive, whatever that takes. */
	const [isLost, setLost] = useState(false);
	const onLost = useCallback(() => setLost(true), []);
	/** Whether all there is of the still text is drawn, and not what fills the card alone. */
	const [isAll, setAll] = useState(false);
	const onAll = useCallback(() => setAll(true), []);
	const [ran, setRan] = useState(runs);
	// Its process says what it does now, or what it came to: that is there again.
	if (ran !== runs) {
		setRan(runs);
		setLost(false);
	}
	const wanted: Way = isAsked || isLost ? "alive" : "still";
	const [front, setFront] = useState<Way>(wanted);
	const alive = useRef<HTMLDivElement>(null);
	const end = useRef<HTMLDivElement>(null);
	/** Whether a word is being put together from several keys: it would break off. */
	const composes = useRef(false);
	const bodies = { alive, still: end } satisfies Record<Way, RefObject<HTMLDivElement | null>>;
	const [now, next] = front === "alive" ? [alive, end] : [end, alive];
	const isComing = front !== wanted;
	// Nobody sees the change then.
	if (isComing && !isSeen) {
		setFront(wanted);
		setAll(false);
	}
	useOnce(isComing && isSeen, {
		isReady: () => isReady(next.current, now.current),
		isWhole: () =>
			asksAs(next.current, now.current) &&
			(front === "alive" || !(end.current && alive.current) || hasAll(end.current, alive.current)),
		// One that is alive stays until its end is there.
		patience: front === "alive" ? Number.POSITIVE_INFINITY : PATIENCE,
		// A menu of the field would close, words one selects would be gone, and a button one presses would do nothing. On a
		// phone the keys would go down in the middle of a word: there the change comes as they do, once it is sent.
		isHeld: () =>
			composes.current ||
			has(now.current, OPEN_MENU) ||
			hasSelected(now.current) ||
			isPressed(now.current) ||
			writesOnScreen(now.current) ||
			answersPi(now.current),
		onReady: () => {
			if (front === "alive" && upIn(now.current) > NEAR) {
				// One who reads further up reads on there: there has to be something so far up.
				flushSync(onAll);
			}
			standAs(now.current, next.current);
			// It is the one in front from here on: only that may have the caret (`grid/focus.ts`).
			next.current?.removeAttribute("data-behind");
			carryCaret(now.current, next.current);
			// What has the keys in the one that goes takes them along: they are the grid's then, but for a line that is in both.
			if (now.current?.contains(document.activeElement) === true) {
				const keeps =
					twinOf(document.activeElement, now.current, next.current) ??
					now.current.closest<HTMLElement>("[data-kurowire-stage]");
				keeps?.focus({ preventScroll: true });
			}
			setFront(wanted);
			if (wanted === "alive") {
				setAll(false);
			}
		},
	});
	useLayoutEffect(() => {
		if (front === "alive") {
			awake.came(id, alive.current ?? undefined);
		}
		return () => awake.came(id, undefined);
	}, [awake, front, id]);
	/**
	 * Whoever does something in one that is alive is with it last: of too many the one left longest ago goes back. A press or a
	 * key: the focus alone says nothing, each field takes it as it is drawn.
	 */
	const onGo = () => {
		if (front === "alive") {
			void awake.ask(id);
		}
	};
	const body = (way: Way, content: ReactNode) =>
		front === way || wanted === way ? (
			<div
				aria-hidden={front === way ? undefined : true}
				className={styles.way}
				data-behind={front === way ? undefined : ""}
				data-way={way}
				ref={bodies[way]}
			>
				{content}
			</div>
		) : null;
	return (
		<WithOpened>
			{/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: it only hears that somebody is there. */}
			{/* biome-ignore lint/a11y/noStaticElementInteractions: as above. */}
			<div
				className={styles.either}
				onCompositionEnd={() => {
					composes.current = false;
				}}
				onCompositionStart={() => {
					composes.current = true;
				}}
				onKeyDown={onGo}
				onPointerDown={onGo}
			>
				{body(
					"still",
					<StillConversation id={id} isAll={isAll} onAll={onAll} onLost={onLost}>
						{children}
					</StillConversation>,
				)}
				{body("alive", <Conversation id={id} />)}
			</div>
		</WithOpened>
	);
}
