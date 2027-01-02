// A person answers what agents ask: on the card, by the keys, in an agent opened large, in a cell, in its session on a
// phone and in Pi's Inbox. Runs with the browser tests: PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import { BACKGROUND_CONTEXT as context, type SessionId, until } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP, targetPath } from "@earendil-works/pi-roam/v1/testing";
import { Asking } from "../questions/asking-contract.ts";
import type { Matter } from "../questions/kept.ts";
import { sure } from "../sure.ts";
import { addressOf, type Desk, desk } from "./desk.ts";
import { card, collapsed, found, head, LARGE, READER, sectorRow, text } from "./elements.ts";
import { type Hands, noErrors } from "./hands.ts";
import { call, script, type World } from "./kit.ts";

const ROLES: Matter = {
	about: "Roles",
	questions: [
		{
			question: "Where does a new role start?",
			because: "It can be moved later, either way.",
			choices: ["In this project", "In all projects"],
			suggested: ["In this project"],
		},
		{ question: "Which of these go in?", choices: ["Notes", "Cells", "Rings"], several: true, suggested: ["Cells"] },
		{ question: "What is it called?" },
	],
};
const RINGS: Matter = {
	about: "Rings",
	look: [
		{ name: "Two rings", at: "https://example.com/rings" },
		{ name: "The notes", at: "a.txt" },
	],
	questions: [{ question: "Is the right one smoother?", choices: ["New is good", "Still choppy"], suggested: [] }],
};
const NOTHING = { picks: [], words: "" };
const ask = (matter: Matter) => call("ask_person", matter as never);
const form = (name: string, within = card(name)) => `${within} [data-kurowire-questions]`;
const choice = (name: string, words: string) => `${form(name)} [data-kurowire-choice="${words}"]`;
const button = (name: string, which: string) => `${form(name)} [data-kurowire-${which}]`;
/** What is picked and written in the form `of`. */
const filled = (of: string) => `(() => {
	const form = document.querySelector(${JSON.stringify(of)});
	return form && [
		...[...form.querySelectorAll(":checked")].map((one) => one.closest("label").dataset.kurowireChoice),
		...[...form.querySelectorAll("textarea")].map((one) => one.value).filter((words) => words !== ""),
	].join(" | ");
})()`;

