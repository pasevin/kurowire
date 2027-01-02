// What another agent said to one, in a line: whether it is a task or an answer, and how it begins. `deliver.ts` writes the
// heads that are read here.

import type { By } from "./ends/shape.ts";
import { seen } from "./unseen.ts";
import { counted, plainWords, shortened } from "./words.ts";

export interface Gist {
	/** `Task`, `Answer`, `3 tasks back`; left out: it is a message. */
	readonly what?: string;
	/** Its title, else how it begins, without the signs of Markdown. */
	readonly words: string;
}

/** The head of a task as its taker reads it. */
export const TASK = /^\[Task [^\]]+\] (?<title>.*)/u;
/** That of an answer on its way back; `Over:` is how one was called that Kurowire no longer writes. A title may have several lines. */
const BACK = /^\[(?<how>Answer to|No answer to|Cancelled:|Over:) task [^:\s]+: (?<title>[\s\S]{0,400}?)\](?:\n|$)/u;
const HOW: Readonly<Record<string, string>> = {
	"Answer to": "Answer",
	"No answer to": "No answer",
	"Cancelled:": "Cancelled",
	"Over:": "Cancelled",
};
/** Several answers that are handed over together, and the head of each. */
const ALL = /^All (?<many>\d+) tasks of this batch are back\.$/mu;
const EACH = /^## \[(?:Answer to|No answer to|Cancelled:|Over:) task [^:\s]+: (?<title>[\s\S]{0,400}?)\] from .*$/gmu;
/** Who hands them over where no one agent speaks (`kurowireAuthor` in `deliver.ts`). */
const KUROWIRE = "Kurowire";

/** No line is longer than so many letters, and so many of a text are read for them. */
const LINE = 200;
const READ = 1000;
/** A row of a table. */
const ROW = /^\|.*$/gmu;
/** What opens or closes a piece of code: that itself is said, too. */
const FENCE = /^\s*(?:`{3,}|~{3,}).*$/gmu;
/** Half of an emoji, where one was cut in the middle. */
const HALF = /\p{Surrogate}/gu;
const cut = (words: string): string => shortened(words, LINE).replaceAll(HALF, "");
const short = (words: string): string => cut(plainWords(words));

const lineOf = (text: string): string => text.split("\n", 1).join("");
const isBatch = (text: string): boolean => ALL.test(lineOf(text));

/** Whether `text` came to an agent from another one: what a person, a daemon or a subagent of its own says did not. */
export const isFromAgent = ({ kind, name }: Pick<By, "kind" | "name">, text: string): boolean =>
	kind === "agent" || (kind === "plugin" && name === KUROWIRE && (isBatch(text) || BACK.test(text)));

/** How `text` begins; of nothing but signs, as of a picture, those. */
function beginsOf(text: string): string {
	const begins = text.slice(0, READ);
	const words = begins.replaceAll(FENCE, "").replaceAll(ROW, (row) => row.replaceAll("|", " "));
	return short(words) || cut(begins.replaceAll(/\s+/gu, " ").trim());
}

export function gistOf(said: string): Gist {
	const text = seen(said);
	const task = TASK.exec(text);
	if (task !== null) {
		return { what: "Task", words: short(task.groups?.title ?? "") || beginsOf(text.slice(task[0].length)) };
	}
	const back = BACK.exec(text);
	if (back !== null) {
		const { how = "", title = "" } = back.groups ?? {};
		return { what: HOW[how] ?? "", words: short(title) || beginsOf(text.slice(back[0].length)) };
	}
	const many = Number(ALL.exec(lineOf(text))?.groups?.many ?? 0);
	if (many > 0) {
		const titles = [...text.matchAll(EACH)].slice(0, many).map(({ groups }) => groups?.title?.trim() || "no title");
		return { what: `${counted(many, "task")} back`, words: short(titles.join(", ")) };
	}
	return { words: beginsOf(text) };
}

/** What is kept of a long `text`, at most `most` letters: its beginning, and of several answers the heads, which its line says. */
export const beginningOf = (text: string, most: number): string =>
	(isBatch(text) ? [lineOf(text), ...(text.match(EACH) ?? [])].join("\n\n") : text).slice(0, most);
