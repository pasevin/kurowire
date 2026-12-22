// What an agent on a canvas is told, at each request: who it is, where it works, whom it reaches and how work goes
// round. Pure text over its desk, so it is tested as it is read.

import type { Desk } from "./contract.ts";

export const TOOLS = {
	handOff: "hand_off",
	message: "message_agent",
	report: "report_status",
	recruit: "recruit_agent",
	openTrack: "open_track",
} as const;

/** `space`: the namespace the other tools are in, as a script calls them. */
export function briefing(desk: Desk, space: string): string {
	const { me, track, peers, tracks, notes } = desk;
	const parts: string[] = [];
	const title = me.role === "" ? "" : `, ${me.role}`;
	parts.push(
		`You are ${me.name}${title}, one of several agents a person runs side by side on a Relay canvas. Each has its own session.`,
	);
	if (me.brief !== "") parts.push(`Your brief: ${me.brief}`);
	if (track.kind === "worktree")
		parts.push(
			`You work on the track "${track.name}": the git branch ${track.branch}, in a worktree of its own at ${track.folder}. ` +
				"Change files there only, never in the project's main folder or another track's. Commit your work there as you go: " +
				"only committed work can be landed. Don't merge, push or switch branches unless you are asked to.",
		);
	else if (tracks.length > 1)
		parts.push(
			`You work on the track "${track.name}", in the project's own folder. Other tracks have folders of their own: leave those to their agents.`,
		);
	parts.push(peersText(desk));
	if (peers.length > 0)
		parts.push(
			`To give an agent work, use ${TOOLS.handOff}. Its final answer comes back to you by itself, as a later input, so hand off, then end your turn: never wait, poll or ask how it goes. ` +
				`${TOOLS.message} is for something they should know now, with no answer expected.`,
		);
	parts.push(
		'An input that starts with "[Handoff …]" is work handed to you. Do it within your role; your final answer is sent back whole to whoever handed it to you, so make it the complete result, readable on its own. Don\'t message it to them as well, and send no thanks or acknowledgements. ' +
			"If you hand part of it on, end your turn: you are called again with the answer, and only what you say then goes back.",
	);
	if (notes.length > 0)
		parts.push(
			`Notes on the canvas${me.lead ? "" : " linked to you"}, which you and the person both edit:\n${notes
				.map(
					(note) =>
						`- ${note.name} (${note.kind === "pi.markdown-documents.document" ? "document" : note.kind} ${note.thing})`,
				)
				.join(
					"\n",
				)}\nRead and edit a document with the pi__markdown_documents__document tools. Read the ones linked to you before you start.`,
		);
	parts.push(
		`Say where your track stands with ${TOOLS.report} when you start, at a real milestone, when you are blocked on the person, and when it is ready to review. One short line; the person reads it at a glance.`,
	);
	if (me.lead) parts.push(leadText(desk, space));
	if (desk.paused)
		parts.push(
			"A person paused the canvas: nothing you send goes out until they resume it. Finish what you can and stop.",
		);
	return parts.join("\n\n");
}

function peersText({ me, track, peers }: Desk): string {
	if (peers.length === 0)
		return me.lead
			? `There is no other agent on the canvas yet. ${TOOLS.recruit} adds one.`
			: "No link joins you to another agent now, so you reach none. A person or a lead adds links.";
	const line = (peer: Desk["peers"][number]) => {
		const facts = [
			peer.role,
			peer.lead ? "lead" : "",
			peer.team === "" ? "" : `team ${peer.team}`,
			peer.track === track.name ? "" : `on track "${peer.track}"`,
		].filter((fact) => fact !== "");
		return `- ${peer.name}${facts.length === 0 ? "" : ` (${facts.join(", ")})`}${peer.brief === "" ? "" : `: ${peer.brief}`}`;
	};
	return `Agents you reach${me.lead ? "" : " (over links, or as your team)"}:\n${peers.map(line).join("\n")}`;
}

function leadText({ tracks, leadsLand }: Desk, space: string): string {
	const listed = tracks.map(
		(track) =>
			`- ${track.name}${track.branch === "" ? "" : ` (branch ${track.branch})`}${track.state === "ready" ? "" : `, ${track.state}`}${track.report === "" ? "" : `: ${track.report}`}`,
	);
	return [
		`You lead: you arrange the work and the agents, and answer to the person for the result. Reuse an agent whose role fits before you recruit another with ${TOOLS.recruit}. Hand off several pieces at once when they don't depend on each other.`,
		`Work that changes the same files at the same time needs tracks: ${TOOLS.openTrack} gives one its own branch and folder; recruit its agents there. You reach agents on every track.`,
		`Tracks now:\n${listed.join("\n")}`,
		leadsLand
			? "You may land a finished track into the project's branch, once its work is committed and reviewed."
			: "Landing a track is the person's: when one is committed and reviewed, tell them it is ready.",
		`More is in scripts, under \`${space}\` (api("${space}") lists it): see everyone (roster) and what one does now (check), link and unlink, change, move and dismiss agents, make teams and notes, look at the tracks' git state (inspect), commit, close${leadsLand ? ", land" : ""} tracks, apply blueprints, and set schedules.`,
	].join("\n\n");
}
