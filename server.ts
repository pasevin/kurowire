// Relay on the server: its store, its engine, the canvas kind and the library. Each method of the canvas first settles
// who asks: a person with Edit, or an agent on the canvas, which may do what a person does only while it is a lead.

import {
	arr,
	type Caller,
	type Ctx,
	callerKeyOf,
	defineFacet,
	type EpochMs,
	epochNow,
	epochPlus,
	forbidden,
	invalid,
	type JsonValue,
	obj,
	type PiRoamPrincipal,
	type SessionId,
	type Watchable,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { OneThing, ServerRuntime, Things, thingServer } from "@earendil-works/pi-roam/v1/server";
import { MachineConnections } from "@earendil-works/pi-roam/v1/server/environments";
import { ROOT_MAIN } from "@earendil-works/pi-roam/v1/sessions";
import {
	agentOf,
	type Board,
	CARD,
	checkName,
	deskOf,
	nextTime,
	reached,
	waitsOn,
	withLink,
	withoutLink,
} from "./board.ts";
import {
	type Agent,
	Blueprint,
	CanvasKind,
	type Handoff,
	LibraryKind,
	MAIN,
	Role,
	type Schedule,
	type Sponsor,
	type Traffic,
} from "./contract.ts";
import { ended, give, newId, say, show } from "./deliver.ts";
import { fire, serveEngine } from "./engine.ts";
import { BLUEPRINTS, ROLES, roleNamed } from "./library.ts";
import * as ops from "./ops.ts";
import { relayPlugin } from "./plugin.ts";
import { boardOf, edit, HANDOFFS_SHOWN, RelayStore, serveStore, TRAFFIC_SHOWN } from "./store.ts";
import { runNow, saidIn } from "./transcript.ts";

const Saved = relayPlugin.thingValue(LibraryKind, "saved", {
	version: 1,
	schema: obj({ roles: arr(Role), blueprints: arr(Blueprint) }),
	empty: { roles: [], blueprints: [] },
});

type Root = Ctx<PiRoamPrincipal>;

export default defineFacet((host) => {
	serveStore(host);
	serveEngine(host);
	thingServer(host, LibraryKind, {
		values: [Saved],
		implement: ({ thing, self }) => {
			const saved = Saved.at(self, thing);
			const mine = (id: string) => {
				if (id.startsWith("relay:"))
					throw invalid("args", "relay: Relay's own stay as they are; save one under a new name");
			};
			const put = <T extends { id: string }>(list: readonly T[], one: T): T[] =>
				list.some((each) => each.id === one.id)
					? list.map((each) => (each.id === one.id ? one : each))
					: [...list, one];
			return {
				roles: () => self.derive([saved.value], ([{ roles }]) => [...ROLES, ...roles]),
				blueprints: () => self.derive([saved.value], ([{ blueprints }]) => [...BLUEPRINTS, ...blueprints]),
				putRole: (role, ctx) => {
					mine(role.id);
					return saved.update((now) => ({ ...now, roles: put(now.roles, role) }), ctx);
				},
				removeRole: ({ id }, ctx) =>
					saved.update((now) => ({ ...now, roles: now.roles.filter((each) => each.id !== id) }), ctx),
				putBlueprint: (blueprint, ctx) => {
					mine(blueprint.id);
					return saved.update((now) => ({ ...now, blueprints: put(now.blueprints, blueprint) }), ctx);
				},
				removeBlueprint: ({ id }, ctx) =>
					saved.update((now) => ({ ...now, blueprints: now.blueprints.filter((each) => each.id !== id) }), ctx),
			};
		},
	});
	thingServer(host, CanvasKind, {
		making: async ({ thing, workspace }, ctx) => {
			await (await ctx.get(RelayStore, {})).start({ canvas: thing, place: workspace, at: epochNow() }, ctx);
		},
		deleted: async (thing, ctx) => {
			await (await ctx.get(RelayStore, {})).drop({ canvas: thing }, ctx);
		},
		implement: ({ thing: canvas, workspace, caller, self }) => {
			const store = self.get(RelayStore, {});
			const row = self.liveQuery(store.boards.one, { canvas }, { first: 1 });
			const runtime = self.registry(ServerRuntime);
			const connections = self.registry(MachineConnections);
			const library = self.get(OneThing, { kind: LibraryKind.name });
			const of = <T extends JsonValue>(pick: (board: Board) => T, none: T): Watchable<T> =>
				self.derive([row], ([{ rows }]) => (rows[0] === undefined ? none : pick(rows[0].board)));

			/** Runs `fn` as the server, over the board now, once `caller` may: any person here, or a lead. */
			const asked = <T>(ctx: Root, fn: (desk: ops.Desk, actor: ops.Actor, board: Board) => Promise<T>): Promise<T> =>
				runtime.value.host.root(async (root) => {
					const { board, place } = await boardOf(canvas, root);
					const desk: ops.Desk = { canvas, place, keep: connections.value, root };
					return fn(desk, actorOf(board, caller, workspace), board);
				}, ctx);
			/** As `asked`, for a change of the board alone. */
			const changed = (ctx: Root, change: (board: Board, by: "person" | "lead") => Board) =>
				asked(ctx, async ({ root }, actor) => {
					await edit(canvas, (board) => change(board, ops.actorKind(actor)), root);
					return null;
				});
			const asServer = <T>(ctx: Root, fn: (root: Root) => Promise<T>) => runtime.value.host.root(fn, ctx);
			const planNamed = async (id: string, root: Root): Promise<Blueprint> => {
				const own = BLUEPRINTS.find((each) => each.id === id);
				if (own !== undefined) return own;
				const thing = library.thing.value;
				const at =
					thing === ""
						? undefined
						: await root.get(LibraryKind.contract, { workspace: await placeOfPi(root), thing: thing as never });
				const saved = at?.blueprints?.value.find((each: Blueprint) => each.id === id);
				if (saved === undefined) throw invalid("args", "relay: that blueprint is gone");
				return saved;
			};
			const spotOf = ({ x, y }: { x?: number; y?: number }) =>
				x === undefined || y === undefined ? undefined : { x, y };

			return {
				agents: () => of((board) => board.agents, []),
				pins: () => of((board) => board.pins, []),
				teams: () => of((board) => board.teams, []),
				tracks: () => of((board) => board.tracks, []),
				links: () => of((board) => board.links, []),
				schedules: () => of((board) => board.schedules, []),
				settings: () => of((board) => board.settings, { paused: false, leadsLand: false, hourly: 0 }),
				handoffs: () => {
					const rows = self.liveQuery(store.handoffs.of, { canvas }, { first: HANDOFFS_SHOWN });
					// The page shows what each came to; the whole answer is in the transcripts.
					const short = (handoff: Handoff): Handoff => ({
						...handoff,
						task: handoff.task.slice(0, 600),
						result: handoff.result.slice(0, 1_200),
					});
					return self.derive([rows], ([{ rows: found }]) => found.map(({ handoff }) => short(handoff)));
				},
				traffic: () => {
					const rows = self.liveQuery(store.traffic.of, { canvas }, { first: TRAFFIC_SHOWN });
					return self.derive([rows], ([{ rows: found }]): Traffic[] => [...found].reverse());
				},
				desk: () => of((board) => (caller.kind === "agent" ? deskOf(board, caller.session) : null), null),

				addAgent: (args, ctx) =>
					asked(ctx, async (desk, actor, board) => {
						const known = args.role === undefined ? undefined : await roleOf(args.role, desk.root);
						const agent = await ops.addAgent(desk, actor, {
							name: args.name,
							role: known?.name ?? args.role ?? "",
							brief: args.brief ?? known?.brief ?? "",
							lead: args.lead ?? known?.lead ?? false,
							track: args.track ?? actor.lead?.track ?? MAIN,
							team: args.team ?? null,
							model: args.model,
							at: spotOf(args),
							size: CARD,
							// A lead's recruit is linked to it: how else would it hear of its work.
							linkTo: [...(actor.lead === null ? [] : [actor.lead.id]), ...(args.linkTo ?? [])],
						});
						void board;
						return { id: agent.id };
					}),
				updateAgent: ({ id, ...change }, ctx) =>
					asked(ctx, async ({ root }, actor) => {
						await edit(
							canvas,
							(board) => {
								const agent = agentOf(board, id);
								if (agent === undefined)
									throw invalid("args", "relay: that agent is not on the canvas any more");
								if (change.name !== undefined) checkName(board, change.name, id);
								if (
									change.team != null &&
									board.teams.find((team) => team.id === change.team)?.track !== agent.track
								)
									throw invalid("args", "relay: that team is on another track");
								const lead = change.lead ?? agent.lead;
								const next: Agent = {
									...agent,
									...change,
									lead,
									sponsor: lead ? (agent.sponsor ?? actor.sponsor) : null,
								};
								return ops.withoutEmptyTeams({
									...board,
									agents: board.agents.map((each) => (each.id === id ? next : each)),
								});
							},
							root,
						);
						if (change.name !== undefined) await renamed(id, change.name, root);
						return null;
					}),
				moveAgents: ({ ids, track }, ctx) =>
					asked(ctx, async (desk, actor) => {
						await ops.moveAgents(desk, actor, ids, track);
						return null;
					}),
				remove: ({ ids, archive }, ctx) =>
					asked(ctx, async (desk, actor) => {
						if (actor.lead !== null && ids.includes(actor.lead.id))
							throw forbidden("relay: you can't take yourself off the canvas");
						await ops.remove(desk, ids, archive);
						return null;
					}),
				link: ({ a, b }, ctx) => changed(ctx, (board, by) => withLink(board, a, b, by)),
				unlink: ({ a, b }, ctx) => changed(ctx, (board, by) => withoutLink(board, a, b, by)),
				makeTeam: ({ name, hue, members }, ctx) =>
					asked(ctx, async ({ root }) => {
						const id = `team-${newId()}`;
						await edit(
							canvas,
							(board) => {
								const first = agentOf(board, members[0]!);
								if (first === undefined)
									throw invalid("args", "relay: those agents are not on the canvas any more");
								const agents = board.agents.map((agent) =>
									members.includes(agent.id) && agent.track === first.track ? { ...agent, team: id } : agent,
								);
								const team = { id, name, hue: hue ?? "violet", track: first.track };
								return ops.withoutEmptyTeams({ ...board, agents, teams: [...board.teams, team] });
							},
							root,
						);
						return { id };
					}),
				updateTeam: ({ id, ...change }, ctx) =>
					changed(ctx, (board) => ({
						...board,
						teams: board.teams.map((team) => (team.id === id ? { ...team, ...change } : team)),
					})),
				dissolveTeam: ({ id }, ctx) =>
					changed(ctx, (board) =>
						ops.withoutEmptyTeams({
							...board,
							agents: board.agents.map((agent) => (agent.team === id ? { ...agent, team: null } : agent)),
						}),
					),
				addNote: (args, ctx) =>
					asked(ctx, async (desk, actor) => {
						const { id, thing } = await ops.addNote(desk, actor, {
							name: args.name,
							text: args.text ?? "",
							track: args.track ?? actor.lead?.track ?? MAIN,
							at: spotOf(args),
						});
						return { id, thing };
					}),
				openTrack: (args, ctx) =>
					asked(ctx, (desk, actor) =>
						ops.openTrack(desk, actor, {
							name: args.name,
							kind: args.kind ?? "worktree",
							branch: args.branch,
							base: args.base,
							carry: args.carry ?? false,
							seed: args.seed ?? false,
						}),
					),
				updateTrack: ({ id, ...change }, ctx) =>
					changed(ctx, (board) => ({
						...board,
						tracks: board.tracks.map((track) => (track.id === id ? { ...track, ...change } : track)),
					})),
				closeTrack: ({ id, discard }, ctx) =>
					asked(ctx, async (desk, actor) => {
						if (actor.lead?.track === id)
							throw forbidden("relay: you work on that track yourself; close it from another");
						return { recovery: await ops.closeTrack(desk, actor, id, discard ?? false) };
					}),
				landTrack: ({ id, message, squash, close }, ctx) =>
					asked(ctx, (desk, actor, board) => {
						if (actor.lead !== null && !board.settings.leadsLand)
							throw forbidden(
								"relay: landing is the person's here. Report the track as ready for review; they land it",
							);
						if (actor.lead?.track === id && close === true)
							throw forbidden("relay: you work on that track yourself; land it without closing it");
						return ops.landTrack(desk, actor, { id, message, squash: squash ?? false, close: close ?? false });
					}),
				commitTrack: ({ id, message }, ctx) =>
					asked(ctx, async (desk, actor) => ({ commit: await ops.commitTrack(desk, actor, id, message) })),
				inspect: ({ tracks }, ctx) =>
					asServer(ctx, async (root) => {
						const { board, place } = await boardOf(canvas, root);
						const agent = caller.kind === "agent" ? agentOf(board, caller.session) : undefined;
						if (caller.kind === "agent" && agent === undefined) throw notHere();
						// A look: any agent of the canvas, any reader.
						const actor: ops.Actor = { caller, sponsor: sponsorOf(caller), lead: null, from: workspace };
						return ops.inspect({ canvas, place, keep: connections.value, root }, actor, tracks);
					}),
				applyBlueprint: ({ blueprint, track, ...at }, ctx) =>
					asked(ctx, async (desk, actor) => {
						const plan = await planNamed(blueprint, desk.root);
						const agents = await ops.applyBlueprint(
							desk,
							actor,
							plan,
							track ?? actor.lead?.track ?? MAIN,
							spotOf(at),
						);
						if (actor.lead !== null) {
							const lead = actor.lead.id;
							await edit(
								canvas,
								(board) => agents.reduce((next, { id }) => withLink(next, lead, id, "lead"), board),
								desk.root,
							);
						}
						return { agents };
					}),
				putSchedule: (args, ctx) =>
					asked(ctx, async ({ root }) => {
						const id = args.id ?? `schedule-${newId()}`;
						await edit(
							canvas,
							(board) => {
								if (agentOf(board, args.to) === undefined)
									throw invalid("args", "relay: that agent is not on the canvas");
								const before = board.schedules.find((each) => each.id === id);
								const on = args.on ?? before?.on ?? true;
								const next = nextTime(args.rule, epochNow()) as EpochMs | null;
								if (on && next === null) throw invalid("args", "relay: that time is past already");
								const schedule: Schedule = {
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
									schedules:
										before === undefined
											? [...board.schedules, schedule]
											: board.schedules.map((each) => (each.id === id ? schedule : each)),
								};
							},
							root,
						);
						return { id };
					}),
				removeSchedule: ({ id }, ctx) =>
					changed(ctx, (board) => ({ ...board, schedules: board.schedules.filter((each) => each.id !== id) })),
				runSchedule: ({ id }, ctx) =>
					asked(ctx, async ({ root }, _actor, board) => {
						const schedule = board.schedules.find((each) => each.id === id);
						if (schedule === undefined) throw invalid("args", "relay: that schedule is gone");
						await fire(canvas, schedule, { late: false, asked: true }, root);
						return null;
					}),
				cancelHandoff: ({ id }, ctx) =>
					asServer(ctx, async (root) => {
						const { board } = await boardOf(canvas, root);
						const found = await store.handoff({ id }, root);
						if (found === null || found.canvas !== canvas || found.handoff.state !== "open")
							throw invalid("args", "relay: that handoff is over already");
						// Whoever gave it may take it back too.
						if (caller.kind !== "agent" || found.handoff.from !== caller.session)
							actorOf(board, caller, workspace);
						const handoff = ended(found.handoff, "cancelled", "It was taken back before it was answered.");
						await store.putHandoffs({ canvas, handoffs: [handoff], delivered: false }, root);
						return null;
					}),

				adopt: ({ session, name, track, ...at }, ctx) =>
					asked(ctx, async (desk, actor) => {
						await ops.adopt(desk, actor, { session, name, track: track ?? MAIN, at: spotOf(at) });
						return null;
					}),
				pin: (args, ctx) =>
					asked(ctx, async ({ root }) => {
						const id = `pin-${newId()}`;
						await edit(
							canvas,
							(board) =>
								board.pins.some((pin) => pin.thing === args.thing && pin.track === args.track)
									? board
									: { ...board, pins: [...board.pins, { ...args, id }] },
							root,
						);
						return { id };
					}),
				place: ({ boxes }, ctx) =>
					changed(ctx, (board) => {
						const to = new Map(boxes.map(({ id, ...box }) => [id, box]));
						const placed = <T extends { id: string }>(one: T): T => {
							const box = to.get(one.id);
							return box === undefined ? one : { ...one, ...box };
						};
						return { ...board, agents: board.agents.map(placed), pins: board.pins.map(placed) };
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
				saveBlueprint: ({ name, description, ids }, ctx) =>
					asked(ctx, async (desk) => {
						const plan = await ops.blueprintOf(desk, ids, name, description);
						if (plan.agents.length + plan.notes.length === 0)
							throw invalid("args", "relay: there is nothing there to save");
						// As the person, through the library itself: who may save there is its own.
						const thing = library.thing.value;
						const at = await ctx.get(LibraryKind.contract, {
							workspace: await asServer(ctx, placeOfPi),
							thing: thing as never,
						});
						if (at.putBlueprint === undefined) throw forbidden("relay: you may not save in the library");
						await at.putBlueprint(plan, ctx);
						return { id: plan.id };
					}),

				begin: ({ blueprint, task, call }, ctx) =>
					asServer(ctx, async (root) => {
						const session = sessionOfAgent(caller);
						const { board, place } = await boardOf(canvas, root);
						// It may do here what it may do in the project itself: make sessions there.
						const things = await root.get(Things, {});
						const own = await things.answerOf(
							{ workspace: place, thing: place, callerKey: callerKeyOf(caller) },
							root,
						);
						if (own?.ticks.includes("make") !== true)
							throw forbidden(
								"relay: starting a canvas needs Editor in its project (a person may, on the canvas itself)",
							);
						if (board.agents.length > 0)
							throw invalid("args", "relay: that canvas has agents already; its lead takes it from there");
						const desk: ops.Desk = { canvas, place, keep: connections.value, root };
						const actor: ops.Actor = { caller, sponsor: sponsorOf(caller), lead: null, from: place };
						const agents = await ops.applyBlueprint(
							desk,
							actor,
							await planNamed(blueprint, root),
							MAIN,
							undefined,
						);
						const { board: after } = await boardOf(canvas, root);
						const lead = after.agents.find((agent) => agent.lead) ?? after.agents[0];
						if (task === undefined || lead === undefined) return { agents, told: "" };
						const name =
							(await things.nameOf({ thing: session as never }, root).catch(() => null)) ?? "Another session";
						await say(
							lead.id,
							task,
							{ kind: "agent", session, name },
							`relay:begin:${session}:${call}`,
							"followUp",
							root,
						);
						return { agents, told: lead.name };
					}),
				message: ({ to, text, call }, ctx) =>
					asServer(ctx, async (root) => {
						const { board } = await boardOf(canvas, root);
						const { me, target } = reached(board, sessionOfAgent(caller), to);
						await withinBound(board, 1, root);
						const id = `${me.id}:${call}`;
						await say(
							target.id,
							text,
							{ kind: "agent", session: me.id, name: me.name },
							`relay:message:${id}`,
							"steer",
							root,
						);
						await linkedNow(board, me, target.id, root);
						await show(canvas, { id, kind: "message", from: me.id, to: target.id, text }, root);
						return null;
					}),
				handOff: ({ tasks, gather, call }, ctx) =>
					asServer(ctx, async (root) => {
						const { board } = await boardOf(canvas, root);
						const from = sessionOfAgent(caller);
						const targets = tasks.map(({ to }) => reached(board, from, to));
						await withinBound(board, tasks.length, root);
						const { me } = targets[0]!;
						const batch = gather && tasks.length > 1 ? `batch-${newId()}` : null;
						const at = epochNow();
						const handoffs = tasks.map(
							({ to, title, task }, index): Handoff => ({
								id: newId(),
								from: me.id,
								to,
								title,
								task,
								state: "open",
								result: "",
								batch,
								// In the order they were asked for, which their answers come back in.
								at: epochPlus(at, index),
								endedAt: null,
							}),
						);
						for (const { target } of targets) await linkedNow(board, me, target.id, root);
						void call;
						await give(canvas, me, handoffs, root);
						return { handoffs: handoffs.map(({ id }) => id) };
					}),
				report: ({ text, state, progress }, ctx) =>
					asServer(ctx, async (root) => {
						await edit(
							canvas,
							(board) => {
								const me = agentOf(board, sessionOfAgent(caller));
								if (me === undefined) throw notHere();
								const report = { text, state, progress: progress ?? null, by: me.name, at: epochNow() };
								return {
									...board,
									tracks: board.tracks.map((track) => (track.id === me.track ? { ...track, report } : track)),
								};
							},
							root,
						);
						return null;
					}),
				check: ({ id }, ctx) =>
					asServer(ctx, async (root) => {
						const { board } = await boardOf(canvas, root);
						const { target } = reached(
							{ ...board, settings: { ...board.settings, paused: false } },
							sessionOfAgent(caller),
							id,
						);
						const run = await runNow(target.id, root);
						const said = await saidIn(target.id, ROOT_MAIN, () => true, root);
						const answer = said.findLast((one) => one.kind === "answer")?.text ?? "";
						const live = (await store.handoffs.live.page({}, 1_000, root)).items.map(({ handoff }) => handoff);
						const waitingOn = waitsOn(
							live.filter((handoff) => handoff.state === "open"),
							target.id,
						).map((handoff) => agentOf(board, handoff.to)?.name ?? "?");
						return { state: run.state, answer: answer.slice(0, 8_000), waitingOn };
					}),
				blueprints: (_args, ctx) =>
					asServer(ctx, async (root) => {
						const thing = library.thing.value;
						const at =
							thing === ""
								? undefined
								: await root.get(LibraryKind.contract, {
										workspace: await placeOfPi(root),
										thing: thing as never,
									});
						const all: readonly Blueprint[] = at?.blueprints?.value ?? BLUEPRINTS;
						return all.map(({ id, name, description }) => ({ id, name, description }));
					}),
			};

			async function roleOf(name: string, root: Root): Promise<Role | undefined> {
				const thing = library.thing.value;
				if (thing === "") return roleNamed(name);
				const at = await root.get(LibraryKind.contract, {
					workspace: await placeOfPi(root),
					thing: thing as never,
				});
				const roles: readonly Role[] = at.roles?.value ?? ROLES;
				// What a person saved wins over Relay's own of the same name.
				return roles.findLast((each) => each.name.toLowerCase() === name.trim().toLowerCase());
			}
			/** Refuses `more` messages once the canvas's own hourly bound is reached. */
			async function withinBound(board: Board, more: number, root: Root): Promise<void> {
				const { hourly } = board.settings;
				if (hourly === 0) return;
				const { items } = await store.traffic.of.page({ canvas }, Math.min(hourly + 1, 1_000), root);
				const since = epochNow() - 3_600_000;
				const sent = items.filter(
					({ at, kind }) => at > since && (kind === "message" || kind === "handoff"),
				).length;
				if (sent + more > hourly)
					throw forbidden(
						`relay: this canvas's limit of ${hourly} messages an hour is reached. Stop here and tell the person.`,
					);
			}
			/** Draws the link a lead makes by reaching someone it had none with. */
			async function linkedNow(board: Board, me: Agent, to: SessionId, root: Root): Promise<void> {
				if (!me.lead || deskOf(board, me.id)?.peers.find((peer) => peer.id === to)?.linked !== false) return;
				await edit(canvas, (now) => withLink(now, me.id, to, "lead"), root);
			}
		},
	});
});

/** Who `caller` is on `board`: a person, or a lead for the person it was made one by; refused for any other agent. */
function actorOf(board: Board, caller: Caller, from: WorkspaceId): ops.Actor {
	if (caller.kind === "person") return { caller, sponsor: sponsorOf(caller), lead: null, from };
	const lead = agentOf(board, sessionOfAgent(caller));
	if (lead === undefined) throw notHere();
	if (!lead.lead || lead.sponsor === null)
		throw forbidden("relay: only a lead does this; a person makes an agent one on the canvas");
	if (board.settings.paused)
		throw forbidden("relay: a person paused this canvas. Stop here; you are told when it goes on.");
	return { caller, sponsor: lead.sponsor, lead, from };
}

/** Whom `caller` makes things for: itself. */
function sponsorOf(caller: Caller): Sponsor {
	if (caller.kind === "person") return { kind: "person", person: caller.person };
	return { kind: "agent", session: sessionOfAgent(caller) };
}

function sessionOfAgent(caller: Caller): SessionId {
	if (caller.kind !== "agent") throw forbidden("relay: only an agent on the canvas does this");
	return caller.session;
}

const notHere = () => forbidden("relay: you are not on this canvas any more");

async function placeOfPi(root: Root): Promise<WorkspaceId> {
	return (await root.get(Things, {})).pi({}, root);
}

/** Gives session `session` the name its card has. */
async function renamed(session: SessionId, name: string, root: Root): Promise<void> {
	const rename = withTicks(await root.get(Workspace, { workspace: session }), "rename");
	await rename?.setName({ name }, root);
}
