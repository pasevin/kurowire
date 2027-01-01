// What notes on the move join if they are let go now: a group or a note that the pointer is on, or that the held one covers
// a good part of. The page says so at once, and no longer once they are moved on: letting go is what counts. Laid side by
// side, or a corner over a corner, they stay by themselves.

import type { PointerEvent } from "react";
import { inside, overlap, type Placed, type Point } from "../geometry.ts";
import type { Scene } from "./scene.ts";

/** How much of the smaller of two one has to cover: one lays a note over another by its head, whatever the pointer is on. */
const COVERS = 0.4;

/** What they join, and before which of those in it. */
export interface Joining {
	readonly into: string;
	readonly before?: string;
}

interface Pointed {
	readonly clientX: number;
	readonly clientY: number;
}

/** Follows the notes `which` as one of them, `held`, is moved, and shows what would come of letting go. */
export class JoinTarget {
	readonly #scene: Scene;
	readonly #which: ReadonlySet<string>;
	readonly #held: string;
	#now: Joining | undefined;

	constructor(scene: Scene, which: ReadonlySet<string>, held: string) {
		this.#scene = scene;
		this.#which = which;
		this.#held = held;
	}

	/** What they would join now. */
	get now(): Joining | undefined {
		return this.#now;
	}

	readonly follow = (event: PointerEvent, at: Point): void => {
		const { groups, pins } = this.#scene.now().data;
		// Only notes join: what else is held along with them, or a whole group, stays what it is.
		const areNotes = [...this.#which].every((each) => pins.some((pin) => pin.id === each));
		const id = event.altKey || !areNotes ? undefined : this.#under(at);
		if (id === undefined) {
			this.#leave();
			return;
		}
		const before = groups.some((group) => group.id === id) ? slotIn(id, event) : undefined;
		this.#show(before === undefined ? { into: id } : { into: id, before }, at, event.pointerType === "touch");
	};

	/** The note or the group that is meant: what the pointer is on, else what the held note covers most of. */
	#under(at: Point): string | undefined {
		const { boxes, now } = this.#scene;
		const { groups, pins } = now().data;
		const all = new Set([...pins, ...groups].map(({ id }) => id));
		const isOne = ({ id }: Placed) => all.has(id);
		const others = boxes.drawn().filter(({ id }) => !this.#which.has(id));
		const on = others.findLast((box) => inside(box, at));
		if (on !== undefined) {
			return isOne(on) ? on.id : undefined;
		}
		// A row on its way out of its group has no card yet.
		const held = boxes.of(this.#held);
		if (held === undefined) {
			return undefined;
		}
		const covered = others
			.filter(isOne)
			.map((box) => ({ id: box.id, share: overlap(held, box) / Math.min(held.w * held.h, box.w * box.h) }))
			.filter(({ share }) => share >= COVERS);
		return covered.toSorted((one, other) => other.share - one.share)[0]?.id;
	}

	#show(joining: Joining, at: Point, byFinger: boolean): void {
		this.#now = joining;
		const { data } = this.#scene.now();
		const { into, before } = joining;
		const group = data.groups.find(({ id }) => id === into);
		const note = data.pins.find(({ id }) => id === into);
		const name = group?.name ?? note?.name ?? "";
		const isIn = [...this.#which].every((id) => group?.notes.includes(id));
		const words = group === undefined ? `Group with ${name}` : `Put into ${name}`;
		this.#scene.mark({
			guides: [],
			joins: { id: into, before, words: isIn ? "" : words, at, isNote: group === undefined, byFinger },
		});
	}

	#leave(): void {
		this.#now = undefined;
		this.#scene.mark({ joins: undefined });
	}

	/** The pointer let go of them at `at`: what they join. */
	end(event: PointerEvent, at: Point): Joining | undefined {
		this.follow(event, at);
		const joining = this.#now;
		// It is done now, and no hint any more.
		this.#leave();
		return joining;
	}
}

/** The note of group `id` before whose row the pointer is; `undefined`: after all of them. */
function slotIn(id: string, { clientX, clientY }: Pointed): string | undefined {
	const row = document
		.elementsFromPoint(clientX, clientY)
		.map((element) => element.closest<HTMLElement>("[data-kurowire-note-id]"))
		.find(
			(each) => each !== null && each.closest<HTMLElement>("[data-kurowire-group]")?.dataset.kurowireGroup === id,
		);
	if (row === undefined || row === null) {
		return undefined;
	}
	const { top, height } = row.getBoundingClientRect();
	const next = clientY < top + height / 2 ? row : row.nextElementSibling;
	return next instanceof HTMLElement ? next.dataset.kurowireNoteId : undefined;
}
