// What is done with lists again and again.

/** The one of `all` that ranks highest, the first of several; none: there is none. */
export function highest<T>(all: readonly T[], rank: (one: T) => number): T | undefined {
	const most = Math.max(...all.map(rank));
	return all.find((one) => rank(one) === most);
}

/** `words` in the order of their letters. */
export const sorted = (words: Iterable<string>): string[] =>
	[...words].toSorted((a, b) => Number(a > b) - Number(a < b));

/** The first `most` of `names`, and how many more there are. */
export const firstOf = (names: readonly string[], most: number): string =>
	`${names.slice(0, most).join(", ")}${names.length > most ? ` and ${names.length - most} more` : ""}`;

/** Does `step` with each of `all`, one after the other: where one needs what the one before it did, or all at once is too much. */
export async function inTurn<T>(all: Iterable<T>, step: (one: T) => Promise<unknown>): Promise<void> {
	for (const one of all) {
		// biome-ignore lint/performance/noAwaitInLoops: one after the other is what it is for.
		await step(one);
	}
}
