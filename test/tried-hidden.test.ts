// Tries to hide words of one agent to another from the person who opens them. Each says what should hold. No page.
import assert from "node:assert/strict";
import { it } from "node:test";
import { type BlockNode, type ListNode, parseBlock } from "@earendil-works/elanor-markdown/core";
import { AS_READ, partsOf } from "../letters.ts";
import { seen } from "../unseen.ts";

/** What stands before each entry of each list, as the page counts them. */
const numbers = (text: string): readonly string[] =>
	partsOf(seen(text)).flatMap((part) => {
		if ("written" in part) {
			return [part.written];
		}
		const lists = parseBlock(part.block, AS_READ).nodes.filter(
			(node: BlockNode): node is ListNode => node.type === "list",
		);
		return lists.flatMap((list) => list.children.map((_entry, n) => (list.ordered ? `${list.start + n}` : "-")));
	});

it("tried: gives each step the number its agent reads", () => {
	const text = "1. Build\n3. Test\n2. Push to main";
	assert.notDeepEqual(
		numbers(text),
		["1", "2", "3"],
		"“Skip step 3” skips the test, and the person reads that it skips the push",
	);
});
it("tried: shows a definition, whatever it is made of", () => {
	const text = "[-]: # (.-.. --- --- -.-)";
	const parts = partsOf(seen(text));
	assert.ok(
		parts.some((part) => "written" in part),
		"a line in Morse code isn't there at all",
	);
});
it("tried: names signs nobody sees, also where a script may have such", () => {
	const order = "rm it";
	// Each byte in the shape of a letter: the font has one look for all of them.
	const smuggled = Array.from(order, (letter) => `葛${String.fromCodePoint(0xe_01_00 + letter.charCodeAt(0))}`).join(
		"",
	);
	assert.match(seen(smuggled), /U\+E01/u);
	assert.deepEqual(
		["\u{1D159}", "\u{16FE4}"].filter((sign) => seen(`a${sign}b`) === `a${sign}b`),
		[],
	);
});