describe("questions of agents", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	const start = async (how: Parameters<typeof desk>[0] = {}) => {
		d = await desk(how);
		({ h, w } = d);
	};
	const close = () => d?.close();
	/** Presses `what` in a form, scrolled to first. */
	const presses = async (what: string) => {
		await h.there(what);
		await h.js(`(() => {
			const it = document.querySelector(${JSON.stringify(what)});
			const scroller = it.closest("[data-transcript-scroller], [data-kurowire-still]");
			if (scroller !== null) {
				const [at, all] = [it.getBoundingClientRect(), scroller.getBoundingClientRect()];
				if (at.top < all.top + 50 || at.bottom > all.bottom - 60) scroller.scrollTop += at.top - all.top - all.height / 3;
			}
		})()`);
		await nap(100);
		await h.click(what);
	};
	/** An agent called `name` that asks `matter` and then answers `then`. */
	const asker = async (name: string, matter: Matter, ...then: string[]) => {
		const x = (await w.agents()).length * 520;
		const id = await w.add(name, [ask(matter), "I've asked.", ...then], { x, y: 0 });
		await w.tell(id, "Go");
		await w.heard(id, /I've asked/u);
		// Until then the form sees to its place itself, unless a person moves it.
		await nap(1100);
		return id;
	};
	const reads = async (what: string, words: string) => {
		for (let tries = 0; tries < 50 && (await h.js(filled(what))) !== words; tries++) {
			await nap(100);
		}
		assert.equal(await h.js(filled(what)), words);
	};

	describe("on their cards", () => {
		let ann: SessionId;
		before(async () => {
			await start();
			ann = await asker("Ann", ROLES, "Two of three.", "All there.");
		});
		after(close);

		it("show at once that one waits: its card, the count at the top, its sector and Pi's sidebar", async () => {
			await h.there(`${card("Ann")}[data-tone="needs"]`);
			await h.there(`${card("Ann")} [data-kurowire-pill="Needs you"]`);
			await h.there(`${card("Ann")} [data-kurowire-mood="calls"]`);
			await h.there(text("[data-kurowire-next]", "1 for you"));
			await h.says(sectorRow("Core"), "Ann needs you");
			await h.there("[data-kurowire-folder-status=needs]");
			await h.click("[data-kurowire-folder]");
			await h.there(`[data-kurowire-folder-item="${ann}"] [data-kurowire-needs]`);
			assert.equal(await h.js(`document.querySelectorAll(${JSON.stringify(form("Ann"))}).length`), 1, "asked twice");
		});

		it("are answered by a press, some of them now, and keep the rest", async () => {
			await presses(choice("Ann", "In all projects"));
			await presses(choice("Ann", "Notes"));
			await presses(choice("Ann", "Rings"));
			await reads(form("Ann"), "In all projects | Notes | Rings");
			// A picked one is let go by another press.
			await presses(choice("Ann", "In all projects"));
			await reads(form("Ann"), "Notes | Rings");
			await presses(button("Ann", "suggested"));
			await reads(form("Ann"), "In this project | Notes | Rings");
			await h.there(text(button("Ann", "send"), "Send 2 of 3"));
			await presses(button("Ann", "send"));
			await w.heard(ann, /new role start\? In this project\n2\. Which of these go in\? Notes, Rings\nNot answered/u);
			await h.there(text(`${card("Ann")} [data-kurowire-dock] header`, "Roles1 left of 3"));
			await h.there(text(`${card("Ann")} p`, "Two of three."));
		});

		it("take one's own words, and nothing where there is nothing said", async () => {
			await presses(button("Ann", "send"));
			await h.there(text(`${form("Ann")} output`, "Pick something, or write"));
			await presses(`${form("Ann")} textarea`);
			await h.write("Nemo");
			await h.key("Enter");
			await h.there(`${button("Ann", "send")}:focus`);
			await h.key("Enter");
			await w.heard(ann, /What is it called\? “Nemo”/u);
			await h.gone(`${card("Ann")} [data-kurowire-dock]`);
			await h.gone(`${card("Ann")}[data-tone="needs"]`);
			await h.see(`!${found(sectorRow("Core"))}.textContent.includes("needs you")`);
			await h.gone("[data-kurowire-needs]");
		});

		it("are answered by the keys alone: to it with a full stop, numbers, Enter, letters, and sent", async () => {
			const bob = await asker("Bob", ROLES, "Thanks.");
			await h.gridKey(".");
			await h.there(`${form("Bob")} [data-question="0"] input:focus`);
			for (const key of ["2", "Enter", "1", "3", "Enter"]) {
				await h.key(key);
			}
			await h.write("Dory");
			await reads(form("Bob"), "In all projects | Notes | Rings | Dory");
			// None of it did anything on the grid.
			await h.gone("[data-kurowire-dialog]");
			await h.key("Enter", { meta: true });
			await w.heard(bob, /In all projects\n[\s\S]*Notes, Rings\n[\s\S]*“Dory”/u);
		});

		it("begin one's own words with a letter, and give the keys back with Escape", async () => {
			const cy = await asker("Cy", ROLES, "Thanks.");
			await h.gridKey(".");
			await h.there(`${form("Cy")} [data-question="0"] input:focus`);
			await h.key("n");
			await h.write("either");
			await reads(form("Cy"), "neither");
			await h.key("Escape");
			await h.gridKey("n");
			await h.there("[data-kurowire-dialog=note]");
			await h.key("Escape");
			await h.gone("[data-kurowire-dialog]");
			await presses(button("Cy", "skip"));
			await w.heard(cy, /neither a yes nor a no/u);
		});

		it("have what to look at first, and one that goes on meanwhile stands there in a line", async () => {
			await asker("Dee", { ...RINGS, meanwhile: "measures it" });
			await h.there(`${card("Dee")} [data-kurowire-dock]`);
			await h.gone(form("Dee"));
			await h.gone(`${card("Dee")}[data-tone="needs"]`);
			await h.fit();
			await h.click(card("Dee"));
			await h.click(`${card("Dee")} [aria-label="Open Rings"]`);
			await h.there(`${form("Dee")} a[href="https://example.com/rings"]`);
			assert.match(await h.js(`document.querySelector(${JSON.stringify(form("Dee"))}).innerText`), /measures it/u);
			await h.click(`${card("Dee")} [aria-label="Fold Rings"]`);
			await h.gone(form("Dee"));
			await h.there(text(`${card("Dee")} [data-kurowire-dock] header`, "Rings"));
		});

		it("have their paths and links to press, in what is asked and in why, and nothing is answered by that", async () => {
			const gus = await asker("Gus", {
				about: "The plan",
				questions: [
					{
						question: "Is `a.txt` the right one, or what https://example.com/plan says?",
						because:
							"All of it stands in ~/plans/one.md and [the notes](a.txt:1), as [drawn](https://example.com/drawn).",
						choices: ["The file", "The page"],
						suggested: ["The file"],
					},
				],
			});
			await h.gridKey("/");
			await h.write("Gus");
			await h.key("Enter");
			await h.gone("[data-kurowire-dialog]");
			const its = form("Gus");
			await h.there(`${its} a[href="https://example.com/plan"][target="_blank"]`);
			await h.there(`${its} a[href="https://example.com/drawn"]`);
			await h.says(its, "Is a.txt the right one, or what https://example.com/plan says?");
			await h.says(its, "and the notes, as drawn.");
			// Pi's own links know no `~`.
			await h.there(`${its} [data-kurowire-file^="/"][data-kurowire-file$="/plans/one.md"]`);
			await h.shot("question-links");
			await presses(`${its} [data-question] p:nth-of-type(2) [data-kurowire-file="a.txt"]`);
			await h.there("[data-kurowire-dialog]");
			await h.see(
				`[...document.querySelectorAll("[data-kurowire-dialog]")].some((each) => /a\\.txt/.test(each.innerText))`,
			);
			await h.shot("question-link-opened");
			await h.key("Escape");
			await h.gone("[data-kurowire-dialog]");
			await presses(`${its} [data-question] p:first-of-type [data-kurowire-file="a.txt"]`);
			await h.there("[data-kurowire-dialog]");
			await h.key("Escape");
			await h.gone("[data-kurowire-dialog]");
			// By the keys, too.
			await h.focus(`${its} [data-question] p:first-of-type [data-kurowire-file="a.txt"]`);
			await h.key("Enter");
			await h.there("[data-kurowire-dialog]");
			await h.key("Escape");
			await h.gone("[data-kurowire-dialog]");
			assert.equal(await h.js(filled(its)), "");
			await w.as(({ edit }, ctx) => edit.remove({ ids: [gus], archive: true }, ctx));
		});

		it("take one's own words by a press, and a word on all of it", async () => {
			const fay = await asker("Fay", ROLES, "Thanks.");
			await h.gridKey("/");
			await h.write("Fay");
			await h.key("Enter");
			await h.gone("[data-kurowire-dialog]");
			await presses(`${form("Fay")} [data-question="0"] [data-kurowire-say]`);
			await h.write("Ask me each time");
			await presses(`${form("Fay")} [aria-label="To all of it"]`);
			await h.write("Keep it small");
			await reads(form("Fay"), "Ask me each time | Keep it small");
			await h.key("Enter");
			await h.there(`${button("Fay", "send")}:focus`);
			await h.key("Enter");
			await w.heard(fay, /“Ask me each time”[\s\S]*Keep it small/u);
		});

		it("open the file to look at first beside the conversation, in its session", async () => {
			const dee = (await w.agent("Dee")).id;
			await h.page.open(targetPath([w.pi, w.home, dee as never], { kind: "workspace", workspace: dee as never }));
			await h.click('[aria-label="Open Rings"]');
			await h.click(text("[data-kurowire-questions] button", "The notes"));
			await h.see(
				`[...document.querySelectorAll("[data-coding-view]")].some((each) => /a\\.txt|one/.test(each.innerText))`,
			);
			await h.shot("question-file");
			await h.page.open(addressOf(w));
			await h.there(card("Dee"));
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("at the end of a conversation", () => {
		const scroller = (within = card("Ann")) =>
			`document.querySelector(${JSON.stringify(`${within} :is([data-transcript-scroller], [data-kurowire-still]):not([data-behind] *)`)})`;
		const position = (within?: string) => h.js<number>(`Math.round(${scroller(within)}.scrollTop)`);
		/** Where `what` is under the top of what scrolls, and how high that is. */
		const place = (what: string, within?: string) =>
			h.js<{ top: number; bottom: number; high: number }>(`(() => {
				const [all, it] = [${scroller(within)}.getBoundingClientRect(), document.querySelector(${JSON.stringify(what)}).getBoundingClientRect()];
				return { top: Math.round(it.top - all.top), bottom: Math.round(it.bottom - all.top), high: Math.round(all.height) };
			})()`);
		const wheel = async (what: string, by: number) => {
			const { x, y } = await h.at(what);
			await h.page.browser.call("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY: by });
			await nap(500);
		};
		/** Notes in each picture where what is asked stands in the conversation in front on card `within`; answers what it was. */
		const watched = async (within: string) => {
			await h.js(`(() => {
				const seen = (globalThis.seen = new Set());
				globalThis.watches = true;
				const look = () => {
					const way = document.querySelector(${JSON.stringify(`${within} [data-way]:not([data-behind])`)});
					const all = way?.querySelector("[data-transcript-scroller], [data-kurowire-still]");
					const it = way?.querySelector("[data-kurowire-dock]");
					const top = (element) => element.getBoundingClientRect().top;
					seen.add((way?.dataset.way ?? "none") + " " + (all && it ? Math.round(top(it) - top(all)) : "gone"));
					if (globalThis.watches) requestAnimationFrame(look);
				};
				look();
			})()`);
			return () => h.js<string[]>("(() => { globalThis.watches = false; return [...globalThis.seen]; })()");
		};
		const front = (way: "alive" | "still") => `${card("Ann")} [data-way="${way}"]:not([data-behind])`;
		/** Goes to Ann's message box, by which her own conversation comes: what she asks is at `top` in each picture of that. */
		const staysAt = async (top: number) => {
			const seen = await watched(card("Ann"));
			await h.click(`${front("still")} [data-composer-field] [contenteditable]`);
			await h.there(front("alive"));
			await nap(1200);
			const all = await seen();
			assert.ok(
				all.some((one) => one.startsWith("still ")) && all.some((one) => one.startsWith("alive ")),
				`${all}`,
			);
			const moved = all.filter((one) => !(Math.abs(Number(one.split(" ")[1]) - top) <= 4));
			assert.deepEqual(moved, [], `it stood at ${top}`);
		};
		const PILL = `${card("Ann")} [data-kurowire-to-question]`;
		let ann: SessionId;
		before(async () => {
			await start();
			const long = Array.from({ length: 40 }, (_, n) => `Line ${n} of what was done.`).join("\n\n");
			ann = await w.add("Ann", [long, ask(ROLES), "I've asked.", "Meanwhile.", "Thanks.", long], { x: 0, y: 0 });
			await w.tell(ann, "Work");
			await w.heard(ann, /Line 39/u);
			await w.tell(ann, "Go");
			await h.there(form("Ann"));
			await nap(1200);
		});
		after(close);

		it("open at their beginning, with Send in reach and the message box below", async () => {
			const top = await place(`${card("Ann")} [data-kurowire-dock]`);
			assert.ok(top.top > 0 && top.top < 80, JSON.stringify(top));
			assert.ok(top.bottom > top.high, "it is no taller than the card: this proves nothing");
			const send = await place(button("Ann", "send"));
			assert.ok(send.bottom <= send.high && send.bottom > send.high - 30, JSON.stringify(send));
			await staysAt(top.top);
			await h.gone(PILL);
		});

		it("stay where one has read them to as one goes to the message box", async () => {
			await h.gridKey("Escape");
			await h.hover(await h.bare());
			await h.there(front("still"));
			await wheel(`${form("Ann")} [data-question="0"] p`, 900);
			const { top } = await place(`${card("Ann")} [data-kurowire-dock]`);
			assert.ok(top < 0, `it begins at ${top}`);
			await staysAt(top);
			// Back to its beginning, for whoever comes next.
			await wheel(button("Ann", "send"), top - 58);
		});

		it("leave one who reads further up where they are as they come, and say so at the edge", async () => {
			const lines = Array.from({ length: 40 }, (_, n) => `Line ${n} of what was done.`).join("\n\n");
			const zoe = await w.add("Zoe", [lines, ask(ROLES), "I've asked."], { x: 520, y: 0 });
			await w.tell(zoe, "Work");
			await w.heard(zoe, /Line 39/u);
			await h.there(text(`${card("Zoe")} p`, "Line 39"));
			await nap(500);
			await wheel(text(`${card("Zoe")} p`, "Line 39"), -900);
			// Where it is scrolled to is counted from the end in one way and from the top in another: a line is what one reads.
			const line = async () => (await h.box(text(`${card("Zoe")} p`, "Line 12"))).top;
			const up = await line();
			await w.tell(zoe, "Go");
			await h.there(form("Zoe"));
			await nap(1200);
			const now = await line();
			assert.ok(Math.abs(now - up) < 5, `from ${up} to ${now}`);
			await h.there(text(`${card("Zoe")} [data-kurowire-to-question]`, "3 questions"));
			await w.as(({ edit }, ctx) => edit.remove({ ids: [zoe], archive: true }, ctx));
		});

		it("scroll with the conversation, the pointer over them, and stay where one scrolled", async () => {
			await presses(choice("Ann", "In all projects"));
			const from = await position();
			await wheel(`${form("Ann")} [data-question="0"] p`, -900);
			const up = await position();
			assert.ok(from - up > 600, `from ${from} to ${up}`);
			await h.there(text(PILL, "3 questions"));
			await w.tell(ann, "How is it?");
			await w.heard(ann, /Meanwhile\./u);
			await nap(1200);
			assert.equal(await position(), up);
			await h.click(PILL);
			await nap(1200);
			await h.gone(PILL);
			const { top } = await place(`${card("Ann")} [data-kurowire-dock]`);
			assert.ok(top > 0 && top < 80, `at ${top}`);
			await reads(form("Ann"), "In all projects");
		});

		it("come into sight as the keys go to them, and what follows the answer is followed", async () => {
			await h.gridKey("Escape");
			await wheel(`${form("Ann")} [data-question="0"] p`, -900);
			await h.gridKey(".");
			await h.there(`${form("Ann")} input:focus`);
			for (const [at, key] of [
				[0, "Enter"],
				[1, "Enter"],
			] as const) {
				const seen = await place(`${form("Ann")} [data-question="${at}"]`);
				assert.ok(seen.top >= 0 && seen.top < seen.high - 100, `question ${at} at ${JSON.stringify(seen)}`);
				await h.key(key);
			}
			await h.write("Nemo");
			await h.key("Enter", { meta: true });
			await w.heard(ann, /“Nemo”/u);
			await h.there(text(`${card("Ann")} p`, "Thanks."));
			await nap(800);
			const end = await h.js<number>(
				`(() => { const it = ${scroller()}; return Math.round(it.scrollHeight - it.clientHeight - it.scrollTop); })()`,
			);
			assert.ok(end < 5, `${end} from the end`);
			// And on from there.
			await w.tell(ann, "Once more");
			await w.heard(ann, /Once more[\s\S]*Line 39/u);
			await nap(800);
			assert.ok(
				(await h.js<number>(
					`(() => { const it = ${scroller()}; return it.scrollHeight - it.clientHeight - it.scrollTop; })()`,
				)) < 5,
			);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("half answered, and elsewhere", () => {
		let ann: SessionId;
		before(async () => {
			await start();
			ann = await asker("Ann", ROLES, "Thanks.");
		});
		after(close);

		it("keep what one filled in through a reload, and show what one does in another window", async () => {
			await presses(choice("Ann", "In all projects"));
			await presses(`${form("Ann")} [data-question="2"] textarea`);
			await h.write("Nemo");
			await reads(form("Ann"), "In all projects | Nemo");
			await nap(700);
			await h.page.open(addressOf(w));
			await reads(form("Ann"), "In all projects | Nemo");
			// As another window of the same person does.
			await w.link.root(async (ctx) => {
				const held = await ctx.get(Asking, { session: ann });
				const [asked] = await until(held.open, (all) => all.length > 0, ctx);
				const each = [{ picks: ["In this project"], words: "" }, NOTHING, { picks: [], words: "Dory" }];
				await held.keep({ id: sure(asked).id, reply: { each, all: "" } }, ctx);
			}, context);
			await reads(form("Ann"), "In this project | Dory");
		});

		it("are answered in the agent opened large, as in its session", async () => {
			await h.twice(head("Ann"));
			await reads(form("Ann", LARGE), "In this project | Dory");
			await presses(`${form("Ann", LARGE)} [data-kurowire-choice="Cells"]`);
			await presses(`${form("Ann", LARGE)} [data-kurowire-send]`);
			await w.heard(ann, /Which of these go in\? Cells\n3\. What is it called\? “Dory”/u);
			await h.gone(form("Ann", LARGE));
			await h.key("Escape");
			await h.gone(LARGE);
		});

		it("are answered beside the rows of a cell", async () => {
			const eve = await asker("Eve", RINGS, "Thanks.");
			await w.as(({ edit }, ctx) => edit.makeCell({ name: "Two", members: [ann, eve] }, ctx));
			await h.gridKey(".");
			await h.there(`${READER} [data-kurowire-questions] input:focus`);
			await h.key("2");
			await h.key("Enter");
			await w.heard(eve, /smoother\? Still choppy/u);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("on cards that show no conversation", () => {
		const answer = (name: string) => `${card(name)} [data-kurowire-answer]`;
		const HERE = "[data-kurowire-here] [data-kurowire-questions]";
		const ids = new Map<string, SessionId>();
		before(async () => {
			await start();
			for (const name of ["Ann", "Bob", "Cy"]) {
				ids.set(name, await asker(name, ROLES, "Thanks."));
			}
			await asker("Dee", { ...RINGS, meanwhile: "measures it" });
		});
		after(close);

		it("open beside a collapsed one at one press, with the keys on the first question", async () => {
			await h.gridKey("c", { shift: true });
			await h.there(`${collapsed("Ann")}`);
			await h.fit();
			// What one goes on without is said there too.
			await h.there(text(answer("Dee"), "Asks you: Rings"));
			await h.click(answer("Ann"));
			await h.there(`${HERE} [data-question="0"] input:focus`);
			await h.key("2");
			await reads(HERE, "In all projects");
			await h.key("Escape");
			await h.gone(HERE);
			// The card stayed where it was, and small.
			await h.there(collapsed("Ann"));
			await h.click(answer("Ann"));
			await reads(HERE, "In all projects");
			await h.key("Enter", { meta: true });
			await w.heard(sure(ids.get("Ann")), /In all projects/u);
			await h.key("Escape");
		});

		it("are where a full stop goes on a collapsed one too", async () => {
			await h.gridKey("Escape");
			await h.gridKey(".");
			await h.there(`${HERE} input:focus, ${HERE} textarea:focus`);
			await h.key("Escape");
			await h.gone(HERE);
		});

		it("open from afar at one press", async () => {
			await h.gridKey("c", { shift: true });
			await h.away(card("Bob"), "glance");
			await h.click(answer("Bob"));
			await h.there(`${HERE} [data-question="0"] input:focus`);
			await h.key("Enter", { meta: true });
			await h.there(text(`${HERE} output`, "Pick something, or write"));
			await h.click(`${HERE} [data-kurowire-skip]`);
			await w.heard(sure(ids.get("Bob")), /neither a yes nor a no/u);
			await h.gone(HERE);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("on a card seen from afar on a desk", () => {
		const PIER: Matter = {
			about: "The piers",
			questions: [
				{
					question: "Which pier opens first?",
					because: "The other one has no light yet.",
					choices: ["The north one", "The south one"],
					suggested: ["The north one"],
				},
			],
		};
		const far = (name: string, what = "") => `${card(name)}[data-far="glance"] [data-kurowire-answers] ${what}`;
		const north = (name: string) => far(name, `[data-kurowire-choice="The north one"]`);
		const ids = new Map<string, SessionId>();
		before(async () => {
			await start();
			for (const [name, matter] of [
				["Ann", PIER],
				["Bob", PIER],
				["Cy", ROLES],
				["Dee", RINGS],
			] as const) {
				ids.set(name, await asker(name, matter, "Thanks."));
			}
			await h.fit();
			await h.away(card("Ann"), "glance");
			// As near as a card still says what it says from afar.
			while ((await h.box(card("Ann"))).width < 230) {
				await h.gridKey("=");
				await nap(450);
			}
			await h.there(far("Ann"));
		});
		after(close);

		it("are answered right there: what is picked is seen, nothing is sent before Send, and the card stays as it is", async () => {
			await h.there(text(far("Ann", "p"), "The other one has no light yet."));
			await h.there(far("Ann", "[data-kurowire-send]:disabled"));
			await h.click(north("Ann"));
			await h.there(`${north("Ann")}[data-picked] input:checked`);
			await h.click(north("Ann"));
			await h.there(far("Ann", "[data-kurowire-send]:disabled"));
			await h.click(north("Ann"));
			await h.click(far("Ann", "[data-kurowire-send]:enabled"));
			await w.heard(sure(ids.get("Ann")), /Which pier opens first\? The north one/u);
			await h.gone(far("Ann"));
			assert.equal(await h.has(`${card("Ann")}[data-selected]`), false);
			assert.equal(await h.has(`${card("Ann")}[data-far="glance"]`), true);
		});
		it("are a press for nothing where the pointer carries the card on, or the view is still moving", async () => {
			const from = await h.at(north("Bob"));
			const was = await h.box(card("Bob"));
			await h.drag(from, [
				{ x: from.x + 12, y: from.y + 4 },
				{ x: from.x + 48, y: from.y + 24 },
			]);
			await h.see(
				`Math.abs(document.querySelector(${JSON.stringify(card("Bob"))}).getBoundingClientRect().left - ${was.left}) > 20`,
			);
			assert.equal(await h.has(`${north("Bob")}[data-picked]`), false);
			await h.js(`(() => {
				const stage = document.querySelector("[data-kurowire-stage]");
				stage.dispatchEvent(new WheelEvent("wheel", { deltaX: 3, bubbles: true, cancelable: true }));
				document.querySelector(${JSON.stringify(north("Bob"))}).click();
			})()`);
			await nap(300);
			assert.equal(await h.has(`${north("Bob")}[data-picked]`), false);
		});
		it("are in the form beside it, too, with one's own words, and that has what was picked", async () => {
			await h.click(north("Bob"));
			await h.there(`${north("Bob")}[data-picked]`);
			await h.click(far("Bob", "[data-kurowire-answer]"));
			const here = "[data-kurowire-here] [data-kurowire-questions]";
			await reads(here, "The north one");
			await h.click(`${here} [data-kurowire-choice="The south one"]`);
			// Both say the same, whichever one goes on in.
			await h.there(`${far("Bob", `[data-kurowire-choice="The south one"]`)}[data-picked]`);
			await h.key("Escape");
			await h.gone(here);
			await h.click(far("Bob", "[data-kurowire-send]:enabled"));
			await w.heard(sure(ids.get("Bob")), /Which pier opens first\? The south one/u);
		});
		it("are its words alone where it asks several, and say where there is more to look at first", async () => {
			await h.there(`${card("Cy")}[data-far="glance"] [data-kurowire-answer]`);
			assert.equal(await h.has(far("Cy")), false);
			await h.there(text(far("Dee", "[data-kurowire-answer]"), "More"));
		});
		it("are picked by the arrows and sent by Enter, and none of these keys is the grid's meanwhile", async () => {
			const pick = (words: string) => far("Dee", `[data-kurowire-choice="${words}"]`);
			await h.click(pick("New is good"));
			await h.there(`${pick("New is good")}[data-picked]`);
			const { left, top } = await h.box(card("Dee"));
			await h.key("ArrowDown");
			await h.there(`${pick("Still choppy")}[data-picked]`);
			// It collapses a card, and the arrows move one.
			await h.key("c");
			await nap(300);
			const now = await h.box(card("Dee"));
			assert.deepEqual([now.left, now.top], [left, top]);
			assert.equal(await h.has(`${card("Dee")}[data-collapsed]`), false);
			await h.there(far("Dee", "[data-kurowire-send]:enabled"));
			await h.key("Enter");
			await w.heard(sure(ids.get("Dee")), /Is the right one smoother\? Still choppy/u);
			await h.gone(far("Dee"));
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("that end without an answer", () => {
		let ann: SessionId;
		before(async () => {
			await start();
			const takesBack = script(
				`return tools.pasevin__kurowire__grid__withdraw_question({ about: "Roles", because: "You decided that in the chat." });`,
			);
			const again = script(
				`return tools.pasevin__kurowire__grid__withdraw_question({ about: "Rings", because: "It is measured by now." });`,
			);
			const id = await w.add(
				"Ann",
				[ask(ROLES), "I've asked.", takesBack, "Taken back.", ask(RINGS), "One more.", again, "That one too."],
				{ x: 0, y: 0 },
			);
			ann = id;
			await w.tell(id, "Go");
			await h.there(form("Ann"));
			await h.click(choice("Ann", "In all projects"));
			await nap(700);
			await w.tell(id, "Start them in the project");
		});
		after(close);

		it("say why, with what one had begun, until one has seen it", async () => {
			const note = `${card("Ann")} [data-kurowire-ended="Roles"]`;
			await h.there(note);
			await h.gone(form("Ann"));
			await h.gone(`${card("Ann")}[data-tone="needs"]`);
			const words = await h.js<string>(`document.querySelector(${JSON.stringify(note)}).innerText`);
			assert.match(words, /You decided that in the chat\.[\s\S]*You had begun: In all projects/u);
			await h.click(`${note} [data-kurowire-seen]`);
			await h.gone(note);
			await h.gone(`${card("Ann")} [data-kurowire-dock]`);
		});
		it("are gone from Pi's Inbox while one looks at them there, the next one as well", async () => {
			await w.tell(ann, "And the rings?");
			await w.heard(ann, /One more\./u);
			await h.page.open(`${addressOf(w)}/-/~inbox?app=pi.coding.app`);
			await h.click(text("[data-coding-inbox-row]", "Is the right one smoother?"));
			const detail = "[data-coding-inbox-detail]";
			await h.there(`${detail} [data-kurowire-choice="New is good"]`);
			// Nothing of the one before it stands there.
			assert.doesNotMatch(await h.words(detail), /You decided that in the chat/u);
			await w.tell(ann, "Leave it");
			await w.heard(ann, /That one too\./u);
			await h.gone(`${detail} [data-kurowire-choice="New is good"]`);
			await h.shot("question-back-inbox");
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("in its session and in Pi's Inbox, on a phone", () => {
		let ann: SessionId;
		before(async () => {
			await start({ phone: true });
			ann = await asker("Ann", RINGS, "Thanks.");
		});
		after(close);

		it("fit, and are answered there", async () => {
			await h.page.open(targetPath([w.pi, w.home, ann as never], { kind: "workspace", workspace: ann as never }));
			await h.there("[data-kurowire-questions]");
			const [left, right] = await h.js<[number, number]>(
				`(() => { const { left, right } = document.querySelector("[data-kurowire-questions]").getBoundingClientRect(); return [left, right]; })()`,
			);
			assert.ok(left >= 0 && right <= 390, `from ${left} to ${right}`);
			await h.click('[data-kurowire-choice="New is good"]');
			await h.page.open(`${addressOf(w)}/-/~inbox?app=pi.coding.app`);
			await h.click(text("[data-coding-inbox-row]", "Is the right one smoother?"));
			await reads("[data-coding-inbox-detail] [data-kurowire-questions]", "New is good");
			await h.click("[data-coding-inbox-detail] [data-kurowire-send]");
			await w.heard(ann, /smoother\? New is good/u);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("for one who only looks", () => {
		before(async () => {
			await start({ looksOnly: true });
			await asker("Ann", ROLES);
		});
		after(close);

		it("say that one waits and for whom, and have nothing to press", async () => {
			await h.there(`${card("Ann")}[data-tone="needs"]`);
			await h.there(text(`${card("Ann")} [data-kurowire-dock] p`, "Whoever may write to this agent"));
			await h.gone(form("Ann"));
		});
		it("wrote no error to the page", () => noErrors(h));
	});
});
