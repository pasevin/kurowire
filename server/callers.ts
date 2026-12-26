// Who calls: a person, or an agent; and what each may do on a grid.

import { type Caller, callerKeyOf, forbidden, type SessionId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { agentOf, type Board, frozen } from "../board.ts";
import type { Actor } from "../ops/site.ts";
import type { Root } from "../root.ts";
import type { Sponsor } from "../shapes.ts";

/** Who `caller` is on `board`: a person, or an operator for the person it was made one by; refused for any other agent. */
export function actorOf(board: Board, caller: Caller, from: WorkspaceId): Actor {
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
		throw frozen();
	}
	return { caller, sponsor: operator.sponsor, operator, from };
}

/** Whoever calls, as themselves: not as an operator of the grid. */
export const asThemselves = (caller: Caller, from: WorkspaceId): Actor => ({
	caller,
	sponsor: sponsorOf(caller),
	operator: null,
	from,
});

/** Whom `caller` makes things for: itself. */
export function sponsorOf(caller: Caller): Sponsor {
	if (caller.kind === "person") {
		return { kind: "person", person: caller.person };
	}
	return { kind: "agent", session: sessionOfAgent(caller) };
}

export function sessionOfAgent(caller: Caller): SessionId {
	if (caller.kind !== "agent") {
		throw forbidden("kurowire: only an agent on the grid does this");
	}
	return caller.session;
}

export const notHere = () => forbidden("kurowire: you are not on this grid any more");

/** Refuses an agent on no grid that may not do so in the project itself: make sessions there. */
export async function checkMakes(place: WorkspaceId, caller: Caller, root: Root): Promise<void> {
	if (!(await mayMake(place, caller, root))) {
		throw forbidden("kurowire: that needs Editor in the grid's project (a person may, on the grid itself)");
	}
}

/** Refuses an operator that works for one who may not make things for the whole Pi. */
export async function checkKeeps(sponsor: Sponsor, pi: WorkspaceId, root: Root): Promise<void> {
	if (!(await mayMake(pi, sponsor, root))) {
		throw forbidden(
			"kurowire: saving for every grid is the person's: they do it with Save as protocol, in the dock's menu",
		);
	}
}

/** Whether `who` may make things in `place` by themselves. */
async function mayMake(place: WorkspaceId, who: Caller | Sponsor, root: Root): Promise<boolean> {
	const things = await root.get(Things, {});
	const answer = await things.answerOf({ workspace: place, thing: place, callerKey: callerKeyOf(who) }, root);
	return answer?.ticks.includes("make") === true;
}
