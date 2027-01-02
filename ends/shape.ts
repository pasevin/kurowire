// The end of an agent's conversation: its last rows, as Pi's transcript has them, and what the work came to. The agent's own
// process says it as a run of its ends (`telling.ts`), the server keeps it (`store.ts`), and a card shows it without
// starting anybody (`still.tsx`). While the agent works its process tells the same of what it said and did so far
// (`at-work.ts`).

import {
	arr,
	bool,
	EpochMs,
	epochOf,
	int,
	lit,
	obj,
	oneOf,
	type RequestId,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { ConversationKey, inputAuthor, saidParts } from "@earendil-works/pi-roam/v1/harness";
import type { AssistantMessage, ConversationView, EntryRecord, LiveState } from "@earendil-works/pi-roam/v1/web";
import { TOOLS } from "../briefing.ts";
import { beginningOf, isFromAgent } from "../gist.ts";
import { answerIn, glimpseOf, PAST, toldIn } from "../glimpses.ts";

/** The most letters that are kept of one text that was asked, from its beginning; and of all texts, from the end. */
const ASKED = 1500;
const ALL = 8000;
/** Less than this of a text is no use. */
const LEAST = 400;
/** The most rows. */
const MOST = 40;

/** Who asked: `id` is the person's, or the session's of an agent; "" for anybody else. */
const By = obj({ kind: oneOf("person", "agent", "subagent", "conversation", "plugin"), id: str(), name: str() });
export type By = Static<typeof By>;

/** A tool, and how often it was used. */
const Deed = obj({ tool: str(), times: int() });
export type Deed = Static<typeof Deed>;

/** `more`: there was more of it than is kept. */
const KEPT = { text: str(), more: bool() };
const ASKED_ROW = obj({ kind: lit("asked"), at: EpochMs, by: By, ...KEPT });
/**
 * What it did between two texts: its tools in the order it came to them, those its scripts used, `inside`, and how many steps it
 * were, its thoughts among them.
 */
const DID_ROW = obj({
	kind: lit("did"),
	tools: arr(Deed),
	inside: arr(Deed),
	steps: int(),
	failed: int(),
	from: EpochMs,
	to: EpochMs,
});
/** `final`: its answer; else what it said on the way. */
const SAID_ROW = obj({ kind: lit("said"), at: EpochMs, final: bool(), ...KEPT });
/** It asked somebody by Pi's own way, for a right or an answer: Pi has a card for that. */
const REQUEST = { kind: lit("request"), request: str<RequestId>({ min: 1 }) };
/** It ended without an answer: its answer failed, its run did, or somebody stopped it; `why`: in the words of whoever says so. */
const ENDED_ROW = obj({ kind: lit("ended"), how: oneOf("answer", "run", "stopped"), why: str() });
/** `entry`: where in the conversation it asked. Pi's card says what it is there alone. */
const Row = union([ASKED_ROW, DID_ROW, SAID_ROW, obj({ ...REQUEST, entry: str({ min: 1 }) }), ENDED_ROW]);
export type Row = Static<typeof Row>;

/** `before`: whether there is something before these. */
const ROWS = { rows: arr(Row), before: bool() };
const END = {
	/** Which of the session's conversations it is the end of: the main one, which may be another later. */
	conversation: ConversationKey,
	/** When that run was over: what is said to the agent after that isn't in here. */
	at: EpochMs,
	past: obj(PAST),
};
export const End = obj({ ...END, ...ROWS });
export type End = Static<typeof End>;

/** As it was kept first, for some hours before 0.18.0 was out: without where something was asked by Pi's own way. */
export const EndV1 = obj({
	...END,
	rows: arr(union([ASKED_ROW, DID_ROW, SAID_ROW, obj(REQUEST), ENDED_ROW])),
	before: bool(),
});
/** The same as it is kept now. One in which something was asked that way counts as old: it is read from its session once more. */
export function endFrom({ rows, ...end }: Static<typeof EndV1>): End {
	const known = rows.flatMap((row) => (row.kind === "request" ? [] : [row]));
	return { ...end, rows: known, at: known.length === rows.length ? end.at : epochOf(0) };
}

/** What was said and done so far in a conversation that goes on, and what waits there until the agent reads it. */
export const SoFar = obj({ ...ROWS, waits: arr(obj({ by: By, ...KEPT })) });
export type SoFar = Static<typeof SoFar>;

/** Where a line that opens or closes a piece of code begins. */
const FENCE = /^\s*(?:`{3,}|~{3,})/u;

/** What is kept of a `text` that was said to an agent. */
const keptOf = (text: string): string => (text.length > ASKED ? beginningOf(text, ASKED) : text);

/** The lines of `text`: where each begins, whether a paragraph, a list or code does there, and what opened the code it is in. */
function linesOf(text: string) {
	let at = 0;
	let open = "";
	let isAfterGap = true;
	return text.split("\n").map((line) => {
		const one = { at, open, isStart: isAfterGap && open === "" && line.trim() !== "" };
		if (FENCE.test(line)) {
			open = open === "" ? `${line}\n` : "";
		}
		isAfterGap = line.trim() === "";
		at += line.length + 1;
		return one;
	});
}

/** The end of `text`, of about `most` letters at most, from where a paragraph, a list or a piece of code of it begins. */
export function endOfText(text: string, most: number): { readonly text: string; readonly more: boolean } {
	if (text.length <= most) {
		return { text, more: false };
	}
	const late = linesOf(text).filter(({ at }) => at >= text.length - most);
	// Where that leaves less than half of it, it is cut in the middle of one, and code is opened anew.
	const from = late.find(({ isStart, at }) => isStart && text.length - at >= most / 2) ??
		late[0] ?? { at: text.length - most, open: "" };
	return { text: from.open + text.slice(from.at), more: true };
}

/** What was done stands in a line, and so does what another agent said: it takes the room of so many letters. */
const LINE = 60;

/**
 * The last of `rows`: about `most` letters, and never twice as many. A long text is cut only at each `most` letters of it, so
 * that one which grows begins at the same place for a while, and isn't drawn anew with each word. `isCut`: there are more.
 */
export function endOfRows(
	rows: readonly Row[],
	most: number,
): { readonly rows: readonly Row[]; readonly isCut: boolean } {
	let left = most;
	const end: Row[] = [];
	for (const row of rows.toReversed()) {
		if (left <= 0) {
			return { rows: end, isCut: true };
		}
		const isLine = row.kind === "asked" && isFromAgent(row.by, row.text);
		const long = "text" in row && !isLine ? row.text.length : 0;
		const cut = row.kind === "said" ? Math.floor((long - left) / most) * most : 0;
		if (row.kind === "said" && cut > 0) {
			return { rows: [{ ...row, ...endOfText(row.text, long - cut) }, ...end], isCut: true };
		}
		end.unshift(row);
		left -= Math.max(long, LINE);
	}
	return { rows: end, isCut: false };
}

/** Who said what entry `entry` says to the agent; `undefined`: it says nothing to it. */
function byOf(entry: EntryRecord): By | undefined {
	const by = inputAuthor(entry as never);
	if (by === undefined) {
		return undefined;
	}
	const { kind, name } = by;
	const other = kind === "agent" ? by.session : "";
	return { kind, name, id: kind === "person" ? by.person : other };
}

/** Which request of Pi's entry `entry` stands for, and by which call it was made. */
function requestIn({ kind, data }: EntryRecord): { readonly request: RequestId; readonly call: unknown } | undefined {
	const { request, toolCall: call } = (data ?? {}) as { readonly request?: unknown; readonly toolCall?: unknown };
	return kind === "pi.things.request" && typeof request === "string"
		? { request: request as RequestId, call }
		: undefined;
}

/** What makes the agent forget what was before: Pi marks it, and what follows stands by itself. */
const ANEW = /^pi\.(?:compaction|reset)$/u;

/** How often each of `tools` comes, in the order they come first. */
function deedsOf(tools: readonly string[]): Deed[] {
	const times = new Map<string, number>();
	for (const tool of tools) {
		times.set(tool, (times.get(tool) ?? 0) + 1);
	}
	return [...times].map(([tool, often]) => ({ tool, times: often }));
}

/** Whether the call whose result `entry` is was cut off as somebody stopped the agent: it didn't fail then. */
function isCut({ data }: EntryRecord): boolean {
	const { diagnostics } = (data ?? {}) as { readonly diagnostics?: readonly { readonly code: string }[] };
	const last = diagnostics?.at(-1)?.code;
	return last === "aborted" || last === "abandoned";
}

type Without = Extract<Row, { kind: "ended" }>["how"];

/** The rows a conversation makes, in order. */
class Rows {
	/** The calls that go on: they aren't done yet. */
	readonly #underWay: ReadonlySet<string>;
	/** Those that ask a person by our own way: that stands at the end of the conversation, with all else it asks. */
	readonly #asks = new Set<unknown>();
	readonly all: Row[] = [];
	/** Whether there was something before the first of them. */
	before = false;
	#tools: string[] = [];
	#inside: string[] = [];
	#steps = 0;
	#failed = 0;
	#from = 0;
	#to = 0;

	constructor(underWay: ReadonlySet<string> = new Set()) {
		this.#underWay = underWay;
	}

	add(entry: EntryRecord): void {
		const by = byOf(entry);
		const told = by === undefined ? undefined : toldIn(entry);
		const asked = requestIn(entry);
		if (asked !== undefined) {
			if (!this.#asks.has(asked.call)) {
				this.#flush();
				this.all.push({ kind: "request", request: asked.request, entry: `${entry.id}` });
			}
		} else if (by !== undefined && told !== undefined) {
			this.#flush();
			const { text, at } = told;
			this.all.push({ kind: "asked", at: epochOf(at), by, text: keptOf(text), more: text.length > ASKED });
		} else if (ANEW.test(entry.kind)) {
			this.#flush();
			this.all.length = 0;
			this.before = true;
		} else {
			this.answer(answerIn(entry));
			const result = entry.model?.find((message) => message.role === "toolResult");
			// A script's result lists what it used.
			const used = (result?.details as { readonly calls?: readonly { readonly name: string }[] } | undefined)?.calls;
			this.#inside.push(...(used ?? []).map(({ name }) => name));
			this.#failed += result?.isError === true && !isCut(entry) ? 1 : 0;
			this.#to = Math.max(this.#to, result?.timestamp ?? 0);
		}
	}

	/** `isWritten`: all of it is there, and not only what came of it so far. */
	answer(message: AssistantMessage | undefined, isWritten = true): void {
		if (message === undefined) {
			return;
		}
		const { content, stopReason, timestamp } = message;
		const calls = content.filter((part) => part.type === "toolCall");
		for (const { id, name } of calls) {
			if (name === TOOLS.ask) {
				this.#asks.add(id);
			}
		}
		const done = calls.filter(({ id }) => !this.#underWay.has(id)).map(({ name }) => name);
		// Pi has its thoughts first, then its words, then what it does.
		this.#steps += content.some((part) => part.type === "thinking" && part.thinking.trim() !== "") ? 1 : 0;
		const text = content.flatMap((part) => (part.type === "text" ? part.text : [])).join("\n\n");
		if (text.trim() !== "") {
			this.#flush();
			this.all.push({
				kind: "said",
				at: epochOf(timestamp),
				final: isWritten && calls.length === 0,
				text,
				more: false,
			});
		}
		this.#steps += done.length;
		this.#tools.push(...done);
		if (this.#steps > 0) {
			this.#from ||= timestamp;
			this.#to = Math.max(this.#to, timestamp);
		}
		if (stopReason === "aborted" || stopReason === "error") {
			this.ended(stopReason === "aborted" ? "stopped" : "answer", message.errorMessage ?? "");
		}
	}

	#flush(): void {
		if (this.#steps > 0) {
			this.all.push({
				kind: "did",
				tools: deedsOf(this.#tools),
				inside: deedsOf(this.#inside),
				steps: this.#steps,
				failed: this.#failed,
				from: epochOf(this.#from),
				to: epochOf(this.#to),
			});
		}
		[this.#tools, this.#inside] = [[], []];
		[this.#steps, this.#failed, this.#from, this.#to] = [0, 0, 0, 0];
	}

	/** It was over without an answer; once, however often it is said. */
	ended(how: Without, why: string): void {
		this.#flush();
		if (this.all.at(-1)?.kind !== "ended") {
			this.all.push({ kind: "ended", how, why: how === "stopped" ? "" : why });
		}
	}

	/** The last of them, as much as is kept; the first one may be the end of a longer one. */
	end(): Pick<End, "rows" | "before"> {
		this.#flush();
		let left = ALL;
		const rows: Row[] = [];
		for (const row of this.all.toReversed()) {
			const long = "text" in row ? row.text.length : 0;
			if ((long > left && left < LEAST) || rows.length === MOST) {
				return { rows, before: true };
			}
			rows.unshift(row.kind === "said" ? { ...row, ...endOfText(row.text, left) } : row);
			left = Math.max(0, left - long);
		}
		return { rows, before: this.before };
	}
}

interface Ending {
	readonly conversation: ConversationKey;
	/** Why the run failed, where it did without an answer. */
	readonly failed?: string | undefined;
	/** When, where that is known for sure. */
	readonly at?: number;
	/** Whether `entries` begin where the conversation does. */
	readonly isWhole: boolean;
}

/** The end of a conversation in which nothing runs. */
export function endOf(
	{ docs, entries }: Pick<ConversationView, "docs" | "entries">,
	{ conversation, failed, at, isWhole }: Ending,
): End {
	const { job, startedAt, endedAt, using, tokens, cost } = glimpseOf({ docs, entries });
	const all = new Rows();
	all.before = !isWhole;
	for (const entry of entries) {
		all.add(entry);
	}
	if (failed !== undefined) {
		all.ended("run", failed);
	}
	const last = all.all.findLast((row) => row.kind === "said" || row.kind === "asked");
	const isOver = at ?? (last !== undefined && "at" in last ? last.at : 0);
	return {
		conversation,
		at: epochOf(isOver),
		past: { job, startedAt, endedAt: endedAt || isOver, using: [...using], tokens, cost },
		...all.end(),
	};
}

type Waiting = SoFar["waits"][number];
/** What Pi keeps of something said to an agent that it hasn't read yet. */
interface Queued {
	readonly id?: number;
	readonly mode: string;
	readonly content?: string | readonly { readonly type: string; readonly text?: string }[];
	readonly entry?: EntryRecord;
}

/** All that `one` says. */
const wordsIn = ({ content = "", entry }: Queued): string =>
	(typeof content === "string"
		? content
		: saidParts(content, entry)
				.map(({ text = "" }) => text)
				.join("")
	).trim();

/** What `one` says, and who said it; nothing for what isn't said to the agent. */
function waitingIn(one: Queued): readonly Waiting[] {
	const { mode, content, entry } = one;
	const by = mode === "write" || entry === undefined ? undefined : byOf(entry);
	if (by === undefined || content === undefined) {
		return [];
	}
	const said = wordsIn(one);
	return [{ by, text: keptOf(said), more: said.length > ASKED }];
}
const queuedIn = (docs: ConversationView["docs"]): readonly Queued[] =>
	(docs["pi.inbox"] as { readonly items?: readonly Queued[] } | undefined)?.items ?? [];
/** All that the one of id `id` says which waits until the agent reads it. */
export function queuedWords({ docs }: Pick<ConversationView, "docs">, id: number): string | undefined {
	const one = queuedIn(docs).find((each) => each.id === id);
	return one && wordsIn(one);
}

/** What was said and done so far in a conversation in which its agent works, the answer it writes just now too. */
export function soFarOf({ docs, entries, before }: Pick<ConversationView, "docs" | "entries" | "before">): SoFar {
	const live = docs["pi.live"] as LiveState | undefined;
	const underWay = live?.tools?.filter(({ status }) => status !== "done").map(({ callId }) => callId);
	const all = new Rows(new Set(underWay));
	all.before = before !== undefined;
	for (const entry of entries) {
		all.add(entry);
	}
	all.answer(live?.generation?.message as AssistantMessage | undefined, false);
	return { ...all.end(), waits: queuedIn(docs).flatMap(waitingIn) };
}
