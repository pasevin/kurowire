// What a card says of its agent in a glance: read from a conversation's feed.
import assert from "node:assert/strict";
import { after, beforeEach, describe, it } from "node:test";
import type { ConversationView } from "@earendil-works/pi-roam/v1/web";
import { glimpseOf } from "../glimpses.ts";
import { type Mood, moodOf, SMALL_EYES } from "../kuro.ts";
import { sure } from "../sure.ts";
import "./proof.ts";
import type { Data } from "../kurowire.ts";
import { doing } from "../kurowire.ts";
import { makerOf, modelWords } from "../makers.ts";
import { StatusStore } from "../stores/statuses.ts";
import { Turns } from "../stores/turns.ts";
import { lasted } from "../time.ts";
import { toolWords, usingOf } from "../tool-words.ts";
import { costWords, plainWords } from "../words.ts";

const usage = (totalTokens: number) => ({ totalTokens, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
const answer = (content: object[], { tokens = 0, at = 0 } = {}) => ({
	kind: "pi.assistant",
	model: [{ role: "assistant", stopReason: "stop", content, usage: usage(tokens), timestamp: at }],
});
const text = (words: string) => ({ type: "text", text: words });
const call = (id: string, name: string, args: object = {}) => ({ type: "toolCall", id, name, arguments: args });
/** An input as the harness commits it: a sender block, then the words. */
const input = (words: string, author: object, at = 0) => ({
	kind: "pi.harness.input",
	data: { author },
	model: [
		{
			role: "user",
			timestamp: at,
			content: [text(`<sender kind="${"kind" in author ? author.kind : ""}"/>`), text(words)],
		},
	],
});
const GHOST = { kind: "person", person: "p", name: "Ghost" };
const BOSS = { kind: "agent", session: "s", name: "Boss" };
const KUROWIRE = { kind: "plugin", plugin: "pasevin.kurowire", name: "Kurowire" };
// Only what a glimpse reads.
const view = (entries: object[], docs: object = {}) =>
	({ entries: entries.map((entry, id) => ({ id, ...entry })), docs }) as unknown as ConversationView;

describe("a glimpse", () => {
	it("says what a person asked for, how long it took, what it cost, and nothing it said", () => {
		const seen = glimpseOf(
			view(
				[
					input("Before this.", GHOST, 1000),
					answer([text("Old.")], { at: 2000 }),
					input("## Launch the **pricing** page\n\nBy Friday.", GHOST, 10_000),
					answer([call("1", "read")], { at: 11_000 }),
					answer([call("2", "bash"), call("3", "bash")], { at: 12_000 }),
					answer([text("**Done.** See the page.")], { tokens: 1200, at: 25_000 }),
				],
				{ "pi.usage": { models: { a: { cost: { total: 0.02 } } }, tools: { b: { cost: { total: 0.01 } } } } },
			),
		);
		assert.deepEqual(
			{ ...seen, cost: Math.round(seen.cost * 100) },
			{
				job: "Launch the pricing page · By Friday.",
				startedAt: 10_000,
				endedAt: 25_000,
				using: ["read", "run"],
				now: "",
				tokens: 1200,
				cost: 3,
			},
		);
		assert.ok(!JSON.stringify(seen).includes("Done"));
	});
	it("takes a task by its title, and keeps the job while answers and other agents' words come in", () => {
		const seen = glimpseOf(
			view([
				input("[Task z1] Fix the date bug\n\nLook at src/date.ts.", BOSS, 5000),
				input("By the way, it is urgent.", BOSS, 6000),
				input("[Answer to task z2: Read the logs]\n\nRead.", BOSS, 7000),
				input("All 3 tasks of this batch are back.\n\n## [Answer to task z3: x]", KUROWIRE, 8000),
				answer([text("Fixed.")], { at: 9000 }),
			]),
		);
		assert.deepEqual([seen.job, seen.startedAt, seen.endedAt], ["Fix the date bug", 5000, 9000]);
	});
	it("has not ended while it runs, and says what runs now", () => {
		const entries = [
			input("Go", GHOST, 1000),
			answer([call("c1", "bash", { command: "npm test\necho ok" })], { at: 2000 }),
		];
		const seen = (live: object) => glimpseOf(view(entries, { "pi.live": live }));
		const running = seen({ run: {}, tools: [{ callId: "c1", name: "bash", status: "running" }] });
		assert.deepEqual([running.now, running.endedAt, running.using], ["$ npm test", 0, ["run"]]);
		const nested = seen({
			run: {},
			nestedTools: [{ name: "read", status: "running", arguments: { path: "/a/b/src/date.ts" } }],
		});
		assert.deepEqual([nested.now, nested.using], ["Reading src/date.ts", ["run", "read"]]);
		assert.equal(
			seen({ run: {}, generation: { message: { content: [text("Secret words")] } } }).now,
			"Writing its answer",
		);
		assert.equal(seen({ run: {} }).now, "Thinking");
		assert.equal(seen({}).now, "");
	});
	it("knows no job where it was asked further back than what was read", () => {
		const seen = glimpseOf(view([answer([text("Still at it.")], { at: 3000 })]));
		assert.deepEqual([seen.job, seen.startedAt], ["", 0]);
	});
});

it("tells tools apart by what they are for", () => {
	const of = ["bash", "grep", "write", "codemode", "assign_task", "mcp__x__web_search", "mcp__github__create_issue"];
	assert.deepEqual(of.map(usingOf), ["run", "read", "edit", "script", "crew", "web", "plug"]);
	assert.equal(usingOf("report_status"), undefined);
});

it("says how long something took", () => {
	assert.deepEqual([400, 45_000, 78_000, 3_600_000 * 2 + 240_000, 86_400_000 * 3].map(lasted), [
		"0s",
		"45s",
		"1m 18s",
		"2h 4m",
		"3d",
	]);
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
	it("know who makes a model by its id, whatever it comes through", () => {
		const makers = [
			"claude-opus-5-6",
			"us.anthropic.claude-opus-5-6-v1",
			"openai/gpt-6.2-sol",
			"o5",
			"google/gemini-4-neon",
			"grok-4.7",
			"MiniMax-M3",
			"faux-1",
			"solo-3",
		].map((id) => makerOf(id)?.name);
		assert.deepEqual(makers, [
			"Anthropic",
			"Anthropic",
			"OpenAI",
			"OpenAI",
			"Google",
			"xAI",
			"MiniMax",
			undefined,
			undefined,
		]);
	});
});

it("has a look of its own for each thing an agent does", () => {
	const looks: readonly Mood[] = (
		[
			["working", true],
			["waiting", true],
			["needs", true],
			["failed", true],
			["answered", true],
			["idle", false],
			["idle", true],
		] as const
	).map(([tone, answered]) => moodOf(tone, answered));
	assert.deepEqual(looks, ["works", "waits", "calls", "hurt", "glad", "awake", "asleep"]);
	assert.equal(moodOf("stopped", true), "asleep");
	assert.equal(new Set(looks.map((mood) => SMALL_EYES[mood])).size, looks.length);
});

it("gives turns to a few at once, in the order asked", () => {
	const turns = new Turns();
	const leave = ["a", "b", "c", "d"].map((id) => turns.join(id));
	assert.deepEqual(
		["a", "c", "d"].map((id) => turns.has(id)),
		[true, true, false],
	);
	sure(leave[0])();
	assert.deepEqual([turns.has("a"), turns.has("d")], [false, true]);
});

describe("an answer the person has on the screen", () => {
	const status = (answeredAt: number) => ({ run: "idle", reason: "", answeredAt, main: undefined }) as const;
	/** What this device keeps, for one test. */
	const kept = new Map<string, string>();
	const storage = {
		getItem: (key: string) => kept.get(key) ?? null,
		setItem: (key: string, value: string) => void kept.set(key, value),
	};
	const before = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
	beforeEach(() => {
		kept.clear();
		Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
	});
	after(() => Object.defineProperty(globalThis, "localStorage", before ?? { configurable: true, value: undefined }));

	it("is seen, though its session's row says only later that there is one", () => {
		const store = new StatusStore();
		store.set("ann", status(1000));
		store.seen("ann", 2000);
		store.set("ann", status(2000));
		assert.equal(store.of("ann").activity, "idle");
	});
	it("leaves a newer one to be seen", () => {
		const store = new StatusStore();
		store.set("ann", status(1000));
		store.set("ann", status(3000));
		store.seen("ann", 2000);
		assert.equal(store.of("ann").activity, "answered");
		store.seen("ann", 3000);
		assert.equal(store.of("ann").activity, "idle");
	});
});

describe("what an agent waits on", () => {
	const agents = [
		{ id: "boss", name: "Boss", cell: null },
		{ id: "ann", name: "Ann", cell: "team" },
		{ id: "bob", name: "Bob", cell: "team" },
		{ id: "cy", name: "Cy", cell: null },
		{ id: "dee", name: "Dee", cell: null },
	];
	const cells = [{ id: "team", name: "Team" }];
	/** What `id` does while these tasks are open, each from one to another. */
	const does = (id: string, ...ways: readonly (readonly [from: string, to: string])[]) => {
		const tasks = ways.map(([from, to]) => ({ from, to, state: "open", title: `For ${to}` }));
		const statuses = new StatusStore();
		return doing({ data: { agents, cells, tasks } as unknown as Data, statuses }, id).words;
	};

	it("is called by its name, and one in another cell by the cell's", () => {
		assert.equal(does("boss", ["boss", "cy"]), "Waiting on Cy");
		assert.equal(does("boss", ["boss", "ann"], ["boss", "bob"]), "Waiting on Team");
		assert.equal(does("ann", ["ann", "bob"]), "Waiting on Bob");
	});
	it("is counted where they are many, and is itself what comes next where it has work", () => {
		assert.equal(does("boss", ["boss", "ann"], ["boss", "cy"]), "Waiting on Team and Cy");
		assert.equal(does("boss", ["boss", "ann"], ["boss", "cy"], ["boss", "dee"]), "Waiting on 3 agents");
		assert.equal(does("cy", ["boss", "cy"]), "Next: For cy");
		assert.equal(does("dee"), "Ready");
	});
});
