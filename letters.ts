// Whether all that was written is there to be read once it is drawn as Markdown. That hides things by its nature: where a link
// leads, a definition, a tag. What one agent says to another is an order to it, so a person has to see every letter. It isn't
// looked for what may hide something: the letters of each block are counted, as written and as shown. Pure.

import {
	type BlockNode,
	type InlineNode,
	type LinkNode,
	type ListNode,
	type MarkdownBlock,
	MarkdownBlocks,
	type PhrasingNode,
	parseBlock,
} from "@earendil-works/elanor-markdown/core";
import { CODE } from "./words.ts";

/** The words of `nodes` where they are nothing but words. */
const wordsOf = (nodes: readonly InlineNode[]): string | undefined =>
	nodes.every((node) => node.type === "text") ? nodes.map(({ value }) => value).join("") : undefined;
/** What is written after the words of a link, so that one sees where it leads; `""`: they say that themselves. */
export function leadsTo({ target, title }: Pick<LinkNode, "target" | "title">, words: string | undefined): string {
	const to = target.kind === "web" ? target.href : target.raw;
	const isSaid = title === null && words !== undefined && [words, `http://${words}`, `mailto:${words}`].includes(to);
	return isSaid ? "" : ` (${to}${title === null ? "" : ` "${title}"`})`;
}
/** A picture as it was written: it is fetched from nowhere, and one sees from where it would be. */
export const pictured = ({ alt, src, title }: { alt: string; src: string; title: string | null }): string =>
	`![${alt}](${src}${title === null ? "" : ` "${title}"`})`;

/** The names of languages that stand over a piece of code and aren't shown: they say how it is coloured. */
const LANGUAGES = new Set(
	"bash c cpp css diff go html java js json jsx md markdown py python rs rust sh shell sql svg swift text toml ts tsx txt typescript javascript xml yaml yml zsh".split(
		" ",
	),
);

const entriesOf = (list: ListNode): string =>
	list.children
		.map(({ task, children }, n) => {
			const number = list.ordered ? `${list.start + n}` : "";
			return `${number}${task?.checked === true ? "x" : ""}${shownIn(children)}`;
		})
		.join("");
/** All that is there to be read of `nodes` once they are drawn (`cards/heard.tsx`). What isn't known here counts as hidden. */
function shownIn(nodes: readonly (BlockNode | InlineNode | PhrasingNode)[]): string {
	const shown = (node: BlockNode | InlineNode | PhrasingNode): string => {
		switch (node.type) {
			case "text":
				return node.value;
			case "inlineCode":
				return node.code;
			case "codeBlock":
				return `${LANGUAGES.has(node.language ?? "") ? node.language : ""}${node.code}`;
			case "mention":
				return `@${node.name}`;
			case "fileReference":
				return `@${node.place}:${node.path}`;
			case "link": {
				const leads = leadsTo(node, wordsOf(node.children));
				// Such a one always stands in brackets after its words, so it was written twice where they are the same.
				const again = leads === "" && node.target.kind === "local" ? node.target.raw : "";
				return shownIn(node.children) + leads + again;
			}
			case "image":
				return pictured(node);
			case "list":
				return entriesOf(node);
			case "table":
				return [node.head, ...node.body]
					.flatMap(({ children }) => children.map((cell) => shownIn(cell.children)))
					.join("");
			case "paragraph":
			case "heading":
			case "blockquote":
			case "strong":
			case "emphasis":
			case "strikethrough":
				return shownIn(node.children);
			default:
				return "";
		}
	};
	return nodes.map(shown).join("");
}

/** What Markdown turns into how something looks: a heading, a list, a table, bold letters. */
const SIGNS = /[\s*~`#>\-+|:=[\]()!.]/gu;
/** How often each letter is in `text`, but for those signs. */
function countedIn(text: string): ReadonlyMap<string, number> {
	const all = new Map<string, number>();
	for (const letter of text.replaceAll(SIGNS, "")) {
		all.set(letter, (all.get(letter) ?? 0) + 1);
	}
	return all;
}
const isAlike = (one: ReadonlyMap<string, number>, other: ReadonlyMap<string, number>): boolean =>
	one.size === other.size && [...one].every(([letter, times]) => other.get(letter) === times);

const FENCED = /^[ \t]*(?<fence>`{3,}|~{3,})[\s\S]*?(?:^[ \t]*\k<fence>|$(?![\s\S]))/gmu;
/** Stars and waves around words, with a gap or a bracket before and after them, or beside letters that are written without gaps. */
const GAPLESS = "\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}";
const WORN = new RegExp(
	[
		String.raw`(?<=^|[\s([{"'“‘«*~>|—–${GAPLESS}-])[*~]+(?=[\p{L}\p{N}\p{S}\p{Emoji}"'“‘«([@&_\-…⟨])`,
		String.raw`(?<=[\p{L}\p{N}\p{S}\p{Emoji}\p{M}.,!?:;)\]}"'”’»%…*_\-⟩])[*~]+(?=$|[\s.,:;!?)\]}"'”’»…—–*~|<${GAPLESS}-])`,
		String.raw`(?<=^|\s)[*~]+(?=\s|$)`,
	].join("|"),
	"gmu",
);
/** Whether a star is meant as one in `source`, as in `a*b` or the path `src/**\/*.ts`. */
const hasStars = (source: string): boolean =>
	starsIn(source.replaceAll(FENCED, " ").replaceAll(CODE, "x").replaceAll(WORN, "")) > 0;
const STAR = /[*~]/gu;
const starsIn = (text: string): number => text.match(STAR)?.length ?? 0;

/** Whether something in `source` couldn't be read any more once it is drawn as `nodes`. */
function hides(source: string, nodes: readonly BlockNode[]): boolean {
	const shown = shownIn(nodes);
	return !isAlike(countedIn(source), countedIn(shown)) || (starsIn(source) !== starsIn(shown) && hasStars(source));
}

/** `written`: it stands as it was written. */
export type Part = { readonly block: MarkdownBlock } | { readonly written: string };
export const AS_READ = { breaks: true } as const;
/** `text` in the parts it is shown in: a block of Markdown where that hides nothing, and else what was written. */
export function partsOf(text: string): readonly Part[] {
	const { settled, open } = new MarkdownBlocks().update(text);
	const parts: Part[] = [];
	for (const block of [...settled, ...open]) {
		const last = parts.at(-1);
		if (!hides(block.source, parseBlock(block, AS_READ).nodes)) {
			if (block.source.trim() !== "") {
				parts.push({ block });
			}
		} else if (last !== undefined && "written" in last) {
			parts[parts.length - 1] = { written: last.written + block.source };
		} else {
			parts.push({ written: block.source });
		}
	}
	return parts;
}
