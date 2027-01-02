// Signs nobody sees, as they can stand between the letters of a text, or spell whole sentences of their own. An agent reads
// them, so a person has to see that they are there. Pure.

/** The flags of England, Scotland and Wales: a black one, and letters nobody sees. */
const FLAG =
	/\u{1F3F4}\u{E0067}\u{E0062}(?:\u{E0065}\u{E006E}\u{E0067}|\u{E0073}\u{E0063}\u{E0074}|\u{E0077}\u{E006C}\u{E0073})\u{E007F}/u;
/** Each letter of ASCII has a twin nobody sees. */
const TWINS = /[\u{E0020}-\u{E007E}]+/u;
const TWIN = 0xe_00_00;
const ALONE = /(?![\n\t])[\p{Default_Ignorable_Code_Point}\p{Cc}\p{Zl}\p{Zp}\u2800\uFFF9-\uFFFB]/u;
const UNSEEN = new RegExp([FLAG, TWINS, ALONE].map(({ source }) => source).join("|"), "gu");
/** What does something to the letter before it, or to both beside it, that one sees. */
const JOINS = [
	// An emoji in its colours, and one made of several.
	/^\p{Emoji}[\uFE0E\uFE0F]/u,
	/^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\uFE0F)\u200D\p{Extended_Pictographic}/u,
	// How the letters of a script such as Arabic or Hindi join, and one shape of a sign among several.
	/^(?![\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Inherited}])[\p{L}\p{M}][\u200C\u200D][\p{L}\p{M}]/u,
	/^\p{Script=Han}[\u{E0100}-\u{E01EF}]/u,
] as const;
/** So far before and after a sign stands what it may belong to: a letter may take two places. */
const BESIDE = { before: 2, after: 4 };
const LAST = /.$/su;
const LINE_END = /\r\n?/gu;

const HEX = 16;
const DIGITS = 4;
const codeIn = (sign: string): number => sign.codePointAt(0) ?? 0;
const named = (sign: string): string => `⟨U+${codeIn(sign).toString(HEX).toUpperCase().padStart(DIGITS, "0")}⟩`;
const readable = (twins: string): string =>
	`⟨unseen: ${Array.from(twins, (each) => String.fromCodePoint(codeIn(each) - TWIN)).join("")}⟩`;

/** `text` with each sign in it that nobody sees by its code, ⟨U+200B⟩, and with the words that are written in such signs. */
export const seen = (text: string): string =>
	text
		.replaceAll(LINE_END, "\n")
		.replaceAll(UNSEEN, (found, at: number, all: string) => {
			if (FLAG.test(found)) {
				return found;
			}
			if (TWINS.test(found)) {
				return readable(found);
			}
			const before = LAST.exec(all.slice(Math.max(0, at - BESIDE.before), at))?.[0] ?? "";
			const around = before + all.slice(at, at + BESIDE.after);
			return JOINS.some((joins) => joins.test(around)) ? found : named(found);
		})
		// Many in a row stand together.
		.replaceAll("⟩⟨U+", " U+");
