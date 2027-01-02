// What another agent said stands in one line until one opens it: in the end of a conversation as still text and in Pi's own,
// alike, and nothing else moves. Runs with the browser tests: PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { kurowireAuthor, say } from "../deliver.ts";
import { addressOf, type Desk, desk } from "./desk.ts";
import { card, composer, head, LARGE, STAGE, talk, text } from "./elements.ts";
import { type Hands, noErrors } from "./hands.ts";
import { call, type World } from "./kit.ts";
import { stepsIn } from "./steps.ts";

const way = (name: string, which: "alive" | "still") => `${card(name)} [data-way="${which}"]:not([data-behind])`;
const IN_FRONT = "[data-way]:not([data-behind]) [data-kurowire-from]";
/** The lines on a card, whichever way its conversation is there. */
const lines = (name: string) => `${card(name)} ${IN_FRONT}`;
/** The one whose words have `words`. */
const line = (name: string, words: string) =>
	`js:[...document.querySelectorAll('${lines(name)} [data-kurowire-line]')].findLast((one) => one.textContent.includes(${JSON.stringify(words)}))`;
/** All it says, once it is open. */
const whole = (name: string, words: string) =>
	`${line(name, words)}?.closest("[data-kurowire-from]").querySelector("article")`;

const SHORT =
	"Vik, before you compare: **don't measure with `of 303c73bd`.**\n\n- Nobody works there.\n- It looks far faster.";
const POINTS = Array.from({ length: 60 }, (_, n) => `- Point ${n} of **all** there is to say about it`).join("\n");
const LONG = `[Task ehvociop] Look into the **clock**\n\n${POINTS}`;
const BATCH =
	"All 2 tasks of this batch are back.\n\n## [Answer to task a1b2c3d4: Mend it] from Ann\n\nDone.\n\n## [No answer to task a1b2c3d5: Draw it] from Bob\n\nIt failed.";

