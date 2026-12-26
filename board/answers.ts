// What a task came to, read from what its taker said, and whom it still waits for.

import type { Task } from "../shapes.ts";

/** Which open tasks keep `session` from being done: those it gave whose taker isn't itself waiting on it. */
export function waitsOn(open: readonly Pick<Task, "id" | "from" | "to">[], session: string): typeof open {
	const reaches = (from: string, to: string): boolean => {
		const seen = new Set<string>();
		const next = [from];
		for (let at = next.pop(); at !== undefined; at = next.pop()) {
			if (at === to) {
				return true;
			}
			if (seen.has(at)) {
				continue;
			}
			seen.add(at);
			for (const task of open) {
				if (task.from === at) {
					next.push(task.to);
				}
			}
		}
		return false;
	};
	// Two agents waiting on each other would wait for good: such a one counts as done with its own part.
	return open.filter((task) => task.from === session && !reaches(task.to, session));
}

/** What a transcript says, as a task's end is read from it: inputs and final answers, oldest first. */
export type Said =
	| { readonly kind: "input"; readonly from: string | null; readonly text: string; readonly at: number }
	| { readonly kind: "answer"; readonly text: string };

/** What marks a task's input in a transcript. */
export const markOf = (id: string) => `[Task ${id}]`;

/** What a taker said to a task; `heard`: when it heard from a helper after that, if it has said nothing since. */
export interface Answer {
	readonly words: string;
	readonly heard: number | null;
}

/**
 * The answer to task `id` in `said`: the first final answer after its input, or, while the taker had others work
 * for it (`helpers`), the answer it gave once it heard from them. `undefined`: no input, `null`: no answer yet.
 */
export function answerTo(said: readonly Said[], id: string, helpers: ReadonlySet<string>): Answer | null | undefined {
	const start = said.findIndex((one) => one.kind === "input" && one.text.includes(markOf(id)));
	if (start < 0) {
		return undefined;
	}
	let words: string | null = null;
	let heard: number | null = null;
	for (const one of said.slice(start + 1)) {
		if (one.kind === "answer") {
			[words, heard] = [one.text, null];
		}
		// Something else to do once it had answered: what follows isn't about this task.
		else if (words !== null && !(one.from !== null && helpers.has(one.from))) {
			break;
		} else {
			heard = one.at;
		}
	}
	return words === null ? null : { words, heard };
}
