// What in running words leads somewhere: the address of a page, and the name of a file, as Pi reads them in an answer.

import { CODE, LINK, plainLines, plainWords } from "./words.ts";

/** A line or a range of a file, after its name. */
const LINE = /(?::\d+(?:[:-]\d+)?|#L\d+(?:-L?\d+)?)$/u;
/** Code, an address, a package, another machine or another person's home. */
const NO_PATH = /[\s"'`<>()[\]{}*?|$;\\]|^@|^\/\/|^~[^/]|^[a-z][a-z0-9+.-]*:/iu;
/** The name of a file: with an ending, or with a dot before it. */
const FILE = /^(?:\.?[\p{L}\p{N}_-][\p{L}\p{N}_.-]*\.\p{L}[\p{L}\p{N}]{0,9}|\.[\p{L}\p{N}_-][\p{L}\p{N}_.-]*)$/u;
/** From the root or from home; or a folder's, which ends in a slash. */
const FULL = /^(?:~$|~\/|\/.)|[\p{L}\p{N}].*\/$/u;

/** Whether `code` names a file or a folder. Pi goes by the same, in `pathOf`, and keeps that to itself. */
export function isPath(code: string): boolean {
	const path = code.replace(LINE, "");
	return !NO_PATH.test(path) && (FULL.test(path) || FILE.test(path.slice(path.lastIndexOf("/") + 1)));
}

/** Words that lead to a page, or to a file, at `line` where they say one. */
interface Way {
	readonly words: string;
	readonly to: { readonly web: string } | { readonly file: string; readonly line: number | undefined };
}
type Piece = string | Way;

const WEB = /^https?:\/\//u;
const AT_LINE = /(?::|#L)(?<line>\d+)/u;
function fileWay(code: string, words = code): Way {
	const line = AT_LINE.exec(LINE.exec(code)?.[0] ?? "")?.groups?.line;
	return { words, to: { file: code.replace(LINE, ""), line: line === undefined ? undefined : Number(line) } };
}

/** An address as it stands in a sentence, and what could be a path: with a slash in it that isn't its first letter alone. */
const BARE =
	/https?:\/\/[^\s<>"'`]+|(?<![\p{L}\p{N}_./~@:-])(?:~\/|\.{1,2}\/|\/?[\p{L}\p{N}_.@-]+\/)[^\s"'`<>()[\]{}*?|$;\\,]*/gu;
/** What ends the sentence and not the address; a bracket, where none was opened in it. */
const AFTER = /[.,;:!?]+$|(?<=^[^(]*)\)[.,;:!?)]*$/u;
/** Where such a piece stood while the signs around it go: letters nobody writes. */
const HELD = /\uE002(?<at>\d+)\uE003/gu;

const IS_HELD = /^\uE002(?<at>\d+)\uE003$/u;
const PARTS = /(?=\uE002)|(?<=\uE003)/u;

/** `markdown` line by line as `plainLines` has it, and what of it leads somewhere by itself. */
export function linkedLines(markdown: string): readonly Piece[] {
	const held: Piece[] = [];
	const hold = (piece: Piece) => `\uE002${held.push(piece) - 1}\uE003`;
	const wordsOf = (part: string) =>
		part.replaceAll(HELD, (_all, at: string) => {
			const piece = held[Number(at)] ?? "";
			return typeof piece === "string" ? piece : piece.words;
		});
	const named = (found: readonly unknown[]) => found.at(-1) as Record<string, string>;
	const text = markdown
		.replaceAll(CODE, (...found) => {
			const { code = "" } = named(found);
			return hold(isPath(code) ? fileWay(code) : code);
		})
		.replaceAll(LINK, (...found) => {
			const { words = "", address = "" } = named(found);
			const said = plainWords(wordsOf(words)) || address;
			if (WEB.test(address)) {
				return hold({ words: said, to: { web: address } });
			}
			return isPath(address) ? hold(fileWay(address, said)) : String(found[0]);
		})
		.replaceAll(BARE, (all) => {
			const bare = all.replace(AFTER, "");
			const rest = all.slice(bare.length);
			if (WEB.test(bare)) {
				return hold({ words: bare, to: { web: bare } }) + rest;
			}
			return isPath(bare) ? hold(fileWay(bare)) + rest : all;
		});
	return plainLines(text)
		.split(PARTS)
		.map((part) => {
			const at = IS_HELD.exec(part)?.groups?.at;
			return at === undefined ? part : (held[Number(at)] ?? "");
		})
		.filter((piece) => piece !== "");
}
