// What a conversation comes to in a glance, read from its feed: what the agent was asked to do, since when and with
// which tools, what it does right now, how full its context is and what it cost. Never what it says: that is for whoever
// opens it.

import { inputAuthor } from "@earendil-works/pi-roam/v1/harness";
import type { AssistantMessage, ConversationView, EntryRecord, LiveState } from "@earendil-works/pi-roam/v1/web";
import { askedOf } from "./briefing.ts";
import { toolWords, type Using, usingOf } from "./tool-words.ts";
import { plainWords, shortened } from "./words.ts";

export interface Glimpse {
	/** What it was asked last, by a person or in a task; `""`: nothing among what was read. */
	readonly job: string;
	/** When that was, and when it last answered or stopped since; 0: not known, or not yet. */
	readonly startedAt: number;
	readonly endedAt: number;
	/** What it used for it, the one used last at the end; at most four. */
	readonly using: readonly Using[];
	/** What it does now, in its tool's words; `""`: nothing, or nothing known. */
	readonly now: string;
	/** The tokens its context holds, as its last request measured them; 0: not known. */
	readonly tokens: number;
	/** What the conversation cost so far, in dollars. */
	readonly cost: number;
}

/** The most letters of a job. */
const JOB = 200;
/** How many tools' icons fit beside it. */
const TOOLS = 4;

export function glimpseOf({ docs, entries }: ConversationView): Glimpse {
	const live = docs["pi.live"] as LiveState | undefined;
	const from = entries.findLastIndex((entry) => jobIn(entry) !== undefined);
	const asked = entries[from];
	const { job, at } = (asked === undefined ? undefined : jobIn(asked)) ?? { job: "", at: 0 };
	const answers = entries.slice(from + 1).flatMap((entry) => answerIn(entry) ?? []);
	return {
		job,
		startedAt: at,
		endedAt: live?.run === undefined ? (answers.at(-1)?.timestamp ?? 0) : 0,
		using: usedIn(answers, underWay(live?.nestedTools)?.name),
		now: nowOf(live, entries),
		tokens: answers.map(tokensOf).findLast((tokens) => tokens > 0) ?? 0,
		cost: costOf(docs["pi.usage"] as Usage | undefined),
	};
}

/** What comes back by itself. */
const COMES_BACK = /^(?:\[(?:Answer to|No answer to|Cancelled:) |All \d+ tasks of this batch)/u;
const TASK = /^\[Task [^\]]+\] (?<title>.*)/u;

/**
 * What entry `entry` asks of the agent: a person's words, a daemon's prompt, a task by its title. An answer that comes
 * back, or what another agent says beside its work, asks nothing new.
 */
function jobIn(entry: EntryRecord): { readonly job: string; readonly at: number } | undefined {
	const message = entry.model?.find((each) => each.role === "user");
	if (message === undefined) {
		return undefined;
	}
	const { content, timestamp: at } = message;
	const parts = typeof content === "string" ? [{ type: "text", text: content }] : content;
	const text = parts
		.map((part) => ("text" in part && !part.text.startsWith("<sender ") ? part.text : ""))
		.join("")
		.trim();
	const title = TASK.exec(text)?.groups?.title;
	if (title !== undefined) {
		return { job: shortened(title, JOB), at };
	}
	if (text === "" || COMES_BACK.test(text) || inputAuthor(entry as never)?.kind === "agent") {
		return undefined;
	}
	return { job: shortened(plainWords(askedOf(text)), JOB), at };
}

const answerIn = (entry: EntryRecord): AssistantMessage | undefined =>
	entry.model?.findLast((message): message is AssistantMessage => message.role === "assistant");

const tokensOf = ({ usage }: AssistantMessage): number =>
	usage.totalTokens || usage.input + usage.output + usage.cacheRead + usage.cacheWrite;

type Spent = Readonly<Record<string, { readonly cost?: { readonly total?: number } }>>;
interface Usage {
	readonly models?: Spent;
	readonly tools?: Spent;
}
const costOf = (usage: Usage | undefined): number =>
	[...Object.values(usage?.models ?? {}), ...Object.values(usage?.tools ?? {})].reduce(
		(sum, { cost }) => sum + (cost?.total ?? 0),
		0,
	);

/** What `answers` used, each once where it was used last; `running`: the tool a script calls just now. */
function usedIn(answers: readonly AssistantMessage[], running: string | undefined): Using[] {
	const called = answers.flatMap(({ content }) =>
		content.flatMap((part) => (part.type === "toolCall" ? part.name : [])),
	);
	const used = [...called, ...(running === undefined ? [] : [running])].flatMap((tool) => usingOf(tool) ?? []);
	return [...new Set(used.toReversed())].slice(0, TOOLS).toReversed();
}

/** The one of `slots` that began last and still runs. */
const underWay = <T extends { readonly status: string }>(slots: readonly T[] | undefined): T | undefined =>
	slots?.findLast(({ status }) => status !== "done");

/** What runs now: the innermost tool, else the answer being written, else thinking; `""` while nothing does. */
function nowOf(live: LiveState | undefined, entries: readonly EntryRecord[]): string {
	if (live?.run === undefined) {
		return "";
	}
	const nested = underWay(live.nestedTools);
	if (nested !== undefined) {
		return toolWords(nested.name, nested.arguments);
	}
	const tool = underWay(live.tools);
	if (tool !== undefined) {
		return toolWords(tool.name, argumentsOf(tool.callId, entries));
	}
	if (live.generation?.retry !== undefined) {
		return "Waiting to ask its model again";
	}
	return live.generation?.message?.content.at(-1)?.type === "text" ? "Writing its answer" : "Thinking";
}

/** What call `id` was given, as its agent wrote it. */
function argumentsOf(id: string, entries: readonly EntryRecord[]): Readonly<Record<string, unknown>> {
	for (const entry of entries.toReversed()) {
		for (const part of answerIn(entry)?.content ?? []) {
			if (part.type === "toolCall" && part.id === id) {
				return part.arguments;
			}
		}
	}
	return {};
}
