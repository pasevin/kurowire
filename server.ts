// Kurowire on the server: its store, its engine, the grid kind and the library. Each method of the grid first settles
// who asks: a person with Edit, or an agent on the grid, which may do what a person does only while it is an operator.

import {
	allow,
	arr,
	type Caller,
	type Ctx,
	callerKeyOf,
	constant,
	defineFacet,
	deny,
	type EpochMs,
	epochNow,
	epochPlus,
	forbidden,
	invalid,
	type JsonValue,
	obj,
	type PiRoamPrincipal,
	type SessionId,
	type ThingId,
	until,
	type Watchable,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Gives, OneThing, ServerRuntime, Things, thingServer } from "@earendil-works/pi-roam/v1/server";
import { MachineConnections } from "@earendil-works/pi-roam/v1/server/environments";
import { ROOT_MAIN } from "@earendil-works/pi-roam/v1/sessions";
import { runAsServer } from "./as-server.ts";
import {
	agentOf,
	type Board,
	CARD,
	CREW_CARD,
	cellOf,
	checkInCell,
	checkName,
	deskOf,
	freeSpot,
	globalsOf,
	ledBy,
	membersOf,
	nextTime,
	pinsOf,
	reached,
	recalled,
	voiceOf,
	waitsOn,
	withCell,
	withLink,
	withoutCells,
	withoutLink,
} from "./board.ts";
import { asOne } from "./briefing.ts";
import {
	type Agent,
	CORE,
	type Daemon,
	GridKind,
	LibraryKind,
	NoteLock,
	OPEN_SETTINGS,
	type Pin,
	Protocol,
	Role,
	type Sponsor,
	type Task,
	type Traffic,
} from "./contract.ts";
import { ended, give, newId, say, show } from "./deliver.ts";
import { fire, serveEngine } from "./engine.ts";
import { serveFormer } from "./former.ts";
import { PROTOCOLS, ROLES, roleNamed } from "./library.ts";
import { changeModel, modelForNew, modelOf } from "./models.ts";
// biome-ignore lint/performance/noNamespaceImport: "ops.spawn" says whose spawn it is, and nothing here is bundled.
import * as ops from "./ops.ts";
import { kurowirePlugin } from "./plugin.ts";
import { boardOf, edit, GLOBALS_MAX, KurowireStore, serveStore, TASKS_SHOWN, TRAFFIC_SHOWN } from "./store.ts";
import { sure } from "./sure.ts";
import { runNow, saidIn } from "./transcript.ts";

/**
 * Version 2: a protocol's agents may say what they run on. Version 3: its cells, where they are and what they are for.
 * Version 4: its notes, who sees them.
 */
const Saved = kurowirePlugin.thingValue(LibraryKind, "saved", {
	version: 4,
	schema: obj({ roles: arr(Role), protocols: arr(Protocol) }),
	empty: { roles: [], protocols: [] },
	migrate: (old) => old as { roles: Role[]; protocols: Protocol[] },
});

type Root = Ctx<PiRoamPrincipal>;

