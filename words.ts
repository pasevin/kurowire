// Words as they are said in many places: how many of something, what went wrong, what it cost, a long text in short.

/** `1 commit`, `2 commits`. */
export const counted = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"}`;

/** What went wrong, as whatever was thrown says it. */
export const problemOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export const capital = (words: string): string => `${words.slice(0, 1).toUpperCase()}${words.slice(1)}`;

/** Whether a role's own words say it is an operator already. */
export const OPERATOR = /\boperator\b/iu;

const REFUSER = /^(?:kurowire|args|forbidden|invalid): /u;
/** A refusal as a person reads it: without the name of who refused in front. */
export const worded = (text: string | undefined): string => capital((text ?? "It didn't work").replace(REFUSER, ""));

/** In how many different letters a key is written. */
const LETTERS = 36;
/** A key made of the time it is: for what one person makes one of at a time. */
export const newKey = (): string => Date.now().toString(LETTERS);

const LAST_WORD = /\s\S*$/u;
/** `words` cut after a whole one, where they are more than `most` letters. */
export const shortened = (words: string, most: number): string =>
	words.length <= most ? words : `${words.slice(0, most).replace(LAST_WORD, "")}…`;

/** What becomes of Markdown's signs in running words, one after the other. */
const PLAIN: readonly (readonly [sign: RegExp, instead: string])[] = [
	[/```[\s\S]*?(?:```|$)/gu, " "],
	[/!?\[(?<words>[^\]]*)\]\([^)]*\)/gu, "$<words>"],
	// A heading stands apart from what follows it.
	[/^\s*#{1,6}\s+(?<words>.*?)[.:]?\s*$/gmu, "$<words> ·"],
	[/^\s*(?:>|[-*+]|\d+\.)\s+/gmu, ""],
	[/^\s*\|?[-:| ]{3,}\|?\s*$/gmu, " "],
	[/\*\*|__|~~|`/gu, ""],
	[/(?<before>^|\s)[*_](?<words>\S[^*_]*)[*_]/gu, "$<before>$<words>"],
	[/\s+/gu, " "],
	[/[\s·]+$/gu, ""],
];
/** `markdown` as running words. */
export const plainWords = (markdown: string): string =>
	PLAIN.reduce((words, [sign, instead]) => words.replaceAll(sign, instead), markdown).trim();

const CENT = 0.01;
/** From here on nobody asks about cents. */
const MUCH = 100;
/** `$0.02`; next to nothing says so, and nothing is `""`. */
export function costWords(dollars: number): string {
	if (dollars === 0) {
		return "";
	}
	if (dollars < CENT) {
		return `<$${CENT}`;
	}
	return `$${dollars < MUCH ? dollars.toFixed(2) : Math.round(dollars)}`;
}

const WHOLE = 100;
/** `share`, 0 to 1, in percent. */
export const percent = (share: number): number => Math.round(share * WHOLE);
