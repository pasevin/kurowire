// What came of what an agent was told, read on its session's worker. Pi alone knows for sure which of an agent's words
// answer what: it keeps that with each input.

import { AssistantEntry } from "@earendil-works/pi-roam/v1";
import { conversationKey, inputAuthor } from "@earendil-works/pi-roam/v1/harness";
import { type ConversationId, LiveDoc, type Tx } from "@earendil-works/pi-roam/v1/worker";
import { runMarked, type Span, type Stand } from "./board/answers.ts";

export type Entry = Awaited<ReturnType<Tx["scanEntries"]>>["items"][number];
type EntryId = Entry["id"];

/** How many entries are read at a time. */
const PAGE = 100;

export const timeOf = (entry: Pick<Entry, "model"> | undefined): number | undefined => entry?.model?.[0]?.timestamp;

/** The words of an answer. */
function wordsOf(entry: Pick<Entry, "model"> | undefined): string {
	const message = entry?.model?.[0];
	return message?.role === "assistant"
		? message.content.map((part) => (part.type === "text" ? part.text : "")).join("")
		: "";
}

/** The first entry of conversation `id` after `entry` that `is` one looked for. */
async function firstAfter(
	tx: Tx,
	id: ConversationId,
	entry: EntryId,
	is: (one: Entry) => boolean,
): Promise<Entry | undefined> {
	let from = entry;
	while (true) {
		const query = { conversationId: id, order: "ascending", minEntryId: (from + 1) as EntryId } as const;
		// biome-ignore lint/performance/noAwaitInLoops: where a page starts is known from the one before it.
		const { items } = await tx.scanEntries(query, PAGE);
		const found = items.find(is);
		const last = items.at(-1);
		if (found !== undefined || last === undefined || items.length < PAGE) {
			return found;
		}
		from = last.id;
	}
}

const isInput = (entry: Entry) => inputAuthor(entry) !== undefined;

/** Whether a run ended with `entry`: words, and no tool still to run. */
function isLast(entry: Entry): boolean {
	const message = entry.model?.[0];
	return (
		message?.role === "assistant" &&
		message.stopReason !== "error" &&
		message.stopReason !== "aborted" &&
		message.content.every(({ type }) => type !== "toolCall")
	);
}

/** What carries work to a subagent and its answer back (Pi's subagents plugin), and what it says of that. */
const CARRIER = "pi.subagents.reporter";
interface Carried {
	readonly to: ConversationId;
	/** The subagent that gave it; the agent itself has none. */
	readonly from?: ConversationId;
	/** A script waits for the answer: nothing is reported. */
	readonly waits?: unknown;
}

/**
 * The subagents conversation `id` gave something from entry `from` to entry `to`, as their reports name them, and whether one
 * of those has yet to report. What others are at, given before or after, is for something else.
 */
async function gaveIn(tx: Tx, id: ConversationId, from: EntryId, to: EntryId) {
	const found = new Set<string>();
	let awaits = false;
	let next: Parameters<Tx["scanTasks"]>[2];
	do {
		// biome-ignore lint/performance/noAwaitInLoops: where a page starts is known from the one before it.
		const page = await tx.scanTasks({ conversationId: id, kind: CARRIER, order: "descending" }, PAGE, next);
		// Pi counts tasks and entries together: what was given in a run has its number between the run's.
		const given = page.items.filter((each) => Number(each.id) > from && Number(each.id) < to);
		for (const { input, state } of given) {
			const { to: subagent, from: giver, waits } = input as unknown as Carried;
			if (giver === undefined && waits === undefined) {
				found.add(conversationKey(subagent));
				awaits ||= state.status !== "terminal";
			}
		}
		next = Number(page.items.at(-1)?.id ?? 0) > from ? page.next : undefined;
	} while (next !== undefined);
	return { subagents: found, awaits };
}

/** How the input `request` of conversation `id` stands; `undefined`: there is none. */
export async function standOf(tx: Tx, id: ConversationId, request: string): Promise<Stand | undefined> {
	const first = runMarked(request);
	if (first !== undefined) {
		const last = await firstAfter(tx, id, first as EntryId, isLast);
		return last === undefined ? unanswered(tx, id) : answered(tx, id, first as EntryId, last.id);
	}
	const input = await tx.submissionByRequest(id, request);
	if (input?.type !== "input") {
		return undefined;
	}
	if (input.status === "unanswered") {
		return { kind: "ended", reason: input.reason, read: input.entry !== undefined };
	}
	if (input.status === "done") {
		return answered(tx, id, input.entry, input.answer);
	}
	const live = await tx.doc(LiveDoc, id);
	return input.status === "queued" && live.run === undefined
		? { kind: "left", reason: live.runFailure?.reason ?? "" }
		: { kind: "waits" };
}

/** The first report after entry `after` of conversation `id` by one of `subagents`. */
function reportOf(tx: Tx, id: ConversationId, after: EntryId, subagents: ReadonlySet<string>) {
	return firstAfter(tx, id, after, (one) => {
		const author = inputAuthor(one);
		return author?.kind === "subagent" && subagents.has(author.conversation);
	});
}

/**
 * What came of input `entry` of conversation `id`, whose run ended with `first`. One that had a subagent at work isn't
 * through with it before that has reported, and then its words on the report are what counts.
 */
async function answered(tx: Tx, id: ConversationId, entry: EntryId, first: EntryId): Promise<Stand> {
	const spans: Span[] = [];
	let [from, answer] = [entry, first];
	while (true) {
		// biome-ignore-start lint/performance/noAwaitInLoops: each step starts where the one before it ended.
		const next = await firstAfter(tx, id, answer, isInput);
		spans.push({ from: timeOf(await tx.entry(from)) ?? 0, to: timeOf(next) ?? null });
		const { subagents, awaits } = await gaveIn(tx, id, from, answer);
		if (awaits) {
			return { kind: "waits" };
		}
		const report = subagents.size === 0 ? undefined : await reportOf(tx, id, answer, subagents);
		if (report === undefined) {
			return { kind: "answered", spans, words: wordsOf(await tx.entry(AssistantEntry, answer)), entry: answer };
		}
		const last = await firstAfter(tx, id, report.id, isLast);
		// biome-ignore-end lint/performance/noAwaitInLoops: each step starts where the one before it ended.
		if (last === undefined) {
			return unanswered(tx, id);
		}
		[from, answer] = [report.id, last.id];
	}
}

/** How a run stands that has no last words: it goes on, or ended without. */
async function unanswered(tx: Tx, id: ConversationId): Promise<Stand> {
	const { run, runFailure } = await tx.doc(LiveDoc, id);
	return run === undefined ? { kind: "ended", reason: runFailure?.reason ?? "", read: true } : { kind: "waits" };
}
