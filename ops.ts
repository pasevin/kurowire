// What a person or a lead does to a canvas, once it is known they may (`server.ts`): agents made, moved and taken off,
// tracks opened, landed and closed, notes, blueprints. All of it runs as the server, for who asked.

import {
	BACKGROUND_CONTEXT,
	type Caller,
	type Ctx,
	callerKeyOf,
	epochNow,
	forbidden,
	idOf,
	invalid,
	type PersonId,
	type PiRoamPrincipal,
	reportError,
	type SessionId,
	sessionOf,
	type ThingId,
	ThingsList,
	until,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { A2A_SWITCHES, MessagesKind } from "@earendil-works/pi-roam/v1/agent-to-agent";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { MANAGE } from "@earendil-works/pi-roam/v1/harness";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { makeThing, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import type { MachineKeep } from "@earendil-works/pi-roam/v1/server/environments";
import { AgentKind, SessionControl, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	agentOf,
	type Board,
	branchName,
	CARD,
	checkName,
	freeName,
	freeSpot,
	NOTE,
	teamOf,
	trackOf,
	withLink,
	without,
} from "./board.ts";
import {
	type Agent,
	type Blueprint,
	CanvasKind,
	type GitState,
	type Hue,
	MAIN,
	type Pin,
	type Track,
} from "./contract.ts";
import { newId } from "./deliver.ts";
import {
	addWorktree,
	branchIn,
	commitAll,
	freeBranch,
	hasCommits,
	land,
	removeWorktree,
	repositoryOf,
	stateOf,
	unlandedIn,
} from "./git.ts";
import { type Project, projectAt } from "./machine.ts";
import { boardOf, edit } from "./store.ts";

/** Who asks: the caller, whom it is made for, and whether it is a lead (and which). */
export type Actor = {
	readonly caller: Caller;
	readonly person: PersonId;
	readonly lead: Agent | null;
	/** Where the caller is let in: a person at the project, an agent at its session. */
	readonly from: WorkspaceId;
};

export type Desk = {
	readonly canvas: ThingId;
	readonly place: WorkspaceId;
	readonly keep: MachineKeep;
	readonly root: Ctx<PiRoamPrincipal>;
};

type Root = Ctx<PiRoamPrincipal>;

export const actorKind = (actor: Actor) => (actor.lead === null ? "person" : "lead");

const readyTrack = (board: Board, id: string): Track => {
	const track = trackOf(board, id);
	if (track === undefined) throw invalid("args", "relay: that track is closed");
	if (track.state === "preparing") throw invalid("args", `relay: ${track.name} is still being prepared`);
	if (track.state !== "ready")
		throw invalid("args", `relay: ${track.name} can't be used: ${track.problem || track.state}`);
	return track;
};

// Agents

export type NewAgent = {
	readonly name: string;
	readonly role: string;
	readonly brief: string;
	readonly lead: boolean;
	readonly track: string;
	readonly team: string | null;
	readonly model: ModelChoice | undefined;
	readonly at: { readonly x: number; readonly y: number } | undefined;
	readonly size: { readonly w: number; readonly h: number };
	readonly linkTo: readonly string[];
};

/** Makes agent `wanted`: a session of the project's, working in its track's folder, and its card. */
export async function addAgent(desk: Desk, actor: Actor, wanted: NewAgent): Promise<Agent> {
	const { canvas, place, keep, root } = desk;
	const { board } = await boardOf(canvas, root);
	checkName(board, wanted.name);
	const track = readyTrack(board, wanted.track);
	const team = teamOf(board, wanted.team);
	if (wanted.team !== null && team?.track !== track.id) throw invalid("args", "relay: that team isn't on this track");
	const project = track.workdir === "" ? undefined : await projectAt(place, actor.caller, actor.from, keep, root);
	const things = await root.get(Things, {});
	const by = { kind: "person", person: actor.person } as const;
	const { workspace } = await makeWorkspace(
		things,
		SessionWorkspace,
		{
			workspace: place,
			name: wanted.name,
			input: {
				...(wanted.model === undefined ? {} : { model: wanted.model }),
				...(project === undefined
					? {}
					: {
							location: {
								kind: "folder",
								location: { machine: project.machine, folder: track.workdir as never },
							},
						}),
			},
			by,
		},
		root,
	);
	const session = sessionOf(workspace);
	const agent: Agent = {
		id: session,
		name: wanted.name,
		role: wanted.role,
		brief: wanted.brief,
		lead: wanted.lead,
		track: track.id,
		team: wanted.team,
		x: 0,
		y: 0,
		...wanted.size,
		recruiter: actor.lead?.id ?? null,
		sponsor: wanted.lead ? actor.person : null,
		fence: await fenced(session, actor.person, root),
	};
	try {
		const after = await edit(
			canvas,
			(now) => {
				checkName(now, wanted.name);
				readyTrack(now, track.id);
				const near = actor.lead === null ? undefined : agentOf(now, actor.lead.id);
				const spot = wanted.at ?? freeSpot(now, track.id, wanted.size, near?.track === track.id ? near : undefined);
				const added = { ...now, agents: [...now.agents, { ...agent, ...spot }] };
				return wanted.linkTo.reduce((linked, other) => withLink(linked, session, other, actorKind(actor)), added);
			},
			root,
		);
		return agentOf(after, session)!;
	} catch (error) {
		// Its card couldn't be put on: no session nobody sees is left behind.
		await setAway(place, session, true, root).catch(() => {});
		throw error;
	}
}

/**
 * Closes session `session`'s own messaging to other sessions, so links are the one way: the thing that does; `null`
 * where its session has one of its own already.
 */
async function fenced(session: SessionId, person: PersonId, root: Root): Promise<ThingId | null> {
	const things = await root.get(Things, {});
	try {
		const { thing } = await makeThing(
			things,
			MessagesKind,
			{
				workspace: session,
				name: "Relay links only",
				input: { disabled: [...A2A_SWITCHES, MANAGE] },
				by: { kind: "person", person },
			},
			root,
		);
		return thing;
	} catch {
		return null;
	}
}

/** Opens `agents`' own messaging again, as it was before they were on the canvas. */
export async function unfence(agents: readonly Agent[], root: Root): Promise<void> {
	const things = await root.get(Things, {});
	for (const { fence } of agents) if (fence !== null) await things.remove({ thing: fence }, root).catch(() => {});
}

/** Puts session `session` away with what it is, or brings it back. */
export async function setAway(place: WorkspaceId, session: SessionId, archived: boolean, root: Root): Promise<void> {
	const move = withTicks(await root.get(Workspace, { workspace: place }), "move");
	await move?.archiveWorkspace({ workspace: session, archived }, root);
}

/** Puts a session that is in the project already on the canvas, for a person who may change it. */
export async function adopt(
	desk: Desk,
	actor: Actor,
	{
		session,
		name,
		track,
		at,
	}: { session: SessionId; name: string; track: string; at: { x: number; y: number } | undefined },
): Promise<void> {
	const { canvas, root } = desk;
	await checkMayChange(session, actor.caller, root);
	const listed = await root.get(ThingsList, { workspace: session, kind: CanvasKind.name, from: "" });
	const rows = (await until(listed.list, () => true, root)).rows;
	if (!rows.some((row) => row.thing === canvas))
		throw invalid("args", "relay: that session isn't in this canvas's project");
	const { board } = await boardOf(canvas, root);
	if (agentOf(board, session) !== undefined) throw invalid("args", "relay: that session is on the canvas already");
	readyTrack(board, track);
	const fence = await fenced(session, actor.person, root);
	await edit(
		canvas,
		(now) => ({
			...now,
			agents: [
				...now.agents,
				{
					id: session,
					name: freeName(
						now.agents.map((agent) => agent.name),
						name,
					),
					role: "",
					brief: "",
					lead: false,
					track,
					team: null,
					...(at ?? freeSpot(now, track, CARD)),
					...CARD,
					recruiter: null,
					sponsor: null,
					fence,
				},
			],
		}),
		root,
	);
}

/** Refuses a person who may not change session `session` itself (Editor there): the canvas acts for them, not past them. */
async function checkMayChange(session: SessionId, caller: Caller, root: Root): Promise<void> {
	const things = await root.get(Things, {});
	const answer = await things.answerOf({ workspace: session, thing: session, callerKey: callerKeyOf(caller) }, root);
	if (answer?.ticks.includes("rename") !== true) throw forbidden("relay: that session isn't yours to change");
}

/** Moves agents to track `to`: their sessions work in its folder from their next step. */
export async function moveAgents(desk: Desk, actor: Actor, ids: readonly SessionId[], to: string): Promise<void> {
	const { canvas, place, keep, root } = desk;
	const { board } = await boardOf(canvas, root);
	const track = readyTrack(board, to);
	const moving = ids.filter((id) => (agentOf(board, id)?.track ?? to) !== to);
	if (moving.length === 0) return;
	const project = await projectAt(place, actor.caller, actor.from, keep, root);
	if (project !== undefined) for (const id of moving) await relocated(id, project, track, root);
	await edit(
		canvas,
		(now) => {
			readyTrack(now, to);
			let next = now;
			for (const id of moving) {
				const agent = agentOf(next, id);
				if (agent === undefined) continue;
				const others = { ...next, agents: next.agents.filter((each) => each.id !== id) };
				const spot = freeSpot(others, to, agent);
				next = { ...others, agents: [...others.agents, { ...agent, ...spot, track: to, team: null }] };
			}
			return withoutEmptyTeams(next);
		},
		root,
	);
}

async function relocated(session: SessionId, project: Project, track: Track, root: Root): Promise<void> {
	const listed = await root.get(ThingsList, { workspace: session, kind: AgentKind.name, from: "" });
	const rows = (await until(listed.list, (list) => list.rows.length > 0, root)).rows;
	const own = rows.find((row) => row.from === null);
	const thing = own === undefined ? undefined : idOf(AgentKind, own);
	if (thing === undefined) return;
	const agent = await root.get(AgentKind.contract, { workspace: session, thing });
	const main = await until(agent.main, (key) => key !== null, root);
	const folder = track.workdir === "" ? project.folder : track.workdir;
	await withTicks(agent, "configure")?.moveLocation(
		{ conversation: main!, location: { machine: project.machine, folder: folder as never } },
		root,
	);
}

export function withoutEmptyTeams(board: Board): Board {
	const teams = board.teams.filter((team) => board.agents.some((agent) => agent.team === team.id));
	if (teams.length === board.teams.length) return board;
	const gone = new Set(board.teams.filter((team) => !teams.includes(team)).map((team) => team.id));
	const kept = (link: { a: string; b: string }) => !gone.has(link.a) && !gone.has(link.b);
	return { ...board, teams, links: board.links.filter(kept), severed: board.severed.filter(kept) };
}

/** Takes `ids` off the canvas; `archive`: their sessions put away. */
export async function remove(desk: Desk, ids: readonly string[], archive: boolean): Promise<void> {
	const { canvas, place, root } = desk;
	const { board } = await boardOf(canvas, root);
	const agents = board.agents.filter((agent) => ids.includes(agent.id));
	await edit(canvas, (now) => without(now, ids), root);
	if (archive) {
		for (const agent of agents) {
			// Put away while it works, it would go on unseen.
			await stop(agent.id, root).catch(() => false);
			await setAway(place, agent.id, true, root).catch((error) =>
				reportError("relay: archiving a session", error, root),
			);
		}
	} else await unfence(agents, root);
}

/** Puts back what a removal took, for the person who took it. */
export async function putBack(
	desk: Desk,
	actor: Actor,
	{
		agents,
		pins,
		links,
	}: { agents: readonly Agent[]; pins: readonly Pin[]; links: readonly { a: string; b: string }[] },
): Promise<void> {
	const { canvas, place, root } = desk;
	const back: Agent[] = [];
	for (const agent of agents) {
		await setAway(place, agent.id, false, root).catch(() => {});
		await checkMayChange(agent.id, actor.caller, root);
		// What the page says of itself counts for nothing: who it leads for is this person.
		const fence = (await fenced(agent.id, actor.person, root)) ?? agent.fence;
		back.push({ ...agent, fence, sponsor: agent.lead ? actor.person : null });
	}
	await edit(
		canvas,
		(now) => {
			const track = (id: string) => (trackOf(now, id)?.state === "ready" ? id : MAIN);
			const fresh = back.filter((agent) => agentOf(now, agent.id) === undefined);
			const names = now.agents.map((agent) => agent.name);
			let next: Board = {
				...now,
				agents: [
					...now.agents,
					...fresh.map((agent) => {
						const name = freeName(names, agent.name);
						names.push(name);
						return { ...agent, name, track: track(agent.track), team: teamOf(now, agent.team)?.id ?? null };
					}),
				],
				pins: [
					...now.pins,
					...pins
						.filter((pin) => !now.pins.some((each) => each.id === pin.id))
						.map((pin) => ({ ...pin, track: track(pin.track) })),
				],
			};
			for (const { a, b } of links) next = withLink(next, a, b, "person");
			return next;
		},
		root,
	);
}

export async function stop(session: SessionId, root: Root): Promise<boolean> {
	return (await (await root.get(SessionControl, { session })).stop({}, root)).stopped;
}

// Notes

/** Makes a note, a document of the project, and shows it. */
export async function addNote(
	desk: Desk,
	actor: Actor,
	wanted: {
		name: string;
		text: string;
		track: string;
		at: { x: number; y: number } | undefined;
		size?: { w: number; h: number };
	},
): Promise<Pin> {
	const { canvas, place, root } = desk;
	const things = await root.get(Things, {});
	const { thing } = await makeThing(
		things,
		DocumentKind,
		{
			workspace: place,
			name: wanted.name,
			input: { markdown: wanted.text },
			by: { kind: "person", person: actor.person },
		},
		root,
	);
	const id = `pin-${newId()}`;
	const size = wanted.size ?? NOTE;
	const board = await edit(
		canvas,
		(now) => {
			const near = actor.lead === null ? undefined : agentOf(now, actor.lead.id);
			const spot = wanted.at ?? freeSpot(now, wanted.track, size, near?.track === wanted.track ? near : undefined);
			const pin: Pin = {
				id,
				thing,
				kind: DocumentKind.name,
				name: wanted.name,
				track: wanted.track,
				...spot,
				...size,
			};
			const added = { ...now, pins: [...now.pins, pin] };
			return actor.lead === null ? added : withLink(added, id, actor.lead.id, "lead");
		},
		root,
	);
	return board.pins.find((pin) => pin.id === id)!;
}

// Tracks

const HUES: readonly Hue[] = ["green", "violet", "amber", "teal", "red", "blue"];

export type NewTrack = {
	readonly name: string;
	readonly kind: "worktree" | "shared";
	readonly branch: string | undefined;
	readonly base: string | undefined;
	readonly carry: boolean;
	readonly seed: boolean;
};

/** Opens a track: shown at once, and usable once its worktree is there (the answer waits for it). */
export async function openTrack(desk: Desk, actor: Actor, wanted: NewTrack): Promise<Track> {
	const { canvas, place, keep, root } = desk;
	const project = await projectAt(place, actor.caller, actor.from, keep, root);
	const id = `track-${newId()}`;
	const put = (change: Partial<Track>) =>
		edit(
			canvas,
			(now) => ({ ...now, tracks: now.tracks.map((track) => (track.id === id ? { ...track, ...change } : track)) }),
			root,
		);
	const start = (more: Partial<Track>) =>
		edit(
			canvas,
			(now) => ({
				...now,
				tracks: [
					...now.tracks,
					{
						id,
						name: freeName(
							now.tracks.map((track) => track.name),
							wanted.name,
						),
						hue: HUES[(now.tracks.length - 1) % HUES.length]!,
						kind: wanted.kind,
						branch: "",
						folder: "",
						workdir: "",
						state: "ready",
						problem: "",
						report: null,
						at: epochNow(),
						...more,
					},
				],
			}),
			root,
		);
	if (wanted.kind === "shared") return trackOf(await start({}), id)!;
	if (project === undefined)
		throw invalid(
			"args",
			"relay: this project has no folder of its own, so a track can't have a worktree; make it share the folder",
		);
	const { shell, folder } = project;
	const repository = await repositoryOf(shell, folder);
	if (repository === undefined)
		throw invalid(
			"args",
			`relay: ${folder} is not in a git repository. Run git init there, or make the track share the folder`,
		);
	if (!(await hasCommits(shell, repository.root))) {
		if (!wanted.seed)
			throw invalid(
				"args",
				"relay: the repository has no commit yet, and a branch starts from one. Make a first commit, or ask for an empty one",
			);
		const made = await shell(["git", "commit", "--allow-empty", "-m", "Initial commit"], repository.root);
		if (made.code !== 0)
			throw invalid("args", `relay: git couldn't make a first commit: ${made.err.trim().slice(0, 300)}`);
	}
	const branch = wanted.branch ?? (await freeBranch(shell, repository.root, branchName(wanted.name)));
	await start({ branch, state: "preparing" });
	try {
		const made = await addWorktree(shell, { repository, branch, base: wanted.base, carry: wanted.carry });
		const board = await put({ state: "ready", folder: made.folder, workdir: made.workdir, problem: made.problem });
		return trackOf(board, id)!;
	} catch (error) {
		// Nothing half made stays on the canvas: the refusal says why.
		await edit(canvas, (now) => ({ ...now, tracks: now.tracks.filter((track) => track.id !== id) }), root);
		throw error;
	}
}

/** What a worktree track's git commands need; refused for one without a worktree. */
async function worktreeOf(desk: Desk, actor: Actor, id: string) {
	const { board } = await boardOf(desk.canvas, desk.root);
	const track = trackOf(board, id);
	if (track === undefined) throw invalid("args", "relay: that track is closed already");
	const project = await projectAt(desk.place, actor.caller, actor.from, desk.keep, desk.root);
	const repository = project === undefined ? undefined : await repositoryOf(project.shell, project.folder);
	return { track, project, repository, board };
}

/** Closes a track: its worktree and branch go, its agents' sessions are put away. Work not landed is kept in a ref. */
export async function closeTrack(
	desk: Desk,
	actor: Actor,
	id: string,
	discard: boolean,
	squashed = false,
): Promise<string> {
	const { canvas, root } = desk;
	if (id === MAIN) throw invalid("args", "relay: Main is the project itself; it stays");
	const { track, project, repository } = await worktreeOf(desk, actor, id);
	if (track.state === "preparing") throw invalid("args", `relay: ${track.name} is still being prepared`);
	const own = track.kind === "worktree" && track.folder !== "";
	if (own && project !== undefined && repository !== undefined && !discard && !squashed) {
		const { commits, files } = await unlandedIn(project.shell, { ...track, root: repository.root });
		const lost = [
			commits > 0 ? `${commits} commit${commits === 1 ? "" : "s"}` : "",
			files.length > 0 ? `${files.length} uncommitted file${files.length === 1 ? "" : "s"}` : "",
		].filter((each) => each !== "");
		if (lost.length > 0)
			throw invalid(
				"args",
				`relay: ${track.name} has work that isn't landed (${lost.join(" and ")}). Land it, or close it with discard`,
			);
	}
	const board = await edit(
		canvas,
		(now) => ({
			...now,
			tracks: now.tracks.map((each) => (each.id === id ? { ...each, state: "closing" as const } : each)),
		}),
		root,
	);
	try {
		// Its agents first: nothing writes in a folder that goes.
		const ids = [
			...board.agents.filter((agent) => agent.track === id).map((agent) => agent.id as string),
			...board.pins.filter((pin) => pin.track === id).map((pin) => pin.id),
		];
		await remove(desk, ids, true);
		let recovery = "";
		if (own && project !== undefined && repository !== undefined)
			recovery = await removeWorktree(project.shell, { ...track, root: repository.root, squashed });
		await edit(canvas, (now) => ({ ...now, tracks: now.tracks.filter((each) => each.id !== id) }), root);
		return recovery;
	} catch (error) {
		const problem = `It couldn't be closed: ${error instanceof Error ? error.message : String(error)}`;
		await edit(
			canvas,
			(now) => ({
				...now,
				tracks: now.tracks.map((each) => (each.id === id ? { ...each, state: "ready" as const, problem } : each)),
			}),
			root,
		);
		throw error;
	}
}

export async function landTrack(
	desk: Desk,
	actor: Actor,
	{ id, message, squash, close }: { id: string; message: string | undefined; squash: boolean; close: boolean },
): Promise<{ commit: string; into: string; closed: boolean }> {
	const { track, project, repository } = await worktreeOf(desk, actor, id);
	if (track.kind !== "worktree" || project === undefined || repository === undefined)
		throw invalid("args", `relay: ${track.name} works in the project's own folder; there is nothing to land`);
	const words = message === undefined || message.trim() === "" ? `Land ${track.name}` : message;
	const landed = await land(project.shell, { ...track, root: repository.root, message: words, squash });
	if (close) await closeTrack(desk, actor, id, false, squash);
	return { ...landed, closed: close };
}

export async function commitTrack(desk: Desk, actor: Actor, id: string, message: string): Promise<string> {
	const { track, project, repository } = await worktreeOf(desk, actor, id);
	if (project === undefined || repository === undefined)
		throw invalid("args", "relay: there is no git repository here");
	return commitAll(project.shell, track.kind === "worktree" ? track.folder : repository.root, message);
}

export async function inspect(desk: Desk, actor: Actor, only: readonly string[] | undefined): Promise<GitState[]> {
	const { board } = await boardOf(desk.canvas, desk.root);
	const blank = {
		branch: "",
		base: "",
		ahead: 0,
		behind: 0,
		dirty: 0,
		files: [],
		added: 0,
		removed: 0,
		conflicts: [],
	};
	const tracks = board.tracks.filter((track) => track.state === "ready" && only?.includes(track.id) !== false);
	const project = await projectAt(desk.place, actor.caller, actor.from, desk.keep, desk.root);
	const repository = project === undefined ? undefined : await repositoryOf(project.shell, project.folder);
	if (project === undefined || repository === undefined)
		return tracks.map((track) => ({ ...blank, track: track.id, repo: false, problem: "" }));
	const { root } = repository;
	return Promise.all(
		tracks.map(async (track) => {
			const own = track.kind === "worktree";
			try {
				const branch = own ? track.branch : await branchIn(project.shell, root);
				return await stateOf(project.shell, {
					track: track.id,
					root,
					folder: own ? track.folder : root,
					branch: own ? branch : "",
				});
			} catch (error) {
				const problem = error instanceof Error ? error.message : String(error);
				return { ...blank, track: track.id, repo: true, problem };
			}
		}),
	);
}

// Blueprints

/** Puts blueprint `plan` on track `track`: its teams, agents, notes and links. */
export async function applyBlueprint(
	desk: Desk,
	actor: Actor,
	plan: Blueprint,
	track: string,
	at: { x: number; y: number } | undefined,
): Promise<{ id: SessionId; name: string }[]> {
	const { canvas, root } = desk;
	const { board } = await boardOf(canvas, root);
	readyTrack(board, track);
	const boxes = [...plan.agents, ...plan.notes];
	if (boxes.length === 0) return [];
	const [left, top] = [Math.min(...boxes.map((box) => box.x)), Math.min(...boxes.map((box) => box.y))];
	const size = {
		w: Math.max(...boxes.map((box) => box.x + box.w)) - left,
		h: Math.max(...boxes.map((box) => box.y + box.h)) - top,
	};
	const spot = at ?? freeSpot(board, track, size);
	const place = (box: { x: number; y: number }) => ({ x: spot.x + box.x - left, y: spot.y + box.y - top });
	// Each key's id on this canvas.
	const ids = new Map<string, string>();
	await edit(
		canvas,
		(now) => ({
			...now,
			teams: [
				...now.teams,
				...plan.teams.map((team) => {
					const id = ids.get(team.key) ?? `team-${newId()}`;
					ids.set(team.key, id);
					return {
						id,
						name: freeName(
							now.teams.map((each) => each.name),
							team.name,
						),
						hue: team.hue,
						track,
					};
				}),
			],
		}),
		root,
	);
	const made: { id: SessionId; name: string }[] = [];
	for (const agent of plan.agents) {
		const { board: now } = await boardOf(canvas, root);
		const name = freeName(
			now.agents.map((each) => each.name),
			agent.name,
		);
		const { id } = await addAgent(desk, actor, {
			name,
			role: agent.role,
			brief: agent.brief,
			lead: agent.lead,
			track,
			team: agent.team === null ? null : (ids.get(agent.team) ?? null),
			model: undefined,
			at: place(agent),
			size: { w: agent.w, h: agent.h },
			linkTo: [],
		});
		ids.set(agent.key, id);
		made.push({ id, name });
	}
	for (const note of plan.notes) {
		const pin = await addNote(
			desk,
			{ ...actor, lead: null },
			{ name: note.name, text: note.text, track, at: place(note), size: { w: note.w, h: note.h } },
		);
		ids.set(note.key, pin.id);
	}
	await edit(
		canvas,
		(now) =>
			plan.links.reduce((linked, { a, b }) => {
				const [from, to] = [ids.get(a), ids.get(b)];
				return from === undefined || to === undefined ? linked : withLink(linked, from, to, "person");
			}, now),
		root,
	);
	return made;
}

/** Saves what `ids` name on the canvas as a blueprint; notes with their words now. */
export async function blueprintOf(
	desk: Desk,
	ids: readonly string[],
	name: string,
	description: string,
): Promise<Blueprint> {
	const { board } = await boardOf(desk.canvas, desk.root);
	const agents = board.agents.filter((agent) => ids.includes(agent.id));
	const pins = board.pins.filter((pin) => ids.includes(pin.id) && pin.kind === DocumentKind.name);
	const teams = board.teams.filter((team) => agents.some((agent) => agent.team === team.id));
	const keys = new Set([
		...agents.map(({ id }) => id as string),
		...pins.map(({ id }) => id),
		...teams.map(({ id }) => id),
	]);
	const notes = await Promise.all(
		pins.map(async ({ id, thing, name: title, x, y, w, h }) => {
			const document = await desk.root.get(DocumentKind.contract, { workspace: desk.place, thing: thing as never });
			const text = (await withTicks(document, "read")?.readText({}, desk.root))?.markdown ?? "";
			return { key: id, name: title.slice(0, 60), text: text.slice(0, 50_000), x, y, w, h };
		}),
	);
	return {
		id: `blueprint-${newId()}`,
		name,
		description,
		agents: agents.map(({ id, name: called, role, brief, lead, team, x, y, w, h }) => ({
			key: id,
			name: called,
			role,
			brief,
			lead,
			team,
			x,
			y,
			w,
			h,
		})),
		teams: teams.map(({ id, name: called, hue }) => ({ key: id, name: called, hue })),
		notes,
		links: board.links.filter((link) => keys.has(link.a) && keys.has(link.b)),
	};
}

/** Work that goes on whether or not who asked for it waits. */
export const inBackground = BACKGROUND_CONTEXT;
