// Protocols of a grid: a crew put on it at once, and one saved.

import { invalid, until, Workspace } from "@earendil-works/pi-roam/v1";
import { withLink } from "../board/changes.ts";
import { say } from "../deliver.ts";
import { applyProtocol, protocolOf } from "../ops/protocols.ts";
import { CORE } from "../shapes.ts";
import { boardOf, edit } from "../store.ts";
import { sure } from "../sure.ts";
import { asThemselves, checkMakes, sessionOfAgent } from "./callers.ts";
import { type Calls, type Members, spotOf } from "./calls.ts";

export const protocolCalls = ({ grid, caller, library, asked, onGrid }: Calls) =>
	({
		applyProtocol: ({ protocol, sector, ...at }, ctx) =>
			asked(ctx, async (site, actor) => {
				const { root } = site;
				const { operator } = actor;
				const plan = await library.protocol(protocol, root);
				const put = await applyProtocol(site, actor, plan, {
					sector: sector ?? operator?.sector ?? CORE,
					at: spotOf(at),
				});
				if (operator !== null) {
					await edit(
						grid,
						(board) => put.agents.reduce((next, { id }) => withLink(next, operator.id, id, "operator"), board),
						root,
					);
				}
				return put;
			}),
		saveProtocol: ({ name, description, ids, replaces }, ctx) =>
			asked(ctx, async (site, { operator, sponsor }, board) => {
				if (operator === null && ids === undefined) {
					throw invalid("args", "kurowire: say what to save");
				}
				const here = [...board.agents, ...board.pins].filter((each) => each.sector === operator?.sector);
				const crew = await protocolOf(site, ids ?? here.map((each) => each.id), name, description);
				const plan = replaces === undefined ? crew : { ...crew, id: replaces };
				if (plan.agents.length + plan.notes.length === 0) {
					throw invalid("args", "kurowire: there is nothing there to save");
				}
				if (operator === null) {
					await library.keep(plan, ctx, site.root);
				} else {
					await library.keepFor(sponsor, plan, site.root);
				}
				return { id: plan.id };
			}),
		protocols: (_args, ctx) =>
			onGrid(ctx, async ({ root }) =>
				(await library.protocols(root)).map(({ id, name, description }) => ({ id, name, description })),
			),
		begin: ({ protocol, plan, task, call }, ctx) =>
			onGrid(ctx, async (site, board) => {
				const { place, root } = site;
				const session = sessionOfAgent(caller);
				await checkMakes(place, caller, root);
				if (board.agents.length > 0) {
					throw invalid("args", "kurowire: that grid has agents already; begin is for an empty one");
				}
				if ((protocol === undefined) === (plan === undefined)) {
					throw invalid("args", "kurowire: give a protocol or a crew, one of them");
				}
				const wanted = plan ?? (await library.protocol(sure(protocol), root));
				const { agents } = await applyProtocol(site, asThemselves(caller, place), wanted, {
					sector: CORE,
					at: undefined,
				});
				const { board: now } = await boardOf(grid, root);
				const first = now.agents.find((agent) => agent.operator) ?? now.agents[0];
				if (task === undefined || first === undefined) {
					return { agents, told: "" };
				}
				const { name } = await until((await root.get(Workspace, { workspace: session })).info, () => true, root);
				await say(
					{
						to: first.id,
						text: task,
						author: { kind: "agent", session, name },
						requestId: `kurowire:begin:${session}:${call}`,
						whenBusy: "followUp",
					},
					root,
				);
				return { agents, told: first.name };
			}),
	}) satisfies Partial<Members>;
