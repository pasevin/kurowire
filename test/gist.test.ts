// What another agent said, in a line: which of its words that has, and who counts as another agent.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ROOT_MAIN } from "@earendil-works/pi-roam/v1/sessions";
import { endOf, endOfRows } from "../ends/shape.ts";
import { beginningOf, gistOf, isFromAgent } from "../gist.ts";
import { BOSS, GHOST, input, KUROWIRE, view } from "./entries.ts";
import "./proof.ts";

const line = (text: string): string => {
	const { what, words } = gistOf(text);
	return what === undefined ? words : `${what} | ${words}`;
};
const BATCH = (long = "Done.") =>
	`All 2 tasks of this batch are back.\n\n## [Answer to task a1b2c3d4: Mend the \`clock\`] from Ann\n\n${long}\n\n## [No answer to task a1b2c3d5: Draw it] from Bob\n\nIt failed.`;

describe("what another agent said, in a line", () => {
	it("is the title of a task or an answer, and which of the two it is", () => {
		assert.deepEqual(
			[
				"[Task ehvociop] What **others** say stands in one line\n\nYou build a small change.",
				"[Answer to task ehvociop: Look [into] it]\n\nI did.",
				"[No answer to task ehvociop: Look into it]\n\nIt was stopped.",
				"[Cancelled: task ehvociop: Look into it]\n\nThis task was taken back from you.",
				BATCH(),
			].map(line),
			[
				"Task | What others say stands in one line",
				"Answer | Look [into] it",
				"No answer | Look into it",
				"Cancelled | Look into it",
				"2 tasks back | Mend the clock, Draw it",
			],
		);
	});
	it("is how it goes on where it has no title, and all of a title that has several lines", () => {
		assert.deepEqual(
			[
				"[Task ab12cd34] \n\nDelete the **old** branch.",
				"[Answer to task ab12: ]\n\nIt is gone.",
				"[Answer to task ab12: Fix this\nand that]\n\nDone.",
				"All 2 tasks of this batch are back.\n\n## [Answer to task a1: Fix this\nand that] from Ann\n\nDone.\n\n## [Answer to task a2: ] from Bob\n\nDone.",
			].map(line),
			[
				"Task | Delete the old branch.",
				"Answer | It is gone.",
				"Answer | Fix this and that",
				"2 tasks back | Fix this and that, no title",
			],
		);
	});
	it("is how a message begins, without the signs of Markdown, whatever it begins with", () => {
		assert.deepEqual(
			[
				"Vik, before you compare: **don't measure with `of 303c`.** In that run\n\nnobody works.",
				"# What I found\n\n- one\n- two",
				"1. First this\n2. Then that",
				"```ts\nconst a = 1;\n```\n\nThat is all of it.",
				"```ts\nconst a = 1;\n```",
				"🎉 All green",
				"> What you asked\n\nYes.",
				"| Pier | Late |\n| --- | --- |\n| 3 | 12 min |",
			].map(line),
			[
				"Vik, before you compare: don't measure with of 303c. In that run nobody works.",
				"What I found · one two",
				"First this Then that",
				"const a = 1; That is all of it.",
				"const a = 1;",
				"🎉 All green",
				"What you asked Yes.",
				"Pier Late 3 12 min",
			],
		);
		assert.ok(line("word ".repeat(5000)).length < 210, "it is no longer than a line may be");
		assert.ok(line(`a${"👩‍👩‍👧".repeat(200)}`).isWellFormed() && line(`ab${"👩‍👩‍👧".repeat(200)}`).isWellFormed());
	});
	it("is for what agents say: not for a person, a daemon, a subagent, or what Kurowire says itself", () => {
		const by = (kind: string, name: string) => ({ kind: kind as "agent", name });
		assert.ok(isFromAgent(by("agent", "Vik"), "Hello"));
		assert.ok(isFromAgent(by("plugin", "Kurowire"), BATCH()));
		assert.ok(isFromAgent(by("plugin", "Kurowire"), "[Answer to task ehvociop: Look]\n\nDone."));
		for (const [kind, name, text] of [
			["person", "Ghost", "[Task ehvociop] Look"],
			["plugin", "Daemon: Issues", BATCH()],
			["plugin", "Kurowire", "What you left running has ended."],
			["plugin", "Other", BATCH()],
			["subagent", "scout", "Done."],
		] as const) {
			assert.equal(isFromAgent(by(kind, name), text), false, `${kind} ${name}`);
		}
	});
	it("has all titles of several answers, though only the beginning of them is kept", () => {
		const long = BATCH("It took a while. ".repeat(300));
		assert.equal(line(beginningOf(long, 1500)), line(long));
		const { rows } = endOf(view([input(long, KUROWIRE, 1)]), { conversation: ROOT_MAIN, isWhole: true });
		const [row] = rows;
		assert.ok(row?.kind === "asked" && row.more && line(row.text) === line(long));
	});
	it("takes the room of a line on its card, and not that of all it says", () => {
		const long = "So many words. ".repeat(90);
		const of = (author: object) =>
			endOf(view(Array.from({ length: 5 }, (_, n) => input(`${n} ${long}`, author, n))), {
				conversation: ROOT_MAIN,
				isWhole: true,
			});
		assert.equal(endOfRows(of(BOSS).rows, 700).rows.length, 5);
		assert.equal(endOfRows(of(GHOST).rows, 700).rows.length, 1);
	});
});
