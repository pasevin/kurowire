// What a conversation comes to in a glance, read from its feed: what the agent was asked to do, since when and with
// which tools, what it does right now, how full its context is and what it cost. Never what it says: that is for whoever
// opens it. Pure but for the turns, which keep a grid of many from asking all at once.

import { inputAuthor } from "@earendil-works/pi-roam/v1/harness";
import type { AssistantMessage, ConversationView, EntryRecord, LiveState } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useSyncExternalStore } from "react";
import { askedOf } from "./briefing.ts";
import { sure } from "./sure.ts";

/** What a tool is for: a card shows one icon for each. */
export type Using = "run" | "read" | "edit" | "script" | "crew" | "web" | "note" | "plug" | "tool";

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

const JOB = 200;
const NOW = 160;
/** How many tools' icons fit beside a job. */
const TOOLS = 4;

type Spent = Readonly<Record<string, { readonly cost?: { readonly total?: number } }>>;

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
export function glimpseOf(view: ConversationView): Glimpse {
	const live = view.docs["pi.live"] as LiveState | undefined;
	const usage = view.docs["pi.usage"] as { readonly models?: Spent; readonly tools?: Spent } | undefined;
	const cost = [usage?.models, usage?.tools].reduce(
		(sum, spent) => sum + Object.values(spent ?? {}).reduce((all, each) => all + (each.cost?.total ?? 0), 0),
		0,
	);
	const nested = live?.nestedTools?.findLast((slot) => slot.status !== "done");
	const used: Using[] = nested === undefined ? [] : [usingOf(nested.name)].filter((each) => each !== undefined);
	let [job, startedAt, endedAt, tokens] = ["", 0, 0, 0];
	for (let at = view.entries.length - 1; at >= 0; at--) {
		const entry = sure(view.entries[at]);
		const asked = jobIn(entry);
		if (asked !== undefined) {
			job = asked.job;
			startedAt = asked.at;
			break;
		}
		const answer = answerIn(entry);
		if (answer === undefined) {
			continue;
		}
		if (tokens === 0) {
			tokens = tokensOf(answer);
		}
		if (endedAt === 0 && live?.run === undefined) {
			endedAt = answer.timestamp;
		}
		for (const part of [...answer.content].reverse()) {
			const using = part.type === "toolCall" ? usingOf(part.name) : undefined;
			if (using !== undefined && !used.includes(using)) {
				used.push(using);
			}
		}
	}
	return {
		job,
		startedAt,
		endedAt: Math.max(endedAt, 0),
		using: used.slice(0, TOOLS).reverse(),
		now: nowOf(live, view.entries),
		tokens,
		cost,
	};
}

/**
 * What entry `entry` asks of the agent: a person's words, a daemon's prompt, a task by its title. An answer that comes
 * back, or what another agent says beside its work, asks nothing new.
 */
function jobIn(entry: EntryRecord): { readonly job: string; readonly at: number } | undefined {
	const message = entry.model?.find((each) => each.role === "user");
	if (message === undefined) {
		return undefined;
	}
	const parts = typeof message.content === "string" ? [{ type: "text", text: message.content }] : message.content;
	const text = parts
		.map((part) => ("text" in part && !part.text.startsWith("<sender ") ? part.text : ""))
		.join("")
		.trim();
	const task = /^\[Task [^\]]+\] (.*)/.exec(text)?.[1];
	if (task !== undefined) {
		return { job: shortened(task, JOB), at: message.timestamp };
	}
	const by = inputAuthor(entry as never)?.kind;
	if (
		text === "" ||
		by === "agent" ||
		/^(\[(Answer to|No answer to|Cancelled:) |All \d+ tasks of this batch)/.test(text)
	) {
		return undefined;
	}
	return { job: shortened(plainWords(askedOf(text)), JOB), at: message.timestamp };
}

const answerIn = (entry: EntryRecord): AssistantMessage | undefined =>
	entry.model?.findLast((message): message is AssistantMessage => message.role === "assistant");

const tokensOf = ({ usage }: AssistantMessage): number =>
	usage.totalTokens || usage.input + usage.output + usage.cacheRead + usage.cacheWrite;

/** What a tool is for; `undefined`: nothing worth an icon. */
export function usingOf(tool: string): Using | undefined {
	if (tool === "report_status") {
		return undefined;
	}
	if (tool === "bash") {
		return "run";
	}
	if (/^(read|ls|grep|find|glob)$/.test(tool)) {
		return "read";
	}
	if (/^(edit|write)$/.test(tool)) {
		return "edit";
	}
	if (tool === "codemode") {
		return "script";
	}
	if (/^(assign_task|message_agent|spawn_agent|open_sector)$/.test(tool)) {
		return "crew";
	}
	const name = tool.split("__").at(-1) ?? tool;
	if (/web|search|fetch|browse|url/i.test(name)) {
		return "web";
	}
	if (/document|note/i.test(tool)) {
		return "note";
	}
	return tool.startsWith("mcp__") ? "plug" : "tool";
}

