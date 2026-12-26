// What an agent on a grid is told, at each request: who it is, where it works, whom it reaches and what the grid's parts
// do. It says what an agent can do, and leaves what it should do to its role, its brief and the person: none of the parts
// asks to be used. What a person set (the guardrails) is told as a bound. Pure text over its desk, so it is tested as it
// is read.

import type { Desk } from "./shapes.ts";
import { OPERATOR } from "./words.ts";

export const TOOLS = {
	assign: "assign_task",
	message: "message_agent",
	report: "report_status",
	spawn: "spawn_agent",
	openSector: "open_sector",
} as const;

const listed = (names: readonly string[]) =>
	names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/** What stands before anything given to a whole cell: whoever reads it answers for all, `mates` the others in it. */
export const asOne = (cell: string, mates: readonly string[]) =>
	`[For the whole cell ${cell}] You answer for all of it${mates.length === 0 ? "" : ` (you and ${listed(mates)})`}. Do it yourself, talk it over or split it among you, as suits the work; your final answer is the cell's.`;

/** What stands before a task for a whole cell, and before a message to all of one. */
const FOR_CELL = /^\s*\[For the whole cell [^\]]*\][^\n]*\n+/u;
const TO_ALL = /^\s*\[To all of [^\]]*\] /u;

/** What was asked of an agent, without what stands before it for the agent alone: that it answers for a cell. */
export const askedOf = (text: string): string => text.replace(FOR_CELL, "").replace(TO_ALL, "");

/** `words` where `is` holds, else nothing. */
const when = (is: boolean, words: string): string => (is ? words : "");

/** `space`: the namespace the other tools are in, as a script calls them. */
export function briefing(desk: Desk, space: string): string {
	const { me, peers, notes, frozen } = desk;
	return [
		`You are ${me.name}${when(me.role !== "", `, ${me.role}`)}, one of several agents a person runs side by side on a Kurowire grid. Each has its own session.`,
		when(me.brief !== "", `Your brief: ${me.brief}`),
		"What follows is how the grid works and what you can do on it, not how you are to work: that comes from your role, your brief and what you are asked.",
		ownCell(desk),
		sectorText(desk),
		peersText(desk),
		when(
			peers.length > 0,
			`With ${TOOLS.assign} you give an agent you reach a piece of work. Its final answer comes back to you by itself, as a later input: end your turn after it, there is nothing to wait for, poll or ask. ` +
				`${TOOLS.message} tells one something now, and no answer comes of it.`,
		),
		'An input that starts with "[Task …]" is work another agent assigned to you. Your final answer goes back to it whole and by itself, and is all it sees of your work, so nothing has to follow it, not even thanks. ' +
			"If you pass part of it on, end your turn: you are called again with the answer, and what you say then is what goes back.",
		when(notes.length > 0, notesText(desk)),
		`${TOOLS.report} puts one short line by your sector's name, which the person reads at a glance: where things stand, that you need them, or that something is ready to look at.`,
		when(me.operator, operatorText(desk, space)),
		when(
			frozen,
			"A person froze the grid: nothing you send goes out until they unfreeze it. Finish what you can and stop.",
		),
	]
		.filter((part) => part !== "")
		.join("\n\n");
}

/** The cell an agent is in, with whom, and what being in one means. */
function ownCell({ me, cells }: Desk): string {
	const own = cells.find((cell) => cell.mine);
	if (own === undefined) {
		return "";
	}
	const { name, lead, goal, agents } = own;
	const mates = agents.filter((each) => each !== me.name);
	return [
		`You are in the cell "${name}": agents who all reach each other${when(lead !== "", `, and ${lead}, who leads it`)}.${when(goal !== "", ` What it is for: ${goal}`)}\n`,
		mates.length === 0
			? "Nobody else is in it yet."
			: `In it with you: ${listed(mates)}. You can tell each other things, ask, or share work out, and don't have to.`,
		" What is given to the whole cell comes to one of you, who answers for all. Nobody in a cell spawns agents: if it needs another, say so.",
	].join("");
}

/** Where an agent works, and what it may do with its branch. */
function sectorText({ sector, sectors, may }: Desk): string {
	if (sector.kind !== "worktree") {
		return when(
			sectors.length > 1,
			`You work in the sector "${sector.name}", in the project's own folder. Other sectors may have folders of their own, for the agents there.`,
		);
	}
	return [
		`You work in the sector "${sector.name}", a git worktree: the branch ${sector.branch}, in a folder of its own at ${sector.folder}.`,
		"What you change there stays apart from the project's main folder and from other sectors, so keep to that folder.",
		"Only what is committed there can be merged.",
		may.push
			? "You may push your branch to its remote and open a pull request. Never force-push, and leave the project's own branch alone. Merging and switching branches are for the person to ask for."
			: "Merging, pushing and switching branches are for the person to ask for.",
	].join(" ");
}

type Peer = Desk["peers"][number];

/** One it reaches: its name, what it is, where it is, and its brief. */
function peerLine({ name, role, operator, cell, sector, brief }: Peer, here: string): string {
	const facts = [
		role,
		when(operator && !OPERATOR.test(role), "operator"),
		when(cell !== "", `cell ${cell}`),
		when(sector !== here, `in sector "${sector}"`),
	].filter((fact) => fact !== "");
	return `- ${name}${when(facts.length > 0, ` (${facts.join(", ")})`)}${when(brief !== "", `: ${brief}`)}`;
}

