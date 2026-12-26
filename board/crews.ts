// Who leads whom on a grid, and who goes out of sight with a crew that is folded away.

import { joined, membersOf, type OnGrid } from "../board.ts";
import type { Agent } from "../shapes.ts";

type Crews = Pick<OnGrid, "agents" | "cells" | "links">;

/** Whom agent `id` leads: those it spawned, and for an operator the agents nobody spawned that an uplink joins to it. */
export function crewOf(board: Crews, id: string): Agent[] {
	const me = board.agents.find((agent) => agent.id === id);
	if (me === undefined) {
		return [];
	}
	const there = new Set<string>(board.agents.map((agent) => agent.id));
	return board.agents.filter((other) => {
		if (other.id === id) {
			return false;
		}
		if (other.spawner !== null && there.has(other.spawner)) {
			return other.spawner === id;
		}
		return me.operator && !other.operator && joined(board, id, other.id);
	});
}

/** Each agent that leads others, with all below it, theirs included. */
export function crewsOf(board: Crews): ReadonlyMap<string, readonly string[]> {
	const direct = new Map(
		board.agents.flatMap(({ id }) => {
			const crew = crewOf(board, id).map((agent) => agent.id as string);
			return crew.length === 0 ? [] : [[id as string, crew] as const];
		}),
	);
	const below = (id: string, seen: Set<string>): Set<string> => {
		for (const each of direct.get(id) ?? []) {
			if (!seen.has(each)) {
				seen.add(each);
				below(each, seen);
			}
		}
		return seen;
	};
	return new Map([...direct.keys()].map((id) => [id, [...below(id, new Set([id]))].filter((each) => each !== id)]));
}

/** Each agent that is led, with everyone who leads it. */
function leadersOf(board: Crews): ReadonlyMap<string, readonly string[]> {
	const leaders = new Map<string, string[]>();
	for (const { id } of board.agents) {
		for (const member of crewOf(board, id)) {
			leaders.set(member.id, [...(leaders.get(member.id) ?? []), id]);
		}
	}
	return leaders;
}

/** The agents all of whose leaders are folded, or away themselves. */
function ledAway(board: Crews, folded: readonly string[]): Set<string> {
	const away = new Set<string>();
	const leaders = [...leadersOf(board)];
	const gone = (id: string) => folded.includes(id) || away.has(id);
	// Again while it takes someone along: a folded operator's operator has a crew of its own.
	let more = true;
	while (more) {
		const next = leaders.filter(([id, over]) => !away.has(id) && over.every(gone));
		for (const [id] of next) {
			away.add(id);
		}
		more = next.length > 0;
	}
	return away;
}

/**
 * Who is folded away while the crews of `folded` are: everyone all of whose leaders are folded, or away themselves, and
 * the cells they are all of.
 */
export function awayIn(board: Crews, folded: readonly string[]): ReadonlySet<string> {
	const away = ledAway(board, folded);
	// A cell goes as one, or stays with all who are in it.
	for (const { id, spawner } of board.cells) {
		const members = membersOf(board, id);
		const led = spawner !== null && (folded.includes(spawner) || away.has(spawner));
		if (members.length === 0 ? led : members.every((agent) => away.has(agent.id))) {
			away.add(id);
			continue;
		}
		for (const agent of members) {
			away.delete(agent.id);
		}
	}
	return away;
}
