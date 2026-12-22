// What a conversation comes to in a glance, read from its feed: what the agent does right now, what it said last, how
// full its context is and what it cost. Pure but for the turns, which keep a grid of many from asking all at once.

import type { AssistantMessage, ConversationView, EntryRecord, LiveState } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useSyncExternalStore } from "react";

export type Glimpse = {
	/** What it does now, in its tool's words or its own; `""`: nothing, or nothing known. */
	readonly now: string;
	/** Its newest answer, without its Markdown; `""`: none among what was read. */
	readonly said: string;
	/** The tokens its context holds, as its last request measured them; 0: not known. */
	readonly tokens: number;
	/** What the conversation cost so far, in dollars. */
	readonly cost: number;
};

const SAID = 280;
const NOW = 160;

type Spent = Readonly<Record<string, { readonly cost?: { readonly total?: number } }>>;

export function glimpseOf(view: ConversationView): Glimpse {
	const live = view.docs["pi.live"] as LiveState | undefined;
	const usage = view.docs["pi.usage"] as { readonly models?: Spent; readonly tools?: Spent } | undefined;
	const cost = [usage?.models, usage?.tools].reduce(
		(sum, spent) => sum + Object.values(spent ?? {}).reduce((all, each) => all + (each.cost?.total ?? 0), 0),
		0,
	);
	let said = "";
	let tokens = 0;
	for (let at = view.entries.length - 1; at >= 0 && (said === "" || tokens === 0); at--) {
		const answer = answerIn(view.entries[at]!);
		if (answer === undefined) continue;
		if (tokens === 0) tokens = tokensOf(answer);
		if (said === "" && !answer.content.some((part) => part.type === "toolCall"))
			said = shortened(plainWords(wordsOf(answer)), SAID);
	}
	return { now: nowOf(live, view.entries), said, tokens, cost };
}

const answerIn = (entry: EntryRecord): AssistantMessage | undefined =>
	entry.model?.findLast((message): message is AssistantMessage => message.role === "assistant");

const wordsOf = (answer: Pick<AssistantMessage, "content">): string =>
	answer.content.map((part) => (part.type === "text" ? part.text : "")).join("");

const tokensOf = ({ usage }: AssistantMessage): number =>
	usage.totalTokens || usage.input + usage.output + usage.cacheRead + usage.cacheWrite;

/** What runs now: the innermost tool, else the answer being written, else thinking; `""` while nothing does. */
function nowOf(live: LiveState | undefined, entries: readonly EntryRecord[]): string {
	if (live?.run === undefined) return "";
	const nested = live.nestedTools?.findLast((slot) => slot.status !== "done");
	if (nested !== undefined) return toolWords(nested.name, nested.arguments);
	const slot = live.tools?.findLast((each) => each.status !== "done");
	if (slot !== undefined) {
		for (let at = entries.length - 1; at >= 0; at--)
			for (const part of answerIn(entries[at]!)?.content ?? [])
				if (part.type === "toolCall" && part.id === slot.callId) return toolWords(part.name, part.arguments);
		return toolWords(slot.name, {});
	}
	if (live.generation?.retry !== undefined) return "Waiting to ask its model again";
	const last = live.generation?.message?.content.at(-1);
	if (last?.type === "text") {
		const words = plainWords(last.text);
		// Its newest words: what it is writing, not how it began.
		return words.length <= NOW ? words : `…${words.slice(-NOW).replace(/^\S*\s/, "")}`;
	}
	return "Thinking";
}

