// The words over the pictures: a small line, and a large one that lands on a beat. They come up from below, line by line,
// always at the same place, and are gone before the best of a scene.
import SHEET from "./beats.json" with { type: "json" };
import { out, part } from "./easing.ts";
import { LEAD, type Printed } from "./snap.ts";
import { $ } from "./stage.ts";

/** When the small line comes, when the large one, and when they go. */
type When = readonly [number, number, number];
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
}
const WHEN = SHEET.titles as unknown as Record<keyof typeof SHEET.titles, When>;
const TITLES: readonly Title[] = [
	{ when: WHEN.threads, small: "You’re lost", large: "in threads...", paper: true },
	{ when: WHEN.grid, small: "Welcome to", large: "the grid." },
	{ when: WHEN.operator, small: "I’m your", large: "Operator.", colour: "#ff7fdc" },
	{ when: WHEN.crew, small: "Let me spawn", large: "the crew." },
	{ when: WHEN.worktrees, small: "Avoid collisions,", large: "work in parallel." },
	{ when: WHEN.bug, small: "Target", large: "hard tasks." },
	{ when: WHEN.memory, small: "Accumulate", large: "knowledge." },
	{ when: WHEN.nights, large: "Day by day." },
	{ when: WHEN.restart, small: "Pick up", large: "where you left off." },
	{ when: WHEN.app, small: "See your project", large: "at any resolution.", dark: true },
	{ when: WHEN.day, large: "Day 184." },
];
const words = (line: string) =>
	line
		.split(" ")
		.map((word) => `<span><i>${word}</i></span>`)
		.join(" ");
/** How long a word takes to come up, and how far apart they are. */
const [COMES, APART] = [0.52, 0.06];

/** How far a title has slid to the right at `t`: it is never quite still. */
const slides = ([first, , gone]: When, t: number) => part(t, first, gone) * 14;

export interface Titles {
	/** Draws them; answers how dark it has to be behind them. */
	readonly draw: (t: number) => number;
	/** The words that are printed on the paper, where they stand before they slide, and how far they have at `t`. */
	readonly printed: () => readonly Printed[];
	readonly slid: (t: number) => number;
}
export function titles(into: HTMLElement): Titles {
	const all = TITLES.map((title) => {
		const el = document.createElement("h2");
		el.className = `title${title.paper ? " paper" : ""}`;
		el.innerHTML = `${title.small === undefined ? "" : `<b>${words(title.small)}</b>`}<strong>${words(title.large)}</strong>`;
		if (title.colour !== undefined) {
			$("strong", el).style.color = title.colour;
		}
		into.append(el);
		const small = [...el.querySelectorAll<HTMLElement>("b i")];
		const large = [...el.querySelectorAll<HTMLElement>("strong i")];
		return { ...title, el, small, large };
	});
	return {
		printed() {
			const { el, small, large } = all.find((title) => title.paper)!;
			const pen = document.createElement("canvas").getContext("2d")!;
			const was = el.style.cssText;
			el.style.cssText = "display: block";
			const words = [...small, ...large].map((word) => {
				const moved = word.style.transform;
				word.style.transform = "";
				const { fontSize, fontFamily, lineHeight, letterSpacing } = getComputedStyle(word);
				pen.font = `400 ${fontSize} ${fontFamily}`;
				const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText("x");
				const { left, top } = word.getBoundingClientRect();
				word.style.transform = moved;
				// The browser counts with a font's height in whole pixels.
				const [high, deep] = [Math.round(up), Math.round(down)];
				const y = top + (Number.parseFloat(lineHeight) - high - deep) / 2 + high;
				return { words: word.textContent, x: left, y, font: pen.font, spaced: letterSpacing };
			});
			el.style.cssText = was;
			return words;
		},
		slid: (t) => slides(WHEN.threads, t),
		draw(t) {
			let dark = 0;
			for (const { when, el, small, large, paper: onPaper, dark: already } of all) {
				const [first, second, gone] = when;
				const on = t >= first - 0.05 && t < gone - (onPaper ? LEAD : 0);
				el.style.display = on ? "block" : "none";
				if (!on) {
					continue;
				}
				const come = (list: readonly HTMLElement[], at: number, apart: number) => {
					for (const [n, word] of list.entries()) {
						// The large line is there on its beat: it leaves a little before.
						const k = out(part(t, at + n * apart, at + n * apart + COMES));
						const goes = onPaper ? 0 : part(t, gone - 0.3 + n * 0.02, gone - 0.06 + n * 0.02) ** 2.2;
						word.style.transform = `translateY(${((1 - k) * 122 - goes * 122).toFixed(3)}%)`;
					}
				};
				come(small, first, 0.045);
				// "Day by day.": a word on each half of a beat.
				come(large, second - 0.1, large.length === 3 && small.length === 0 ? 0.25 : APART);
				el.style.transform = `translate3d(${slides(when, t).toFixed(3)}px, 0, 0)`;
				if (!already && !onPaper) {
					dark = Math.max(dark, part(t, first - 0.2, second) * (1 - part(t, gone - 0.35, gone + 0.1)));
				}
			}
			return dark;
		},
	};
}
