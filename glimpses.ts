// What a conversation comes to in a glance, read from its feed: what the agent was asked to do, since when and with
// which tools, what it does and said last right now, how full its context is and what it cost. It is for whoever may read the
// conversation, and for nobody else.

import { arr, bool, int, num, str } from "@earendil-works/pi-roam/v1";
import { inputAuthor, saidParts } from "@earendil-works/pi-roam/v1/harness";
import type { AssistantMessage, ConversationView, EntryRecord, LiveState } from "@earendil-works/pi-roam/v1/web";
import { askedOf } from "./briefing.ts";
import { TASK } from "./gist.ts";
import { startOf } from "./starts/words.ts";
import { toolWords, Using, usingOf } from "./tool-words.ts";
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
	/** When the step it is at began; 0: none, or not known. */
	readonly stepAt: number;
	/** Whether that step is a script, `now` what it does just then: how long that alone has taken nobody knows. */
	readonly inScript: boolean;
	/** What it said last of that, on the way: how it begins, in its own Markdown; `""`: nothing yet. */
	readonly said: string;
	/** The tokens its context holds, as its last request measured them; 0: not known. */
	readonly tokens: number;
	/** What the conversation cost so far, in dollars. */
	readonly cost: number;
}

/** The most letters of a job. */
const JOB = 200;
/** How many tools' icons fit beside it. */
const TOOLS = 4;

/** What is kept of one once its run is over. */
export type Past = Omit<Glimpse, "now" | "stepAt" | "inScript" | "said">;
/** The same where it is kept. */
export const PAST = {
	job: str(),
	startedAt: int(),
	endedAt: int(),
	using: arr(Using),
	tokens: num(),
	cost: num(),
};
/** All of one, as an agent at work tells it. */
export const GLIMPSE = { ...PAST, now: str(), stepAt: int(), inScript: bool(), said: str() };
export const NO_STEP = { now: "", stepAt: 0, inScript: false, said: "" };

export function glimpseOf({ docs, entries }: Pick<ConversationView, "docs" | "entries">): Glimpse {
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
		// Each step is written down before the next one begins: a call with the answer it is in, a request with what it follows.
		stepAt: live?.run === undefined ? 0 : (entries.at(-1)?.model?.at(-1)?.timestamp ?? 0),
		inScript: live?.run !== undefined && underWay(live.nestedTools) !== undefined,
		said: live?.run === undefined ? "" : saidIn(answers),
		tokens: answers.map(tokensOf).findLast((tokens) => tokens > 0) ?? 0,
		cost: costOf(docs["pi.usage"] as Usage | undefined),
	};
}

/** So many letters of that: a few lines. */
const SAID = 300;
/** What was said last in `answers`. */
function saidIn(answers: readonly AssistantMessage[]): string {
	const texts = answers.flatMap(({ content }) => content.flatMap((part) => (part.type === "text" ? part.text : [])));
	return startOf(texts.findLast((text) => text.trim() !== "") ?? "", SAID);
}

/** What comes back by itself. */
const COMES_BACK = /^(?:\[(?:Answer to|No answer to|Cancelled:|Over:) |\[Stopped\] |All \d+ tasks of this batch)/u;

/**
 * What entry `entry` asks of the agent: a person's words, a daemon's prompt, a task by its title. An answer that comes
 * back, or what another agent says beside its work, asks nothing new.
 */
function jobIn(entry: EntryRecord): { readonly job: string; readonly at: number } | undefined {
	const message = toldIn(entry);
	if (message === undefined) {
		return undefined;
	}
	const { text, at } = message;
	const title = TASK.exec(text)?.groups?.title;
	if (title !== undefined) {
		return { job: shortened(plainWords(title), JOB), at };
	}
	if (text === "" || COMES_BACK.test(text) || inputAuthor(entry as never)?.kind === "agent") {
		return undefined;
	}
	return { job: shortened(plainWords(askedOf(text)), JOB), at };
}

/** Whether entry `entry` says something to the agent, whoever does, that is no answer it waited for, nor its subagent's. */
export function asksIn(entry: EntryRecord): boolean {
	const from = inputAuthor(entry as never)?.kind;
	return from !== undefined && from !== "subagent" && !COMES_BACK.test(toldIn(entry)?.text ?? "");
}

/** What entry `entry` says to the agent, and when. */
export function toldIn(entry: EntryRecord): { readonly text: string; readonly at: number } | undefined {
	const message = entry.model?.find((each) => each.role === "user");
	if (message === undefined) {
		return undefined;
	}
	const { content, timestamp: at } = message;
	const parts: Exclude<typeof content, string> =
		typeof content === "string" ? [{ type: "text", text: content }] : content;
	// Pi puts who says it before it, and what a mention in it stands for after it.
	const said = inputAuthor(entry as never) === undefined ? parts : saidParts(parts, entry as never);
	const text = said.map((part) => ("text" in part ? part.text : "")).join("");
	return { text: text.trim(), at };
}

export const answerIn = (entry: EntryRecord): AssistantMessage | undefined =>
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
