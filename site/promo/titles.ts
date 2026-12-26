// The words over the pictures: a small line, and a large one that lands on a beat. They come up from below, word by word,
// always at the same place, and are gone before the best of a scene.

import { sure } from "../../sure.ts";
import { BEATS, type When } from "./beats.ts";
import { out, part } from "./easing.ts";
import { appears, find, findAll } from "./page.ts";
import { LEAD, type Printed } from "./snap.ts";

interface Title {
	readonly when: When;
	readonly small?: string;
	readonly large: string;
	/** On paper: as that gives way, it is printed on it (snap.ts). */
	readonly paper?: true;
	/** In the colour of what it speaks of. */
	readonly colour?: string;
	/** The picture behind it is dark already. */
	readonly dark?: true;
	/** How long after each other the words of the large line come. */
	readonly apart?: number;
}
const WHEN = BEATS.titles;
const TITLES: readonly Title[] = [
	{ when: WHEN.threads, small: "You’re lost", large: "in threads...", paper: true },
	{ when: WHEN.grid, small: "Welcome to", large: "the grid." },
	{ when: WHEN.operator, small: "I’m your", large: "Operator.", colour: "#ff7fdc" },
	{ when: WHEN.crew, small: "Let me spawn", large: "the crew." },
	{ when: WHEN.worktrees, small: "Avoid collisions,", large: "work in parallel." },
	{ when: WHEN.bug, small: "Target", large: "hard tasks." },
	{ when: WHEN.memory, small: "Accumulate", large: "knowledge." },
	// A word on each half of a beat.
	{ when: WHEN.nights, large: "Day by day.", apart: 0.25 },
	{ when: WHEN.restart, small: "Pick up", large: "where you left off." },
	{ when: WHEN.app, small: "See your project", large: "at any resolution.", dark: true },
	{ when: WHEN.day, large: "Day 184." },
];

/** A title in the page, and the words of its two lines. */
type Put = Title & {
	readonly el: HTMLElement;
	readonly words: { readonly small: readonly HTMLElement[]; readonly large: readonly HTMLElement[] };
};
function put(into: HTMLElement, title: Title): Put {
	const { small, large, paper, colour } = title;
	const line = (words: string) =>
		words
			.split(" ")
			.map((word) => `<span><i>${word}</i></span>`)
			.join(" ");
	const el = document.createElement("h2");
	el.className = `title${paper ? " paper" : ""}`;
	el.innerHTML = `${small === undefined ? "" : `<b>${line(small)}</b>`}<strong>${line(large)}</strong>`;
	if (colour !== undefined) {
		find("strong", el).style.color = colour;
	}
	into.append(el);
	return { ...title, el, words: { small: findAll("b i", el), large: findAll("strong i", el) } };
}
/** The words of a title that is printed on the paper, where they stand before they slide. */
function printedOf({ words }: Put): readonly Printed[] {
	const pen = sure(document.createElement("canvas").getContext("2d"));
	return [...words.small, ...words.large].map((word) => {
		const { fontSize, fontFamily, lineHeight, letterSpacing } = getComputedStyle(word);
		pen.font = `400 ${fontSize} ${fontFamily}`;
		const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText("x");
		const { left, top } = word.getBoundingClientRect();
		// The browser counts with a font's height in whole pixels.
		const [high, deep] = [Math.round(up), Math.round(down)];
		const y = top + (Number.parseFloat(lineHeight) - high - deep) / 2 + high;
		return { words: word.textContent, x: left, y, font: pen.font, spaced: letterSpacing };
	});
}

/** How far a title has slid to the right at `t`: it is never quite still. */
const slidBy = ([first, , gone]: When, t: number) => part(t, first, gone) * 14;
/** A line comes up from `at` on, its words `apart`; and goes the way it came, where it is to be gone at a moment. */
function move(words: readonly HTMLElement[], t: number, at: number, apart: number, gone: number | undefined): void {
	for (const [n, { style }] of words.entries()) {
		const comes = out(part(t, at + n * apart, at + n * apart + 0.52));
		const goes = gone === undefined ? 0 : part(t, gone - 0.3 + n * 0.02, gone - 0.06 + n * 0.02) ** 2.2;
		style.transform = `translateY(${((1 - comes) * 122 - goes * 122).toFixed(3)}%)`;
	}
}
/** Draws it, if it is there just then; answers how dark it has to be behind it. */
function draw({ when, el, words, paper, dark, apart = 0.06 }: Put, t: number): number {
	const [first, second, gone] = when;
	const on = t >= first - 0.05 && t < gone - (paper ? LEAD : 0);
	appears(el, on);
	if (!on) {
		return 0;
	}
	const goes = paper ? undefined : gone;
	move(words.small, t, first, 0.045, goes);
	// The large line is there on its beat: it leaves a little before.
	move(words.large, t, second - 0.1, apart, goes);
	el.style.transform = `translate3d(${slidBy(when, t).toFixed(3)}px, 0, 0)`;
	return dark || paper ? 0 : part(t, first - 0.2, second) * (1 - part(t, gone - 0.35, gone + 0.1));
}

export interface Titles {
	/** Draws them; answers how dark it has to be behind them. */
	readonly draw: (t: number) => number;
	/** The words that are printed on the paper, and how far they have slid at `t`. */
	readonly printed: readonly Printed[];
	readonly slidAt: (t: number) => number;
}
export function titles(): Titles {
	const into = find("#titles");
	const all = TITLES.map((title) => put(into, title));
	return {
		draw: (t) => Math.max(...all.map((title) => draw(title, t))),
		printed: all.filter((title) => title.paper).flatMap(printedOf),
		slidAt: (t) => slidBy(WHEN.threads, t),
	};
}
