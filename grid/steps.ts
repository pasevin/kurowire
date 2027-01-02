// What a person does to the grid and can take back. Each goes to the server at once, and says so where it isn't plain to
// see. One that would end something under way, which no undo brings back, asks first. What it needs of the grid it reads as
// it runs.

import type { Placed } from "../geometry.ts";
import type { Question } from "../kurowire.ts";
import type { NoteScope } from "../shapes.ts";
import { pairOf, type Step } from "../stores/undo.ts";
import { NONE, run, type Scene } from "./scene.ts";

/** Whether none of `ids` is on the grid any more: closed with their sector, or taken off by somebody else. */
export const areGone =
	({ now }: Scene, ids: readonly string[]) =>
	(): boolean => {
		const { agents, cells, groups, pins } = now().data;
		return ![...agents, ...cells, ...groups, ...pins].some(({ id }) => ids.includes(id));
	};

export type Steps = ReturnType<typeof stepsOf>;

export function stepsOf(scene: Scene) {
	const { boxes, history, now, say, setDialog } = scene;
	const call = (doIt: Parameters<typeof run>[1]) => run(scene, doIt);
	/** Does `one`, or `first` as it is done for the first time, keeps it to take back, and says so in the words of `said`. */
	const step = async (
		one: Step,
		said?: () => string,
		first = one.redo as () => Promise<boolean>,
	): Promise<boolean> => {
		const done = await history.do(one, first);
		if (done && said !== undefined) {
			say(said(), { step: one });
		}
		return done;
	};
	/** Does `then`, once the person said yes to `question`, where there is one. */
	const whenSure = (question: Question | undefined, then: () => Promise<unknown>): void => {
		if (question === undefined) {
			void then();
		} else {
			setDialog({ ...question, yes: () => void then() });
		}
	};

	/** Takes `one` back, or does it again. Refused, it said why. */
	const go = async (way: "undo" | "redo", one: Step): Promise<void> => {
		const done = await history[way](one);
		if (done !== false) {
			const words = way === "undo" ? "Undone" : "Done again";
			say(typeof done === "string" ? `${words}, but ${done}` : `${words}: ${one.label}`);
		}
	};
	const ask = async (way: "undo" | "redo", one = history.next(way)): Promise<void> => {
		if (one === undefined) {
			say(`Nothing to ${way}`);
			return;
		}
		whenSure(await one.asks?.[way]?.(), () => go(way, one));
	};
	const undo = (one?: Step) => ask("undo", one);
	const redo = () => ask("redo");

	/** Puts cards where they were dragged, for good; they are there meanwhile. Tidied up one sees them go. */
	const place = async (
		to: readonly Placed[],
		from: readonly Placed[],
		label: "Move" | "Resize" | "Tidy up",
	): Promise<void> => {
		// Its size goes along only where that is what changed: a collapsed card keeps the one it opens at.
		const put = (all: readonly Placed[], grown: ReadonlySet<string> = NONE) =>
			call((edit, ctx) =>
				edit.place(
					{
						boxes: all.map(({ id, x, y, w, h }) => ({
							id,
							x,
							y,
							...(label === "Resize" ? { w, h, grows: grown.has(id) } : {}),
						})),
					},
					ctx,
				),
			);
		// Back at the size it had by itself, a note grows on.
		const growing = new Set(now().data.pins.flatMap(({ id, grows }) => (grows ? [id] : [])));
		if (label === "Tidy up") {
			boxes.go(to);
		} else {
			boxes.drag(to);
		}
		const ids = to.map(({ id }) => id);
		const one: Step = {
			label,
			on: () => ids.map((id) => `at ${id}`),
			redo: () => put(to),
			undo: () => put(from, growing),
			isOver: areGone(scene, ids),
		};
		// A phone has no key that takes it back.
		await step(one, label === "Tidy up" && now().isPhone ? () => "Tidied up" : undefined);
		// One that was moved on meanwhile, as by an arrow held down, stays where that has it.
		boxes.drop(to.flatMap((box) => (boxes.of(box.id) === box ? [box.id] : [])));
	};

	/**
	 * Says who sees note `id`. It asks first where every project's agents would see it, or other projects' grids lose it: as
	 * it is done, and as it is undone or done again.
	 */
	const setScope = (id: string, to: NoteScope): void => {
		const { groups, pins } = now().data;
		const pin = [...pins, ...groups].find((each) => each.id === id);
		if (pin === undefined || pin.scope === to) {
			return;
		}
		const { scope: from, name }: { readonly scope: NoteScope; readonly name: string } = pin;
		const question = (scope: NoteScope, others: number): Question => ({ kind: "scope", id, scope, others });
		const asks = (scope: NoteScope) => () => (scope === "global" ? question(scope, 0) : undefined);
		/** Whether the grids that would lose it may. */
		let leave = false;
		/**
		 * The server knows how many there are: with some, nothing is done until the person said yes (`null`), and then it is
		 * `again`.
		 */
		const put = async (scope: NoteScope, again: () => Promise<unknown>): Promise<boolean | null> => {
			let others = 0;
			const done = await call(async (edit, ctx) => {
				({ others } = await edit.setScope({ id, scope, leave }, ctx));
			});
			leave = false;
			if (others > 0) {
				whenSure(question(scope, others), () => {
					leave = true;
					return again();
				});
				return null;
			}
			return done;
		};
		const one: Step = {
			label: "Change who sees it",
			on: () => [id],
			undo: () => put(from, () => go("undo", one)),
			redo: () => put(to, () => go("redo", one)),
			asks: { undo: asks(from), redo: asks(to) },
			isOver: areGone(scene, [id]),
		};
		const start = (): Promise<boolean> =>
			step(
				one,
				() => SEEN[to](name),
				async () => (await put(to, start)) === true,
			);
		whenSure(asks(to)(), start);
	};

	return { undo, redo, call, step, whenSure, place, ...uplinksOf({ call, step }), setScope };
}

/** Uplinks drawn and cut. */
function uplinksOf({
	call,
	step,
}: {
	readonly call: (doIt: Parameters<typeof run>[1]) => ReturnType<typeof run>;
	readonly step: (one: Step, said?: () => string) => Promise<boolean>;
}) {
	const joining = (a: string, b: string) => ({
		on: () => [pairOf(a, b)],
		needs: [a, b],
		join: () => call((edit, ctx) => edit.link({ a, b }, ctx)),
		cut: () => call((edit, ctx) => edit.unlink({ a, b }, ctx)),
	});
	const link = (a: string, b: string) => {
		const { join, cut, ...uplink } = joining(a, b);
		return step({ label: "Uplink", ...uplink, redo: join, undo: cut });
	};
	const unlink = (a: string, b: string) => {
		const { join, cut, ...uplink } = joining(a, b);
		return step({ label: "Cut uplink", ...uplink, redo: cut, undo: join }, () => "Uplink cut");
	};
	/** Uplinks all of `ids` with each other. */
	const linkAll = (ids: readonly string[]): void => {
		for (const [index, a] of ids.entries()) {
			for (const b of ids.slice(index + 1)) {
				void link(a, b);
			}
		}
	};
	return { link, unlink, linkAll };
}

/** What is said of a note once others see it. */
const SEEN: Readonly<Record<NoteScope, (name: string) => string>> = {
	global: (name) => `Agents on every grid can read ${name} now`,
	grid: (name) => `Every agent on this grid sees ${name} now`,
	linked: (name) => `Only linked agents see ${name} now`,
};
