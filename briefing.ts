// What an agent on a grid is told, at each request: who it is, where it works, whom it reaches and what the grid's parts
// do. It says what an agent can do, and leaves what it should do to its role, its brief and the person: none of the parts
// asks to be used. What a person set (the guardrails) is told as a bound. Pure text over its desk, so it is tested as it
// is read.

import type { Desk } from "./contract.ts";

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

/** What was asked of an agent, without what stands before it for the agent alone: that it answers for a cell. */
export const askedOf = (text: string): string =>
	text.replace(/^\s*\[For the whole cell [^\]]*\][^\n]*\n+/, "").replace(/^\s*\[To all of [^\]]*\] /, "");

/** `space`: the namespace the other tools are in, as a script calls them. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
export function briefing(desk: Desk, space: string): string {
	const { me, sector, peers, sectors, notes, cells, may } = desk;
	const parts: string[] = [];
	const title = me.role === "" ? "" : `, ${me.role}`;
	parts.push(
		`You are ${me.name}${title}, one of several agents a person runs side by side on a Kurowire grid. Each has its own session.`,
	);
	if (me.brief !== "") {
		parts.push(`Your brief: ${me.brief}`);
	}
	parts.push(
		"What follows is how the grid works and what you can do on it, not how you are to work: that comes from your role, your brief and what you are asked.",
	);
	const own = cells.find((cell) => cell.mine);
	if (own !== undefined) {
		const mates = own.agents.filter((name) => name !== me.name);
		parts.push(
			`You are in the cell "${own.name}": agents who all reach each other${own.lead === "" ? "" : `, and ${own.lead}, who leads it`}.${own.goal === "" ? "" : ` What it is for: ${own.goal}`}\n` +
				(mates.length === 0
					? "Nobody else is in it yet."
					: `In it with you: ${listed(mates)}. You can tell each other things, ask, or share work out, and don't have to.`) +
				" What is given to the whole cell comes to one of you, who answers for all. Nobody in a cell spawns agents: if it needs another, say so.",
		);
	}
	if (sector.kind === "worktree") {
		parts.push(
			`You work in the sector "${sector.name}", a git worktree: the branch ${sector.branch}, in a folder of its own at ${sector.folder}. ` +
				"What you change there stays apart from the project's main folder and from other sectors, so keep to that folder. " +
				"Only what is committed there can be merged. " +
				(may.push
					? "You may push your branch to its remote and open a pull request. Never force-push, and leave the project's own branch alone. Merging and switching branches are for the person to ask for."
					: "Merging, pushing and switching branches are for the person to ask for."),
		);
	} else if (sectors.length > 1) {
		parts.push(
			`You work in the sector "${sector.name}", in the project's own folder. Other sectors may have folders of their own, for the agents there.`,
		);
	}
	parts.push(peersText(desk));
	if (peers.length > 0) {
		parts.push(
			`With ${TOOLS.assign} you give an agent you reach a piece of work. Its final answer comes back to you by itself, as a later input: end your turn after it, there is nothing to wait for, poll or ask. ` +
				`${TOOLS.message} tells one something now, and no answer comes of it.`,
		);
	}
	parts.push(
		'An input that starts with "[Task …]" is work another agent assigned to you. Your final answer goes back to it whole and by itself, and is all it sees of your work, so nothing has to follow it, not even thanks. ' +
			"If you pass part of it on, end your turn: you are called again with the answer, and what you say then is what goes back.",
	);
	if (notes.length > 0) {
		parts.push(notesText(desk));
	}
	parts.push(
		`${TOOLS.report} puts one short line by your sector's name, which the person reads at a glance: where things stand, that you need them, or that something is ready to look at.`,
	);
	if (me.operator) {
		parts.push(operatorText(desk, space));
	}
	if (desk.frozen) {
		parts.push(
			"A person froze the grid: nothing you send goes out until they unfreeze it. Finish what you can and stop.",
		);
	}
	return parts.join("\n\n");
}

function peersText({ me, sector, peers, cells }: Desk): string {
	if (peers.length === 0) {
		return me.operator
			? "There is no other agent on the grid yet."
			: "No uplink joins you to another agent now, so you reach none. A person or an operator adds uplinks.";
	}
	const line = (peer: Desk["peers"][number]) => {
		const facts = [
			peer.role,
			peer.operator && !/\boperator\b/i.test(peer.role) ? "operator" : "",
			peer.cell === "" ? "" : `cell ${peer.cell}`,
			peer.sector === sector.name ? "" : `in sector "${peer.sector}"`,
		].filter((fact) => fact !== "");
		return `- ${peer.name}${facts.length === 0 ? "" : ` (${facts.join(", ")})`}${peer.brief === "" ? "" : `: ${peer.brief}`}`;
	};
	const others = cells.filter((cell) => !cell.mine);
	const whole =
		others.length === 0
			? ""
			: `\nCells you reach: ${TOOLS.assign} to a cell's name gives it a task that one of it answers for all, ${TOOLS.message} tells everyone in it.\n${others
					.map(
						({ name, agents, goal }) =>
							`- ${name} (${agents.length === 0 ? "nobody yet" : agents.join(", ")})${goal === "" ? "" : `: ${goal}`}`,
					)
					.join("\n")}`;
	return `Agents you reach${me.operator ? "" : " (over uplinks, or as your cell)"}:\n${peers.map(line).join("\n")}${whole}`;
}

/** The notes it sees, by who else does: what is meant for it stands apart from what everyone knows. */
function notesText({ notes, may }: Desk): string {
	const line = ({ name, kind, thing, scope, linked, knownTo }: Desk["notes"][number]) =>
		`- ${name} (${kind === "pi.markdown-documents.document" ? "document" : kind} ${thing}${linked && scope === "global" ? ", global" : ""})${knownTo.length === 0 ? "" : `, seen by ${listed(knownTo)}`}`;
	const group = (title: string, some: Desk["notes"]) =>
		some.length === 0 ? [] : [`${title}:\n${some.map(line).join("\n")}`];
	const others = notes.filter(({ linked }) => !linked);
	return [
		`Notes are shared memory, such as context, a roadmap, tasks or ideas. The person and every agent that sees one read and edit it; the pi__markdown_documents__document tools do that for a document.${
			notes.some(({ scope }) => scope === "global")
				? may.globals
					? " What you change in a global one, agents in every project read."
					: " Changing a global one is the person's: you read it, and can tell them what should change."
				: ""
		}`,
		...group(
			"With an uplink to you",
			notes.filter(({ linked }) => linked),
		),
		...group(
			"For everyone on this grid",
			others.filter(({ scope }) => scope === "grid"),
		),
		...group(
			"Global, for every agent on every grid, in other projects too",
			others.filter(({ scope }) => scope === "global"),
		),
		...group(
			"For those an uplink joins to them, and for operators",
			others.filter(({ scope }) => scope === "linked"),
		),
	].join("\n");
}

