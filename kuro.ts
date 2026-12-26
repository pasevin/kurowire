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

// ---- Small, as it stands on a card: fewer strokes, each a whole point thick at the size of a card's letters

export const SMALL_VIEW = "0 0 34 29";
/** Its head, around its eyes, and what is below: its neck, its body and four feet. */
const HEAD = "M3 1h28v14h-28Z";
const BELOW =
	"M13 15h8v2h-8Z" +
	"M1 17h32v4.5h-32Z" +
	"M4 23Q6.500 23.200 9.200 23.100Q9 26 8.200 28.700Q4.500 28.500 0.500 28Q3 25.700 4 23Z" +
	"M10.800 23.100H16.100L17 28.500Q13.600 28.300 10.200 28.800Q10.900 26 10.800 23.100Z" +
	"M17.700 23.100L22.300 22.900L25 28.600Q21.700 28.300 18.700 28.700Z" +
	"M23.900 22.900L29.200 22.500L33.600 27.800Q30 28.200 26.600 29Z";
/** All of it but the eyes. */
export const SMALL_BODY = HEAD + BELOW;
/** The left eye and the right one, 14 beside it. */
export const SMALL_EYES: Readonly<Record<Mood, string>> = {
	awake: "M7 5h6v6h-6ZM21 5h6v6h-6Z",
	works: "M7 8h6v3.4h-6ZM21 8h6v3.4h-6Z",
	waits: "M8.6 6.4h6v4.4h-6ZM22.6 6.4h6v4.4h-6Z",
	calls: "M6 4h8v8h-8ZM20 4h8v8h-8Z",
	glad:
		"M6 9.9L10 4.9L14 9.9L12.2 11.3L10 8.5L7.8 11.3Z" + //
		"M20 9.9L24 4.9L28 9.9L26.2 11.3L24 8.5L21.8 11.3Z",
	asleep: "M7 7.1h6v1.8h-6ZM21 7.1h6v1.8h-6Z",
	hurt:
		"M6.3 5.7L7.7 4.3L10 6.6L12.3 4.3L13.7 5.7L11.4 8L13.7 10.3L12.3 11.7L10 9.4L7.7 11.7L6.3 10.3L8.6 8Z" +
		"M20.3 5.7L21.7 4.3L24 6.6L26.3 4.3L27.7 5.7L25.4 8L27.7 10.3L26.3 11.7L24 9.4L21.7 11.7L20.3 10.3L22.6 8Z",
};
/** The pupil of each eye, where there is room for one: it looks at something. */
export const SMALL_PUPILS = "M8.6 6.6h2.8v2.8h-2.8ZM22.6 6.6h2.8v2.8h-2.8Z";
/** In one colour, as an icon: its eyes are holes. */
export const GLYPH = HEAD + SMALL_EYES.awake + BELOW;