/** What a call does, in a few words. */
export function toolWords(tool: string, args: Readonly<Record<string, unknown>>): string {
	const text = (key: string) => (typeof args[key] === "string" ? (args[key] as string) : "");
	const path = text("path").split("/").slice(-2).join("/");
	switch (tool) {
		case "bash":
			return shortened(`$ ${text("command").trim().split("\n")[0] ?? ""}`, NOW);
		case "read":
			return `Reading ${path}`;
		case "write":
			return `Writing ${path}`;
		case "edit":
			return `Editing ${path}`;
		case "codemode":
			return "Running a script";
		case "assign_task": {
			const tasks = (Array.isArray(args.tasks) ? args.tasks : []) as { to?: string; title?: string }[];
			return tasks.length === 1
				? shortened(`Assigning ${tasks[0]!.to ?? "a task"}: ${tasks[0]!.title ?? ""}`, NOW)
				: `Assigning ${tasks.length || "some"} tasks`;
		}
		case "message_agent":
			return `Writing to ${text("to") || "another agent"}`;
		case "report_status":
			return "Reporting where it stands";
		case "spawn_agent":
			return `Spawning ${text("name") || "an agent"}`;
		case "open_sector":
			return `Opening sector ${text("name")}`;
		default: {
			// `mcp__github__create_issue`: Create issue.
			const words = (tool.split("__").at(-1) ?? tool).replaceAll(/[_-]+/g, " ").trim();
			return words === "" ? "Working" : words[0]!.toUpperCase() + words.slice(1);
		}
	}
}

/** `markdown` as running words. */
export const plainWords = (markdown: string): string =>
	markdown
		.replaceAll(/```[\s\S]*?(```|$)/g, " ")
		.replaceAll(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
		// A heading stands apart from what follows it.
		.replaceAll(/^\s*#{1,6}\s+(.*?)[.:]?\s*$/gm, "$1 ·")
		.replaceAll(/^\s*(>|[-*+]|\d+\.)\s+/gm, "")
		.replaceAll(/^\s*\|?[-:| ]{3,}\|?\s*$/gm, " ")
		.replaceAll(/(\*\*|__|~~|`)/g, "")
		.replaceAll(/(^|\s)[*_](\S[^*_]*)[*_]/g, "$1$2")
		.replaceAll(/\s+/g, " ")
		.replace(/[\s·]+$/, "")
		.trim();

const shortened = (words: string, most: number): string =>
	words.length <= most ? words : `${words.slice(0, most).replace(/\s\S*$/, "")}…`;

/** `$0.02`; next to nothing says so, and nothing is `""`. */
export const costWords = (dollars: number): string =>
	dollars === 0 ? "" : dollars < 0.01 ? "<$0.01" : `$${dollars < 100 ? dollars.toFixed(2) : Math.round(dollars)}`;

/** A model's name where room is short: "Claude Haiku 5.5" is "Haiku 5.5", and an id nobody named reads as words. */
export const modelWords = (name: string): string => {
	const words = name.includes(" ") ? name : name.replaceAll(/(\d)-(?=\d\b)/g, "$1.").replaceAll(/[-_/]+/g, " ");
	const short = words.replace(/^claude /i, "");
	return short === "" ? name : short[0]!.toUpperCase() + short.slice(1);
};

/** How many conversations are read at once only to say how they ended: each may wake its session. */
const AT_ONCE = 3;

/** Turns at something only a few may do at once, in the order asked. */
export class Turns {
	readonly #listeners = new Set<() => void>();
	#line: string[] = [];

	readonly subscribe = (listener: () => void): (() => void) => {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	};
	join(id: string): () => void {
		this.#line = [...this.#line, id];
		this.#tell();
		return () => {
			const at = this.#line.indexOf(id);
			this.#line = this.#line.filter((_, index) => index !== at);
			this.#tell();
		};
	}
	has(id: string): boolean {
		return this.#line.slice(0, AT_ONCE).includes(id);
	}
	#tell(): void {
		for (const listener of [...this.#listeners]) listener();
	}
}

/** Whether it is `id`'s turn, while it wants one. */
export function useTurn(turns: Turns, id: string, wanted: boolean): boolean {
	useEffect(() => (wanted ? turns.join(id) : undefined), [turns, id, wanted]);
	return useSyncExternalStore(turns.subscribe, () => wanted && turns.has(id));
}
