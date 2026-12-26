// The page's words as Markdown, for whoever reads no HTML. It knows the few tags the page has.
import { sure } from "../../sure.ts";

/** The words of a piece of HTML, in one line. */
export const text = (html: string) =>
	html
		.replaceAll("<wbr>", "")
		.replaceAll(/<[^>]+>/gu, "")
		.replaceAll(/\s+/gu, " ")
		.trim();

const ITEM = /<li>(?<item>[\s\S]*?)<\/li>/gu;
const ROW = /<tr>(?<row>[\s\S]*?)<\/tr>/gu;
const CELL = /<t[hd][^>]*>(?<cell>[\s\S]*?)<\/t[hd]>/gu;
const ENDS = /[.?!]$/u;

/** What stands between each `tag` of `html` and its end. */
const inside = (html: string, tag: RegExp) => [...html.matchAll(tag)].map(([, words]) => sure(words));

function numbered(items: string): string {
	let n = 0;
	return items.replaceAll(ITEM, (_all, item: string) => {
		n += 1;
		return `${n}. ${text(item)}\n`;
	});
}

/** A table's rows; the first of them is its head. */
function table(rows: string): string {
	const lines = inside(rows, ROW).map((row) => inside(row, CELL).map(text));
	lines.splice(
		1,
		0,
		sure(lines[0]).map(() => "---"),
	);
	return lines.map((cells) => `| ${cells.join(" | ")} |`).join("\n");
}

/** `html` as Markdown, its links as seen from `url`. What stands in something else is turned first. */
export const markdown = (html: string, url: string) =>
	html
		// Here is nothing to read.
		.replaceAll(/<(?<tag>svg|nav|dialog|script|button|video)\b[\s\S]*?<\/\k<tag>>/gu, "")
		// What a film shows is told with its picture.
		.replaceAll(
			/<img [^>]*alt="(?<words>[^"]+)"[^>]*loading="lazy" decoding="async">/gu,
			(_all, words: string) => `<p>(Film) ${words}${ENDS.test(words) ? "" : "."}</p>`,
		)
		.replaceAll(
			/<a [^>]*href="(?<to>[^"]+)"[^>]*>(?<words>[\s\S]*?)<\/a>/gu,
			(_all, to: string, words: string) => `[${text(words)}](${new URL(to, url)})`,
		)
		.replaceAll("<wbr>", "")
		.replaceAll(/<code>(?<words>[^<]+)<\/code>/gu, "`$<words>`")
		.replaceAll(/<b>(?<words>[^<]+)<\/b>/gu, "**$<words>**")
		.replaceAll(/<summary>(?<words>[^<]+)<\/summary>/gu, "\n\n### $<words>\n\n")
		.replaceAll(
			/<h(?<deep>[1-4])[^>]*>(?<words>[\s\S]*?)<\/h\k<deep>>/gu,
			(_all, deep: string, words: string) => `\n\n${"#".repeat(Number(deep))} ${text(words)}\n\n`,
		)
		.replaceAll(/<ol>(?<items>[\s\S]*?)<\/ol>/gu, (_all, items: string) => `\n\n${numbered(items)}\n`)
		.replaceAll(/<table>(?<rows>[\s\S]*?)<\/table>/gu, (_all, rows: string) => `\n\n${table(rows)}\n\n`)
		.replaceAll(ITEM, (_all, item: string) => `- ${text(item)}\n`)
		.replaceAll(/<p[^>]*>(?<words>[\s\S]*?)<\/p>/gu, (_all, words: string) => `\n\n${text(words)}\n\n`)
		.replaceAll(/<[^>]+>/gu, "")
		// The room between two paragraphs is one line.
		.replaceAll(/[ \t]+$/gmu, "")
		.replaceAll(/\n{3,}/gu, "\n\n")
		.trim();
