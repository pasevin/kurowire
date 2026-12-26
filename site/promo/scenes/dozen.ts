// Twelve worktrees at once, on both sides of `main`.

import { sure } from "../../../sure.ts";
import { BEATS } from "../beats.ts";
import { type Mini, mini } from "../cards/agent.ts";
import { AMBER, CYAN, GREEN, VIOLET } from "../colours.ts";
import { each, lands } from "../stage/items.ts";
import { type Branch, branch, bringHome } from "./branch.ts";

const PEOPLE = ["Kaito", "Suki", "Juno", "Mika", "Orin", "Wren", "Haru", "Quill", "Rook", "Vera", "Dex", "Iris"];
const HUES = [GREEN, VIOLET, AMBER, CYAN, "#2ae8dc", "#ff8a5c"];

/** One of them; `gold`: when the light at the end reaches who worked on it. */
export type OfDozen = Branch & { readonly who: string; readonly gold: number };
// The outer ones leave first and come home last, so none crosses another.
export const DOZEN: readonly OfDozen[] = PEOPLE.map((who, order) => {
	const [n, below] = [Math.floor(order / 2), order % 2];
	const [at, home, gold] = [sure(BEATS.stamps[order]), sure(BEATS.lateMerges[11 - order]), sure(BEATS.gold[order])];
	const [begins, ends] = [at + 0.5, home - 0.6];
	const plan = branch({
		from: 16_900 + order * 190,
		to: 22_500 - order * 170,
		y: (below === 1 ? 1 : -1) * (1240 - n * 196),
		bend: 160,
		hue: sure(HUES[(n + below * 3) % HUES.length]),
		at,
		home,
		far: 0.88,
		last: 0.5,
		commits: Array.from({ length: 13 }, (_, k) => begins + ((ends - begins) * k) / 12),
	});
	return { ...plan, who, gold };
});

/** Answers their cards, in the same order. */
export function putDozen(): readonly Mini[] {
	return DOZEN.map((tree) => {
		const { who, from, y, at, home, gold } = tree;
		const card = mini(who, from + 640, y - 74);
		each((t) => {
			// The light at the end reaches whoever worked on it, and makes it glad once more.
			const glad = t >= gold ? gold : home;
			card.set(t, t > home ? "done" : "run", lands(t, at + 0.12), t > home ? t - glad : undefined);
		});
		bringHome(tree, 2.4, 720);
		return card;
	});
}
