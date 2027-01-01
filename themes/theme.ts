// What a theme is made of. A theme says its colours, corners, ground and light, and
// nothing about any part of Kurowire: the parts read what stands here as variables, and look as Pi does where there are
// none. Adding a theme is adding a file beside this one and naming it in `list.ts`.

import type { Tint } from "../shapes.ts";

/** A colour, as `#rrggbb`: so that the tests can tell whether letters are readable on it. */
export type Colour = `#${string}`;
/** As it is, pointed at, and pressed. */
export type States = readonly [rest: Colour, hover: Colour, pressed: Colour];

/** What a colour that means something needs: work, a failure, an answer, a question. */
export interface Tone {
	/** Letters and lines, on any ground. */
	readonly letters: Colour;
	/** A full button, with `letters.onFill` on it. */
	readonly fill: States;
	/** A quiet one, with its own letters. */
	readonly soft: States;
	readonly onSoft: Colour;
}

export interface Theme {
	readonly id: string;
	readonly name: string;
	/** What it is like, in one line. */
	readonly hint: string;
	readonly scheme: "dark" | "light";
	/** The same theme by day, where this is it by night: it is light or dark as Pi is then, unless a person holds it at one. */
	readonly day?: Theme;
	readonly grounds: {
		/** The grid, and what is read. */
		readonly ground: Colour;
		/** Cards. */
		readonly paper: Colour;
		/** The panels at the grid's sides. */
		readonly side: Colour;
		/** What is not there yet. */
		readonly skeleton: Colour;
		/** Buttons and fields. */
		readonly soft: States;
		/** What stands out by being the other way round: a word on what just happened. */
		readonly inverse: States;
	};
	readonly letters: {
		readonly strong: Colour;
		readonly quiet: Colour;
		readonly onFill: Colour;
		readonly onSoft: Colour;
		readonly onInverse: Colour;
	};
	readonly lines: {
		/** Fields and switches. */
		readonly strong: Colour;
		/** What parts one thing from the next. */
		readonly quiet: Colour;
		/** The edges of cards and panels on the grid. */
		readonly card: Colour;
		/** An uplink with no work on it. */
		readonly wire: Colour;
		/** The bars that float over the grid. */
		readonly bar: Colour;
	};
	readonly accent: Tone;
	readonly bad: Tone;
	readonly good: Tone;
	readonly warn: Tone;
	readonly switch: { readonly track: Colour; readonly knob: Colour };
	/** The hues of sectors and cells: blue, red, green, violet, teal, amber. */
	readonly hues: readonly [Colour, Colour, Colour, Colour, Colour, Colour];
	/** What a person tints notes with, each in this theme's own way. So much of it is in a note's paper: `tint.note`. */
	readonly tints: Readonly<Record<Tint, Colour>>;
	readonly operator: Colour;
	readonly code: Readonly<
		Record<
			"text" | "comment" | "function" | "keyword" | "number" | "punctuation" | "string" | "type" | "variable",
			Colour
		>
	>;
	/**
	 * Kuro's face, and its eyes, which shine out of it: awake, asleep, at work, as it needs the person, as it failed, and with a new
	 * answer. Furthest away a card is filled with `calls` or `hurt`: these two are bright on the ground, too.
	 */
	readonly kuro: Readonly<Record<"face" | "awake" | "asleep" | "eyes" | "calls" | "hurt" | "glad", Colour>>;
	/** One agent opened large, and a session on its own page, are read for long: softer letters. */
	readonly large: {
		readonly ground: Colour;
		readonly paper: Colour;
		readonly strong: Colour;
		readonly quiet: Colour;
		readonly code: Colour;
	};
	/** How round things are. */
	readonly corners: {
		readonly cell: string;
		readonly card: string;
		/** Buttons, rows, tags: whatever is in something else. */
		readonly part: string;
		/** Fields and buttons of Pi's own making: small, medium, large. */
		readonly pi: readonly [string, string, string];
	};
	/** What the grid is drawn with, a square of it: `lines`, `dots`, or layers of its own. */
	readonly grid: string;
	/** Two corners of each card drawn over in how it does; `null`: none. The colour is that of one at rest. */
	readonly sights: Colour | null;
	readonly light: {
		/** How much of its colour a thing at work throws around it. */
		readonly glow: `${number}%`;
		/** How long one breath of it takes; `0s`: it keeps still. */
		readonly breath: string;
		/** The shadows, as `box-shadow` has them: of what lies on the grid nearly flat, of a card, and of what is over all of it. */
		readonly liftLow: string;
		readonly lift: string;
		readonly liftHigh: string;
	};
	readonly uplink: {
		/** Whether light lies around it. */
		readonly glows: boolean;
		/** How fast work goes over it, and in how many steps: about twenty a second look smooth and cost little. */
		readonly pace: `${string} steps(${number})`;
		/** How wide the moving line and a message are, in pixels. */
		readonly wide: readonly [work: number, message: number];
		/** Whether what goes over it is said on its colour, or on paper. */
		readonly fills: boolean;
	};
	/**
	 * How much of its hue a cell has in its edge and its paper, an operator's card of its colour, and a note of its tint; `far`: a note
	 * that is seen from so far that it is little more than its surface. Its name can be read on that still.
	 */
	readonly tint: {
		readonly edge: `${number}%`;
		readonly cell: `${number}%`;
		readonly operator: `${number}%`;
		readonly note: `${number}%`;
		readonly far: `${number}%`;
	};
	/** The letters of all, of headings, and of what is said on an uplink. */
	readonly words: {
		/** How close all of them stand. */
		readonly spacing: string;
		readonly heading: {
			readonly font: string;
			readonly colour: Colour;
			readonly spacing: string;
			readonly case: "none" | "uppercase";
		};
		readonly uplink: string;
	};
}

export const CODE = "var(--semantic-font-family-code)";
export const UI = "var(--semantic-font-family-ui)";

/** `colour`, so much of it. */
export const some = (colour: Colour, percent: number): string =>
	`color-mix(in srgb, ${colour} ${percent}%, transparent)`;

/** Lines, and a dot where two of them cross: a quarter of it in each corner of the square that is repeated. */
export function lines(line: string, crossing: string): string {
	const dot = `${crossing} 0.75px, transparent 1.5px`;
	const corners = ["0.5px", "calc(100% + 0.5px)"];
	return [
		...corners.flatMap((y) => corners.map((x) => `radial-gradient(circle at ${x} ${y}, ${dot})`)),
		`linear-gradient(to right, ${line} 1px, transparent 1px)`,
		`linear-gradient(to bottom, ${line} 1px, transparent 1px)`,
	].join(", ");
}