export default defineFacet((host) => {
	serveStore(host);
	serveEngine(host);
	serveFormer(host);
	host.serve(
		NoteLock,
		(_params, _principal, { session }, self) => {
			const runtime = self.registry(ServerRuntime);
			return {
				why: ({ thing }, ctx) =>
					runAsServer(runtime.value.host, (root) => ops.whyLocked(thing as ThingId, session, root), ctx),
			};
		},
		{
			admit: (_params, principal) =>
				constant(
					principal.kind === "worker"
						? allow({ session: principal.session })
						: deny("kurowire: for a session's agents only"),
				),
		},
	);
	thingServer(host, LibraryKind, {
		values: [Saved],
		implement: ({ thing, self }) => {
			const saved = Saved.at(self, thing);
			const mine = (id: string) => {
				if (id.startsWith("kurowire:")) {
					throw invalid("args", "kurowire: the built-in ones stay as they are; save one under a new name");
				}
			};
			const put = <T extends { id: string }>(list: readonly T[], one: T): T[] =>
				list.some((each) => each.id === one.id)
					? list.map((each) => (each.id === one.id ? one : each))
					: [...list, one];
			return {
				roles: () => self.derive([saved.value], ([{ roles }]) => [...ROLES, ...roles]),
				protocols: () => self.derive([saved.value], ([{ protocols }]) => [...PROTOCOLS, ...protocols]),
				putRole: (role, ctx) => {
					mine(role.id);
					return saved.update((now) => ({ ...now, roles: put(now.roles, role) }), ctx);
				},
				removeRole: ({ id }, ctx) =>
					saved.update((now) => ({ ...now, roles: now.roles.filter((each) => each.id !== id) }), ctx),
				putProtocol: (protocol, ctx) => {
					mine(protocol.id);
					return saved.update((now) => ({ ...now, protocols: put(now.protocols, protocol) }), ctx);
				},
				removeProtocol: ({ id }, ctx) =>
					saved.update((now) => ({ ...now, protocols: now.protocols.filter((each) => each.id !== id) }), ctx),
			};
		},
	});
	thingServer(host, GridKind, {
		making: async ({ thing, workspace }, ctx) => {
			await (await ctx.get(KurowireStore, {})).start({ grid: thing, place: workspace, at: epochNow() }, ctx);
		},
		deleted: async (thing, ctx) => {
			await (await ctx.get(KurowireStore, {})).drop({ grid: thing }, ctx);
		},
		implement: ({ thing: grid, workspace, caller, self }) => {
			const store = self.get(KurowireStore, {});
			const row = self.liveQuery(store.boards.one, { grid }, { first: 1 });
			const globals = self.liveQuery(store.globals.all, {}, { first: GLOBALS_MAX });
			/** What Pi lets the caller open here, with what each is called: a note's name is its document's. */
			const known = self.get(Gives, { workspace, callerKey: callerKeyOf(caller) }).answers;
			const things = (rows: readonly { readonly thing: ThingId }[]) => rows.map(({ thing }) => thing);
			const runtime = self.registry(ServerRuntime);
			const connections = self.registry(MachineConnections);
			const library = self.get(OneThing, { kind: LibraryKind.name });
			const of = <T extends JsonValue>(pick: (board: Board) => T, none: T): Watchable<T> =>
				self.derive([row], ([{ rows }]) => (rows[0] === undefined ? none : pick(rows[0].board)));

			const asServer = <T>(ctx: Root, fn: (root: Root) => Promise<T>) => runAsServer(runtime.value.host, fn, ctx);
			/** Runs `fn` as the server, over the board now, once `caller` may: any person here, or an operator. */
			const asked = <T>(ctx: Root, fn: (desk: ops.Desk, actor: ops.Actor, board: Board) => Promise<T>): Promise<T> =>
				asServer(ctx, async (root) => {
					const { board, place } = await boardOf(grid, root);
					const desk: ops.Desk = { grid, place, keep: connections.value, root };
					return fn(desk, actorOf(board, caller, workspace), board);
				});
			/** As `asked`, for a change of the board alone. */
			const changed = (ctx: Root, change: (board: Board, by: "person" | "operator") => Board) =>
				asked(ctx, async ({ root }, actor) => {
					await edit(grid, (board) => change(board, ops.actorKind(actor)), root);
					return null;
				});
			const planNamed = async (id: string, root: Root): Promise<Protocol> => {
				const own = PROTOCOLS.find((each) => each.id === id);
				if (own !== undefined) {
					return own;
				}
				const thing = library.thing.value;
				const at =
					thing === ""
						? undefined
						: await root.get(LibraryKind.contract, { workspace: await placeOfPi(root), thing: thing as never });
				const saved = at?.protocols?.value.find((each: Protocol) => each.id === id);
				if (saved === undefined) {
					throw invalid("args", "kurowire: that protocol is gone");
				}
				return saved;
			};
			const spotOf = ({ x, y }: { x?: number | undefined; y?: number | undefined }) =>
				x === undefined || y === undefined ? undefined : { x, y };

			return {
				agents: () => of((board) => board.agents, []),
				pins: () =>
					self.derive([row, globals, known], ([{ rows }, { rows: all }, answers]) =>
						rows[0] === undefined ? [] : pinsOf(rows[0].board.pins, things(all), answers),
					),
				globals: () => self.derive([globals, known], ([{ rows }, answers]) => globalsOf(things(rows), answers)),
				cells: () => of((board) => board.cells, []),
				sectors: () => of((board) => board.sectors, []),
				links: () => of((board) => board.links, []),
				daemons: () => of((board) => board.daemons, []),
				settings: () => of((board) => board.settings, OPEN_SETTINGS),
				tasks: () => {
					const rows = self.liveQuery(store.tasks.of, { grid }, { first: TASKS_SHOWN });
					// The page shows what each came to; the whole answer is in the transcripts.
					const short = (task: Task): Task => ({
						...task,
						details: task.details.slice(0, 600),
						result: task.result.slice(0, 1200),
					});
					return self.derive([rows], ([{ rows: found }]) => found.map(({ task }) => short(task)));
				},
				traffic: () => {
					const rows = self.liveQuery(store.traffic.of, { grid }, { first: TRAFFIC_SHOWN });
					return self.derive([rows], ([{ rows: found }]): Traffic[] => [...found].reverse());
				},
				desk: () =>
					self.derive([row, globals, known], ([{ rows }, { rows: all }, answers]) =>
						rows[0] === undefined || caller.kind !== "agent"
							? null
							: deskOf(rows[0].board, caller.session, things(all), answers),
					),

				addAgent: (args, ctx) =>
					// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
					asked(ctx, async (desk, actor, board) => {
						const known = args.role === undefined ? undefined : await roleOf(args.role, desk.root);
						const cell = args.cell ?? null;
						const agent = await ops.addAgent(desk, actor, {
							name: args.name,
							role: known?.name ?? args.role ?? "",
							brief: args.brief ?? known?.brief ?? "",
							// In a cell nobody operates, whatever its role would bring.
							operator: args.operator ?? (cell === null && known?.operator === true),
							sector:
								args.sector ??
								board.cells.find(({ id }) => id === cell)?.sector ??
								actor.operator?.sector ??
								CORE,
							cell,
							model:
								args.model ??
								(args.wish === undefined ? undefined : await modelForNew(args.wish, desk.place, desk.root)),
							at: spotOf(args),
							size: actor.operator === null ? CARD : CREW_CARD,
							// An operator's spawn is linked to it: how else would it hear of its work.
							linkTo: [...(actor.operator === null ? [] : [actor.operator.id]), ...(args.linkTo ?? [])],
						});
						return { id: agent.id };
					}),
				updateAgent: ({ id, wish, x, y, ...change }, ctx) =>
					asked(ctx, async ({ root }, actor, board) => {
						// First: a model that isn't there refuses the whole change.
						if (wish !== undefined && agentOf(board, id) !== undefined) {
							await changeModel(wish, id, root);
						}
						await edit(
							grid,
							// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
							(board) => {
								const agent = agentOf(board, id);
								if (agent === undefined) {
									throw invalid("args", "kurowire: that agent is not on the grid any more");
								}
								if (change.name !== undefined) {
									checkName(board, change.name, id);
								}
								if (
									change.cell != null &&
									board.cells.find((cell) => cell.id === change.cell)?.sector !== agent.sector
								) {
									throw invalid("args", "kurowire: that cell is in another sector");
								}
								const operator = change.operator ?? agent.operator;
								checkInCell({
									name: agent.name,
									operator,
									cell: change.cell === undefined ? agent.cell : change.cell,
								});
								const next: Agent = {
									...agent,
									...change,
									...(x === undefined || y === undefined ? {} : { x, y }),
									operator,
									sponsor: operator ? (agent.sponsor ?? actor.sponsor) : null,
								};
								// Whoever is told of it by its name, in a brief, is told the new one.
								// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
								const agents = board.agents.map((each) => {
									const said = each.id === id ? next : each;
									if (next.name === agent.name || (each.id === id && change.brief !== undefined)) {
										return said;
									}
									const brief = recalled(said.brief, agent.name, next.name);
									return brief === said.brief || brief.length > 8000 ? said : { ...said, brief };
								});
								return { ...board, agents };
							},
							root,
						);
						if (change.name !== undefined) {
							await renamed(id, change.name, root);
						}
						return null;
					}),
				moveAgents: ({ ids, sector }, ctx) =>
					asked(ctx, async (desk, actor) => {
						await ops.moveAgents(desk, actor, ids, sector);
						return null;
					}),
				remove: ({ ids, archive }, ctx) =>
					asked(ctx, async (desk, actor) => {
						if (actor.operator !== null && ids.includes(actor.operator.id)) {
							throw forbidden("kurowire: you can't take yourself off the grid");
						}
						await ops.remove(desk, ids, archive);
						return null;
					}),
				link: ({ a, b }, ctx) => changed(ctx, (board, by) => withLink(board, a, b, by)),
				unlink: ({ a, b }, ctx) => changed(ctx, (board, by) => withoutLink(board, a, b, by)),
				makeCell: ({ name, hue, members, goal, spawner, notes, sector, ...wanted }, ctx) =>
					asked(ctx, async ({ root }, actor) => {
						const id = `cell-${newId()}`;
						await edit(
							grid,
							// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
							(board) => {
								const first = members.map((each) => agentOf(board, each)).find((each) => each !== undefined);
								if (members.length > 0 && first === undefined) {
									throw invalid("args", "kurowire: those agents are not on the grid any more");
								}
								const on = first?.sector ?? sector ?? actor.operator?.sector ?? CORE;
								if (!board.sectors.some((each) => each.id === on)) {
									throw invalid("args", "kurowire: that sector is closed");
								}
								return withCell(
									board,
									{
										id,
										name,
										hue: hue ?? "violet",
										sector: on,
										goal: goal?.trim() ?? "",
										// Who makes it leads it: they reach each other both ways.
										spawner: spawner ?? actor.operator?.id ?? null,
										members,
										notes: notes ?? [],
										at: spotOf(wanted),
									},
									ops.actorKind(actor),
								);
							},
							root,
						);
						return { id };
					}),
				updateCell: ({ id, spawner, ...change }, ctx) =>
					changed(ctx, (board, by) => {
						const cells = board.cells.map((cell) => (cell.id === id ? { ...cell, ...change } : cell));
						const now = { ...board, cells };
						return spawner === undefined ? now : ledBy(now, id, spawner, by);
					}),
				dissolveCell: ({ id }, ctx) => changed(ctx, (board) => withoutCells(board, [id])),
				addNote: (args, ctx) =>
					asked(ctx, async (desk, actor) => {
						const { id, thing } = await ops.addNote(desk, actor, {
							name: args.name,
							text: args.text ?? "",
							sector: args.sector ?? actor.operator?.sector ?? CORE,
							scope: args.scope ?? "grid",
							at: spotOf(args),
						});
						return { id, thing };
					}),
				setScope: ({ id, scope, leave }, ctx) =>
					asked(ctx, async (desk, actor) => ({
						others: await ops.setScope(desk, actor, { id, scope, leave: leave ?? false }, ctx),
					})),
				openSector: (args, ctx) =>
					asked(ctx, (desk, actor) =>
						ops.openSector(desk, actor, {
							name: args.name,
							kind: args.kind ?? "worktree",
							branch: args.branch,
							base: args.base,
							carry: args.carry ?? false,
							seed: args.seed ?? false,
						}),
					),
				updateSector: ({ id, ...change }, ctx) =>
					changed(ctx, (board) => ({
						...board,
						sectors: board.sectors.map((sector) => (sector.id === id ? { ...sector, ...change } : sector)),
					})),
				closeSector: ({ id, discard }, ctx) =>
					asked(ctx, async (desk, actor) => {
						if (actor.operator?.sector === id) {
							throw forbidden("kurowire: you work in that sector yourself; close it from another");
						}
						return { recovery: await ops.closeSector(desk, actor, id, discard ?? false) };
					}),
				mergeSector: ({ id, message, squash, close }, ctx) =>
					asked(ctx, (desk, actor, board) => {
						if (actor.operator !== null && !board.settings.operatorsMerge) {
							throw forbidden(
								"kurowire: merging is the person's here. Report the sector as ready for review; they merge it",
							);
						}
						if (actor.operator?.sector === id && close === true) {
							throw forbidden("kurowire: you work in that sector yourself; merge it without closing it");
						}
						return ops.mergeSector(desk, actor, { id, message, squash: squash ?? false, close: close ?? false });
					}),
				commitSector: ({ id, message }, ctx) =>
					asked(ctx, async (desk, actor) => ({ commit: await ops.commitSector(desk, actor, id, message) })),
				inspect: ({ sectors }, ctx) =>
					asServer(ctx, async (root) => {
						const { board, place } = await boardOf(grid, root);
						const agent = caller.kind === "agent" ? agentOf(board, caller.session) : undefined;
						if (caller.kind === "agent" && agent === undefined) {
							throw notHere();
						}
						// A look: any agent of the grid, any reader.
						const actor: ops.Actor = { caller, sponsor: sponsorOf(caller), operator: null, from: workspace };
						return ops.inspect({ grid, place, keep: connections.value, root }, actor, sectors);
					}),
				applyProtocol: ({ protocol, sector, ...at }, ctx) =>
					asked(ctx, async (desk, actor) => {
						const plan = await planNamed(protocol, desk.root);
						const agents = await ops.applyProtocol(
							desk,
							actor,
							plan,
							sector ?? actor.operator?.sector ?? CORE,
							spotOf(at),
						);
						if (actor.operator !== null) {
							const operator = actor.operator.id;
							await edit(
								grid,
								(board) => agents.reduce((next, { id }) => withLink(next, operator, id, "operator"), board),
								desk.root,
							);
						}
						return { agents };
					}),
				putDaemon: (args, ctx) =>
					asked(ctx, async ({ root }) => {
						const id = args.id ?? `daemon-${newId()}`;
						await edit(
							grid,
							// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
							(board) => {
								if (agentOf(board, args.to) === undefined) {
									throw invalid("args", "kurowire: that agent is not on the grid");
								}
								const before = board.daemons.find((each) => each.id === id);
								const on = args.on ?? before?.on ?? true;
								const next = nextTime(args.rule, epochNow()) as EpochMs | null;
								if (on && next === null) {
									throw invalid("args", "kurowire: that time is past already");
								}
								const daemon: Daemon = {
									id,
									name: args.name,
									prompt: args.prompt,
									to: args.to,
									rule: args.rule,
									on,
									skipBusy: args.skipBusy ?? before?.skipBusy ?? true,
									next: on ? next : null,
									last: before?.last ?? null,
									outcome: before?.outcome ?? "none",
								};
								return {
									...board,
									daemons:
										before === undefined
											? [...board.daemons, daemon]
											: board.daemons.map((each) => (each.id === id ? daemon : each)),
								};
							},
							root,
						);
						return { id };
					}),
				removeDaemon: ({ id }, ctx) =>
					changed(ctx, (board) => ({ ...board, daemons: board.daemons.filter((each) => each.id !== id) })),
				runDaemon: ({ id }, ctx) =>
					asked(ctx, async ({ root }, _actor, board) => {
						const daemon = board.daemons.find((each) => each.id === id);
						if (daemon === undefined) {
							throw invalid("args", "kurowire: that daemon is gone");
						}
						await fire(grid, daemon, { late: false, asked: true }, root);
						return null;
					}),
				takeBack: ({ id }, ctx) =>
					asServer(ctx, async (root) => {
						const { board } = await boardOf(grid, root);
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

				adopt: ({ session, name, sector, ...at }, ctx) =>
					asked(ctx, async (desk, actor) => {
						await ops.adopt(desk, actor, { session, name, sector: sector ?? CORE, at: spotOf(at) });
						return null;
					}),
				pin: ({ scope, x, y, ...args }, ctx) =>
					asked(ctx, async ({ root }) => {
						const id = `pin-${newId()}`;
						const isIt = (pin: Pin) => pin.thing === args.thing && pin.sector === args.sector;
						const { pins } = await edit(
							grid,
							(board) => {
								if (board.pins.some(isIt)) {
									return board;
								}
								const spot = spotOf({ x, y }) ?? freeSpot(board, args.sector, args);
								return { ...board, pins: [...board.pins, { ...args, ...spot, scope: scope ?? "grid", id }] };
							},
							root,
						);
						return { id: sure(pins.find(isIt)).id };
					}),
				place: ({ boxes }, ctx) =>
					changed(ctx, (board) => {
						const to = new Map(boxes.map(({ id, ...box }) => [id, box]));
						const placed = <T extends { id: string }>(one: T): T => {
							const box = to.get(one.id);
							return box === undefined ? one : { ...one, ...box };
						};
						const cells = board.cells.map((cell) => {
							const box = to.get(cell.id);
							return box === undefined ? cell : { ...cell, x: box.x, y: box.y };
						});
						return { ...board, agents: board.agents.map(placed), pins: board.pins.map(placed), cells };
					}),
				putBack: (args, ctx) =>
					asked(ctx, async (desk, actor) => {
						await ops.putBack(desk, actor, args);
						return null;
					}),
				stop: ({ ids }, ctx) =>
					asked(ctx, async ({ root }, _actor, board) => {
						const there = ids.filter((id) => agentOf(board, id) !== undefined);
						const stopped = await Promise.all(there.map((id) => ops.stop(id, root).catch(() => false)));
						return { stopped: stopped.filter(Boolean).length };
					}),
				setSettings: (change, ctx) =>
					changed(ctx, (board) => ({ ...board, settings: { ...board.settings, ...change } })),
				saveProtocol: ({ name, description, ids }, ctx) =>
					// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
					asked(ctx, async (desk, actor, board) => {
						const by = actor.operator;
						if (by === null && ids === undefined) {
							throw invalid("args", "kurowire: say what to save");
						}
						const here = [...board.agents, ...board.pins].filter((each) => each.sector === by?.sector);
						const plan = await ops.protocolOf(desk, ids ?? here.map((each) => each.id), name, description);
						if (plan.agents.length + plan.notes.length === 0) {
							throw invalid("args", "kurowire: there is nothing there to save");
						}
						// As the person, through the library itself: who may save there is its own.
						const thing = library.thing.value;
						const pi = await asServer(ctx, placeOfPi);
						if (by !== null) {
							// The library is every grid's: whom the operator works for may add to it, or it may not either.
							await mayKeep(actor.sponsor, pi, desk.root);
							const saved = await desk.root.get(LibraryKind.contract, { workspace: pi, thing: thing as never });
							if (
								saved.protocols?.value.some((each) => each.name.toLowerCase() === name.toLowerCase()) === true
							) {
								throw invalid("args", `kurowire: there is a protocol named ${name} already; pick another name`);
							}
							if (saved.putProtocol === undefined) {
								throw forbidden("kurowire: only who may edit the library can save a protocol");
							}
							await saved.putProtocol(plan, desk.root);
							return { id: plan.id };
						}
						const at = await ctx.get(LibraryKind.contract, { workspace: pi, thing: thing as never });
						if (at.putProtocol === undefined) {
							throw forbidden("kurowire: you may not save in the library");
						}
						await at.putProtocol(plan, ctx);
						return { id: plan.id };
					}),

				rename: ({ names }, ctx) =>
					asServer(ctx, async (root) => {
						const { board, place } = await boardOf(grid, root);
						await checkMakes(place, caller, root);
						const wanted = names.map(({ agent, ...to }) => {
							const found = board.agents.find((each) => each.name.toLowerCase() === agent.trim().toLowerCase());
							if (found === undefined) {
								throw invalid(
									"args",
									`kurowire: nobody is named ${agent}. There are: ${board.agents.map((each) => each.name).join(", ") || "none"}`,
								);
							}
							return { id: found.id, from: found.name, ...to };
						});
						for (const { id, from, name, role } of wanted) {
							await edit(
								grid,
								(now) => {
									checkName(now, name, id);
									return {
										...now,
										agents: now.agents.map((each) => {
											const brief = recalled(each.brief, from, name);
											const said = brief.length > 8000 ? each : { ...each, brief };
											return each.id === id ? { ...said, name, role: role ?? each.role } : said;
										}),
									};
								},
								root,
							);
							await renamed(id, name, root);
						}
						return null;
					}),
				begin: ({ protocol, plan, task, call }, ctx) =>
					asServer(ctx, async (root) => {
						const session = sessionOfAgent(caller);
						const { board, place } = await boardOf(grid, root);
						await checkMakes(place, caller, root);
						if (board.agents.length > 0) {
							throw invalid("args", "kurowire: that grid has agents already; begin is for an empty one");
						}
						const desk: ops.Desk = { grid, place, keep: connections.value, root };
						const actor: ops.Actor = { caller, sponsor: sponsorOf(caller), operator: null, from: place };
						if ((protocol === undefined) === (plan === undefined)) {
							throw invalid("args", "kurowire: give a protocol or a crew, one of them");
						}
						const wanted = plan ?? (await planNamed(sure(protocol), root));
						const agents = await ops.applyProtocol(desk, actor, wanted, CORE, undefined);
						const { board: after } = await boardOf(grid, root);
						const operator = after.agents.find((agent) => agent.operator) ?? after.agents[0];
						if (task === undefined || operator === undefined) {
							return { agents, told: "" };
						}
						const asker = await root.get(Workspace, { workspace: session });
						const { name } = await until(asker.info, () => true, root);
						await say(
							operator.id,
							task,
							{ kind: "agent", session, name },
							`kurowire:begin:${session}:${call}`,
							"followUp",
							root,
						);
						return { agents, told: operator.name };
					}),
				message: ({ to, text, call }, ctx) =>
					// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
					asServer(ctx, async (root) => {
						const { board } = await boardOf(grid, root);
						const from = sessionOfAgent(caller);
						// To a cell: to all who are in it, but who says it.
						const cell = cellOf(board, to);
						const to_ = cell === undefined ? [to] : membersOf(board, cell.id).map((agent) => agent.id as string);
						const targets = to_
							.filter((id) => cell === undefined || id !== from)
							.map((id) => reached(board, from, id));
						if (targets.length === 0) {
							throw invalid("args", "kurowire: nobody else is in that cell");
						}
						await withinBound(board, targets.length, root);
						for (const { me, target } of targets) {
							const id = `${me.id}:${call}${cell === undefined ? "" : `:${target.id}`}`;
							await say(
								target.id,
								cell === undefined ? text : `[To all of ${cell.name}] ${text}`,
								{ kind: "agent", session: me.id, name: me.name },
								`kurowire:message:${id}`,
								"steer",
								root,
							);
							await linkedNow(board, me, target.id, root);
							await show(grid, { id, kind: "message", from: me.id, to: target.id, text }, root);
						}
						return null;
					}),
				assign: ({ tasks, gather, call }, ctx) =>
					asServer(ctx, async (root) => {
						const { board } = await boardOf(grid, root);
						const from = sessionOfAgent(caller);
						const open = new Set(
							(await store.tasks.live.page({}, 1000, root)).items.flatMap(({ task }) =>
								task.state === "open" ? [task.to as string] : [],
							),
						);
						// A cell takes a task as one: who has nothing to do answers for all of it.
						const takers = tasks.map(({ to, title, details }) => {
							const cell = cellOf(board, to);
							if (cell === undefined) {
								return { to, title, details };
							}
							const voice = voiceOf(board, cell.id, (agent) => agent.id !== from && !open.has(agent.id));
							open.add(voice.id);
							const mates = membersOf(board, cell.id).filter((agent) => agent !== voice);
							return {
								to: voice.id as string,
								title,
								details: `${asOne(
									cell.name,
									mates.map(({ name }) => name),
								)}\n\n${details}`,
							};
						});
						const targets = takers.map(({ to }) => reached(board, from, to));
						await withinBound(board, tasks.length, root);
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
						for (const { target } of targets) {
							await linkedNow(board, me, target.id, root);
						}
						void call;
						await give(grid, me, given, root);
						return { tasks: given.map(({ id }) => id) };
					}),
				report: ({ text, state, progress }, ctx) =>
					asServer(ctx, async (root) => {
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
									sectors: board.sectors.map((sector) =>
										sector.id === me.sector ? { ...sector, report } : sector,
									),
								};
							},
							root,
						);
						return null;
					}),
				check: ({ id }, ctx) =>
					asServer(ctx, async (root) => {
						const { board } = await boardOf(grid, root);
						const { target } = reached(
							{ ...board, settings: { ...board.settings, frozen: false } },
							sessionOfAgent(caller),
							id,
						);
						const run = await runNow(target.id, root);
						const said = await saidIn(target.id, ROOT_MAIN, () => true, root);
						const answer = said.findLast((one) => one.kind === "answer")?.text ?? "";
						const live = (await store.tasks.live.page({}, 1000, root)).items.map(({ task }) => task);
						const waitingOn = waitsOn(
							live.filter((task) => task.state === "open"),
							target.id,
						).map((task) => agentOf(board, task.to)?.name ?? "?");
						const model = await modelOf(target.id, root);
						return {
							state: run.state,
							answer: answer.slice(0, 8000),
							waitingOn,
							model: model?.model ?? "",
							effort: model?.thinking ?? "",
						};
					}),
				protocols: (_args, ctx) =>
					asServer(ctx, async (root) => {
						const thing = library.thing.value;
						const at =
							thing === ""
								? undefined
								: await root.get(LibraryKind.contract, {
										workspace: await placeOfPi(root),
										thing: thing as never,
									});
						const all: readonly Protocol[] = at?.protocols?.value ?? PROTOCOLS;
						return all.map(({ id, name, description }) => ({ id, name, description }));
					}),
			};

			async function roleOf(name: string, root: Root): Promise<Role | undefined> {
				const thing = library.thing.value;
				if (thing === "") {
					return roleNamed(name);
				}
				const at = await root.get(LibraryKind.contract, {
					workspace: await placeOfPi(root),
					thing: thing as never,
				});
				const roles: readonly Role[] = at.roles?.value ?? ROLES;
				// What a person saved wins over Kurowire's own of the same name.
				return roles.findLast((each) => each.name.toLowerCase() === name.trim().toLowerCase());
			}
			/** Refuses `more` messages once the grid's own hourly bound is reached. */
			async function withinBound(board: Board, more: number, root: Root): Promise<void> {
				const { hourly } = board.settings;
				if (hourly === 0) {
					return;
				}
				const { items } = await store.traffic.of.page({ grid }, Math.min(hourly + 1, 1000), root);
				const since = epochNow() - 3_600_000;
				const sent = items.filter(({ at, kind }) => at > since && (kind === "message" || kind === "task")).length;
				if (sent + more > hourly) {
					throw forbidden(
						`kurowire: this grid's limit of ${hourly} messages an hour is reached. Stop here and tell the person.`,
					);
				}
			}
			/** Draws the link an operator makes by reaching someone it had none with. */
			async function linkedNow(board: Board, me: Agent, to: SessionId, root: Root): Promise<void> {
				if (!me.operator || deskOf(board, me.id)?.peers.find((peer) => peer.id === to)?.linked !== false) {
					return;
				}
				await edit(grid, (now) => withLink(now, me.id, to, "operator"), root);
			}
		},
	});
});

