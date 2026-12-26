// What the engine reads of a session: whether it works, and what was said in it, as the server.

import { type SessionId, until, Workspace, withTicks } from "@earendil-works/pi-roam/v1";
import { inputAuthor } from "@earendil-works/pi-roam/v1/harness";
import { AgentConversation, type SessionSummary } from "@earendil-works/pi-roam/v1/sessions";
import type { Said } from "./board/answers.ts";
import type { Root } from "./root.ts";

/** A session's run as its row says it. */
export interface Run {
	readonly state: "working" | "failed" | "stopped" | "idle" | "new";
	readonly reason: string;
	readonly touchedAt: number;
}

export function runOf(activity: { attention: string; touchedAt: number; summary: unknown } | undefined): Run {
	const summary = (activity?.summary ?? null) as SessionSummary | null;
	const touchedAt = activity?.touchedAt ?? 0;
	if (summary === null) {
		return { state: "new", reason: "", touchedAt };
	}
	const state = summary.run === "busy" || activity?.attention === "working" ? "working" : summary.run;
	return { state, reason: summary.reason ?? "", touchedAt };
}

export async function runNow(session: SessionId, root: Root): Promise<Run> {
	const place = await root.get(Workspace, { workspace: session });
	const present = withTicks(place, "present");
	if (present === undefined) {
		return runOf(undefined);
	}
	return runOf(await until(present.activity, () => true, root));
}

const PAGE = 100;
/** How far back a task's input is looked for. */
const PAGES = 6;

interface Entry {
	readonly id: number;
	readonly kind: string;
	readonly model?: readonly {
		readonly role: string;
		readonly content: string | readonly { readonly type: string; readonly text?: string }[];
		readonly timestamp: number;
	}[];
}

/** What session `session`'s main conversation said, oldest first, back to an input `found` takes (or a bound). */
export async function saidIn(
	session: SessionId,
	conversation: SessionSummary["main"],
	found: (text: string) => boolean,
	root: Root,
): Promise<Said[]> {
	const feed = withTicks(await root.get(AgentConversation, { session, conversation }), "read");
	if (feed === undefined) {
		return [];
	}
	let said: Said[] = [];
	let before: number | undefined;
	for (let page = 0; page < PAGES; page++) {
		// biome-ignore lint/performance/noAwaitInLoops: where a page starts is known from the one before it.
		const { items, more } = await feed.entries(
			{ order: "descending", limit: PAGE, ...(before === undefined ? {} : { maxEntry: (before - 1) as never }) },
			root,
		);
		// By their ids, whichever way round a page comes.
		const entries = [...(items as Entry[])].sort((a, b) => a.id - b.id);
		const earlier = entries.map(saidBy).filter((one) => one !== undefined);
		said = [...earlier, ...said];
		before = entries[0]?.id;
		if (!more || before === undefined || before <= 1) {
			break;
		}
		if (earlier.some((one) => one.kind === "input" && found(one.text))) {
			break;
		}
	}
	return said;
}

function saidBy(entry: Entry): Said | undefined {
	const message = entry.model?.[0];
	if (message === undefined) {
		return undefined;
	}
	const parts = typeof message.content === "string" ? [{ type: "text", text: message.content }] : message.content;
	const text = parts.map((part) => (part.type === "text" ? (part.text ?? "") : "")).join("");
	if (message.role === "user") {
		return { kind: "input", from: senderOf(entry), text, at: message.timestamp };
	}
	// A final answer: words, and no tool still to run.
	const steps = parts.some((part) => part.type === "toolCall");
	return message.role === "assistant" && !steps && text.trim() !== "" ? { kind: "answer", text } : undefined;
}

/** Which agent or plugin gave an agent an input, by its id or name; `null`: a person did. */
function senderOf(entry: Entry): string | null {
	const author = inputAuthor(entry as never);
	if (author?.kind === "agent") {
		return author.session;
	}
	return author?.kind === "plugin" ? author.plugin : null;
}
