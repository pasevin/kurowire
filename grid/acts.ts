// Everything that can be done with the grid, made once: what its cards and dialogs are given (`Acts`), and what only the
// grid's own parts use.

import { BACKGROUND_CONTEXT, type SessionId, uuidv7, withTicks } from "@earendil-works/pi-roam/v1";
import { AgentConversation, ROOT_MAIN } from "@earendil-works/pi-roam/v1/sessions";
import { type Acts, type Doing, doing } from "../kurowire.ts";
import { cellStepsOf } from "./cell-steps.ts";
import { afterDrawing, layoutOf } from "./layout.ts";
import { Pointer, select } from "./pointer.ts";
import { run, type Scene } from "./scene.ts";
import { stepsOf } from "./steps.ts";
import { type View, viewOf } from "./view.ts";

export type Hands = ReturnType<typeof handsOf>;

/** `look`: reads the sectors' git state again. */
export function handsOf(scene: Scene, look: () => void) {
	const view = viewOf(scene);
	const steps = stepsOf(scene, view);
	const cells = cellStepsOf(scene, steps);
	const layout = layoutOf(scene, view, steps);
	const pointer = new Pointer(scene, { ...steps, ...cells });
	const acts: Acts = {
		grab: pointer.grab,
		select: (ids, add) => select(scene, ids, add),
		open: scene.setDialog,
		focus: scene.setFocused,
		show: view.show,
		remove: (ids, archive) => void steps.remove(ids, archive),
		link: (a, b) => void steps.link(a, b),
		unlink: (a, b) => void steps.unlink(a, b),
		scope: (id, to, leave) => void steps.setScope(id, to, leave),
		move: (ids, sector) => void steps.move(ids, sector),
		cell: (ids) => void cells.group(ids),
		ungroup: (cell) => void cells.ungroup(cell),
		letOut: (ids) => void cells.leave(scene.now().data.agents.filter(({ id }) => ids.includes(id))),
		stop: (ids) =>
			void run(
				scene,
				(edit, ctx) => edit.stop({ ids: [...ids] }, ctx),
				ids.length === 1 ? "Stopped" : `${ids.length} agents stopped`,
			),
		run: (call, done) => run(scene, call, done),
		say: (text, undo, act) => scene.say(text, { undo, act }),
		collapse: layout.collapseCards,
		collapseAll: layout.collapseEvery,
		foldCrew: layout.foldCrew,
		hint: scene.setHinting,
		read: view.read,
		write: view.write,
		look,
		fit: () => afterDrawing(() => view.showAll()),
	};
	return { acts, view, steps, layout, pointer, isBusy: () => pointer.busy, showNext: () => showNext(scene, view) };
}

/** Shows the next agent that waits for the person, after the one selected. */
function showNext({ now, say, statuses }: Scene, { show }: View): void {
	const { data, selected } = now();
	const waiting = data.agents.filter(({ id }) => WAITS.has(doing({ data, statuses }, id).tone));
	const at = waiting.findIndex(({ id }) => selected.has(id));
	const next = waiting[(at + 1) % waiting.length];
	if (next === undefined) {
		say("No agent needs you now");
	} else {
		show(next.sector, next.id);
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
