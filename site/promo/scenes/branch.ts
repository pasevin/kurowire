// A worktree: its branch leaves `main`, gets its commits, and comes home.

import { GOLD } from "../colours.ts";
import { inOut, part, soft } from "../easing.ts";
import type { Point } from "../pen.ts";
import { flashes, lights } from "../stage/lights.ts";
import { type Line, line, pointOn } from "../stage/line.ts";
import { commit, dot, ring, stroke } from "../stage/marks.ts";

/** What a branch is made of. */
interface Plan {
	/** Where along `main` it leaves, where it comes home, and how far beside it runs. */
	readonly from: number;
	readonly to: number;
	readonly y: number;
	/** How far it goes before it turns. */
	readonly bend: number;
	readonly hue: string;
	/** When it leaves, and when it is home. */
	readonly at: number;
	readonly home: number;
	/** How far it is when they are done, 0 to 1, and how long the rest of the way takes. */
	readonly far: number;
	readonly last: number;
	/** When there is a commit on it. */
	readonly commits: readonly number[];
	/** When the light that goes home at the end has reached who worked on it. */
	readonly gold?: number;
}
export type Branch = Omit<Plan, "commits"> & {
	readonly of: Line;
	/** How far its head is at `t`: steady while they work, then quickly. */
	readonly head: (t: number) => number;
	readonly commits: readonly (Point & { readonly when: number })[];
};
export function branch(plan: Plan): Branch {
	const { from, to, y, bend, at, home, far, last } = plan;
	const of = line([
		[from, 0],
		[from + bend, 0],
		[from + bend, y],
		[to - bend, y],
		[to - bend, 0],
		[to, 0],
	]);
	const head = (t: number) => far * part(t, at, home - last) + (1 - far) * inOut(part(t, home - last, home));
	return { ...plan, of, head, commits: plan.commits.map((when) => ({ when, ...pointOn(of, head(when)) })) };
}

/** As it comes home a light of that `size` runs ahead of it, and there is a `flash` where it is merged. */
export function bringHome({ of, to, hue, home, far, last }: Branch, size: number, flash: number): void {
	lights.push({ of, a: home - last, b: home, colour: hue, size, ease: (k) => far + (1 - far) * inOut(k) });
	flashes.push({ x: to, y: 0, at: home, colour: hue, size: flash });
}
/** What is left of it on `main`. */
export function drawMerge({ to, home, hue }: Branch, t: number): void {
	ring(to, 0, t, home, hue, 420);
	commit(to, 0, t, home, hue, 17);
}
export function drawBranch({ of, hue, at, home, head, commits, gold }: Branch, t: number): void {
	if (t < at) {
		return;
	}
	if (gold !== undefined) {
		// Where the light went home, some of it stays.
		const lit = part(t, gold - 0.5, gold);
		stroke(of, GOLD, 40, 0.2 * lit, 1 - soft(lit), 1);
		stroke(of, GOLD, 13, 0.55 * lit, 1 - soft(lit), 1);
	}
	const to = head(t);
	stroke(of, hue, 18, 0.15, 0, to);
	stroke(of, hue, 5.4, 0.98, 0, to);
	for (const { x, y, when } of commits) {
		commit(x, y, t, when, hue);
	}
	if (t < home) {
		const { x, y } = pointOn(of, to);
		dot(x, y, 14, "#f4f8fb");
	}
}