/** Who `caller` is on `board`: a person, or an operator for the person it was made one by; refused for any other agent. */
function actorOf(board: Board, caller: Caller, from: WorkspaceId): ops.Actor {
	if (caller.kind === "person") {
		return { caller, sponsor: sponsorOf(caller), operator: null, from };
	}
	const operator = agentOf(board, sessionOfAgent(caller));
	if (operator === undefined) {
		throw notHere();
	}
	if (!operator.operator || operator.sponsor === null) {
		throw forbidden("kurowire: only an operator does this; a person makes an agent one on the grid");
	}
	if (board.settings.frozen) {
		throw forbidden(
			"kurowire: a person froze this grid. Stop here: nothing goes out until they unfreeze it, and they will tell you what is next.",
		);
	}
	return { caller, sponsor: operator.sponsor, operator, from };
}

/** Whom `caller` makes things for: itself. */
function sponsorOf(caller: Caller): Sponsor {
	if (caller.kind === "person") {
		return { kind: "person", person: caller.person };
	}
	return { kind: "agent", session: sessionOfAgent(caller) };
}

function sessionOfAgent(caller: Caller): SessionId {
	if (caller.kind !== "agent") {
		throw forbidden("kurowire: only an agent on the grid does this");
	}
	return caller.session;
}

