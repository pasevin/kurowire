// What a card says of its agent in a glance: read from a conversation's feed.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ConversationView } from "@earendil-works/pi-roam/v1/web";
import { costWords, glimpseOf, modelWords, plainWords, Turns, toolWords } from "../glimpses.ts";

const usage = (totalTokens: number) => ({ totalTokens, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
const answer = (content: object[], tokens = 0) => ({
	model: [{ role: "assistant", stopReason: "stop", content, usage: usage(tokens) }],
});
const text = (words: string) => ({ type: "text", text: words });
const call = (id: string, name: string, args: object) => ({ type: "toolCall", id, name, arguments: args });
// Only what a glimpse reads.
const view = (entries: object[], docs: object = {}) =>
	({ entries: entries.map((entry, id) => ({ id, ...entry })), docs }) as unknown as ConversationView;

describe("a glimpse", () => {
	it("says the last answer, not a step on the way to it, with how full and how dear it is", () => {
		const seen = glimpseOf(
			view(
				[
					answer([text("Old.")], 90),
					{ model: [{ role: "user", content: "Go" }] },
					answer([text("**Done.**")], 1_200),
				],
				{
					"pi.usage": { models: { a: { cost: { total: 0.02 } } }, tools: { b: { cost: { total: 0.01 } } } },
				},
			),
		);
		assert.deepEqual(
			{ ...seen, cost: Math.round(seen.cost * 100) },
			{ now: "", said: "Done.", tokens: 1_200, cost: 3 },
		);
		const stepping = glimpseOf(
			view([answer([text("First.")], 5), answer([text("Let me look."), call("1", "bash", {})], 7)]),
		);
		assert.deepEqual([stepping.said, stepping.tokens], ["First.", 7]);
	});
	it("says what runs now: the call, what a script calls, the words it writes, or that it thinks", () => {
		const entries = [answer([call("c1", "bash", { command: "npm test\necho ok" })])];
		const now = (live: object) => glimpseOf(view(entries, { "pi.live": live })).now;
		assert.equal(now({ run: {}, tools: [{ callId: "c1", name: "bash", status: "running" }] }), "$ npm test");
		assert.equal(
			now({ run: {}, nestedTools: [{ name: "read", status: "running", arguments: { path: "/a/b/src/date.ts" } }] }),
			"Reading src/date.ts",
		);
		assert.equal(
			now({ run: {}, generation: { message: { content: [text("## Plan\n\nFirst, the tests.")] } } }),
			"Plan · First, the tests.",
		);
		assert.equal(now({ run: {} }), "Thinking");
		assert.equal(now({}), "");
	});
	it("shows the newest words of a long answer as it is written", () => {
		const long = Array.from({ length: 90 }, (_, n) => `word${n}`).join(" ");
		const { now } = glimpseOf(
			view([], { "pi.live": { run: {}, generation: { message: { content: [text(long)] } } } }),
		);
		assert.ok(now.startsWith("…word") && now.endsWith("word89") && now.length <= 161, now);
	});
});

describe("its words", () => {
	it("are plain, whatever Markdown they were", () => {
		assert.equal(
			plainWords(
				"# Result\n\n- **Two** _things_ in [the file](src/a.ts)\n- `code`\n\n```ts\nconst x = 1;\n```\n> quoted",
			),
			"Result · Two things in the file code quoted",
		);
		assert.equal(plainWords("## Only a heading"), "Only a heading");
		assert.equal(plainWords("snake_case_name stays, 2 * 3 * 4 too"), "snake_case_name stays, 2 * 3 * 4 too");
	});
	it("name a call by what it does", () => {
		assert.equal(toolWords("assign_task", { tasks: [{ to: "Mia", title: "Dates" }] }), "Assigning Mia: Dates");
		assert.equal(toolWords("assign_task", { tasks: [{}, {}, {}] }), "Assigning 3 tasks");
		assert.equal(toolWords("mcp__github__create_issue", {}), "Create issue");
	});
	it("name models and money shortly", () => {
		assert.equal(modelWords("Claude Haiku 5.5"), "Haiku 5.5");
		assert.equal(modelWords("claude-haiku-5-5"), "Haiku 5.5");
		assert.deepEqual([0, 0.004, 1.239, 250.4].map(costWords), ["", "<$0.01", "$1.24", "$250"]);
	});
});

it("gives turns to a few at once, in the order asked", () => {
	const turns = new Turns();
	const leave = ["a", "b", "c", "d"].map((id) => turns.join(id));
	assert.deepEqual(
		["a", "c", "d"].map((id) => turns.has(id)),
		[true, true, false],
	);
	leave[0]!();
	assert.deepEqual([turns.has("a"), turns.has("d")], [false, true]);
});