/** What runs now: the innermost tool, else the answer being written, else thinking; `""` while nothing does. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
function nowOf(live: LiveState | undefined, entries: readonly EntryRecord[]): string {
	if (live?.run === undefined) {
		return "";
	}
	const nested = live.nestedTools?.findLast((slot) => slot.status !== "done");
	if (nested !== undefined) {
		return toolWords(nested.name, nested.arguments);
	}
	const slot = live.tools?.findLast((each) => each.status !== "done");
	if (slot !== undefined) {
		for (let at = entries.length - 1; at >= 0; at--) {
			for (const part of answerIn(sure(entries[at]))?.content ?? []) {
				if (part.type === "toolCall" && part.id === slot.callId) {
					return toolWords(part.name, part.arguments);
				}
			}
		}
		return toolWords(slot.name, {});
	}
	if (live.generation?.retry !== undefined) {
		return "Waiting to ask its model again";
	}
	return live.generation?.message?.content.at(-1)?.type === "text" ? "Writing its answer" : "Thinking";
}

const counted = (tasks: number): string => (tasks === 0 ? "some" : `${tasks}`);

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
				? shortened(`Assigning ${sure(tasks[0]).to ?? "a task"}: ${sure(tasks[0]).title ?? ""}`, NOW)
				: `Assigning ${counted(tasks.length)} tasks`;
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
			return words === "" ? "Working" : sure(words[0]).toUpperCase() + words.slice(1);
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

/** `ms` in short: `45s`, `1m 18s`, `2h 4m`, `3d`. */
export function lasted(ms: number): string {
	const seconds = Math.max(0, Math.round(ms / 1000));
	if (seconds < 60) {
		return `${seconds}s`;
	}
	if (seconds < 3600) {
		return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`;
	}
	const hours = Math.floor(seconds / 3600);
	return hours < 24 ? `${hours}h ${Math.floor((seconds % 3600) / 60)}m` : `${Math.floor(hours / 24)}d`;
}

/** `$0.02`; next to nothing says so, and nothing is `""`. */
export const costWords = (dollars: number): string =>
	dollars === 0 ? "" : dollars < 0.01 ? "<$0.01" : `$${dollars < 100 ? dollars.toFixed(2) : Math.round(dollars)}`;

/** A model's name where room is short: "Claude Haiku 5.5" is "Haiku 5.5", and an id nobody named reads as words. */
export const modelWords = (name: string): string => {
	const words = name.includes(" ") ? name : name.replaceAll(/(\d)-(?=\d\b)/g, "$1.").replaceAll(/[-_/]+/g, " ");
	const short = words.replace(/^claude /i, "");
	return short === "" ? name : sure(short[0]).toUpperCase() + short.slice(1);
};

/** Who makes a model: the mark Pi has of them, and their name. */
export interface Maker {
	readonly mark: string;
	readonly name: string;
}
/** What an id of theirs has in it, whichever account or router the model comes through. */
const MAKERS: readonly (readonly [RegExp, mark: string, name: string])[] = [
	[/claude/, "anthropic", "Anthropic"],
	[/gpt|codex|(^|\/)o\d/, "openai", "OpenAI"],
	[/gemini|gemma/, "google", "Google"],
	[/grok/, "xai", "xAI"],
	[/mistral|codestral|devstral|magistral/, "mistral", "Mistral"],
	[/deepseek/, "deepseek", "DeepSeek"],
	[/kimi|moonshot/, "moonshotai", "Moonshot AI"],
	[/glm/, "zai", "Z.ai"],
	[/qwen/, "qwen-token-plan", "Alibaba"],
	[/minimax/, "minimax", "MiniMax"],
	[/llama|muse/, "meta", "Meta"],
	[/nemotron/, "nvidia", "NVIDIA"],
];
/** Whose model `model` is, where one knows by its id. */
export function makerOf(model: string): Maker | undefined {
	const found = MAKERS.find(([names]) => names.test(model.toLowerCase()));
	return found === undefined ? undefined : { mark: found[1], name: found[2] };
}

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
		for (const listener of [...this.#listeners]) {
			listener();
		}
	}
}

/** Whether it is `id`'s turn, while it wants one. */
export function useTurn(turns: Turns, id: string, wanted: boolean): boolean {
	useEffect(() => (wanted ? turns.join(id) : undefined), [turns, id, wanted]);
	return useSyncExternalStore(turns.subscribe, () => wanted && turns.has(id));
}
