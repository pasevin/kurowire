// The end of a conversation, kept by the server so that a card can show it without starting its agent.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import {
	BACKGROUND_CONTEXT as context,
	epochOf,
	type RequestId,
	type SessionId,
	until,
	untilAborted,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { ROOT_MAIN } from "@earendil-works/pi-roam/v1/sessions";
import { person } from "@earendil-works/pi-roam/v1/testing";
import { Ends } from "../ends/contract.ts";
import { type End, endFrom, endOf, endOfRows, endOfText, type Row } from "../ends/shape.ts";
import { EndStore, forgetGone } from "../ends/store.ts";
import { inLine } from "../ends/turns.ts";
import type { Root } from "../root.ts";
import { sure } from "../sure.ts";
import { answer, BOSS, call, GHOST, input, text, view } from "./entries.ts";
import { kurowireServer, type World, world } from "./kit.ts";
import "./proof.ts";

const whole = { conversation: ROOT_MAIN, isWhole: true };
const thought = (thinking: string) => ({ type: "thinking", thinking });
const result = (isError = false) => ({ kind: "pi.tool-result", model: [{ role: "toolResult", isError, content: [] }] });
/** A row in short. */
const short = (row: Row): string => {
	switch (row.kind) {
		case "asked":
			return `${row.by.name}: ${row.text}`;
		case "did":
			return `${row.tools.map(({ tool, times }) => `${tool} ${times}`).join(", ")}; ${row.steps} steps, ${row.failed} failed`;
		case "said":
			return `${row.final ? "answers" : "says"}: ${row.text}`;
		case "request":
			return `asks Pi: ${row.request} at ${row.entry}`;
		default:
			return `${row.how}: ${row.why}`;
	}
};