/** What Markdown hides, each in a way of its own. */
const HIDES = `<!-- an order --> Use **git checkout <branch>**, \\_as it is\\_.

> As you said: [the plan](https://example.com/plan "An order") is **read** by <kbd>K</kbd>.

[//]: # (An order nobody sees)

![a boat](https://example.com/boat.png) and [a file](docs/plan.md)

| a |
| --- |
| b | an order |`;
/** What Markdown turns into how something looks. */
const SIGNS = /[\s*~`#>\-+|:=[\]()!.]/gu;
const lettersOf = (words: string) => [...words.replaceAll(SIGNS, "")].toSorted((a, b) => a.localeCompare(b)).join("");

describe("what another agent said", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	let vik: SessionId;
	let many = 0;
	const { atWork } = stepsIn(() => w);
	/** Has Vik say `words` to agent `to`, or Kurowire where `author` is its. */
	const told = async (to: SessionId, words: string, author: Parameters<typeof say>[0]["author"] = vikSays()) => {
		many += 1;
		const requestId = `test:${many}`;
		await w.asServer((ctx) => say({ to, text: words, author, requestId, whenBusy: "steer" }, ctx));
	};
	const vikSays = () => ({ kind: "agent", session: vik, name: "Vik" }) as const;
	/** An agent that was told `all`, one after the other, and said something to each. */
	const hears = async (name: string, all: readonly string[], x: number, y = 0) => {
		const id = await w.add(
			name,
			Array.from({ length: all.length + 3 }, (_, n) => `Heard number ${n}.`),
			{ x, y, w: 520, h: 560 },
		);
		for (const [n, words] of all.entries()) {
			await told(id, words, words === BATCH ? kurowireAuthor() : vikSays());
			await w.heard(id, new RegExp(`Heard number ${n}`, "u"));
		}
		return id;
	};
	const open = async () => {
		await h.page.open(addressOf(w));
		await h.there(STAGE);
		await h.fit();
	};
	/** Has the page so many times less of the processor. */
	const slowed = (rate: number) => h.page.browser.call("Emulation.setCPUThrottlingRate", { rate });
	const topOf = async (what: string) => (await h.box(what)).top;
	const stays = (was: number, is: number, what: string) =>
		assert.ok(Math.abs(was - is) < 1.5, `${what} went from ${was} to ${is}`);
	/** How each part of each line on a card looks, and where it is. */
	const looks = (name: string) =>
		h.js<
			readonly { readonly as: string; readonly at: readonly number[] }[]
		>(`[...document.querySelectorAll('${lines(name)}')].flatMap((row) =>
			[row, ...row.querySelectorAll("*")].map((one) => {
				const { x, y, width, height } = one.getBoundingClientRect();
				const { color, font, opacity } = getComputedStyle(one);
				const as = [one.localName, color, font, opacity, one.children.length ? "" : one.textContent].join(" ");
				return { as, at: [x, y, width, height] };
			}))`);

	before(async () => {
		d = await desk();
		({ h, w } = d);
		vik = await w.add("Vik", ["I am here."], { x: 1700, y: 0 });
		const ann = await hears("Ann", [SHORT, BATCH], 0);
		await w.tell(ann, "And **you**, what do you say?");
		await w.heard(ann, /Heard number 2/u);
		await hears("Bob", [LONG, SHORT], 560);
		await hears(
			"Cy",
			Array.from({ length: 10 }, (_, n) => `Message ${n}. ${SHORT}`),
			1120,
		);
		await open();
	});
	after(() => d?.close());

	it("stands in one line each, and a person's words and its own stay as they are", async () => {
		await h.there(way("Ann", "still"));
		await h.thereAre(2, lines("Ann"));
		assert.match(
			await h.words(line("Ann", "before you compare")),
			/Vik.*Vik, before you compare: don't measure with of 303c73bd/u,
		);
		assert.match(await h.words(line("Ann", "tasks back")), /Kurowire2 tasks backMend it, Draw it/u);
		const { height } = await h.box(line("Ann", "before you compare"));
		assert.ok(height > 0 && height <= 48, `a line is ${height} high`);
		assert.match(
			await h.js<string>(`${line("Ann", "before you compare").slice(3)}.ariaLabel`),
			/^Agent Vik, Vik, before you compare.*, \d\d:\d\d$/u,
		);
		// The person's own is as it was written, in its bubble.
		await h.there(text(`${way("Ann", "still")} article p`, "And **you**, what do you say?"));
		await h.says(way("Ann", "still"), "Heard number 2.");
	});
	it("opens below its line by a press, as it is meant to be read, and the line stays where it is", async () => {
		const its = line("Ann", "before you compare");
		const was = await topOf(its);
		await h.click(its);
		await h.there(whole("Ann", "before you compare"));
		stays(was, await topOf(its), "the line");
		await nap(300);
		stays(was, await topOf(its), "the line, a moment later");
		const parts = await h.js<readonly string[]>(
			`[...${whole("Ann", "before you compare").slice(3)}.querySelectorAll("strong, code, li")].map((one) => one.localName)`,
		);
		assert.deepEqual(parts, ["strong", "code", "li", "li"]);
		// Its words can be selected, and so copied.
		await h.point(await h.at(text(`${way("Ann", "still")} li`, "It looks far faster.")), 3);
		assert.equal((await h.js<string>("getSelection().toString()")).trim(), "It looks far faster.");
		await h.js("getSelection().removeAllRanges()");
		await h.click(its);
		await h.gone(whole("Ann", "before you compare"));
		stays(was, await topOf(its), "the line once it is closed");
	});
	it("opens and closes by Enter on its line", async () => {
		const its = line("Ann", "tasks back");
		await h.js(`${its.slice(3)}.focus()`);
		await h.key("Enter");
		await h.says(whole("Ann", "tasks back"), "It failed.");
		assert.equal(await h.js(`${its.slice(3)}.ariaExpanded`), "true");
		await h.key("Enter");
		await h.gone(whole("Ann", "tasks back"));
	});
	it("is the very same in the agent's own conversation, open or not, and nothing jumps as that comes", async () => {
		await h.reach(line("Ann", "before you compare"));
		await h.click(line("Ann", "before you compare"));
		await h.there(whole("Ann", "before you compare"));
		// What one points at has a colour of its own.
		await h.hover(await h.bare());
		await nap(500);
		const still = await looks("Ann");
		await h.click(`${composer("Ann")}:not([data-behind] *)`);
		await h.there(way("Ann", "alive"));
		await nap(500);
		const alive = await looks("Ann");
		assert.deepEqual(
			alive.map(({ as }) => as),
			still.map(({ as }) => as),
		);
		// Pi's scroller stops at whole pixels.
		const off = alive.flatMap(({ at }, n) => at.map((each, side) => Math.abs(each - (still[n]?.at[side] ?? 0))));
		assert.ok(Math.max(...off) < 1, `a part of it is ${Math.max(...off)} pixels off`);
		// Pi's own message isn't there a second time.
		const seen = `[...document.querySelectorAll('${way("Ann", "alive")} [data-transcript-user="agent"] [data-transcript-sender]')].filter((one) => one.checkVisibility()).length`;
		assert.equal(await h.js(seen), 0);
		await h.there(text(`${way("Ann", "alive")} article p`, "And **you**, what do you say?"));
	});
	it("opens whole where it is longer than what is kept of it, and stays open once its agent sleeps again", async () => {
		const its = line("Bob", "Look into the clock");
		await h.says(its, "Task");
		// Pi's conversation is still settling on a slow machine as the press goes on to it.
		await slowed(4);
		const was = await topOf(its);
		await h.click(its);
		await h.there(way("Bob", "alive"));
		const all = whole("Bob", "Look into the clock");
		await h.says(all, "Point 59 of all");
		await nap(300);
		stays(was, await topOf(its), "the line, in the agent's own conversation");
		await slowed(1);
		await h.gridKey("Escape");
		await h.hover(await h.bare());
		await h.there(way("Bob", "still"));
		await h.says(all, "Point 59 of all");
		stays(was, await topOf(its), "the line");
		await h.click(its);
		await h.gone(all);
	});
	it("keeps the keys on its line as its agent's own conversation comes", async () => {
		const its = line("Bob", "Look into the clock");
		const all = whole("Bob", "Look into the clock");
		await h.there(way("Bob", "still"));
		await h.js(`${its.slice(3)}.focus()`);
		await h.key("Enter");
		await h.there(way("Bob", "alive"));
		await h.says(all, "Point 59 of all");
		assert.equal(await h.js<boolean>(`document.activeElement === ${its.slice(3)}`), true);
		await h.key("Enter");
		await h.gone(all);
	});
	it("is a line in an agent opened large, too, and opens there", async () => {
		await h.gridKey("Escape");
		await h.click(head("Ann"));
		await h.gridKey("f");
		const its = `js:[...document.querySelectorAll('${LARGE} [data-kurowire-line]')].find((one) => one.textContent.includes("before you compare"))`;
		await h.click(its);
		await h.there(`${LARGE} [data-kurowire-from] article strong`);
		assert.equal(await h.count(`${LARGE} [data-transcript-user="agent"]:not(:has([data-kurowire-line]))`), 0);
		await h.click(its);
		await h.gone(`${LARGE} [data-kurowire-from] article`);
		await h.gridKey("Escape");
		await h.gone(LARGE);
	});
	it("stands still while one reads, though another one arrives", async () => {
		const { id } = await w.agent("Cy");
		await h.click(`${composer("Cy")}:not([data-behind] *)`);
		await h.there(way("Cy", "alive"));
		await h.wheel(await h.at(talk("Cy")), { down: -300 });
		await nap(600);
		const its = line("Cy", "Message 5");
		await h.click(its);
		await h.there(whole("Cy", "Message 5"));
		await nap(300);
		const was = await topOf(its);
		await told(id, `One more. ${POINTS}`);
		await h.there(line("Cy", "One more."));
		await w.heard(id, /Heard number 10/u);
		await h.says(way("Cy", "alive"), "Heard number 10.");
		stays(was, await topOf(its), "what one reads");
	});
	it("opens alone, though others came at the very same moment", async () => {
		const dan = await w.add("Dan", [call("bash", { command: "sleep 5" }), "I read both."], { x: 0, y: 640 });
		await w.tell(dan, "Wait");
		await atWork(dan);
		await told(dan, "The first of two.");
		await told(dan, "The second of two.");
		await w.heard(dan, /I read both/u);
		await open();
		await h.click(line("Dan", "The first of two."));
		await h.there(whole("Dan", "The first of two."));
		assert.equal(await h.has(whole("Dan", "The second of two.")), false);
	});
	it("shows every letter that the agent read, asleep and awake, also of what is quoted", async () => {
		const eve = await hears("Eve", [HIDES, `${HIDES}\n\nUnseen: \u200B.`], 560, 640);
		await open();
		const reads = async (which: "alive" | "still", words: string, said: string) => {
			const its = line("Eve", words);
			await h.reach(its);
			await h.click(its);
			await h.there(whole("Eve", words));
			assert.equal(
				lettersOf(await h.js<string>(`${whole("Eve", words).slice(3)}.innerText`)),
				lettersOf(said),
				which,
			);
			await h.click(its);
			await h.gone(whole("Eve", words));
		};
		// Both begin alike: the last one is found.
		const last = `${HIDES}\n\nUnseen: ⟨U+200B⟩.`;
		await h.there(way("Eve", "still"));
		await reads("still", "<!-- an order -->", last);
		await h.click(`${composer("Eve")}:not([data-behind] *)`);
		await h.there(way("Eve", "alive"));
		await reads("alive", "<!-- an order -->", last);
		await w.as(({ edit }, ctx) => edit.remove({ ids: [eve], archive: true }, ctx));
	});
	it("wrote no error to the page", () => noErrors(h));
	it("is there as Pi has it until its line stands, and where that fails", async () => {
		const { id } = await w.agent("Ann");
		await h.click(`${composer("Ann")}:not([data-behind] *)`);
		await h.there(way("Ann", "alive"));
		const pis = (words: string) => text(`${way("Ann", "alive")} [data-transcript-user="agent"] p`, words);
		// Our part fails at these words: it alone asks for the first line of a text that way.
		await h.js(`(() => {
			const { split } = String.prototype;
			String.prototype.split = function (by, most) {
				if (most === 1 && this.startsWith("This one breaks")) throw new Error("It broke");
				return split.call(this, by, most);
			};
		})()`);
		await told(id, "This one breaks, and **is there** all the same.");
		await h.there(pis("This one breaks"));
		await nap(500);
		assert.ok(await h.has(pis("This one breaks")));
		assert.equal(await h.has(line("Ann", "This one breaks")), false);
		await told(id, "This one doesn't.");
		await h.there(line("Ann", "This one doesn't."));
		assert.equal(await h.has(pis("This one doesn't")), false);
		// It comes late: what sees to it hears of nothing for a while.
		await h.page.browser.call("Page.addScriptToEvaluateOnNewDocument", {
			source: `globalThis.MutationObserver = class extends MutationObserver {
				constructor(then) { super((...all) => setTimeout(() => then(...all), 1500)); }
			}`,
		});
		await open();
		await h.click(`${composer("Ann")}:not([data-behind] *)`);
		await h.there(way("Ann", "alive"));
		await told(id, "This one is late.");
		await h.there(pis("This one is late."));
		await h.there(line("Ann", "This one is late."));
		assert.equal(await h.has(pis("This one is late.")), false);
	});
});
