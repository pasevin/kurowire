// What an agent is told, on its session's worker, and what came of it (`stands.ts`). Pi has an agent read all that waits
// for it at once, and it answers in one. So what somebody waits for an answer to is said in a run of its own.
//
// What waits can be taken out again before it is read. Pi lets only a person do that, with their own words.
// A run can be ended here with all that waits left as it is: Pi's own Stop drops what other agents gave.

import { allow, type Context, constant, deny, epochNow, SessionRequestWrites, until } from "@earendil-works/pi-roam/v1";
import { conversationId, type InputAuthor, inputAuthor, inputDraft } from "@earendil-works/pi-roam/v1/harness";
import { type ConversationId, LiveDoc, type Tx, WorkerRuntime } from "@earendil-works/pi-roam/v1/worker";
import { type OpenHarness, SessionHarness, SessionSettings } from "@earendil-works/pi-roam/v1/worker/harness";
import { cameTo, type Stand } from "./board/answers.ts";
import { STOPPED } from "./board/matters.ts";
import { kurowirePlugin } from "./plugin.ts";
import { Queue } from "./queue-contract.ts";
import type { PluginHost } from "./root.ts";
import { type Entry, standOf, timeOf } from "./stands.ts";
import { sure } from "./sure.ts";

const AUTHOR = { kind: "plugin", plugin: kurowirePlugin.name, name: "Kurowire" } as const;

export function serveQueue(host: PluginHost): void {
	/** The stop that is under way, or the last one. */
	let stopping: Promise<boolean> = Promise.resolve(false);
	host.serve(
		Queue,
		({ session }, _principal, _admitted, self) => {
			const harness = self.registry(SessionHarness);
			const settings = self.registry(SessionSettings);
			const runtime = self.registry(WorkerRuntime);
			/** Where it is read: the session's main conversation; `undefined`: it has none any more. */
			const main = async (ctx: Context) => {
				const open = sure(await until(harness, (one) => one !== undefined, ctx));
				const now = await until(settings, (known) => known !== undefined, ctx);
				return now?.known ? { open, durable: open.durable, id: conversationId(now.main) } : undefined;
			};
			return {
				withdraw: async ({ request }, ctx) => {
					const at = await main(ctx);
					if (at === undefined) {
						return false;
					}
					const { durable, id } = at;
					const input = await durable.commit((tx) => tx.submissionByRequest(id, request), ctx);
					// Once it was read, Pi leaves it.
					return input !== undefined && (await durable.abortSubmission(input.id, ctx, id)) === "aborted";
				},
				stop: ({ first, note }, ctx) => {
					stopping = (async () => {
						const at = await main(ctx);
						if (at === undefined) {
							return false;
						}
						const { open, durable, id } = at;
						// As Pi's own Stop: else what waits elsewhere in the session would start without its tools.
						await open.ready(ctx);
						if (!(await endedRun(durable, id, first, ctx))) {
							return false;
						}
						// A write starts no run by itself, but has what waits read right after it.
						const { content, entry } = inputDraft(AUTHOR, note, []);
						const model = [{ role: "user" as const, content, timestamp: epochNow() }];
						const conversation = sure(await durable.conversation(id, ctx));
						await conversation.submit({ type: "write", entry: { ...entry, model } }, ctx);
						return true;
					})();
					return stopping;
				},
				run: async (_none, ctx) => {
					const at = await main(ctx);
					return at === undefined ? null : ((await at.durable.snapshot(LiveDoc, at.id, ctx))?.run?.first ?? null);
				},
				unask: async ({ request }, ctx) => {
					await runtime.value.host.root(
						async (own) => (await own.get(SessionRequestWrites, { session })).withdraw({ request }, own),
						ctx,
					);
					return null;
				},
				read: async ({ requests }, ctx) => {
					const at = await main(ctx);
					return at === undefined
						? []
						: at.durable.commit(async (tx) => {
								const all: { request: string; entry: number }[] = [];
								for (const request of requests) {
									// biome-ignore lint/performance/noAwaitInLoops: a commit reads one thing at a time.
									const input = await tx.submissionByRequest(at.id, request);
									if (input !== undefined && "entry" in input && input.entry !== undefined) {
										all.push({ request, entry: input.entry });
									}
								}
								return all;
							}, ctx);
				},
				say: async (asked, ctx) => {
					await stopping.catch(() => false);
					const at = await main(ctx);
					if (at === undefined) {
						return "lost";
					}
					// As Pi does before it says anything: the run it starts needs its tools.
					await at.open.ready(ctx);
					return sayIn(at.durable, at.id, asked, ctx);
				},
				stands: async ({ requests }, ctx) => {
					// Between the end of a run and the next what waits looks as if nobody would have it read.
					await stopping.catch(() => false);
					const at = await main(ctx);
					if (at === undefined) {
						return [];
					}
					const { durable, id } = at;
					// In one commit: what is told of them was so at one moment.
					return durable.commit(async (tx) => {
						const all: { request: string; stand: Stand }[] = [];
						for (const request of requests) {
							// biome-ignore lint/performance/noAwaitInLoops: a commit reads one thing at a time.
							const stand = await standOf(tx, id, request);
							if (stand !== undefined) {
								all.push({ request, stand });
							}
						}
						return all;
					}, ctx);
				},
			};
		},
		{
			admit: (_params, principal) =>
				constant(principal.kind === "server" ? allow({}) : deny("kurowire: for the server only")),
		},
	);
}

