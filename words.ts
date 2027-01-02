// Words as they are said in many places: how many of something, what went wrong, what it cost, a long text in short.

/** `1 commit`, `2 commits`. */
export const counted = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"}`;

/** `Ann`, `Ann and Bob`, `Ann, Bob and Cy`. */
export const listed = (names: readonly string[]): string =>
	names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/** How many names are said of many. */
const FIRST = 4;
/** `Ann, Bob, Cy, Dee and 10 more`. */
export const firstOf = (names: readonly string[]): string =>
	listed(names.length <= FIRST + 1 ? names : [...names.slice(0, FIRST), `${names.length - FIRST} more`]);

/** What went wrong, as whatever was thrown says it. */
export const problemOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export const capital = (words: string): string => `${words.slice(0, 1).toUpperCase()}${words.slice(1)}`;

/** Whether a role's own words say it is an operator already. */
export const OPERATOR = /\boperator\b/iu;
/** What the switch that makes an agent one says. */
export const OPERATOR_HINT = "Can spawn agents and arrange the grid. You tell it what to do.";
/** The same in a line of a phone. */
export const OPERATOR_SHORT = "It can spawn others and arrange the grid";

/** Where a session is that is on a grid, for whoever wants it on another; `grid` is `""` where they may not see it. */
export const onGridWords = ({ grid, place }: { readonly grid: string; readonly place: string }): string =>
	grid === ""
		? "on a grid you can't see. Whoever works there has to take it off first"
		: `on the grid ${grid} in ${place}. Take it off there first`;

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

const FENCED = /```[\s\S]*?(?:```|$)/gu;
export const CODE = /(?<!`)(?<ticks>`{1,2})(?!`)(?<code>.+?)(?<!`)\k<ticks>(?!`)/gu;
/** Where a piece of code stood while the signs around it go: letters nobody writes. */
const HELD = /\uE000(?<at>\d+)\uE001/gu;
/** An address may have brackets of its own, as those of Wikipedia do. */
export const LINK = /!?\[(?<words>[^\]]*)\]\((?<address>(?:[^()\s]|\([^()\s]*\))*)(?:\s[^)]*)?\)/gu;
/** A sign that is meant as it stands: the stroke before it goes, and it stays. */
const MEANT = /\\(?<meant>[*_`~#[\]])/gu;
/** What becomes of Markdown's signs in running words, one after the other. A sign within a word or a path is none. */
const PLAIN: readonly (readonly [sign: RegExp, instead: string])[] = [
	[LINK, "$<words>"],
	// Cut off in the middle of its address.
	[/!?\[(?<words>[^\]]*)\]\([^)]*$/gu, "$<words>"],
	// A heading stands apart from what follows it.
	[/^\s*#{1,6}\s+(?<words>.*?)[.:]?\s*$/gmu, "$<words> ·"],
	[/^\s*(?:>|[-*+]|\d+\.)\s+/gmu, ""],
	// The line below the head of a table. One repetition alone: several that take the same spaces try each way to share them.
	[/^[-:|\t ]{3,}$/gmu, " "],
	[/(?<![\w/*])(?:\*\*|__|~~)(?=[^\s/])|(?<=[^\s/])(?:\*\*|__|~~)(?![\w/*])/gu, ""],
	[/(?<![\w/*])(?<sign>[*_])(?<words>[^\s*_](?:[^*_]*[^\s*_])?)\k<sign>(?![\w/*])/gu, "$<words>"],
	[/\s+/gu, " "],
	[/[\s·]+$/gu, ""],
];
/** `markdown` as running words: of a link its words, and what is code to the letter. */
export function plainWords(markdown: string): string {
	const held: string[] = [];
	const hold = (words: string) => `\uE000${held.push(words) - 1}\uE001`;
	const text = markdown
		.replaceAll(FENCED, " ")
		.replaceAll(CODE, (...found) => hold((found.at(-1) as { code: string }).code))
		.replaceAll(MEANT, (...found) => hold((found.at(-1) as { meant: string }).meant));
	return PLAIN.reduce((words, [sign, instead]) => words.replaceAll(sign, instead), text)
		.replaceAll(HELD, (_all, at: string) => held[Number(at)] ?? "")
		.trim();
}
/** The same line by line, where it is read and not only glanced at: a link keeps its address. */
export const plainLines = (markdown: string): string =>
	markdown
		.split("\n")
		.map((line) => plainWords(line.replaceAll(LINK, "$<words> ($<address>)")))
		.join("\n")
		.trim();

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

const WORDS: Readonly<Record<string, string>> = {
	"pi.markdown-documents.document": "note",
	"pi.canvas.board": "board",
	"pi.html-widgets.widget": "widget",
};
/** What all of `pins` are: notes, boards or widgets; of several kinds, things. */
export const wordFor = (pins: readonly { readonly kind: string }[]): string => {
	const words = new Set(pins.map(({ kind }) => WORDS[kind] ?? "thing"));
	return words.size === 1 ? ([...words][0] ?? "thing") : "thing";
};
