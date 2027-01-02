// What an operator sees of its whole grid, whomever it is about, does with the notes there, and brings back.

import { callerKeyOf, type EpochMs, invalid, type Static, type ThingId } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { waitsOn } from "../board/answers.ts";
import { cameOf } from "../board/daemons.ts";
import { deskOf, type Known } from "../board/desk.ts";
import { folded } from "../board/names.ts";
import { agentOf, type Board, cellOf, membersOf, sectorOf } from "../board.ts";
import { type Dismissed, dismissedBy } from "../dismissed.ts";
import { bringBack } from "../ops/bring-back.ts";
import { changeNote, showThing } from "../ops/shown.ts";
import type { Root } from "../root.ts";
import type { Overview, SeenTask } from "../seen.ts";
import { CORE, type Desk, type Task } from "../shapes.ts";
import { boardOf, GLOBALS_MAX, KurowireStore, openTasks, TASKS_SHOWN, taskOn } from "../store.ts";
import { sure } from "../sure.ts";
import { sessionOfAgent } from "./callers.ts";
import { type Calls, type Members, placeOf } from "./calls.ts";

/** The most letters of a task and of its answer where many are listed; one by itself is told whole. */
const SHORT = { details: 600, result: 1200 };
const shortTask = (task: Task): Task => ({
	...task,
	details: task.details.slice(0, SHORT.details),
	result: task.result.slice(0, SHORT.result),
});

export const wholeCalls = ({ grid, caller, workspace, looks, asked }: Calls) => {
	/** What the calling operator may open of `things`: the names of others aren't told. */
	const knownOf = async (things: readonly ThingId[], root: Root): Promise<Known> => {
		const pi = await root.get(Things, {});
		const callerKey = callerKeyOf(caller);
		const answers = await Promise.all(
			[...new Set(things)].map(
				async (thing) => [thing, await pi.answerOf({ workspace, thing, callerKey }, root)] as const,
			),
		);
		return Object.fromEntries(answers.flatMap(([thing, answer]) => (answer ? [[thing, answer]] : [])));
	};
	return {
		seeTasks: ({ id }, ctx) =>
			looks(ctx, async ({ root }, _actor, board) => {
				const store = await root.get(KurowireStore, {});
				const open = await openTasks(root);
				if (id === undefined) {
					const { items } = await store.tasks.of.page({ grid }, TASKS_SHOWN, root);
					return items.map(({ task }) => seenTask(board, open, shortTask(task)));
				}
				return [seenTask(board, open, await taskOn(grid, id, root))];
			}),
		overview: (_args, ctx) =>
			looks(ctx, async ({ root }, _actor, board) => {
				const { globals } = await root.get(KurowireStore, {});
				const all = (await globals.all.page({}, GLOBALS_MAX, root)).items.map(({ thing }) => thing);
				const known = await knownOf([...board.pins.map(({ thing }) => thing), ...all], root);
				const desk = sure(deskOf(board, sessionOfAgent(caller), all, known));
				return overviewOf(board, desk, await dismissedBy(sessionOfAgent(caller), grid, root));
			}),
		showThing: ({ thing, sector, scope, w, h, ...at }, ctx) =>
			asked(ctx, async (site, actor) => {
				const where = sector ?? actor.operator?.sector ?? CORE;
				const wanted = { thing, sector: where, scope: scope ?? "grid", at: placeOf(at), w, h } as const;
				return { id: (await showThing(site, actor, wanted)).id };
			}),
		bringBack: ({ names }, ctx) =>
			asked(ctx, async (site, actor) => {
				const all = await dismissedBy(sessionOfAgent(caller), grid, site.root);
				const wanted = new Set(names.map((name) => dismissedAs(all, name).card));
				const agents = await bringBack(site, actor, [...wanted]);
				const { board: now } = await boardOf(grid, site.root);
				return { agents: agents.map(({ name, sector }) => ({ name, sector: sectorOf(now, sector)?.name ?? "" })) };
			}),
		changeNote: ({ id, ...change }, ctx) =>
			asked(ctx, async (site, actor) => {
				await changeNote(site, actor, id, change);
				return null;
			}),
	} satisfies Partial<Members>;
};