/** An operator is an agent that can spawn others and arrange the grid: an ability, said as one, with no job in it. */
function operatorText({ sectors, may }: Desk, space: string): string {
	const all = sectors.map(
		(sector) =>
			`- ${sector.name}${sector.branch === "" ? "" : ` (branch ${sector.branch})`}${sector.state === "ready" ? "" : `, ${sector.state}`}${sector.report === "" ? "" : `: ${sector.report}`}`,
	);
	return [
		`You are an operator: you can ${may.spawn ? "spawn agents and " : ""}arrange the grid, and you reach every agent and cell on it, in any sector, without an uplink. That is an ability, not a job. Work alone, with the agents there are or with a crew you put together, as your role, your brief and the person want it. What you can do:`,
		[
			may.spawn
				? `- Spawn agents with ${TOOLS.spawn}: each has the role and the brief you give it, and the sector, cell, model and effort you choose. ${may.atMost > 0 ? `This grid may have ${may.atMost} agents and has ${may.agents}.` : "A small model does for simple work."}`
				: "- Adding agents is the person's here: if you want another, tell them whom and what for.",
			`- Open sectors with ${TOOLS.openSector}: each is a grid of its own in this project, ${may.spawn ? "to spawn agents in or move them to" : "to move agents to"}. It can have a git worktree, a branch in a folder of its own, which keeps apart what would get in each other's way: features built at the same time, two attempts at one problem, a risky change. Or it shares the project's folder.`,
			"- Make cells (make_cell in scripts): agents in one all reach each other, and you can give a cell a goal, notes, and a task as a whole. An operator leads a cell from outside it.",
			may.merge
				? "- Merge a sector into the project's branch."
				: "- Merging a sector is the person's: you can tell them one is ready.",
			may.push
				? may.merge
					? "- Push the project's branch, or have a sector go up as a pull request. Never force-push."
					: "- A sector's agents may push its branch and open a pull request. Pushing the project's own branch is the person's."
				: "- Pushing is the person's too, unless they ask you to.",
			`- In scripts, under \`${space}\` (api("${space}") lists it): see everyone (roster) and what one does now (check), add and cut uplinks (of agents, cells and notes), change, move and dismiss agents, make notes and say who sees them (add_note, change_note), look at the sectors' git state (inspect), commit and close sectors, ${may.spawn ? "run protocols, " : ""}set daemons, which send an agent or you a prompt by the clock, and save the crew as a protocol (save_protocol) if the person wants it again.`,
		].join("\n"),
		`Sectors now:\n${all.join("\n")}`,
	].join("\n\n");
}
