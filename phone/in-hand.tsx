// A card in the hand, on a phone. Laid on another one it may become one with that, by the same rules as on a desk
// (`grid/joining.ts`): the other comes up around it, and what comes of letting go stands over that, where no finger is.

import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import type { Point } from "../geometry.ts";
import { type MarkStore, useMark } from "../grid/marks.tsx";
import type { Scene } from "../grid/scene.ts";
import { type Data, useStill } from "../kurowire.ts";
import { flag } from "../parts/flag.ts";
import { useNow } from "../stores/now.ts";
import { Signal } from "../stores/signal.ts";
import styles from "./in-hand.module.css";
import { isStill } from "./motion.ts";
import { ABOVE, elementOf, raise } from "./world.ts";

/** How far the words stand from the card they are about, and from the edge of the screen, in pixels. */
const OFF = { card: 24, edge: 8 };
/** A card goes into the other one, or back to where it stood; and that one settles. */
const INTO_MS = 170;
const SETTLE = { duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" } as const;
const SMALL = 0.6;
const LARGE = 1.1;
/** So long the grid has at the most to take a card off the map that went into another. */
const PATIENCE = 3000;

/** The card in the hand, and the one it was let go on last. */
export class HeldStore extends Signal {
	id: string | undefined;
	into: string | undefined;
	readonly hold = (id: string | undefined, into?: string): void => {
		[this.id, this.into] = [id, into];
		this.tell();
	};
}
export const useHeld = (held: HeldStore): string | undefined => useSyncExternalStore(held.subscribe, () => held.id);

/** Whether `id`, let go on a cell, is where it was afterwards: an operator leads that, a note is given to it. */
const staysBy = ({ agents }: Data, id: string): boolean => agents.find((agent) => agent.id === id)?.operator !== false;
function saidOn(data: Data, id: string, cell: string): string {
	const name = data.cells.find((each) => each.id === cell)?.name;
	if (!staysBy(data, id)) {
		return `Join ${name}`;
	}
	return data.agents.some((agent) => agent.id === id) ? `Lead ${name}` : `Give to ${name}`;
}

/**
 * Remembers where card `id` is as it is let go of, and what `marks` say it is over. What it answers is called once the grid
 * knows of it: then the card goes there.
 */
export function landing(
	scene: Scene,
	marks: MarkStore,
	id: string,
): { readonly into?: string; readonly go: () => void } {
	const { joins, overCell } = marks.value;
	const into = joins?.id ?? overCell;
	const { boxes, camera, now, stage } = scene;
	const [from, other] = [boxes.of(id), into === undefined ? undefined : boxes.of(into)];
	if (into === undefined || from === undefined || other === undefined) {
		return { go: () => undefined };
	}
	const stays = joins === undefined && staysBy(now().data, id);
	const go = () => {
		const [card, lower, to] = [elementOf(stage, id), elementOf(stage, into), boxes.of(id)];
		if (isStill() || card === undefined || to === undefined) {
			return;
		}
		// It stands where it belongs already, so it comes from so far off that.
		const off = ({ x, y }: Point) => `${(x - to.x) * camera.value.zoom}px ${(y - to.y) * camera.value.zoom}px`;
		const begins = { translate: off(from), scale: SMALL };
		const stand = card.parentElement;
		const above = { zIndex: ABOVE["data-held"] };
		if (stays) {
			stand?.animate([above, above], SETTLE);
			card.animate([begins, { translate: off(to), scale: 1 }], SETTLE);
			return;
		}
		const middle = { x: other.x + (other.w - from.w) / 2, y: other.y + (other.h - from.h) / 2 };
		stand?.animate([above, above], INTO_MS);
		const goes = card.animate([begins, { translate: off(middle), scale: 0.3, opacity: 0 }], {
			duration: INTO_MS,
			easing: "ease-in",
			fill: "forwards",
		});
		lower?.animate([{ scale: LARGE }, { scale: 1 }], { ...SETTLE, delay: INTO_MS, fill: "backwards" });
		// Refused, it is there again.
		setTimeout(() => goes.cancel(), PATIENCE);
	};
	return { into, go };
}

/** What comes of letting go of the card in the hand now. */
export function InHand({
	scene,
	marks,
	held,
}: {
	readonly scene: Scene;
	readonly marks: MarkStore;
	readonly held: HeldStore;
}) {
	const { now } = useStill();
	const id = useHeld(held);
	const joins = useMark(marks, (value) => value.joins);
	const cell = useMark(marks, (value) => value.overCell);
	const target = id === undefined ? undefined : (joins?.id ?? cell);
	const onCell = useNow(now, ({ data }) => (id === undefined || cell === undefined ? "" : saidOn(data, id, cell)));
	const pill = useRef<HTMLOutputElement>(null);
	useLayoutEffect(() => {
		const [card, other] = [elementOf(scene.stage, id), elementOf(scene.stage, target)];
		if (card === undefined || other === undefined || target === undefined) {
			return;
		}
		raise(other, "data-takes");
		card.setAttribute("data-goes", "");
		const place = () => {
			const [box, words] = [scene.boxes.of(target), pill.current];
			if (box === undefined || words === null) {
				return;
			}
			const { value, size } = scene.camera;
			const most = Math.max(OFF.edge, size.width - words.offsetWidth - OFF.edge);
			const x = (box.x + box.w / 2 - value.x) * value.zoom - words.offsetWidth / 2;
			const y = (box.y - value.y) * value.zoom - words.offsetHeight - OFF.card;
			words.style.transform = `translate(${Math.min(Math.max(x, OFF.edge), most)}px, ${Math.max(y, OFF.edge)}px)`;
		};
		place();
		const leave = scene.camera.subscribe(place);
		return () => {
			leave();
			raise(other, "data-takes", false);
			card.removeAttribute("data-goes");
		};
	}, [scene, id, target]);
	useNewGroup(scene, held);
	const words = target === undefined ? "" : joins?.words || onCell;
	return (
		<output className={styles.words} data-kurowire-in-hand="" data-on={flag(words !== "")} ref={pill}>
			{words}
		</output>
	);
}

/** Two notes that have just become one: the group they are in now stands where the lower one stood, and settles. */
function useNewGroup({ stage }: Scene, held: HeldStore): void {
	const { now } = useStill();
	const into = useSyncExternalStore(held.subscribe, () => held.into);
	const group = useNow(now, ({ data }) =>
		into === undefined ? undefined : data.groups.find(({ notes }) => notes.includes(into))?.id,
	);
	useLayoutEffect(() => {
		if (group !== undefined && !isStill()) {
			elementOf(stage, group)?.animate([{ scale: LARGE }, { scale: 1 }], SETTLE);
		}
	}, [stage, group]);
}
