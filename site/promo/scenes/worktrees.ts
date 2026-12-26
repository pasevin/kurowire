// Three of the crew, each in a worktree of its own: they go along with their branches, and come home one after the other.

import { BEATS } from "../beats.ts";
import { mini } from "../cards/agent.ts";
import { AMBER, GREEN, VIOLET } from "../colours.ts";
import { clamp } from "../easing.ts";
import { each, lands } from "../stage/items.ts";
import { pointOn } from "../stage/line.ts";
import { type Branch, branch, bringHome } from "./branch.ts";

// The one nearest to `main` comes home first: none crosses another.
const PLANS = [
	{ who: "Kaito", y: -850, hue: GREEN, from: 2950, to: 6620, at: BEATS.branches[0], home: BEATS.merges[2] },
	{ who: "Suki", y: -575, hue: VIOLET, from: 3250, to: 6160, at: BEATS.branches[1], home: BEATS.merges[1] },
	{ who: "Juno", y: -300, hue: AMBER, from: 3550, to: 5700, at: BEATS.branches[2], home: BEATS.merges[0] },
];
export const WORKTREES: readonly (Branch & { readonly who: string })[] = PLANS.map(({ who, ...plan }, n) => {
	const commits = BEATS.commits.filter(([, lane]) => lane === n).map(([when]) => when);
	return { who, ...branch({ ...plan, bend: 200, far: 0.9, last: 0.35, commits }) };
});

export function putWorktrees(): void {
	for (const tree of WORKTREES) {
		const { who, of, from, to, y, at, home, last, head } = tree;
		const card = mini(who, 0, y - 196);
		// Whoever works on it goes along with it, until the last of it is done.
		each((t) => {
			const on = pointOn(of, head(Math.min(t, home - last)));
			const pose = lands(t, at + 0.4);
			card.set(
				t,
				t > home ? "done" : "run",
				{ ...pose, x: clamp(on.x - 420, from + 260, to - 620), s: 1.1 * pose.s },
				t > home ? t - home : undefined,
			);
		});
		bringHome(tree, 1.9, 760);
	}
}
