// Everything that can be done with the grid, made once: what its cards and dialogs are given (`Acts`), and what only the
// grid's own parts use.

import { BACKGROUND_CONTEXT, type SessionId, uuidv7, withTicks } from "@earendil-works/pi-roam/v1";
import { AgentConversation, ROOT_MAIN } from "@earendil-works/pi-roam/v1/sessions";
import type { PointerEvent } from "react";
import { isWaiting } from "../board/daemons.ts";
import type { Point } from "../geometry.ts";
import { type Acts, type Doing, doing } from "../kurowire.ts";
import { pressUndrawn, putOnQuestion } from "./caret.ts";
import { cellStepsOf } from "./cell-steps.ts";
import { putSessionsOf } from "./coming.ts";
import { moveCards } from "./gestures.ts";
import { groupStepsOf } from "./group-steps.ts";
import { afterDrawing, layoutOf } from "./layout.ts";
import { leavingStepsOf } from "./leaving-steps.ts";
import { Pointer, select } from "./pointer.ts";
import { NONE, run, type Scene } from "./scene.ts";
import { stepsOf } from "./steps.ts";
import { type View, viewOf } from "./view.ts";

export type Hands = ReturnType<typeof handsOf>;

/** `look`: reads the sectors' git state again. */
export function handsOf(scene: Scene, look: Acts["look"]) {
	const view = viewOf(scene);
	const steps = stepsOf(scene);
	const leaving = leavingStepsOf(scene, view, steps);
	const cells = cellStepsOf(scene, steps);
	const groups = groupStepsOf(scene, steps);
	const layout = layoutOf(scene, view, steps);
	const all = { ...steps, ...cells, ...groups, ...leaving };
	const pointer = new Pointer(scene, all);
	const acts: Acts = {
		grab: pointer.grab,
		select: (ids, add) => select(scene, ids, add),
		pick: (id) => {
			scene.setSelected(id === undefined ? NONE : new Set([id]));
			scene.setPicking(true);
		},
		open: scene.setDialog,
		focus: scene.setFocused,
		show: view.show,
		answer: ({ sector, id }) => {
			view.show(sector, id);
			putOnQuestion(scene, id);
		},
		remove: leaving.remove,
		putOn: leaving.putOn,
		putSessions: putSessionsOf(scene, view, steps, leaving),
		link: (a, b) => void steps.link(a, b),
		unlink: (a, b) => void steps.unlink(a, b),
		scope: steps.setScope,
		move: leaving.move,
		cell: (ids) => cells.group(ids),
		ungroup: (cell) => cells.ungroup(cell),
		groupNotes: (ids, into) => void groups.groupNotes(ids, into === undefined ? {} : { into }),
		takeOutNotes: (ids) => void groups.takeOutNotes(ids),
		orderNote: groups.orderNote,
		ungroupNotes: (group) => void groups.ungroupNotes(group),
		renameGroup: (group, name) => void groups.renameGroup(group, name),
		moveNotes: (ids, to) => void groups.moveNotes(ids, to),
		tint: (ids, tint) => void groups.tint(ids, tint),
		letOut: (ids) => void cells.leave(scene.now().data.agents.filter(({ id }) => ids.includes(id))),
		stop: (ids) => scene.setDialog({ kind: "stop", ids }),
		freeze: (frozen) => void freeze(scene, frozen),
		run: (call, done) => run(scene, call, done),
		say: (text, undo, act) => scene.say(text, { undo, act }),
		keep: (text) => scene.say(text, { kept: true }),
		collapse: layout.collapseCards,
		collapseAll: layout.collapseEvery,
		foldCrew: layout.foldCrew,
		hint: scene.setHinting,
		reach: view.reach,
		read: view.read,
		write: view.write,
		tell: (ids, text) => write(scene, ids, text),
		pressUndrawn: (id, event) => pressUndrawn(scene, id, event),
		look,
		fit: () => afterDrawing(() => view.showAll()),
		showAll: () => view.showAll(),
		tidy: () => void layout.tidy(),
	};
	return {
		acts,
		view,
		steps,
		layout,
		pointer,
		/** Lifts card `id` as a finger does on a phone: alone, or with those that were picked with it. */
		lift: (id: string, event: PointerEvent, aims: Point) => {
			const { selected } = scene.now();
			return moveCards(scene, all, event, { ids: selected.has(id) ? [...selected] : [id], press: id, aims });
		},
		isBusy: () => pointer.busy || scene.pinching.current,
		showNext: () => showNext(scene, view),
	};
}

/** Holds what the agents send each other, or lets it go on. */
async function freeze(scene: Scene, frozen: boolean): Promise<void> {
	const done = await run(scene, (edit, ctx) => edit.setSettings({ frozen }, ctx));
	if (done && frozen) {
		scene.say("Frozen: what agents send each other waits");
	}
}

/** Shows the next agent that waits for the person, after the one selected. */
function showNext(scene: Scene, { show }: View): void {
	const { now, say, statuses } = scene;
	const { data, edit, selected } = now();
	const waiting = data.agents.filter(({ id }) => WAITS.has(doing({ data, statuses }, id).tone));
	const at = waiting.findIndex(({ id }) => selected.has(id));
	if (at === waiting.length - 1 && edit !== undefined && data.daemons.some(isWaiting)) {
		// After the last of them, what a daemon waits for; then the first again.
		scene.setSelected(NONE);
		scene.setDialog({ kind: "daemons" });
		return;
	}
	const next = waiting[(at + 1) % waiting.length];
	if (next === undefined) {
		say("No agent needs you now");
	} else {
		show(next.sector, next.id);
		if (doing({ data, statuses }, next.id).tone === "needs") {
			putOnQuestion(scene, next.id);
		}
	}
}
/** How an agent does that a person should have a look at. */
export const WAITS: ReadonlySet<Doing["tone"]> = new Set(["needs", "failed", "answered"]);

/** Sends the person's own words to agents, as each one's composer would. */
export async function write(scene: Scene, ids: readonly SessionId[], text: string): Promise<void> {
	const { now, say, statuses } = scene;
	const { host } = now();
	const sent = await Promise.allSettled(
		ids.map((session) =>
			host.root(async (ctx) => {
				const conversation = (statuses.of(session).main ?? ROOT_MAIN) as typeof ROOT_MAIN;
				const feed = withTicks(await ctx.get(AgentConversation, { session, conversation }), "send");
				if (feed === undefined) {
					throw new Error("You may not write to this agent");
				}
				await feed.submit({ parts: [text], whenBusy: "followUp", requestId: uuidv7() }, ctx);
			}, BACKGROUND_CONTEXT),
		),
	);
	const failed = sent.filter(({ status }) => status === "rejected").length;
	if (failed > 0) {
		say(`${failed === 1 ? "One message wasn't" : `${failed} messages weren't`} sent`, { bad: true });
	}
}