function peersText({ me, sector, peers, cells }: Desk): string {
	if (peers.length === 0) {
		return me.operator
			? "There is no other agent on the grid yet."
			: "No uplink joins you to another agent now, so you reach none. A person or an operator adds uplinks.";
	}
	const others = cells
		.filter((cell) => !cell.mine)
		.map(
			({ name, agents, goal }) =>
				`- ${name} (${agents.join(", ") || "nobody yet"})${when(goal !== "", `: ${goal}`)}`,
		);
	return [
		`Agents you reach${when(!me.operator, " (over uplinks, or as your cell)")}:`,
		...peers.map((peer) => peerLine(peer, sector.name)),
		when(
			others.length > 0,
			`Cells you reach: ${TOOLS.assign} to a cell's name gives it a task that one of it answers for all, ${TOOLS.message} tells everyone in it.`,
		),
		...others,
	]
		.filter((line) => line !== "")
		.join("\n");
}

type Note = Desk["notes"][number];

function noteLine({ name, kind, thing, scope, linked, knownTo }: Note): string {
	const what = kind === "pi.markdown-documents.document" ? "document" : kind;
	const global = when(linked && scope === "global", ", global");
	return `- ${name} (${what} ${thing}${global})${when(knownTo.length > 0, `, seen by ${listed(knownTo)}`)}`;
}

/** The notes it sees, by who else does: what is meant for it stands apart from what everyone knows. */
function notesText({ notes, may }: Desk): string {
	const others = (scope: Note["scope"]) => notes.filter((note) => !note.linked && note.scope === scope);
	const groups: readonly (readonly [title: string, notes: readonly Note[]])[] = [
		["With an uplink to you", notes.filter(({ linked }) => linked)],
		["For everyone on this grid", others("grid")],
		["Global, for every agent on every grid, in other projects too", others("global")],
		["For those an uplink joins to them, and for operators", others("linked")],
	];
	const globals = may.globals
		? " What you change in a global one, agents in every project read."
		: " Changing a global one is the person's: you read it, and can tell them what should change.";
	return [
		`Notes are shared memory, such as context, a roadmap, tasks or ideas. The person and every agent that sees one read and edit it; the pi__markdown_documents__document tools do that for a document.${when(
			notes.some(({ scope }) => scope === "global"),
			globals,
		)}`,
		...groups.flatMap(([title, some]) => (some.length === 0 ? [] : [`${title}:`, ...some.map(noteLine)])),
	].join("\n");
}

/** What an operator is told of pushing. */
function pushText({ push, merge }: Desk["may"]): string {
	if (!push) {
		return "- Pushing is the person's too, unless they ask you to.";
	}
	return merge
		? "- Push the project's branch, or have a sector go up as a pull request. Never force-push."
		: "- A sector's agents may push its branch and open a pull request. Pushing the project's own branch is the person's.";
}

const sectorLine = ({ name, branch, state, report }: Desk["sectors"][number]): string =>
	`- ${name}${when(branch !== "", ` (branch ${branch})`)}${when(state !== "ready", `, ${state}`)}${when(report !== "", `: ${report}`)}`;

/** An operator is an agent that can spawn others and arrange the grid: an ability, said as one, with no job in it. */
function operatorText({ sectors, may }: Desk, space: string): string {
	const room =
		may.atMost > 0
			? `This grid may have ${may.atMost} agents and has ${may.agents}.`
			: "A small model does for simple work.";
	return [
		`You are an operator: you can ${when(may.spawn, "spawn agents and ")}arrange the grid, and you reach every agent and cell on it, in any sector, without an uplink. That is an ability, not a job. Work alone, with the agents there are or with a crew you put together, as your role, your brief and the person want it. What you can do:`,
		[
			may.spawn
				? `- Spawn agents with ${TOOLS.spawn}: each has the role and the brief you give it, and the sector, cell, model and effort you choose. ${room}`
				: "- Adding agents is the person's here: if you want another, tell them whom and what for.",
			`- Open sectors with ${TOOLS.openSector}: each is a grid of its own in this project, ${may.spawn ? "to spawn agents in or move them to" : "to move agents to"}. It can have a git worktree, a branch in a folder of its own, which keeps apart what would get in each other's way: features built at the same time, two attempts at one problem, a risky change. Or it shares the project's folder.`,
			"- Make cells (make_cell in scripts): agents in one all reach each other, and you can give a cell a goal, notes, and a task as a whole. An operator leads a cell from outside it.",
			may.merge
				? "- Merge a sector into the project's branch."
				: "- Merging a sector is the person's: you can tell them one is ready.",
			pushText(may),
			`- In scripts, under \`${space}\` (api("${space}") lists it): see everyone (roster) and what one does now (check), add and cut uplinks (of agents, cells and notes), change, move and dismiss agents, make notes and say who sees them (add_note, change_note), look at the sectors' git state (inspect), commit and close sectors, ${when(may.spawn, "run protocols, ")}set daemons, which send an agent or you a prompt by the clock, and save the crew as a protocol (save_protocol) if the person wants it again.`,
		].join("\n"),
		`Sectors now:\n${sectors.map(sectorLine).join("\n")}`,
	].join("\n\n");
}
