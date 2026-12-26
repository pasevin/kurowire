// Agents on a grid: spawned, changed, moved, stopped, taken off and put back; and where every card stands.

import { forbidden, invalid, type SessionId, Workspace, withTicks } from "@earendil-works/pi-roam/v1";
import { toldAnew, withChanged, withLink, withoutLink } from "../board/changes.ts";
import { checkName, folded } from "../board/names.ts";
import { CARD, CREW_CARD } from "../board/spots.ts";
import { agentOf, type Board, cellOf } from "../board.ts";
import { inTurn } from "../lists.ts";
import { changeModel, modelForNew } from "../models.ts";
import { addAgent, adopt, moveAgents, putBack, remove, stop } from "../ops/agents.ts";
import type { Actor } from "../ops/site.ts";
import type { Root } from "../root.ts";
import { CORE, type Role } from "../shapes.ts";
import { edit } from "../store.ts";
import { checkMakes } from "./callers.ts";
import { type Calls, type Members, spotOf } from "./calls.ts";
export const agentCalls = ({ grid, caller, library, asked, changed, onGrid }: Calls) =>
	({
		addAgent: (args, ctx) =>
			asked(ctx, async (site, actor, board) => {
				const { place, root } = site;
				const { role, wish } = args;
				const { id } = await addAgent(site, actor, {
					...whoOf(args, role === undefined ? undefined : await library.role(role, root)),
					...whereOf(args, actor, board),
					model: args.model ?? (wish === undefined ? undefined : await modelForNew(wish, place, root)),
				});
				return { id };
			}),
		updateAgent: ({ id, wish, x, y, ...change }, ctx) =>
			asked(ctx, async ({ root }, actor, board) => {
				// First: a model that isn't there refuses the whole change.
				if (wish !== undefined && agentOf(board, id) !== undefined) {
					await changeModel(wish, id, root);
				}
				const whole = { ...change, ...spotOf({ x, y }) };
				await edit(grid, (now) => withChanged(now, id, whole, actor.sponsor), root);
				if (change.name !== undefined) {
					await nameSession(id, change.name, root);
				}
				return null;
			}),
		moveAgents: ({ ids, sector }, ctx) =>
			asked(ctx, async (site, actor) => {
				await moveAgents(site, actor, ids, sector);
				return null;
			}),
		remove: ({ ids, archive }, ctx) =>
			asked(ctx, async (site, actor) => {
				if (actor.operator !== null && ids.includes(actor.operator.id)) {
					throw forbidden("kurowire: you can't take yourself off the grid");
				}
				await remove(site, ids, archive);
				return null;
			}),
		putBack: (args, ctx) =>
			asked(ctx, async (site, actor) => {
				await putBack(site, actor, args);
				return null;
			}),
		adopt: ({ session, name, sector, ...at }, ctx) =>
			asked(ctx, async (site, actor) => {
				await adopt(site, actor, { session, name, sector: sector ?? CORE, at: spotOf(at) });
				return null;
			}),
		stop: ({ ids }, ctx) =>
			asked(ctx, async ({ root }, _actor, board) => {
				const there = ids.filter((id) => agentOf(board, id) !== undefined);
				const stopped = await Promise.all(there.map((id) => stop(id, root).catch(() => false)));
				return { stopped: stopped.filter(Boolean).length };
			}),
		place: ({ boxes }, ctx) => changed(ctx, (board) => placed(board, boxes)),
		link: ({ a, b }, ctx) => changed(ctx, (board, by) => withLink(board, a, b, by)),
		unlink: ({ a, b }, ctx) => changed(ctx, (board, by) => withoutLink(board, a, b, by)),
		setSettings: (change, ctx) => changed(ctx, (board) => ({ ...board, settings: { ...board.settings, ...change } })),
		rename: ({ names }, ctx) =>
			onGrid(ctx, async ({ place, root }, board) => {
				await checkMakes(place, caller, root);
				const wanted = names.map(({ agent, ...to }) => ({ ...agentCalled(board, agent), ...to }));
				await inTurn(wanted, async ({ id, from, name, role }) => {
					await edit(grid, (now) => withName(now, { id, from, name, role }), root);
					await nameSession(id, name, root);
				});
				return null;
			}),
	}) satisfies Partial<Members>;

type NewArgs = Parameters<Members["addAgent"]>[0];

/** Who a new agent is: as it is said, else as its role says. */
const whoOf = ({ name, role, brief, operator, cell }: NewArgs, known: Role | undefined) => ({
	name,
	role: known?.name ?? role ?? "",
	brief: brief ?? known?.brief ?? "",
	// In a cell nobody operates, whatever its role would bring.
	operator: operator ?? (cell === undefined && known?.operator === true),
});

/** Where a new agent goes, and with whom it is linked. */
function whereOf(args: NewArgs, { operator }: Actor, board: Board) {
	const cell = args.cell ?? null;
	return {
		cell,
		sector: args.sector ?? cellOf(board, cell)?.sector ?? operator?.sector ?? CORE,
		at: spotOf(args),
		size: operator === null ? CARD : CREW_CARD,
		// An operator's spawn is linked to it: how else would it hear of its work.
		linkTo: [...(operator === null ? [] : [operator.id]), ...(args.linkTo ?? [])],
	};
}

/** `board` with its cards where `boxes` say; a cell is as large as what is in it. */
function placed(board: Board, boxes: Parameters<Members["place"]>[0]["boxes"]): Board {
	const to = new Map(boxes.map(({ id, ...box }) => [id, box]));
	const put = <T extends { readonly id: string }>(one: T): T => {
		const box = to.get(one.id);
		return box === undefined ? one : { ...one, ...box };
	};
	return {
		...board,
		agents: board.agents.map(put),
		pins: board.pins.map(put),
		cells: board.cells.map((cell) => ({ ...cell, ...spotOf(to.get(cell.id) ?? {}) })),
	};
}

/** The agent of `board` called `name`; refused, with who there is. */
function agentCalled(board: Board, name: string): { readonly id: SessionId; readonly from: string } {
	const found = board.agents.find((agent) => folded(agent.name) === folded(name));
	if (found === undefined) {
		const all = board.agents.map((agent) => agent.name).join(", ") || "none";
		throw invalid("args", `kurowire: nobody is named ${name}. There are: ${all}`);
	}
	return { id: found.id, from: found.name };
}

/** `board` with agent `id`, called `from` until now, called `name`, and told of by that in every brief. */
function withName(
	board: Board,
	{ id, from, name, role }: { id: string; from: string; name: string; role: string | undefined },
): Board {
	checkName(board, name, id);
	return {
		...board,
		agents: board.agents.map((each) => {
			const told = toldAnew(each, from, name);
			return each.id === id ? { ...told, name, role: role ?? each.role } : told;
		}),
	};
}

/** Gives session `session` the name its card has. */
async function nameSession(session: SessionId, name: string, root: Root): Promise<void> {
	const rename = withTicks(await root.get(Workspace, { workspace: session }), "rename");
	await rename?.setName({ name }, root);
}
