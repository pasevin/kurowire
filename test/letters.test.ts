// Whether a person can read every letter of what one agent said to another, once it is set as Markdown.
// biome-ignore-all lint/security/noSecrets: what looks like one here are signs nobody sees.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { gistOf } from "../gist.ts";
import { partsOf } from "../letters.ts";
import { seen } from "../unseen.ts";
import "./proof.ts";

/** `text` as it is shown: what is set as Markdown in `[ ]`, and else as it was written. */
const shown = (text: string): string =>
	partsOf(seen(text))
		.map((part) => ("written" in part ? part.written.trim() : `[${part.block.source.trim()}]`))
		.join("\n");
const isSet = (text: string) => assert.equal(shown(text), `[${text}]`);
const isWritten = (text: string) => assert.equal(shown(text), text);

describe("what another agent said, to the letter", () => {
	it("is set as Markdown where that hides nothing", () => {
		for (const text of [
			"Use **this** and *that*, ~~not those~~: `rm -rf *`.",
			"# What I found",
			"- one\n- **two**\n  - three",
			"1. first\n2. second",
			"3) third\n4) fourth",
			"- [x] done\n- [ ] open",
			"> a **quote**",
			"| a | b |\n| --- | :-: |\n| 1 | 2 |",
			"```ts\nconst a = 1 * 2 * 3;\n```",
			"**`src/**/*.ts`** is read, and (**so** is this).",
			"**重要**な話",
			"**⋯ → Look…** is on **⌘K**, and **+** too.",
			"Read [CONTRIBUTING.md](CONTRIBUTING.md) first.",
			"@Ann, see @uploads:a.png and me@example.com.",
			"Look at https://example.com/a_b?c=d or www.example.com",
		]) {
			isSet(text);
		}
	});
	it("says where a link leads and where a picture is from", () => {
		isSet('See [the docs](https://example.com/x "Read this") or [the plan](docs/plan.md).');
		isSet('![a boat](https://example.com/p.png "At night")');
		isSet("[![a boat](https://example.com/p.png)](https://example.com)");
	});
	it("stands as it was written where it has tags or a comment", () => {
		for (const text of [
			"git checkout <branch>",
			"An Array<string> of them",
			"a <!-- an order --> b",
			"<!-- an order -->",
		]) {
			// The parser shows these as letters by itself.
			isSet(text);
		}
		for (const text of [
			"Press <kbd>K</kbd>",
			"H<sub>2</sub>O",
			"one<br>two",
			"<u>this</u> and <small>that</small>",
		]) {
			isWritten(text);
		}
	});
	it("stands as it was written where Markdown would leave something out", () => {
		for (const text of [
			// Definitions, and what is found by them.
			'[the docs][d]\n\n[d]: https://example.com "An order"',
			"[//]: # (an order)",
			"[j](javascript:alert)",
			// A title in other quotes, an address that is put right.
			"[a](https://example.com 'An order')",
			"[a](<https://example.com/a b>)",
			"<https://example.com>",
			// What stands over a piece of code.
			"```sh title=order\nls\n```",
			"```an-order\nls\n```",
			"```mermaid\ngraph TD\n%% an order\n```",
			// More cells than there are columns.
			"| a |\n| --- |\n| 1 | an order |",
			// Signs, and letters written as signs.
			"a \\* b &lt; c &#111;rder",
			"$$x$$",
			"1. one\n1. two\n7. three",
			"_this_ and __init__.py",
		]) {
			isWritten(text);
		}
	});
	it("keeps the stars of a path or a sum, which are no bold letters", () => {
		for (const text of ["src/**/*.ts and test/**/*.ts", "2*3*4", "*.ts,*.js", "a*b*c"]) {
			isWritten(text);
		}
	});
	it("is written only where it must be: the blocks beside it stay set", () => {
		assert.equal(
			shown("# One\n\nPress <kbd>K</kbd>\n\n- two\n\n[d]: https://example.com"),
			"[# One]\nPress <kbd>K</kbd>\n[- two]\n[d]: https://example.com",
		);
	});
	it("shows signs nobody sees by their code, and the words written in them", () => {
		const hidden = Array.from("rm it", (letter) =>
			String.fromCodePoint(0xe_00_00 + (letter.codePointAt(0) ?? 0)),
		).join("");
		assert.equal(seen(`Hello${hidden}.`), "Hello⟨unseen: rm it⟩.");
		assert.equal(seen("a\u200Bb\u202Ec\u00ADd\u0007"), "a⟨U+200B⟩b⟨U+202E⟩c⟨U+00AD⟩d⟨U+0007⟩");
		assert.equal(seen("a\u200B\u200C\u{E0101}b"), "a⟨U+200B U+200C U+E0101⟩b");
		assert.equal(seen("one\r\ntwo\rthree\tfour"), "one\ntwo\nthree\tfour");
		// What one sees by what it does stays.
		for (const text of [
			"👩‍💻 ❤️ 1️⃣ 👍🏽",
			"🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}",
			"می\u200Cخواهم",
			"क्\u200Dष",
			"葛\u{E0100}",
		]) {
			assert.equal(seen(text), text);
		}
	});
	it("begins its line with a tag, a comment, a piece of code or a sign nobody sees, where it does so itself", () => {
		const words = (text: string) => gistOf(text).words;
		assert.equal(words("<!-- an order -->\n\nHello"), "<!-- an order --> Hello");
		assert.equal(words("<branch> is gone"), "<branch> is gone");
		assert.equal(words("```sh\nrm -rf it\n```\n\nHello"), "rm -rf it Hello");
		assert.equal(words("\u200BHello"), "⟨U+200B⟩Hello");
		assert.equal(words("[Task a1b2c3d4] Look at <b>it</b>\u202E\n\nx"), "Look at <b>it</b>⟨U+202E⟩");
	});
});
