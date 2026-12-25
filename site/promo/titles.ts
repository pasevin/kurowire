// The words over the pictures: a small line, and a large one that lands on a beat. They come up from below, line by line,
// always at the same place, and are gone before the best of a scene.
import SHEET from "./beats.json" with { type: "json" };
import { out, part } from "./easing.ts";
import { $ } from "./stage.ts";

/** When the small line comes, when the large one, and when they go. */
type When = readonly [number, number, number];
type Title = {
	readonly when: When;
	readonly small?: string;
	readonly large: string;
	/** On paper, and it goes with the paper. */
	readonly paper?: true;
	/** In the colour of what it speaks of. */
	readonly colour?: string;
	/** The picture behind it is dark already. */
	readonly dark?: true;
};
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
	{ when: WHEN.restart, small: "Get back", large: "on your feet." },
	{ when: WHEN.app, small: "At any", large: "resolution.", dark: true },
	{ when: WHEN.day, large: "Day 184." },
];
const words = (line: string) =>
	line
		.split(" ")
		.map((word) => `<span><i>${word}</i></span>`)
		.join(" ");
/** How long a word takes to come up, and how far apart they are. */
const [COMES, APART] = [0.52, 0.06];

/** Draws them; answers how dark it has to be behind them. `paper`: moves what lies on it. */
export function titles(into: HTMLElement): { draw: (t: number, paper: (el: HTMLElement) => void) => number } {
	const all = TITLES.map((title) => {
		const el = document.createElement("h2");
		el.className = `title${title.paper ? " paper" : ""}`;
		el.innerHTML = `${title.small === undefined ? "" : `<b>${words(title.small)}</b>`}<strong>${words(title.large)}</strong>`;
		if (title.colour !== undefined) $("strong", el).style.color = title.colour;
		into.append(el);
		const small = [...el.querySelectorAll<HTMLElement>("b i")];
		const large = [...el.querySelectorAll<HTMLElement>("strong i")];
		return { ...title, el, small, large };
	});
	return {
		draw(t, paper) {
			let dark = 0;
			for (const {
				when: [first, second, gone],
				el,
				small,
				large,
				paper: onPaper,
				dark: already,
			} of all) {
				// What lies on the paper goes with it.
				const on = t >= first - 0.05 && t < gone + (onPaper ? 1.2 : 0);
				el.style.display = on ? "block" : "none";
				if (!on) continue;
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
				// Never quite still.
				el.style.transform = `translate3d(${(part(t, first, gone) * 14).toFixed(3)}px, 0, 0)`;
				if (onPaper) {
					paper(el);
					continue;
				}
				if (!already) dark = Math.max(dark, part(t, first - 0.2, second) * (1 - part(t, gone - 0.35, gone + 0.1)));
			}
			return dark;
		},
	};
}
