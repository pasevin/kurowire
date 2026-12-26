// Kuro on the page: the face an agent has on its card and in its cell, and the one that waits on an empty grid. What moves
// is an element of its own that the browser's compositor moves, so many at work cost no more than one.

import { type CSSProperties, memo, useEffect, useRef, useState } from "react";
import styles from "./kuro.module.css";
import { type Mood, SMALL_BODY, SMALL_EYES, SMALL_PUPILS, SMALL_VIEW } from "./kuro.ts";
import { sure } from "./sure.ts";

/** Within how long at most each blinks for the first time. */
const BLINK = 6000;

/**
 * Its face, as large as the letters beside it ask for. What it says is said in words too, so it is not read out.
 * `looks`: it has pupils, and they are where `--x` and `--y` say, each -1 to 1.
 */
export const Kuro = memo(function KuroView({ mood, looks = false }: { readonly mood: Mood; readonly looks?: boolean }) {
	// Each blinks in its own time.
	const [since] = useState(() => `${-Math.round(Math.random() * BLINK)}ms`);
	return (
		<span className={styles.kuro} data-kurowire-mood={mood} style={{ "--since": since } as CSSProperties}>
			<svg aria-hidden="true" viewBox={SMALL_VIEW}>
				<path d={SMALL_BODY} />
			</svg>
			{/* Another one for each mood: it opens its eyes on it. */}
			<svg aria-hidden="true" key={mood} viewBox={SMALL_VIEW}>
				<path d={SMALL_EYES[mood]} />
				{looks ? <path className={styles.pupils} d={SMALL_PUPILS} /> : null}
			</svg>
		</span>
	);
});

/** How long nobody moves before it falls asleep. */
const TIRED = 25_000;
/** How far down its face its eyes are, 0 to 1. */
const EYES = 0.3;
/** How far away the pointer is, in pixels, before it looks all the way to that side. */
const FAR = 150;

/**
 * The one on an empty grid. It looks at the pointer, and at what one writes: `reads` is how far along its line that is,
 * 0 to 1. Left alone, it falls asleep.
 */
export function KuroWaiting({
	mood,
	reads,
}: {
	readonly mood?: Mood | undefined;
	readonly reads?: number | undefined;
}) {
	const here = useRef<HTMLSpanElement>(null);
	const [asleep, setAsleep] = useState(false);
	useEffect(() => {
		let tired: ReturnType<typeof setTimeout> | undefined;
		const stir = () => {
			clearTimeout(tired);
			setAsleep(false);
			tired = setTimeout(() => setAsleep(true), TIRED);
		};
		const look = ({ clientX, clientY }: PointerEvent) => {
			stir();
			const box = here.current?.getBoundingClientRect();
			if (box === undefined) {
				return;
			}
			const [x, y] = [clientX - box.x - box.width / 2, clientY - box.y - box.height * EYES];
			// The further away, the further to the side it looks, up to the edge of its eyes.
			const far = Math.max(FAR, Math.hypot(x, y));
			sure(here.current).style.setProperty("--x", String(x / far));
			sure(here.current).style.setProperty("--y", String(y / far));
		};
		stir();
		addEventListener("pointermove", look, { passive: true });
		addEventListener("keydown", stir);
		return () => {
			clearTimeout(tired);
			removeEventListener("pointermove", look);
			removeEventListener("keydown", stir);
		};
	}, []);
	const now = mood ?? (asleep ? "asleep" : "awake");
	return (
		<span className={styles.waiting} data-kurowire-kuro="" ref={here}>
			<span style={reads === undefined ? undefined : ({ "--x": reads * 2 - 1, "--y": 1 } as CSSProperties)}>
				<Kuro looks={now === "awake"} mood={now} />
			</span>
		</span>
	);
}
