// What the fingers can do, shown the first time it is of use: a finger of light does it, and the map or the page goes along.
// Each hint comes once and never again, when nobody has touched anything for a moment, and stands in nobody's way: any touch goes
// through it, and ends it. Who does by themselves what it would show never sees it.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Scene } from "../grid/scene.ts";
import { sure } from "../sure.ts";
import { holdAt, holdsOf, Light, movesOf, play, putBack, swipesOf } from "./hinting.ts";
import styles from "./hints.module.css";
import { known, useKnown } from "./known.ts";
import { isStill } from "./motion.ts";
import { useOverFoot } from "./over-foot.ts";
import { unpeek } from "./pager.tsx";
import type { Hint } from "./seen-hints.ts";
import { elementOf } from "./world.ts";

/** How long nobody touches anything before one comes: on the map, and inside, where one begins to read. */
const CALM: Readonly<Record<Hint, number>> = { move: 900, swipe: 1600, hold: 900 };
/** How often it is shown, and how long it stands where nothing moves by itself. */
const ROUNDS = 2;
const STANDS = 5000;

/** What it says, and what only who has the page read out is told: the other way there is. */
const WORDS: Readonly<Record<Hint, (next: string) => readonly [string, string]>> = {
	move: () => ["One finger moves, two zoom", " the map. Each card is a button, too, and opens."],
	swipe: (next) => [`Swipe: ${next} is next`, ". Or press the name at the top, for all of them."],
	hold: () => ["Hold a card to lift it", ", or for what one can do with it."],
};

type Seen = Pick<Scene, "boxes" | "camera" | "stage">;
/** What of the map is clear of what floats over it, in pixels: a card is held only where all of it is seen. */
const CLEAR = { sides: 4, top: 50, bottom: 70 };

/** The card that is held for it: the one next to the middle that is all in sight. */
function cardToHold({ boxes, camera, stage }: Seen): readonly [HTMLElement, DOMRectReadOnly] | undefined {
	const { x, y, zoom } = camera.value;
	const { width, height } = camera.size;
	const all = boxes.all().map(({ id, ...box }) => {
		const rect = new DOMRectReadOnly((box.x - x) * zoom, (box.y - y) * zoom, box.w * zoom, box.h * zoom);
		return { id, rect, away: Math.hypot(rect.x + rect.width / 2 - width / 2, rect.y + rect.height / 2 - height / 2) };
	});
	const [one] = all
		.filter(
			({ rect: { left, right, top, bottom } }) =>
				left >= CLEAR.sides && right <= width - CLEAR.sides && top >= CLEAR.top && bottom <= height - CLEAR.bottom,
		)
		.toSorted((a, b) => a.away - b.away);
	const card = elementOf(stage, one?.id);
	return one === undefined || card === undefined ? undefined : [card, one.rect];
}

/** Which hint is of use now, once nobody has touched anything for a while. */
function useDue({
	at,
	next,
	isCalm,
	isEmpty,
}: {
	readonly at: string | undefined;
	readonly next: string | undefined;
	readonly isCalm: boolean;
	readonly isEmpty: boolean;
}) {
	const [hint, setHint] = useState<Hint>();
	/** Whether one has been inside a card: only then one knows the map well enough to put it in order. */
	const wasInside = useRef(false);
	/** Where one was as the last one came: there is none after it before one was elsewhere. */
	const shown = useRef<{ readonly at: string | undefined }>(undefined);
	const isInside = at !== undefined;
	const hasNext = next !== undefined;
	useEffect(() => {
		wasInside.current ||= isInside;
		if (shown.current?.at !== at) {
			shown.current = undefined;
		}
		const onMap = (): Hint | undefined => {
			if (!known().has("move")) {
				return "move";
			}
			return wasInside.current && !known().has("hold") ? "hold" : undefined;
		};
		const inside = (): Hint | undefined => (hasNext && !known().has("swipe") ? "swipe" : undefined);
		const due = isInside ? inside : onMap;
		let wait: ReturnType<typeof setTimeout> | undefined;
		const begin = () => {
			clearTimeout(wait);
			const first = due();
			if (first !== undefined && isCalm && !isEmpty && shown.current === undefined) {
				wait = setTimeout(() => {
					// Meanwhile one may have done it by oneself.
					const now = due();
					if (now !== undefined) {
						shown.current = { at };
						known().learn([now]);
						setHint(now);
					}
				}, CALM[first]);
			}
		};
		/** Any touch ends it, and is the map's or the page's at once. */
		const onTouch = () => {
			setHint(undefined);
			begin();
		};
		const heard = new AbortController();
		const { signal } = heard;
		addEventListener("pointerdown", onTouch, { capture: true, signal });
		addEventListener("wheel", onTouch, { capture: true, passive: true, signal });
		begin();
		return () => {
			heard.abort();
			clearTimeout(wait);
			setHint(undefined);
		};
	}, [at, isInside, hasNext, isCalm, isEmpty]);
	return [hint, setHint] as const;
}

