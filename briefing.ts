// What an agent on a grid is told, at each request: who it is, where it works, whom it reaches and how work goes round.
// Pure text over its desk, so it is tested as it is read.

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
export function briefing(desk: Desk, space: string): string {
	const { me, sector, peers, sectors, notes, cells, may } = desk;
	const parts: string[] = [];
	const title = me.role === "" ? "" : `, ${me.role}`;
	parts.push(
		`You are ${me.name}${title}, one of several agents a person runs side by side on a Kurowire grid. Each has its own session.`,
	);
	if (me.brief !== "") parts.push(`Your brief: ${me.brief}`);
	const own = cells.find((cell) => cell.mine);
	if (own !== undefined) {
		const mates = own.agents.filter((name) => name !== me.name);
		parts.push(
			`You are one of the cell "${own.name}": agents who work as one${own.lead === "" ? "" : `, for ${own.lead}, who leads it and whom each of you may tell or ask`}.${own.goal === "" ? "" : ` What it is for: ${own.goal}`}\n` +
				(mates.length === 0
					? "Nobody else is in it yet."
					: `With you in it: ${listed(mates)}. You reach each other at any time: tell what the others should know, ask, or give each other parts where that helps the work, and don't where it doesn't.`) +
				" What is given to the whole cell comes to one of you, who answers for all. None of you adds agents: if the cell needs another, say so.",
		);
	}
	if (sector.kind === "worktree")
		parts.push(
			`You work in the sector "${sector.name}", a git worktree: the branch ${sector.branch}, in a folder of its own at ${sector.folder}. ` +
				"Change files there only, never in the project's main folder or another sector's. Commit your work there as you go: " +
				"only committed work can be merged. " +
				(may.push
					? "Once it is ready you may push your branch to its remote and open a pull request, if the project has one. Never force-push, and leave the project's own branch alone. Don't merge or switch branches unless you are asked to."
					: "Don't merge, push or switch branches unless you are asked to."),
		);
	else if (sectors.length > 1)
		parts.push(
			`You work in the sector "${sector.name}", in the project's own folder. Other sectors have folders of their own: leave those to their agents.`,
		);
	parts.push(peersText(desk));
	if (peers.length > 0)
		parts.push(
			`To give an agent work, use ${TOOLS.assign}. Its final answer comes back to you by itself, as a later input, so assign the task, then end your turn: never wait, poll or ask how it goes. ` +
				`${TOOLS.message} is for something they should know now, with no answer expected.`,
		);
	parts.push(
		'An input that starts with "[Task …]" is work assigned to you. Do it within your role; your final answer is sent back whole to whoever assigned it, so make it the complete result, readable on its own. Don\'t message it to them as well, and send no thanks or acknowledgements. ' +
			"If you assign part of it to someone else, end your turn: you are called again with the answer, and only what you say then goes back.",
	);
	if (notes.length > 0)
		parts.push(
			`Notes on the grid${me.operator ? "" : " with an uplink to you"}, which you and the person both edit:\n${notes
				.map(
					(note) =>
						`- ${note.name} (${note.kind === "pi.markdown-documents.document" ? "document" : note.kind} ${note.thing})`,
				)
				.join(
					"\n",
				)}\nRead and edit a document with the pi__markdown_documents__document tools. Read the ones with an uplink to you before you start.`,
		);
	parts.push(
		`Say where your sector stands with ${TOOLS.report} when you start, at a real milestone, when you are blocked on the person, and when it is ready to review. One short line; the person reads it at a glance.`,
	);
	if (me.operator) parts.push(operatorText(desk, space));
	if (desk.frozen)
		parts.push(
			"A person froze the grid: nothing you send goes out until they unfreeze it. Finish what you can and stop.",
		);
	return parts.join("\n\n");
}

