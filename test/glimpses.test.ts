// What a card says of its agent in a glance: read from a conversation's feed.
import assert from "node:assert/strict";
import { after, beforeEach, describe, it } from "node:test";
import { glimpseOf } from "../glimpses.ts";
import { type Mood, moodOf, SMALL_EYES } from "../kuro.ts";
import "./proof.ts";
import type { Data } from "../kurowire.ts";
import { doing } from "../kurowire.ts";
import { makerOf, modelWords } from "../makers.ts";
import { linkedLines } from "../paths.ts";
import { StatusStore } from "../stores/statuses.ts";
import { lasted } from "../time.ts";
import { toolWords, usingOf } from "../tool-words.ts";
import { costWords, plainLines, plainWords } from "../words.ts";
import { answer, BOSS, call, GHOST, input, KUROWIRE, text, view } from "./entries.ts";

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
				stepAt: 0,
				inScript: false,
				said: "",
				tokens: 1200,
				cost: 3,
			},
		);
		assert.ok(!JSON.stringify(seen).includes("Done"));
	});
	it("says how what it said last of that begins while it works, and nothing it said before that", () => {
		const said = (...words: string[]) => {
			const answers = words.map((each, n) => answer([text(each), call(`c${n}`, "bash")], { at: 20_000 + n }));
			const entries = [
				input("Before.", GHOST, 1000),
				answer([text("Old.")], { at: 2000 }),
				input("Go", GHOST, 9000),
			];
			return glimpseOf(view([...entries, ...answers], { "pi.live": { run: {} } })).said;
		};
		assert.deepEqual(
			[said(), said("First **the map**.", " "), said("First.", "Then.")],
			["", "First **the map**.", "Then."],
		);
		assert.ok(said("Again and again. ".repeat(900)).length <= 301);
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
		assert.deepEqual([running.stepAt, running.inScript], [2000, false]);
		const nested = seen({
			run: {},
			nestedTools: [{ name: "read", status: "running", arguments: { path: "/a/b/src/date.ts" } }],
		});
		assert.deepEqual([nested.now, nested.using], ["Reading src/date.ts", ["run", "read"]]);
		assert.deepEqual([nested.stepAt, nested.inScript], [2000, true]);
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
		for (const [markdown, words] of [
			["`drift`: friends in the **water**", "drift: friends in the water"],
			["See [the issue](https://example.com/a_b) and [`words.ts`](words.ts).", "See the issue and words.ts."],
			["Read [the plan](https://exam…", "Read the plan"],
			["***Both***, ~~gone~~, __strong__ and *one*", "Both, gone, strong and one"],
			["`__init__` and `a * b * c` are code", "__init__ and a * b * c are code"],
			["src/**/*.ts, my__name, 2 ** 3 and _private_name", "src/**/*.ts, my__name, 2 ** 3 and _private_name"],
			["[x] is no link, and `this never ends", "[x] is no link, and `this never ends"],
			["See [the wiki](https://en.wikipedia.org/wiki/Swift_(bird)), please", "See the wiki, please"],
			["Rename my\\_name to \\*name\\*, not `\\_name`", "Rename my_name to *name*, not \\_name"],
			["", ""],
		] as const) {
			assert.equal(plainWords(markdown), words);
		}
	});
	it("keep their lines, and where a link leads, in what is read", () => {
		assert.equal(
			plainLines("**Which** one?\n\n- [A](https://a.example/x)\n- `B`"),
			"Which one?\n\nA (https://a.example/x)\nB",
		);
	});
	it("are found at once in a long text", () => {
		const began = performance.now();
		for (const part of ["[", "*a ", "`", "**", "_", "[a](", "# ", " ", "\n", "|", "-"]) {
			plainWords(`${part.repeat(5000)}x`);
		}
		assert.ok(performance.now() - began < 2000, `it took ${performance.now() - began} ms`);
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

describe("an answer the person has on the screen", () => {
	const status = (answeredAt: number) =>
		({ run: "idle", runs: false, reason: "", answeredAt, touchedAt: 0, main: undefined }) as const;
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
		const tasks = ways.map(([from, to]) => ({ from, to, state: "open", title: `For ${to}`, at: 1, endedAt: null }));
		const statuses = new StatusStore();
		return doing({ data: { agents, cells, tasks, questions: [] } as unknown as Data, statuses }, id).words;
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

describe("what leads somewhere in a question's words", () => {
	/** The words, with what leads somewhere as `<words|where>`. */
	const of = (markdown: string) =>
		linkedLines(markdown)
			.map((piece) => {
				if (typeof piece === "string") {
					return piece;
				}
				const { words, to } = piece;
				return `<${words}|${"web" in to ? to.web : [to.file, ...(to.line === undefined ? [] : [to.line])].join(" ")}>`;
			})
			.join("");
	it("is a path and a link, in signs or as they stand, and the sentence around them stays", () => {
		const all = [
			["Is `docs/a.md` right?", "Is <docs/a.md|docs/a.md> right?"],
			["See /Users/ann/shop/plan.md, then say.", "See </Users/ann/shop/plan.md|/Users/ann/shop/plan.md>, then say."],
			["Open ~/notes.md or ./src/a.ts:12.", "Open <~/notes.md|~/notes.md> or <./src/a.ts:12|./src/a.ts 12>."],
			["(docs/a.md#L3-L9)", "(<docs/a.md#L3-L9|docs/a.md 3>)"],
			["Like [this **one**](https://example.com/a_(b))?", "Like <this one|https://example.com/a_(b)>?"],
			["Like [`a.ts`](src/a.ts)?", "Like <a.ts|src/a.ts>?"],
			[
				"At https://example.com/x?y=1. (Or https://a.b/c)",
				"At <https://example.com/x?y=1|https://example.com/x?y=1>. (Or <https://a.b/c|https://a.b/c>)",
			],
			["**Which** folder: `src/`?\nOr not", "Which folder: <src/|src/>?\nOr not"],
		] as const;
		for (const [markdown, said] of all) {
			assert.equal(of(markdown), said);
		}
	});
	it("is nothing else: what has none of it reads as before", () => {
		for (const words of [
			"Ship and/or wait, 1/2 of it, TCP/IP?",
			"Use `npm run check` or /new?",
			"## A heading\n- **one**\n- snake_case_name",
			"Is origin/main the one? At 9:30, e.g. today...",
			"See [the plan](#here) or javascript:alert(1)",
			"A [bad one](javascript:alert(1)) too",
		]) {
			assert.deepEqual(linkedLines(words).join(""), plainLines(words));
			assert.ok(
				linkedLines(words).every((piece) => typeof piece === "string"),
				words,
			);
		}
	});
});