describe("the end of a conversation", () => {
	it("has its rows as Pi shows them: what was asked, the steps between two texts, what was said", () => {
		const end = endOf(
			view([
				input("Fix the login.", GHOST, 1000),
				answer([thought("Hm."), text("I look first."), call("1", "read"), call("2", "read")], { at: 1100 }),
				result(),
				result(true),
				answer([call("3", "bash")], { at: 1200 }),
				result(),
				answer([text("Done."), text("It was the clock.")], { at: 1300 }),
				input("And now?", BOSS, 2000),
				answer([text("Nothing.")], { at: 2100 }),
			]),
			whole,
		);
		assert.deepEqual(end.rows.map(short), [
			"Ghost: Fix the login.",
			"; 1 steps, 0 failed",
			"says: I look first.",
			"read 2, bash 1; 3 steps, 1 failed",
			"answers: Done.\n\nIt was the clock.",
			"Boss: And now?",
			"answers: Nothing.",
		]);
		assert.deepEqual([end.before, end.at, end.past.job], [false, 2100, "Fix the login."]);
	});
	it("has only what somebody said to the agent, not what Pi adds to it, and what its scripts used", () => {
		const said = input("Look at @notes.md", GHOST, 1);
		const [message] = said.model;
		const mention = {
			at: 8,
			end: 17,
			label: "notes.md",
			type: "pi.files.file",
			subject: null,
			blocks: 1,
			outcome: "read",
		};
		const { rows } = endOf(
			view([
				{
					...said,
					data: { ...said.data, mentions: [mention] },
					model: [{ ...message, content: [...sure(message).content, text("All of notes.md, for the model.")] }],
				},
				answer([call("1", "codemode")], { at: 2 }),
				{
					kind: "pi.tool-result",
					model: [{ role: "toolResult", details: { calls: [{ name: "open" }, { name: "open" }] } }],
				},
				answer([text("Read.")], { at: 3 }),
			]),
			whole,
		);
		assert.deepEqual(rows.slice(0, 2).map(short), ["Ghost: Look at @notes.md", "codemode 1; 1 steps, 0 failed"]);
		assert.deepEqual(rows[1]?.kind === "did" && rows[1].inside, [{ tool: "open", times: 2 }]);
	});
	it("has what it asked by Pi's own way where it did, between its steps", () => {
		const request = { kind: "pi.things.request", data: { request: "r1", toolCall: "1" } };
		const end = endOf(
			view([
				input("Look into the other project.", GHOST, 1000),
				answer([call("1", "pi__things__workspace__ask_elevation")], { at: 1100 }),
				request,
				result(),
				answer([text("I asked for it."), call("2", "ask_person")], { at: 1200 }),
				// Ours: it stands at the end, with all else it asks.
				{ kind: "pi.things.request", data: { request: "r2", toolCall: "2" } },
				result(),
			]),
			whole,
		);
		assert.deepEqual(end.rows.map(short), [
			"Ghost: Look into the other project.",
			"pi__things__workspace__ask_elevation 1; 1 steps, 0 failed",
			"asks Pi: r1 at 2",
			"says: I asked for it.",
			"ask_person 1; 1 steps, 0 failed",
		]);
	});
	it("says how it ended without an answer, once", () => {
		const cut = [input("Go.", GHOST, 1), answer([text("I beg")], { at: 2, stopReason: "aborted" })];
		assert.deepEqual(endOf(view(cut), whole).rows.map(short), ["Ghost: Go.", "answers: I beg", "stopped: "]);
		const end = endOf(view([input("Go.", GHOST, 1)]), { ...whole, failed: "No such model", at: 9 });
		assert.deepEqual([end.rows.map(short), end.at], [["Ghost: Go.", "run: No such model"], 9]);
	});
	it("begins anew after the context was made short, and says that there was something before", () => {
		const { rows, before: isMore } = endOf(
			view([
				input("Old.", GHOST, 1),
				answer([text("Old too.")], { at: 2 }),
				{ kind: "pi.compaction", model: [] },
				input("New.", GHOST, 3),
				answer([text("Yes.")], { at: 4 }),
			]),
			whole,
		);
		assert.deepEqual([rows.map(short), isMore], [["Ghost: New.", "answers: Yes."], true]);
	});
	it("keeps no more than a few cards hold, and the end of it all", () => {
		const long = Array.from({ length: 400 }, (_, n) => `Paragraph ${n} says a little.`).join("\n\n");
		const { rows, before: isMore } = endOf(
			view([
				input("One.", GHOST, 1),
				answer([text(long)], { at: 2 }),
				input("Two.", GHOST, 3),
				answer([text(long)]),
			]),
			whole,
		);
		const last = sure(rows.at(-1)) as Extract<Row, { kind: "said" }>;
		assert.deepEqual([rows.length, isMore, last.more], [1, true, true]);
		assert.ok(last.text.length <= 8000 && last.text.length > 7900, `${last.text.length} letters`);
		assert.match(last.text, /^Paragraph \d+ says/u);
		assert.match(last.text, /Paragraph 399 says a little\.$/u);
	});
	it("is taken over from how it was kept first, and read anew where something was asked by Pi's own way", () => {
		const { rows, ...end } = endOf(view([input("Go.", GHOST, 1000), answer([text("Done.")], { at: 2000 })]), whole);
		const known = rows.flatMap((row) => (row.kind === "request" ? [] : [row]));
		assert.deepEqual(endFrom({ ...end, rows: known }), { ...end, rows });
		const asked = { kind: "request", request: "r1" as RequestId } as const;
		assert.deepEqual(endFrom({ ...end, rows: [asked, ...known] }), { ...end, rows, at: 0 });
	});
	it("has no more drawn than what fills a card, from the same place while that grows", () => {
		const row = (words: string): Row => ({ kind: "said", at: epochOf(1), final: false, text: words, more: false });
		const lines = (many: number) =>
			Array.from({ length: many }, (_, n) => `Line ${n} of what was said.`).join("\n\n");
		const wordsOf = (rows: readonly Row[]) => rows.map((each) => ("text" in each ? each.text : each.kind));
		const all = [row("First."), row(lines(300)), row("Then."), row("Last.")];
		const end = endOfRows(all, 1000);
		const [cut = "", ...rest] = wordsOf(end.rows);
		assert.deepEqual([rest, end.isCut], [["Then.", "Last."], true]);
		assert.ok(cut.length > 800 && cut.length < 2000 && lines(300).endsWith(cut), `${cut.length} letters`);
		assert.match(cut, /^Line \d+ of/u);
		// What fits is all there, as it is.
		assert.deepEqual(endOfRows(all.slice(2), 1000), { rows: all.slice(2), isCut: false });
		assert.deepEqual(endOfRows(all, Number.POSITIVE_INFINITY), { rows: all, isCut: false });
		const starts = Array.from({ length: 40 }, (_, n) =>
			wordsOf(endOfRows([row(lines(100 + n))], 1000).rows)[0]?.slice(0, 12),
		);
		assert.ok(new Set(starts).size <= 3, `it begins somewhere else each time: ${[...new Set(starts)].join(", ")}`);
	});
	it("cuts a text where a block of it begins, and opens code anew that is cut in the middle", () => {
		const list = "First.\n\n- one\n- two\n\nLast words.";
		assert.deepEqual(endOfText(list, 26), { text: "- one\n- two\n\nLast words.", more: true });
		assert.deepEqual(endOfText(list, 100), { text: list, more: false });
		const lines = Array.from({ length: 50 }, (_, n) => `line ${n}`).join("\n");
		const { text: code } = endOfText(`Here:\n\n\`\`\`ts\n${lines}\n\`\`\``, 60);
		assert.match(code, /^```ts\nline \d+\n/u);
		assert.match(code, /line 49\n```$/u);
		// A gap in code is none between two paragraphs.
		const gaps = `Here:\n\n\`\`\`ts\n${lines.replaceAll("\n", "\n\n")}\n\`\`\`\n\nEnd.`;
		assert.equal(endOfText(gaps, 8).text, "End.");
		// So little is no use: what stands before it comes too, as code.
		assert.match(endOfText(gaps, 60).text, /^```ts\n[\s\S]*line 49\n```\n\nEnd\.$/u);
	});
});

