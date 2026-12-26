// What agents do with each other: tasks, messages, how their work stands, and what another one does now.

import { epochNow, epochPlus, forbidden, invalid, type SessionId, type ThingId } from "@earendil-works/pi-roam/v1";
import { ROOT_MAIN } from "@earendil-works/pi-roam/v1/sessions";
import { waitsOn } from "../board/answers.ts";
import { withLink } from "../board/changes.ts";
import { agentOf, type Board, cellOf, joined, membersOf, reached, voiceOf } from "../board.ts";
import { asOne } from "../briefing.ts";
import { ended, give, newId, say, show } from "../deliver.ts";
import { inTurn } from "../lists.ts";
import { modelOf } from "../models.ts";
import type { Root } from "../root.ts";
import type { Agent, Task } from "../shapes.ts";
import { edit, KurowireStore } from "../store.ts";
import { sure } from "../sure.ts";
import { HOUR } from "../time.ts";
import { runNow, saidIn } from "../transcript.ts";
import { actorOf, notHere, sessionOfAgent } from "./callers.ts";
import type { Calls, Members } from "./calls.ts";

/** The most open tasks of all grids that are read to see who has something to do. */
const OPEN_MAX = 1000;
/** The most letters of an answer that one agent is told of another. */
const ANSWER = 8000;

export const taskCalls = ({ grid, caller, workspace, onGrid }: Calls) =>
	({
		message: ({ to, text, call }, ctx) =>
			onGrid(ctx, async ({ root }, board) => {
				const from = sessionOfAgent(caller);
				// To a cell: to all who are in it, but who says it.
				const cell = cellOf(board, to);
				const ids = cell === undefined ? [to] : others(board, cell.id, from);
				const targets = ids.map((id) => reached(board, from, id));
				if (targets.length === 0) {
					throw invalid("args", "kurowire: nobody else is in that cell");
				}
				await checkHourly(grid, board, targets.length, root);
				await inTurn(targets, async ({ me, target }) => {
					const id = cell === undefined ? `${me.id}:${call}` : `${me.id}:${call}:${target.id}`;
					await say(
						{
							to: target.id,
							text: cell === undefined ? text : `[To all of ${cell.name}] ${text}`,
							author: { kind: "agent", session: me.id, name: me.name },
							requestId: `kurowire:message:${id}`,
							whenBusy: "steer",
						},
						root,
					);
					await linkReached({ grid, board, root }, me, [target.id]);
					await show(grid, { id, kind: "message", from: me.id, to: target.id, text }, root);
				});
				return null;
			}),
		assign: ({ tasks, gather }, ctx) =>
			onGrid(ctx, async ({ root }, board) => {
				const from = sessionOfAgent(caller);
				const takers = takersOf(tasks, board, from, await busy(root));
				const targets = takers.map(({ to }) => reached(board, from, to));
				await checkHourly(grid, board, tasks.length, root);
				const { me } = sure(targets[0]);
				const batch = gather && tasks.length > 1 ? `batch-${newId()}` : null;
				const at = epochNow();
				const given = takers.map(
					({ title, details }, index): Task => ({
						id: newId(),
						from: me.id,
						to: sure(targets[index]).target.id,
						title,
						details,
						state: "open",
						result: "",
						batch,
						// In the order they were asked for, which their answers come back in.
						at: epochPlus(at, index),
						endedAt: null,
					}),
				);
				await linkReached(
					{ grid, board, root },
					me,
					targets.map(({ target }) => target.id),
				);
				await give(grid, me, given, root);
				return { tasks: given.map(({ id }) => id) };
			}),
		takeBack: ({ id }, ctx) =>
			onGrid(ctx, async ({ root }, board) => {
				const store = await root.get(KurowireStore, {});
				const found = await store.task({ id }, root);
				if (found === null || found.grid !== grid || found.task.state !== "open") {
					throw invalid("args", "kurowire: that task is over already");
				}
				// Whoever gave it may take it back too.
				if (caller.kind !== "agent" || found.task.from !== caller.session) {
					actorOf(board, caller, workspace);
				}
				const task = ended(found.task, "cancelled", "It was taken back before it was answered.");
				await store.putTasks({ grid, tasks: [task], delivered: false }, root);
				return null;
			}),
		report: ({ text, state, progress }, ctx) =>
			onGrid(ctx, async ({ root }) => {
				await edit(
					grid,
					(board) => {
						const me = agentOf(board, sessionOfAgent(caller));
						if (me === undefined) {
							throw notHere();
						}
						const report = { text, state, progress: progress ?? null, by: me.name, at: epochNow() };
						return {
							...board,
							sectors: board.sectors.map((sector) => (sector.id === me.sector ? { ...sector, report } : sector)),
						};
					},
					root,
				);
				return null;
			}),
		check: ({ id }, ctx) =>
			onGrid(ctx, async ({ root }, board) => {
				// A look is allowed while the grid is frozen, too.
				const thawed = { ...board, settings: { ...board.settings, frozen: false } };
				const { target } = reached(thawed, sessionOfAgent(caller), id);
				const run = await runNow(target.id, root);
				const said = await saidIn(target.id, ROOT_MAIN, () => true, root);
				const waitingOn = waitsOn(await openTasks(root), target.id);
				const model = await modelOf(target.id, root);
				return {
					state: run.state,
					answer: (said.findLast((one) => one.kind === "answer")?.text ?? "").slice(0, ANSWER),
					waitingOn: waitingOn.map((task) => agentOf(board, task.to)?.name ?? "?"),
					model: model?.model ?? "",
					effort: model?.thinking ?? "",
				};
			}),
	}) satisfies Partial<Members>;

