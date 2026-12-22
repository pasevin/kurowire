// Relay on a session's worker. An agent on a canvas is told its place there (`briefing.ts`) and gets the tools to hand
// off, message and report; a lead also those to recruit and open tracks, and in scripts everything else a person does on
// the canvas. Agents name each other by name: the tools find the ids on the agent's own desk. Any other agent can only
// make an empty canvas.

import {
	agentKind,
	agentTool,
	arr,
	bool,
	type Ctx,
	defineFacet,
	described,
	invalid,
	num,
	obj,
	opt,
	type PiRoamPrincipal,
	type SessionId,
	str,
	WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import {
	againWhen,
	answered,
	defineTool,
	getThingWith,
	type HarnessTool,
	type HeldThing,
	MAKER_NOTE,
	makeAsAgents,
	type SessionObjects,
	thingHarness,
	thingTools,
	WORKSPACE_FROM,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { briefing, TOOLS } from "./briefing.ts";
import { Brief, CanvasKind, type Desk, GitState, Hue, Name, ReportState, ScheduleRule, Words } from "./contract.ts";

type Held = HeldThing<typeof CanvasKind>;
type Root = Ctx<PiRoamPrincipal>;
type Use = NonNullable<ReturnType<typeof canvasAt>>;

const SPACE = agentKind(CanvasKind.name);
/** The canvas as its agents use it. */
const canvasAt = (held: Held) => withTicks(held.ref, "use");
const deskAt = (held: Held): Desk | null => canvasAt(held)?.desk.value ?? null;

export default defineFacet((_host, self) => {
	thingTools(self, CanvasKind, {
		description: "Relay canvases: several agents side by side, joined by links, on parallel git tracks.",
		tools: ({ here }) => [makeTool(here), beginTool()],
	});
	thingHarness(self, CanvasKind, (things) => {
		const uses = things.map(canvasAt).filter((use) => use !== undefined);
		const again = againWhen(
			uses.map((use) => use.desk),
			(desk) => (desk === null ? "off" : desk.me.lead ? (desk.leadsLand ? "lands" : "lead") : "on"),
		);
		// The nearest canvas this session is on.
		const held = things.findLast((each) => deskAt(each) !== null);
		if (held === undefined) return { again };
		const desk = deskAt(held)!;
		return {
			again,
			tools: [...sharedTools(held), ...(desk.me.lead ? leadTools(held, desk.leadsLand) : [])],
			prompt: [
				{
					key: "relay",
					render: () => {
						const now = deskAt(held);
						return now === null ? undefined : briefing(now, SPACE);
					},
				},
			],
		};
	});
});

/** A tool's work on the canvas, with the agent's desk as it is now; or the refusal. */
function onCanvas<T>(
	held: Held,
	context: Parameters<typeof chord>[1],
	run: (use: Use, desk: Desk, ctx: Root) => Promise<T>,
): Promise<T> {
	return chord(async (ctx) => {
		const use = canvasAt(held);
		const desk = use?.desk.value ?? null;
		if (use === undefined || desk === null) throw invalid("args", "relay: you are not on the canvas any more");
		return run(use, desk, ctx);
	}, context);
}

const folded = (name: string) => name.trim().toLowerCase();
const names = (list: readonly { readonly name: string }[]) =>
	list.length === 0 ? "none" : list.map(({ name }) => name).join(", ");

/** The agent named `name` the calling one reaches. */
function peerNamed(desk: Desk, name: string): SessionId {
	const peer = desk.peers.find((each) => folded(each.name) === folded(name));
	if (peer !== undefined) return peer.id;
	if (folded(name) === folded(desk.me.name)) throw invalid("args", "relay: that is you");
	throw invalid("args", `relay: you reach no agent named ${name}. You reach: ${names(desk.peers)}`);
}

function trackNamed(desk: Desk, name: string): string {
	const track = desk.tracks.find(
		(each) => folded(each.name) === folded(name) || each.branch === name || each.id === name,
	);
	if (track === undefined)
		throw invalid("args", `relay: there is no track named ${name}. There are: ${names(desk.tracks)}`);
	return track.id;
}

/** An end of a link by its name: an agent, the calling one, or a note. */
function endNamed(desk: Desk, name: string): SessionId {
	return folded(name) === folded(desk.me.name) ? desk.me.id : peerNamed(desk, name);
}

const AgentName = described(Name, "The agent's name, as you were told it.");
const TrackName = described(str({ min: 1, max: 200 }), "The track's name.");

function makeTool(here: SessionObjects["here"]) {
	return defineTool({
		name: "make",
		description:
			`Makes an empty canvas in a place that holds sessions, such as a project (${WORKSPACE_FROM}; never a session). ` +
			`Then start it from a blueprint with begin. Answers \`{ canvas }\`. ${MAKER_NOTE}`,
		parameters: obj({ workspace: WorkspaceId, name: str({ min: 1, max: 200 }) }),
		structuredOutputSchema: obj({ canvas: str() }),
		execute: async ({ workspace, name }, _api, context) =>
			answered({
				canvas: await chord((ctx) => makeAsAgents(here, workspace, CanvasKind, { name, input: {} }, ctx), context),
			}),
	});
}

function beginTool() {
	return defineTool({
		name: "begin",
		description:
			"Starts an empty canvas (`canvas` from make's answer) from a blueprint, for a project you may make sessions in: its agents, " +
			`links and notes. \`relay:build-review\` a lead, a builder and a reviewer; \`relay:parallel\` a lead who gives each feature ` +
			"its own git track; `relay:research` three researchers, an editor and a writer; `relay:bug` a debugger and a tester; or one a " +
			"person saved. `task` is told to its lead, who takes it from there and reports on the canvas.",
		parameters: obj({ canvas: str({ min: 1, max: 100 }), blueprint: str({ min: 1, max: 80 }), task: opt(Words) }),
		structuredOutputSchema: obj({ agents: arr(obj({ session: str(), name: str() })), told: str() }),
		execute: async ({ canvas, blueprint, task }, api, context) =>
			answered(
				await chord(async (ctx) => {
					const use = await getThingWith(CanvasKind, canvas as never, "use", ctx);
					const begun = await use.begin(
						{ blueprint, call: String(api.taskId), ...(task === undefined ? {} : { task }) },
						ctx,
					);
					return {
						agents: begun.agents.map(({ id, name }) => ({ session: id as string, name })),
						told: begun.told,
					};
				}, context),
			),
	});
}

/** Every agent's tools. */
function sharedTools(held: Held): HarnessTool[] {
	return [
		defineTool({
			name: TOOLS.handOff,
			direct: true,
			scope: "main",
			description:
				"Hands work to one or more agents you reach. Answers at once; each agent's final answer comes back to you by itself " +
				"as a later input, so end your turn after it. They know nothing of your conversation: put in all they need. With " +
				"several tasks, `gather: true` brings the answers back together once all are there, else each comes as it is done.",
			parameters: obj({
				tasks: arr(
					obj({
						to: AgentName,
						title: described(str({ min: 1, max: 200 }), "The task in a few words, shown to the person."),
						task: described(Words, "What to do, what is known already, and what the answer should hold."),
					}),
					{ min: 1, max: 50 },
				),
				gather: opt(bool()),
			}),
			structuredOutputSchema: obj({ handoffs: arr(str()) }),
			execute: async ({ tasks, gather }, api, context) =>
				answered(
					await onCanvas(held, context, (use, desk, ctx) =>
						use.handOff(
							{
								tasks: tasks.map(({ to, title, task }) => ({ to: peerNamed(desk, to), title, task })),
								gather: gather ?? false,
								call: String(api.taskId),
							},
							ctx,
						),
					),
				),
		}),
		defineTool({
			name: TOOLS.message,
			direct: true,
			scope: "main",
			description:
				"Tells an agent you reach something it should know now. It reads it at its next step. Nothing comes back: to get an " +
				`answer, use ${TOOLS.handOff}.`,
			parameters: obj({ to: AgentName, message: Words }),
			structuredOutputSchema: obj({ sentTo: str() }),
			execute: async ({ to, message }, api, context) => {
				await onCanvas(held, context, (use, desk, ctx) =>
					use.message({ to: peerNamed(desk, to), text: message, call: String(api.taskId) }, ctx),
				);
				return answered({ sentTo: to });
			},
		}),
		defineTool({
			name: TOOLS.report,
			direct: true,
			scope: "main",
			description:
				"Says where the work on your track stands, in one short line the person reads at a glance. `blocked` when you need " +
				"the person, `review` when it is ready to look at, `done` when nothing is left.",
			parameters: obj({
				text: str({ min: 1, max: 160 }),
				state: ReportState,
				progress: opt(described(num({ min: 0, max: 1 }), "How far it is, 0 to 1, where that means something.")),
			}),
			structuredOutputSchema: obj({}),
			execute: async (args, _api, context) => {
				await onCanvas(held, context, (use, _desk, ctx) => use.report(args, ctx));
				return answered({});
			},
		}),
	];
}

/** A lead's own: two at hand, the rest in scripts. */
function leadTools(held: Held, lands: boolean): HarnessTool[] {
	const scripted = (verb: string) => ({ name: agentTool(CanvasKind.name, verb), scope: "main" as const });
	const done = {};
	return [
		defineTool({
			name: TOOLS.recruit,
			direct: true,
			scope: "main",
			description:
				"Adds an agent to the canvas, linked to you: a session of its own on `track` (yours when left out). With `task` it " +
				"starts at once, and its answer comes back to you as a handoff's does.",
			parameters: obj({
				name: described(Name, "A name no agent on the canvas has."),
				role: described(
					str({ max: 60 }),
					"Lead, Builder, Reviewer, Tester, Researcher, Writer, Designer, Debugger, or one of your own.",
				),
				brief: opt(described(Brief, "Standing instructions, kept for all its work; left out: the role's own.")),
				track: opt(TrackName),
				lead: opt(described(bool(), "Whether it may recruit and open tracks itself.")),
				task: opt(described(Words, "Its first task, with everything it needs to know.")),
				title: opt(described(str({ min: 1, max: 200 }), "The task in a few words.")),
			}),
			structuredOutputSchema: obj({ name: str(), handoff: str() }),
			execute: async ({ name, role, brief, track, lead, task, title }, api, context) =>
				answered(
					await onCanvas(held, context, async (use, desk, ctx) => {
						const { id } = await use.addAgent(
							{
								name,
								role,
								...(brief === undefined ? {} : { brief }),
								...(lead === undefined ? {} : { lead }),
								...(track === undefined ? {} : { track: trackNamed(desk, track) }),
							},
							ctx,
						);
						if (task === undefined) return { name, handoff: "" };
						const { handoffs } = await use.handOff(
							{
								tasks: [{ to: id, title: title ?? `${role}'s first task`, task }],
								gather: false,
								call: String(api.taskId),
							},
							ctx,
						);
						return { name, handoff: handoffs[0]! };
					}),
				),
		}),
		defineTool({
			name: TOOLS.openTrack,
			direct: true,
			scope: "main",
			description:
				"Opens a track: a line of work with its own git branch and worktree, ready to run, so agents there change files " +
				"without touching anyone else's. Answers once it is ready. Then recruit agents on it.",
			parameters: obj({
				name: described(Name, "What the work is, in a few words."),
				branch: opt(described(str({ min: 1, max: 200 }), "The branch's name; left out: made from the track's.")),
				from: opt(
					described(
						str({ min: 1, max: 200 }),
						"The branch or commit it starts from; left out: the project's now.",
					),
				),
				sharesFolder: opt(described(bool(), "No worktree: its agents work in the project's own folder.")),
			}),
			structuredOutputSchema: obj({ name: str(), branch: str(), folder: str(), problem: str() }),
			execute: async ({ name, branch, from, sharesFolder }, _api, context) =>
				answered(
					await onCanvas(held, context, async (use, _desk, ctx) => {
						const track = await use.openTrack(
							{
								name,
								kind: sharesFolder === true ? "shared" : "worktree",
								...(branch === undefined ? {} : { branch }),
								...(from === undefined ? {} : { base: from }),
							},
							ctx,
						);
						return { name: track.name, branch: track.branch, folder: track.workdir, problem: track.problem };
					}),
				),
		}),
		defineTool({
			...scripted("roster"),
			description:
				"Lists every agent you reach, with its role, track, team and whether a link joins you, and every track.",
			parameters: obj({}),
			structuredOutputSchema: obj({
				agents: arr(obj({ name: str(), role: str(), lead: bool(), track: str(), team: str(), linked: bool() })),
				tracks: arr(obj({ name: str(), branch: str(), state: str(), report: str() })),
			}),
			replay: "safe",
			execute: async (_args, _api, context) =>
				answered(
					await onCanvas(held, context, async (_use, { peers, tracks }) => ({
						agents: peers.map(({ name, role, lead, track, team, linked }) => ({
							name,
							role,
							lead,
							track,
							team,
							linked,
						})),
						tracks: tracks.map(({ name, branch, state, report }) => ({ name, branch, state, report })),
					})),
				),
		}),
		defineTool({
			...scripted("check"),
			description:
				"What an agent does now (`working`, `idle`, `failed`, `stopped`, `new`), whom it waits on, and its newest answer. To see how things " +
				"stand when the person asks; a handoff's answer comes by itself.",
			parameters: obj({ agent: AgentName }),
			structuredOutputSchema: obj({ state: str(), answer: str(), waitingOn: arr(str()) }),
			replay: "safe",
			execute: async ({ agent }, _api, context) =>
				answered(await onCanvas(held, context, (use, desk, ctx) => use.check({ id: peerNamed(desk, agent) }, ctx))),
		}),
		defineTool({
			...scripted("link"),
			description:
				"Links two agents, so each may hand off to and message the other. A link a person took off stays off.",
			parameters: obj({ a: AgentName, b: AgentName }),
			structuredOutputSchema: obj({}),
			execute: async ({ a, b }, _api, context) => {
				await onCanvas(held, context, (use, desk, ctx) =>
					use.link({ a: endNamed(desk, a), b: endNamed(desk, b) }, ctx),
				);
				return answered(done);
			},
		}),
		defineTool({
			...scripted("unlink"),
			description: "Takes the link between two agents off.",
			parameters: obj({ a: AgentName, b: AgentName }),
			structuredOutputSchema: obj({}),
			execute: async ({ a, b }, _api, context) => {
				await onCanvas(held, context, (use, desk, ctx) =>
					use.unlink({ a: endNamed(desk, a), b: endNamed(desk, b) }, ctx),
				);
				return answered(done);
			},
		}),
		defineTool({
			...scripted("change_agent"),
			description:
				"Changes an agent's name, role, brief or whether it leads: only what you give. It reads the new brief at its next step.",
			parameters: obj({
				agent: AgentName,
				name: opt(Name),
				role: opt(str({ max: 60 })),
				brief: opt(Brief),
				lead: opt(bool()),
			}),
			structuredOutputSchema: obj({}),
			execute: async ({ agent, ...change }, _api, context) => {
				await onCanvas(held, context, (use, desk, ctx) =>
					use.updateAgent({ id: peerNamed(desk, agent), ...change }, ctx),
				);
				return answered(done);
			},
		}),
		defineTool({
			...scripted("move_agent"),
			description: "Moves an agent to another track: it works in that track's folder from its next step.",
			parameters: obj({ agent: AgentName, track: TrackName }),
			structuredOutputSchema: obj({}),
			execute: async ({ agent, track }, _api, context) => {
				await onCanvas(held, context, (use, desk, ctx) =>
					use.moveAgents({ ids: [peerNamed(desk, agent)], track: trackNamed(desk, track) }, ctx),
				);
				return answered(done);
			},
		}),
		defineTool({
			...scripted("dismiss"),
			description:
				"Takes agents off the canvas and archives their sessions (a person can restore them). Only ones whose work is done.",
			parameters: obj({ agents: arr(AgentName, { min: 1, max: 100 }) }),
			structuredOutputSchema: obj({}),
			execute: async ({ agents }, _api, context) => {
				await onCanvas(held, context, (use, desk, ctx) =>
					use.remove({ ids: agents.map((agent) => peerNamed(desk, agent)), archive: true }, ctx),
				);
				return answered(done);
			},
		}),
		defineTool({
			...scripted("make_team"),
			description:
				"Groups agents of one track into a team: they all reach each other, and a link to the team reaches every one.",
			parameters: obj({ name: Name, members: arr(AgentName, { min: 1, max: 100 }), hue: opt(Hue) }),
			structuredOutputSchema: obj({}),
			execute: async ({ name, members, hue }, _api, context) => {
				await onCanvas(held, context, (use, desk, ctx) =>
					use.makeTeam(
						{ name, members: members.map((each) => endNamed(desk, each)), ...(hue === undefined ? {} : { hue }) },
						ctx,
					),
				);
				return answered(done);
			},
		}),
		defineTool({
			...scripted("add_note"),
			description:
				"Makes a shared note, a Markdown document of the project shown on the canvas and linked to you: a spec, findings, a plan. " +
				"Answers its `document` id, for the document tools.",
			parameters: obj({ name: Name, text: opt(str({ max: 200_000 })), track: opt(TrackName) }),
			structuredOutputSchema: obj({ document: str() }),
			execute: async ({ name, text, track }, _api, context) =>
				answered(
					await onCanvas(held, context, async (use, desk, ctx) => {
						const { thing } = await use.addNote(
							{
								name,
								...(text === undefined ? {} : { text }),
								...(track === undefined ? {} : { track: trackNamed(desk, track) }),
							},
							ctx,
						);
						return { document: thing as string };
					}),
				),
		}),
		defineTool({
			...scripted("inspect"),
			description:
				"How tracks stand in git: commits ahead of and behind the project's branch, uncommitted files, lines changed, and the " +
				"files that would conflict if it landed now. Every track, or the one named.",
			parameters: obj({ track: opt(TrackName) }),
			structuredOutputSchema: arr(GitState),
			replay: "safe",
			execute: async ({ track }, _api, context) =>
				answered(
					await onCanvas(held, context, (use, desk, ctx) =>
						use.inspect(track === undefined ? {} : { tracks: [trackNamed(desk, track)] }, ctx),
					),
				),
		}),
		defineTool({
			...scripted("commit"),
			description: "Commits everything uncommitted on a track, for when its agents left work behind.",
			parameters: obj({ track: TrackName, message: str({ min: 1, max: 5_000 }) }),
			structuredOutputSchema: obj({ commit: str() }),
			execute: async ({ track, message }, _api, context) =>
				answered(
					await onCanvas(held, context, (use, desk, ctx) =>
						use.commitTrack({ id: trackNamed(desk, track), message }, ctx),
					),
				),
		}),
		defineTool({
			...scripted("close_track"),
			description:
				"Closes a track: its worktree and branch go, its agents are archived. Refused while it has work that isn't landed, unless " +
				"`discard: true`; that work is then kept under the git ref answered as `recovery`.",
			parameters: obj({ track: TrackName, discard: opt(bool()) }),
			structuredOutputSchema: obj({ recovery: str() }),
			execute: async ({ track, discard }, _api, context) =>
				answered(
					await onCanvas(held, context, (use, desk, ctx) =>
						use.closeTrack({ id: trackNamed(desk, track), ...(discard === undefined ? {} : { discard }) }, ctx),
					),
				),
		}),
		...(lands
			? [
					defineTool({
						...scripted("land_track"),
						description:
							"Merges a track into the project's branch. Refused, changing nothing, with uncommitted work or a conflict. " +
							"`squash`: as one commit; `close`: closes the track after. Never pushes.",
						parameters: obj({
							track: TrackName,
							message: opt(str({ max: 5_000 })),
							squash: opt(bool()),
							close: opt(bool()),
						}),
						structuredOutputSchema: obj({ commit: str(), into: str(), closed: bool() }),
						execute: async ({ track, ...rest }, _api, context) =>
							answered(
								await onCanvas(held, context, (use, desk, ctx) =>
									use.landTrack({ id: trackNamed(desk, track), ...rest }, ctx),
								),
							),
					}),
				]
			: []),
		defineTool({
			...scripted("blueprints"),
			description: "Lists the saved arrangements of agents `apply_blueprint` puts on the canvas.",
			parameters: obj({}),
			structuredOutputSchema: arr(obj({ id: str(), name: str(), description: str() })),
			replay: "safe",
			execute: async (_args, _api, context) =>
				answered(await onCanvas(held, context, (use, _desk, ctx) => use.blueprints({}, ctx))),
		}),
		defineTool({
			...scripted("apply_blueprint"),
			description:
				"Puts a blueprint's agents, teams, notes and links on a track (yours when left out), each agent linked to you.",
			parameters: obj({ blueprint: described(str(), "An `id` from blueprints."), track: opt(TrackName) }),
			structuredOutputSchema: obj({ agents: arr(str()) }),
			execute: async ({ blueprint, track }, _api, context) =>
				answered(
					await onCanvas(held, context, async (use, desk, ctx) => {
						const { agents } = await use.applyBlueprint(
							{ blueprint, ...(track === undefined ? {} : { track: trackNamed(desk, track) }) },
							ctx,
						);
						return { agents: agents.map(({ name }) => name) };
					}),
				),
		}),
		defineTool({
			...scripted("schedule"),
			description:
				"Sends an agent, or you, a prompt by the clock: `every` so many `minutes`, `weekly` on `days` (0 Sunday to 6 Saturday) `at` " +
				'"09:00", or `once` `at` a time in milliseconds. Answers its `id`.',
			parameters: obj({
				name: Name,
				prompt: Words,
				agent: AgentName,
				rule: ScheduleRule,
				skipBusy: opt(described(bool(), "Left out while the agent works (true when not given).")),
			}),
			structuredOutputSchema: obj({ id: str() }),
			execute: async ({ agent, ...schedule }, _api, context) =>
				answered(
					await onCanvas(held, context, (use, desk, ctx) =>
						use.putSchedule({ ...schedule, to: endNamed(desk, agent) }, ctx),
					),
				),
		}),
		defineTool({
			...scripted("unschedule"),
			description: "Removes a schedule by the `id` it was made with.",
			parameters: obj({ id: str({ min: 1, max: 80 }) }),
			structuredOutputSchema: obj({}),
			execute: async ({ id }, _api, context) => {
				await onCanvas(held, context, (use, _desk, ctx) => use.removeSchedule({ id }, ctx));
				return answered(done);
			},
		}),
		defineTool({
			...scripted("take_back"),
			description: "Takes a handoff of yours back before it is answered, by the id it was given with.",
			parameters: obj({ handoff: str({ min: 1, max: 80 }) }),
			structuredOutputSchema: obj({}),
			execute: async ({ handoff }, _api, context) => {
				await onCanvas(held, context, (use, _desk, ctx) => use.cancelHandoff({ id: handoff }, ctx));
				return answered(done);
			},
		}),
	] as HarnessTool[];
}
