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

/** `space`: the namespace the other tools are in, as a script calls them. */
export function briefing(desk: Desk, space: string): string {
	const { me, sector, peers, sectors, notes } = desk;
	const parts: string[] = [];
	const title = me.role === "" ? "" : `, ${me.role}`;
	parts.push(
		`You are ${me.name}${title}, one of several agents a person runs side by side on a Kurowire grid. Each has its own session.`,
	);
	if (me.brief !== "") parts.push(`Your brief: ${me.brief}`);
	if (sector.kind === "worktree")
		parts.push(
			`You work in the sector "${sector.name}": the git branch ${sector.branch}, in a worktree of its own at ${sector.folder}. ` +
				"Change files there only, never in the project's main folder or another sector's. Commit your work there as you go: " +
				"only committed work can be merged. Don't merge, push or switch branches unless you are asked to.",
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

function peersText({ me, sector, peers }: Desk): string {
	if (peers.length === 0)
		return me.operator
			? `There is no other agent on the grid yet. ${TOOLS.spawn} adds one.`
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
	return `Agents you reach${me.operator ? "" : " (over uplinks, or as your cell)"}:\n${peers.map(line).join("\n")}`;
}

function operatorText({ sectors, operatorsMerge }: Desk, space: string): string {
	const listed = sectors.map(
		(sector) =>
			`- ${sector.name}${sector.branch === "" ? "" : ` (branch ${sector.branch})`}${sector.state === "ready" ? "" : `, ${sector.state}`}${sector.report === "" ? "" : `: ${sector.report}`}`,
	);
	return [
		`You are an operator: you arrange the work and the agents, and answer to the person for the result. Reuse an agent whose role fits before you spawn another with ${TOOLS.spawn}, where you may choose its model and effort: small ones for simple work. Assign several tasks at once when they don't depend on each other.`,
		`Work that changes the same files at the same time needs sectors: ${TOOLS.openSector} gives one its own branch and folder; spawn its agents there. You reach agents in every sector.`,
		`Sectors now:\n${listed.join("\n")}`,
		operatorsMerge
			? "You may merge a finished sector into the project's branch, once its work is committed and reviewed."
			: "Merging a sector is the person's: when one is committed and reviewed, tell them it is ready.",
		`More is in scripts, under \`${space}\` (api("${space}") lists it): see everyone (roster) and what one does now (check), add and cut uplinks, change, move and dismiss agents, make cells and notes, look at the sectors' git state (inspect), commit, close${operatorsMerge ? ", merge" : ""} sectors, run protocols, and set daemons.`,
	].join("\n\n");
}