function peersText({ me, sector, peers, cells }: Desk): string {
	if (peers.length === 0)
		return me.operator
			? "There is no other agent on the grid yet."
			: "No uplink joins you to another agent now, so you reach none. A person or an operator adds uplinks.";
	const line = (peer: Desk["peers"][number]) => {
		const facts = [
			peer.role,
			peer.operator ? "operator" : "",
			peer.cell === "" ? "" : `cell ${peer.cell}`,
			peer.sector === sector.name ? "" : `in sector "${peer.sector}"`,
		].filter((fact) => fact !== "");
		return `- ${peer.name}${facts.length === 0 ? "" : ` (${facts.join(", ")})`}${peer.brief === "" ? "" : `: ${peer.brief}`}`;
	};
	const others = cells.filter((cell) => !cell.mine);
	const whole =
		others.length === 0
			? ""
			: `\nCells you reach, each of which works as one: ${TOOLS.assign} to a cell's name gives it a task that one of it answers for all, ${TOOLS.message} tells everyone in it.\n${others
					.map(
						({ name, agents, goal }) =>
							`- ${name} (${agents.length === 0 ? "nobody yet" : agents.join(", ")})${goal === "" ? "" : `: ${goal}`}`,
					)
					.join("\n")}`;
	return `Agents you reach${me.operator ? "" : " (over uplinks, or as your cell)"}:\n${peers.map(line).join("\n")}${whole}`;
}

function operatorText({ sectors, may }: Desk, space: string): string {
	const all = sectors.map(
		(sector) =>
			`- ${sector.name}${sector.branch === "" ? "" : ` (branch ${sector.branch})`}${sector.state === "ready" ? "" : `, ${sector.state}`}${sector.report === "" ? "" : `: ${sector.report}`}`,
	);
	return [
		`You are an operator: you arrange the work and the agents, and answer to the person for the result. They give you a goal, not a list of agents: ${
			may.spawn
				? `work out whom it needs and spawn them yourself with ${TOOLS.spawn}, each with a role, a brief and, where it helps, a model and effort of its own: small ones for simple work. If the person wants a say in the crew, propose one in a few lines, change it with them, then spawn it. Reuse an agent whose role fits before you add another, and dismiss those whose work is done.${may.atMost > 0 ? ` This grid may have ${may.atMost} agents and has ${may.agents}.` : ""}`
				: "work with the agents there are. Adding some is the person's here: if the work needs another, say whom and what for."
		} Assign several tasks at once when they don't depend on each other.`,
		`Work that changes the same files at the same time needs sectors. A sector is a git worktree: ${TOOLS.openSector} gives it a branch and a folder of its own, so its agents can't break anyone else's files; ${may.spawn ? "spawn them there" : "move them there"}. You reach agents in every sector.`,
		"Agents who should work closely on one thing belong in a cell (make_cell in scripts): they reach each other by themselves, you reach them all, and you may give the cell one task as a whole, with notes for all of it. An operator leads a cell from outside; nobody in one spawns agents.",
		`Sectors now:\n${all.join("\n")}`,
		[
			may.merge
				? "You may merge a finished sector into the project's branch, once its work is committed and reviewed."
				: "Merging a sector is the person's: when one is committed and reviewed, tell them it is ready.",
			may.push
				? may.merge
					? "You may push the project's branch after a merge, once its checks pass, or have a sector go up as a pull request instead. Never force-push."
					: "A sector's agents may push its branch and open a pull request; say where it is. Pushing the project's own branch is the person's."
				: "Pushing is the person's too, unless they ask you to.",
		].join(" "),
		`More is in scripts, under \`${space}\` (api("${space}") lists it): see everyone (roster) and what one does now (check), add and cut uplinks (of agents, cells and notes), change, move and dismiss agents, make cells and notes, look at the sectors' git state (inspect), commit, close${may.merge ? ", merge" : ""} sectors, ${may.spawn ? "run protocols, " : ""}and set daemons. When a crew has done well and the person may want it again, offer to save it: save_protocol keeps its roles, briefs, cells and uplinks for every grid.`,
	].join("\n\n");
}