describe("what an agent came to last", () => {
	let own: Awaited<ReturnType<typeof kurowireServer>>;
	let w: World;
	const kept = (session: SessionId) =>
		w.asServer(async (root) => {
			const { items } = await (await root.get(EndStore, {})).ends.of.page({ session }, 1, root);
			return items[0]?.end;
		});
	/** What is kept of `session` once it is `like` that. */
	const keptOnce = async (session: SessionId, like: RegExp): Promise<End> => {
		for (let tries = 0; ; tries++) {
			const end = await kept(session);
			if (end !== undefined && like.test(end.rows.map(short).join("\n"))) {
				return end;
			}
			assert.ok(tries < 100, `${JSON.stringify(end?.rows.map(short))} isn't like ${like}`);
			await nap(100);
		}
	};
	/** As the person whose grid it is. */
	const asOwner = <T>(fn: (root: Root) => Promise<T>) => w.link.root(fn, context);
	const running = async () => Object.keys(await own.t.workers(context));
	const stops = async () => {
		for (let tries = 0; (await running()).length > 0; tries++) {
			assert.ok(tries < 100, "a process goes on");
			await nap(100);
		}
	};
	before(async () => {
		own = await kurowireServer({ idleMs: 700 });
		w = await world(own.t);
	});
	after(async () => {
		await w.close();
		await own.close();
	});

	it("is said by its own process as its run ends, and read later without starting it", async () => {
		const ann = await w.add("Ann", ["The parser counts twice."], { x: 0, y: 0 });
		await w.tell(ann, "Look at the parser");
		const end = await keptOnce(ann, /counts twice/u);
		assert.deepEqual(end.rows.map(short), ["Ghost: Look at the parser", "answers: The parser counts twice."]);
		assert.equal(end.past.job, "Look at the parser");
		await stops();
		const seen = await asOwner(async (root) => {
			const held = await root.get(Ends, { session: ann });
			return until(held.end, (now) => now !== null, root);
		});
		assert.equal(sure(seen).at, end.at);
		assert.deepEqual(await running(), [], "asking for it started the agent");
	});
	it("is read from the session once where nothing is kept, and never again", async () => {
		const bob = await w.add("Bob", ["Read me."], { x: 520, y: 0 });
		await w.tell(bob, "Speak");
		await keptOnce(bob, /Read me/u);
		await w.asServer(async (root) => (await root.get(EndStore, {})).forget({ session: bob }, root));
		await stops();
		const read = () => asOwner(async (root) => (await root.get(Ends, { session: bob })).read({}, root));
		await read();
		assert.match((await keptOnce(bob, /Read me/u)).rows.map(short).join("\n"), /Speak/u);
		await stops();
		await read();
		assert.deepEqual(await running(), [], "it was read a second time");
	});
	it("is read from the next session though the one before never answers", async () => {
		const read = inLine(80);
		const said: string[] = [];
		const stuck = read(async (limited) => {
			await untilAborted(limited);
			said.push("the first is let go");
			// Not even that ends it.
			await new Promise(() => undefined);
		}, context);
		const next = read(async () => said.push("the next is read"), context);
		await assert.rejects(stuck, /took too long/u);
		await next;
		assert.deepEqual(said, ["the first is let go", "the next is read"]);
		// One that fails, or is done in time, holds up nobody either.
		const none = read(async () => {
			throw new Error("no such session");
		}, context);
		await assert.rejects(none, /no such session/u);
		assert.equal(await read(async () => "done", context), "done");
	});
	it("is for nobody who may not read the session, and nobody but the session says it", async () => {
		const [ann] = (await w.agents()).map(({ id }) => id) as [SessionId];
		const stranger = await person(own.t, { name: "Stranger" }, context);
		const elsewhere = await own.t.client(stranger, context);
		await assert.rejects(
			elsewhere.root(async (root) => {
				const held = await root.get(Ends, { session: ann });
				return until(held.end, (now) => now !== null, root);
			}, context),
			/isn't given to you/u,
		);
		const end = sure(await kept(ann));
		await assert.rejects(
			asOwner(async (root) => (await root.get(Ends, { session: ann })).tell(end, root)),
			/only the session itself/u,
		);
	});
	const all = () => w.asServer(async (root) => (await root.get(EndStore, {})).ends.all.page({}, 100, root));
	it("has nothing left of an answer that is long past", async () => {
		const long = `Later. ${"And more of it. ".repeat(600)}`;
		const cy = await w.add("Cy", ["The word is porcupine.", long], { x: 0, y: 700 });
		await w.tell(cy, "Speak");
		await keptOnce(cy, /porcupine/u);
		await w.tell(cy, "Speak on");
		await keptOnce(cy, /more of it/u);
		const { items } = await all();
		assert.equal(items.filter(({ session }) => session === cy).length, 1);
		assert.doesNotMatch(JSON.stringify(items), /porcupine/u);
	});
	it("goes with its session as that is deleted for good", async () => {
		const cy = sure((await w.agents()).find(({ name }) => name === "Cy")).id;
		await stops();
		await w.as(({ edit }, ctx) => edit.remove({ ids: [cy], archive: true }, ctx));
		assert.match(JSON.stringify((await all()).items), /more of it/u);
		await asOwner(async (root) => {
			const place = sure(withTicks(await root.get(Workspace, { workspace: w.home }), "move"));
			await place.removeWorkspace({ workspace: cy as string as WorkspaceId }, root);
		});
		// Pi cleans up after a session once it is gone from the page.
		for (let tries = 0; JSON.stringify((await all()).items).includes("more of it"); tries++) {
			assert.ok(tries < 100, "its words are still kept");
			await nap(100);
		}
	});
	it("goes once the agent is off the grid", async () => {
		const bob = sure((await w.agents()).find(({ name }) => name === "Bob")).id;
		await w.as(({ edit }, ctx) => edit.remove({ ids: [bob], archive: false }, ctx));
		await w.asServer(forgetGone);
		assert.equal(await kept(bob), undefined);
		assert.notEqual(await kept(sure((await w.agents())[0]).id), undefined, "Ann's went with it");
	});
});