/** Shows `hint` with the fingers `one` and `two`, and says `end` once it is over; answers what ends it before. */
function show(hint: Hint, seen: Seen, [one, two]: readonly [Light, Light], end: () => void): (() => void) | undefined {
	// The hint before may have been broken off with both of them down.
	one.leaves(1);
	two.leaves(1);
	const { width, height } = seen.camera.size;
	const [card, rect] = (hint === "hold" ? cardToHold(seen) : undefined) ?? [];
	if (isStill()) {
		one.at(rect === undefined ? { x: width / 2, y: height / 2 } : holdAt(rect));
		const wait = setTimeout(end, STANDS);
		return () => clearTimeout(wait);
	}
	switch (hint) {
		case "move":
			return play(movesOf(seen, one, two), ROUNDS, end);
		case "swipe": {
			const stop = play(swipesOf(seen.camera.size, one), ROUNDS, end);
			return () => {
				stop();
				unpeek();
			};
		}
		case "hold": {
			if (card === undefined || rect === undefined) {
				return undefined;
			}
			const stop = play(holdsOf(card, rect, one), ROUNDS, end);
			return () => {
				stop();
				putBack(card);
			};
		}
	}
}

export function Hints({
	scene,
	at,
	foot,
	next,
	...when
}: {
	readonly scene: Seen;
	/** What stands at the foot (`over-foot.ts`). */
	readonly foot: string;
	/** The card one is inside of, and who is next there. */
	readonly at: string | undefined;
	readonly next: string | undefined;
	/** Nothing is open over it, nobody writes and nobody picks. */
	readonly isCalm: boolean;
	readonly isEmpty: boolean;
}) {
	const isAsked = useKnown();
	const [hint, setHint] = useDue({ ...when, isCalm: when.isCalm && isAsked, at, next });
	const fingers = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		const [one, two] = [...(fingers.current?.children ?? [])] as HTMLElement[];
		return hint === undefined
			? undefined
			: show(hint, scene, [new Light(sure(one)), new Light(sure(two))], () => setHint(undefined));
	}, [hint, scene, setHint]);
	const [words, more] = hint === undefined ? ["", ""] : WORDS[hint](next ?? "");
	const isHidden = hint === undefined;
	const all = useRef<HTMLDivElement>(null);
	useOverFoot(all, !isHidden, foot);
	return (
		<div className={styles.hints} data-kurowire-hint={hint} ref={all}>
			<div aria-hidden="true" ref={fingers}>
				{["one", "two"].map((each) => (
					<i className={styles.finger} hidden={isHidden} key={each}>
						<b />
					</i>
				))}
			</div>
			<output>
				{isHidden ? null : (
					<span className={styles.words}>
						{words}
						<span className={styles.unseen}>{more}</span>
					</span>
				)}
			</output>
		</div>
	);
}