/** The one of `all` that was called `name`, the latest of several; refused, with who there is. */
function dismissedAs(all: readonly Dismissed[], name: string): Dismissed {
	const found = all.find(({ card }) => folded(card.agent.name) === folded(name));
	if (found === undefined) {
		const there = all.map(({ card }) => card.agent.name).join(", ") || "nobody";
		throw invalid("args", `kurowire: you dismissed nobody named ${name} who can come back. There are: ${there}`);
	}
	return found;
}

const GONE = "an agent no longer here";
const nameOf = (board: Board, id: string) => agentOf(board, id)?.name ?? GONE;
const timeOf = (at: EpochMs | null) => (at === null ? "" : new Date(at).toISOString());

function seenTask(board: Board, open: readonly Task[], task: Task): Static<typeof SeenTask> {
	const { id, title, details, state, at, endedAt } = task;
	return {
		id,
		title,
		from: nameOf(board, task.from),
		to: nameOf(board, task.to),
		state: state === "open" && waitsOn(open, task.to).length > 0 ? "waiting" : state,
		since: timeOf(at),
		ended: timeOf(endedAt),
		details,
		answer: task.result,
	};
}

/**
 * What is on `board` besides its agents and sectors, which are told apart; `notes`: those the operator may open;
 * `dismissed`: whom it can bring back.
 */
function overviewOf(
	board: Board,
	{ notes, groups }: Pick<Desk, "notes" | "groups">,
	dismissed: readonly Dismissed[],
): Static<typeof Overview> {
	const sectorName = (id: string) => sectorOf(board, id)?.name ?? "";
	const endOf = (id: string) => {
		const agent = agentOf(board, id);
		if (agent !== undefined) {
			return { name: agent.name, kind: "agent" } as const;
		}
		const cell = cellOf(board, id);
		if (cell !== undefined) {
			return { name: cell.name, kind: "cell" } as const;
		}
		const group = groups.find((each) => each.id === id);
		if (group !== undefined) {
			return { name: group.name, kind: "group" } as const;
		}
		const note = notes.find((each) => each.id === id);
		return note === undefined ? undefined : ({ name: note.name, kind: "note" } as const);
	};
	return {
		uplinks: board.links.flatMap((link) => {
			const [a, b] = [endOf(link.a), endOf(link.b)];
			return a === undefined || b === undefined ? [] : [{ a, b }];
		}),
		cells: board.cells.map(({ id, name, hue, goal, spawner, sector }) => ({
			name,
			hue,
			goal,
			lead: agentOf(board, spawner ?? "")?.name ?? "",
			sector: sectorName(sector),
			agents: membersOf(board, id).map((agent) => agent.name),
		})),
		groups: groups.map(({ id, ...group }) => ({
			...group,
			notes: sure(board.groups.find((each) => each.id === id)).notes.flatMap(
				(note) => notes.find((each) => each.id === note)?.name ?? [],
			),
		})),
		notes: notes.map(({ id, name, thing, kind, scope, group, tint }) => ({
			name,
			group,
			...(tint === undefined ? {} : { tint }),
			document: thing,
			kind,
			scope,
			sector: sectorName(board.pins.find((pin) => pin.id === id)?.sector ?? ""),
		})),
		daemons: board.daemons.map(({ id, name, to, prompt, rule, on, skipBusy, next, last, outcome, look }) => ({
			id,
			name,
			agent: nameOf(board, to),
			prompt,
			rule,
			on,
			skipBusy,
			next: timeOf(next),
			last: timeOf(last),
			outcome: cameOf({ last, outcome }),
			...(look && { look: { command: look.command, allowed: look.allowed, moved: look.moved, error: look.error } }),
		})),
		dismissed: dismissed.map(({ at, card: { agent } }) => ({
			name: agent.name,
			role: agent.role,
			sector: sectorName(agent.sector),
			at: timeOf(at),
		})),
	};
}