const notHere = () => forbidden("kurowire: you are not on this grid any more");

async function placeOfPi(root: Root): Promise<WorkspaceId> {
	return (await root.get(Things, {})).pi({}, root);
}

/** Refuses an agent on no grid that may not do so in the project itself: make sessions there. */
async function checkMakes(place: WorkspaceId, caller: Caller, root: Root): Promise<void> {
	const things = await root.get(Things, {});
	const own = await things.answerOf({ workspace: place, thing: place, callerKey: callerKeyOf(caller) }, root);
	if (own?.ticks.includes("make") !== true) {
		throw forbidden("kurowire: that needs Editor in the grid's project (a person may, on the grid itself)");
	}
}

/** Refuses an operator that works for one who may not make things for the whole Pi. */
async function mayKeep(sponsor: Sponsor, pi: WorkspaceId, root: Root): Promise<void> {
	const things = await root.get(Things, {});
	const answer = await things.answerOf({ workspace: pi, thing: pi, callerKey: callerKeyOf(sponsor) }, root);
	if (answer?.ticks.includes("make") !== true) {
		throw forbidden(
			"kurowire: saving for every grid is the person's: they do it with Save as protocol, in the dock's menu",
		);
	}
}

/** Gives session `session` the name its card has. */
async function renamed(session: SessionId, name: string, root: Root): Promise<void> {
	const rename = withTicks(await root.get(Workspace, { workspace: session }), "rename");
	await rename?.setName({ name }, root);
}
