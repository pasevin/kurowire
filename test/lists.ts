// What the tests do with lists.
import { sure } from "../sure.ts";

/** The one of `all` that is called `name`. */
export const named = <T extends { readonly name: string }>(all: readonly T[], name: string): T =>
	sure(all.find((each) => each.name === name));

/** `all` by the characters of what `by` says of each, for what comes in no order of its own. */
export const sorted = <T>(all: readonly T[], by: (one: T) => string = String): readonly T[] =>
	all.toSorted((one, other) => {
		const [a, b] = [by(one), by(other)];
		return a < b ? -1 : Number(a > b);
	});
