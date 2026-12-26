// Kuro: the character 黒 (black), with its eyes open. It is the face of every agent, and how it looks says how the agent
// does. What it is made of is here: the cards draw it small (kuro.tsx), the website, the film and the README larger.

import type { Doing } from "./kurowire.ts";

/** How it looks. Asleep it is the character as one writes it: its eyes are strokes that are there anyway. */
export type Mood = "awake" | "works" | "waits" | "calls" | "glad" | "asleep" | "hurt";

/** How an agent's face looks while it does this; `answered`: whether it ever did. Its work done and seen, it sleeps. */
export function moodOf(tone: Doing["tone"], answered: boolean): Mood {
	switch (tone) {
		case "working":
			return "works";
		case "waiting":
			return "waits";
		case "needs":
			return "calls";
		case "failed":
			return "hurt";
		case "answered":
			return "glad";
		case "stopped":
			return "asleep";
		case "idle":
			return answered ? "asleep" : "awake";
	}
}

/** A rectangle as a path. */
const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`;

// ---- Small, as it stands on a card: fewer strokes, each a whole point thick at the size of a card's letters

export const SMALL_VIEW = "0 0 34 29";
const HEAD = box(3, 1, 28, 14);
const BELOW =
	box(13, 15, 8, 2) +
	box(1, 17, 32, 4.5) +
	"M4 23Q6.500 23.200 9.200 23.100Q9 26 8.200 28.700Q4.500 28.500 0.500 28Q3 25.700 4 23Z" +
	"M10.800 23.100H16.100L17 28.500Q13.600 28.300 10.200 28.800Q10.900 26 10.800 23.100Z" +
	"M17.700 23.100L22.300 22.900L25 28.600Q21.700 28.300 18.700 28.700Z" +
	"M23.900 22.900L29.200 22.500L33.600 27.800Q30 28.200 26.600 29Z";
/** All of it but the eyes. */
export const SMALL_BODY = HEAD + BELOW;
/** Both eyes, around the middle of each. */
const both = (eye: (x: number) => string) => eye(10) + eye(24);
export const SMALL_EYES: Readonly<Record<Mood, string>> = {
	awake: both((x) => box(x - 3, 5, 6, 6)),
	works: both((x) => box(x - 3, 8, 6, 3.4)),
	waits: both((x) => box(x - 1.4, 6.4, 6, 4.4)),
	calls: both((x) => box(x - 4, 4, 8, 8)),
	glad: both((x) => `M${x - 4} 9.900L${x} 4.900L${x + 4} 9.900L${x + 2.2} 11.300L${x} 8.500L${x - 2.2} 11.300Z`),
	asleep: both((x) => box(x - 3, 7.1, 6, 1.8)),
	hurt: both(
		(x) =>
			`M${x - 3.7} 5.700L${x - 2.3} 4.300L${x} 6.600L${x + 2.3} 4.300L${x + 3.7} 5.700L${x + 1.4} 8L${x + 3.7} 10.300L${x + 2.3} 11.700L${x} 9.400L${x - 2.3} 11.700L${x - 3.7} 10.300L${x - 1.4} 8Z`,
	),
};
/** The pupil of each eye, where there is room for one: it looks at something. */
export const SMALL_PUPILS = both((x) => box(x - 1.4, 6.6, 2.8, 2.8));
/** In one colour, as an icon: its eyes are holes. */
export const GLYPH = HEAD + SMALL_EYES.awake + BELOW;
