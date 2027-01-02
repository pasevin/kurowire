// What an agent at work says and does just now, told by its own process to whoever looks at it.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import { BACKGROUND_CONTEXT as context, type SessionId, until, withTicks } from "@earendil-works/pi-roam/v1";
import { conversationKey } from "@earendil-works/pi-roam/v1/harness";
import { ROOT_MAIN } from "@earendil-works/pi-roam/v1/sessions";
import { person } from "@earendil-works/pi-roam/v1/testing";
import { AtWork } from "../ends/contract.ts";
import { type Row, type SoFar, soFarOf } from "../ends/shape.ts";
import type { Root } from "../root.ts";
import { sure } from "../sure.ts";
import { answer, BOSS, call, GHOST, input, text, view } from "./entries.ts";
import { call as calls, kurowireServer, modelsNamed, type World, world } from "./kit.ts";
import "./proof.ts";

/** A row in short. */
const short = (row: Row): string => {
	switch (row.kind) {
		case "asked":
			return `${row.by.name}: ${row.text}`;
		case "did":
			return `${row.steps} steps`;
		case "said":
			return `${row.final ? "answers" : "says"}: ${row.text}`;
		case "request":
			return `asks Pi: ${row.request} at ${row.entry}`;
		default:
			return row.how;
	}
};

describe("what was said and done so far", () => {
	const entries = [input("Fix the login.", GHOST, 1000), answer([call("1", "read")], { at: 1100 })];
	it("ends with what the agent writes just now, which isn't its answer yet", () => {
		const message = { role: "assistant", content: [text("It was the cl")], timestamp: 1200 };
		const { rows, waits } = soFarOf(view(entries, { "pi.live": { run: {}, generation: { message } } }));
		assert.deepEqual(rows.map(short), ["Ghost: Fix the login.", "1 steps", "says: It was the cl"]);
		assert.deepEqual(waits, []);
	});
	it("counts a step only once it is done: what goes on is said by itself", () => {
		const more = [...entries, answer([call("2", "bash"), call("3", "bash")], { at: 1200 })];
		const tools = [
			{ callId: "2", name: "bash", status: "done" },
			{ callId: "3", name: "bash", status: "running" },
		];
		const { rows } = soFarOf(view(more, { "pi.live": { run: {}, tools } }));
		assert.deepEqual(rows.map(short), ["Ghost: Fix the login.", "2 steps"]);
	});
	it("says what waits until the agent reads it, and who said that", () => {
		const { kind, data, model } = input("And the logout.", BOSS);
		const items = [
			{ id: 1, mode: "steer", content: sure(model[0]).content, entry: { kind, data } },
			{ id: 2, mode: "write", entry: { kind: "pi.note" } },
		];
		const { waits } = soFarOf(view(entries, { "pi.live": { run: {} }, "pi.inbox": { items } }));
		assert.deepEqual(
			waits.map(({ by, text: said, more }) => [by.name, said, more]),
			[["Boss", "And the logout.", false]],
		);
	});
});

describe("an agent at work", () => {
	/** So many words that it takes some seconds to say them. */
	const LONG = Array.from({ length: 120 }, (_, n) => `word${n}`).join(" ");
	let own: Awaited<ReturnType<typeof kurowireServer>>;
	let w: World;
	let ann: SessionId;
	const asOwner = <T>(fn: (root: Root) => Promise<T>) => w.link.root(fn, context);
	const held = async (root: Root) =>
		sure(withTicks(await root.get(AtWork, { session: ann, conversation: ROOT_MAIN }), "read"));
	before(async () => {
		own = await kurowireServer({ provider: await modelsNamed({}, { pace: 40 }) });
		w = await world(own.t);
		ann = await w.add("Ann", [LONG, calls("bash", { command: "sleep 3" }), "Slept."]);
	});
	after(async () => {
		await w.close();
		await own.close();
	});

	it("tells what it writes as that grows, once a second at most, and all of it as it is done", async () => {
		const seen: SoFar[] = [];
		await w.tell(ann, "Count");
		const [last, took] = await asOwner(async (root) => {
			const { soFar } = await held(root);
			const from = performance.now();
			const watch = await soFar.watch(root);
			watch.start(async (now) => {
				if (now.kind === "value" && now.value !== null) {
					seen.push(now.value);
				}
			});
			const isDone = (now: SoFar | null) =>
				now?.rows.at(-1)?.kind === "said" && sure(now.rows.map(short).at(-1)).startsWith("answers");
			const end = sure(await until(soFar, isDone, root));
			await watch.stop();
			return [end, performance.now() - from] as const;
		});
		assert.deepEqual(last.rows.map(short), ["Ghost: Count", `answers: ${LONG}`]);
		const said = seen.map(({ rows }) => sure(rows.map(short).at(-1)).replace(/^says: /u, ""));
		const parts = said.filter((words) => words.startsWith("word") && LONG.startsWith(words));
		assert.ok(parts.length >= 2, `it came in ${parts.length} parts`);
		assert.deepEqual(
			parts,
			parts.toSorted((a, b) => a.length - b.length),
		);
		assert.ok(seen.length <= took / 1000 + 3, `${seen.length} times in ${Math.round(took)} ms`);
	});
	it("tells what it is at, and what waits meanwhile", async () => {
		await w.tell(ann, "Sleep");
		await asOwner(async (root) => {
			const { glimpse, soFar } = await held(root);
			const now = sure(await until(glimpse, (one) => one?.now.includes("sleep 3") === true, root));
			assert.deepEqual([now.job, now.using], ["Sleep", ["run"]]);
			assert.ok(now.stepAt > 0);
			await w.tell(ann, "And then?");
			const { waits } = sure(await until(soFar, (one) => (one?.waits.length ?? 0) > 0, root));
			assert.deepEqual(
				waits.map(({ text: said }) => said),
				["And then?"],
			);
			await until(soFar, (one) => one?.waits.length === 0, root);
			await until(glimpse, (one) => one?.now === "", root);
		});
	});
	it("says nothing of a conversation its session doesn't have", async () => {
		await asOwner(async (root) => {
			const none = await root.get(AtWork, { session: ann, conversation: conversationKey(999_999 as never) });
			const { glimpse, soFar } = sure(withTicks(none, "read"));
			assert.deepEqual([await until(glimpse, () => true, root), await until(soFar, () => true, root)], [null, null]);
		});
	});
	it("tells nobody who may not read its session", async () => {
		const elsewhere = await own.t.client(await person(own.t, { name: "Stranger" }, context), context);
		await assert.rejects(
			elsewhere.root(async (root) => {
				const { glimpse } = await held(root);
				await until(glimpse, () => true, root);
			}, context),
		);
		await nap(50);
	});
});