/** Who is in cell `cell` besides `me`. */
const others = (board: Board, cell: string, me: string): readonly string[] =>
	membersOf(board, cell)
		.map(({ id }) => id)
		.filter((id) => id !== me);

async function openTasks(root: Root): Promise<Task[]> {
	const { items } = await (await root.get(KurowireStore, {})).tasks.live.page({}, OPEN_MAX, root);
	return items.flatMap(({ task }) => (task.state === "open" ? [task] : []));
}

/** Who has something to do. */
const busy = async (root: Root): Promise<ReadonlySet<string>> =>
	new Set((await openTasks(root)).map((task) => task.to));

type Given = Parameters<Members["assign"]>[0]["tasks"][number];

/** `tasks`, each for an agent. A cell takes one as one: whoever in it has nothing to do yet answers for all of it. */
function takersOf(tasks: readonly Given[], board: Board, from: string, working: ReadonlySet<string>): Given[] {
	const taken = new Set(working);
	return tasks.map((task) => {
		const cell = cellOf(board, task.to);
		if (cell === undefined) {
			return task;
		}
		const voice = voiceOf(board, cell.id, ({ id }) => id !== from && !taken.has(id));
		taken.add(voice.id);
		const mates = membersOf(board, cell.id).filter((agent) => agent !== voice);
		const head = asOne(
			cell.name,
			mates.map(({ name }) => name),
		);
		return { ...task, to: voice.id, details: `${head}\n\n${task.details}` };
	});
}

/** The most messages that are read at once. */
const PAGE = 1000;

/** Refuses `more` messages once the grid's own hourly bound is reached. */
async function checkHourly(grid: ThingId, board: Board, more: number, root: Root): Promise<void> {
	const { hourly } = board.settings;
	if (hourly === 0) {
		return;
	}
	const store = await root.get(KurowireStore, {});
	const { items } = await store.traffic.of.page({ grid }, Math.min(hourly + 1, PAGE), root);
	const since = epochNow() - HOUR;
	const sent = items.filter(({ at, kind }) => at > since && (kind === "message" || kind === "task")).length;
	if (sent + more > hourly) {
		throw forbidden(
			`kurowire: this grid's limit of ${hourly} messages an hour is reached. Stop here and tell the person.`,
		);
	}
}

/** Draws the links an operator makes by reaching those it had none with. */
async function linkReached(
	{ grid, board, root }: { readonly grid: ThingId; readonly board: Board; readonly root: Root },
	me: Agent,
	ids: readonly SessionId[],
): Promise<void> {
	const fresh = ids.filter((id) => !joined(board, me.id, id));
	if (me.operator && fresh.length > 0) {
		await edit(grid, (now) => fresh.reduce((next, id) => withLink(next, me.id, id, "operator"), now), root);
	}
}