/** Ends the run of conversation `id` that began with entry `first`; whether that is what ended it. */
async function endedRun(
	durable: OpenHarness["durable"],
	id: ReturnType<typeof conversationId>,
	first: number | undefined,
	ctx: Context,
): Promise<boolean> {
	while (true) {
		// biome-ignore lint/performance/noAwaitInLoops: a run goes from one task to the next, and may do so meanwhile.
		const run = (await durable.snapshot(LiveDoc, id, ctx))?.run;
		if (run === undefined || run.first !== first) {
			return false;
		}
		await durable.abortTask(run.taskId, ctx);
		const { outcome } = (await durable.waitForTask(run.taskId, ctx)).state;
		if (outcome.status === "aborted") {
			const now = await durable.snapshot(LiveDoc, id, ctx);
			// One that had answered already ends with its answer.
			return now?.run !== undefined || now?.runFailure?.taskId === run.taskId;
		}
	}
}

/** The tasks an agent was given, by their requests, and what it gave on or asked meanwhile. */
interface Behind {
	readonly tasks: readonly string[];
	readonly parts: readonly { readonly at: number; readonly requests: readonly string[] }[];
}

interface Words {
	readonly request: string;
	readonly author: InputAuthor;
	readonly text: string;
	readonly alone: boolean;
	readonly behind: Behind;
	readonly since: number | null;
	readonly wakes: boolean;
}

/** Says something in conversation `id`; `say` in `contract.ts` tells how. */
async function sayIn(durable: OpenHarness["durable"], id: ConversationId, words: Words, ctx: Context) {
	const { request, author, text, alone, behind, since, wakes } = words;
	const conversation = sure(await durable.conversation(id, ctx));
	const said = await durable.commit(async (tx) => {
		if ((await tx.submissionByRequest(id, request)) !== undefined) {
			return "said";
		}
		const { run, runFailure } = await tx.doc(LiveDoc, id);
		if (run === undefined && !wakes && runFailure?.reason === "aborted" && !(await isOperators(tx, id))) {
			return "stopped";
		}
		if (alone && (run === undefined ? await isAtOneOf(tx, id, behind) : !(await beganBefore(tx, run.first, since)))) {
			return "busy";
		}
		// Kept through a stop: it is read as soon as the agent works again.
		const draft = {
			...inputDraft(author, text, []),
			onAbort: "keep",
			whenBusy: "steer",
			requestId: request,
		} as const;
		await conversation.admit(tx, draft);
		return "said";
	}, ctx);
	if (said !== "said") {
		return said;
	}
	const isKnown = await durable.commit(async (tx) => (await standOf(tx, id, request)) !== undefined, ctx);
	return isKnown ? "said" : "lost";
}

/**
 * Whether conversation `id` isn't through with one of `tasks`: a subagent is at it, or at what an answer to one of `parts`
 * led to that is for it (`cameTo`).
 */
async function isAtOneOf(tx: Tx, id: ConversationId, { tasks, parts }: Behind): Promise<boolean> {
	const stands = new Map<string, Stand | undefined>();
	for (const request of new Set([...tasks, ...parts.flatMap(({ requests }) => requests)])) {
		// biome-ignore lint/performance/noAwaitInLoops: a commit reads one thing at a time.
		stands.set(request, await standOf(tx, id, request));
	}
	const back = ({ requests }: Behind["parts"][number]) =>
		requests.map((request) => stands.get(request)).find((stand) => stand !== undefined);
	return tasks.some((task) => cameTo(stands.get(task), parts, back).kind === "waits");
}

/** Whether the run whose first entry is `first` began before `since`. */
async function beganBefore(tx: Tx, first: Entry["id"] | undefined, since: number | null): Promise<boolean> {
	const began = first === undefined ? undefined : timeOf(await tx.entry(first));
	return since !== null && began !== undefined && began <= since;
}

/** Whether the stop that ended the last run was an operator's, which leaves what comes next to the agent: it says so last. */
async function isOperators(tx: Tx, id: ConversationId): Promise<boolean> {
	const { items } = await tx.scanEntries({ conversationId: id, order: "descending" }, LAST);
	const last = items.find((entry) => inputAuthor(entry) !== undefined);
	const author = inputAuthor(last);
	const text = last?.model?.[0]?.content;
	return author?.kind === "plugin" && author.plugin === kurowirePlugin.name && JSON.stringify(text).includes(STOPPED);
}
/** How many entries it is looked for in: nothing but a note of Pi's follows it. */
const LAST = 5;
