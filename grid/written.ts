// The note one writes in, while others group it, move it or take it off: one goes on writing in it, in the same place, and is
// told where it is now. And where a field is gone all the same, what is typed on is for nobody: never the grid's keys.

import { BACKGROUND_CONTEXT, ThingPlace, until } from "@earendil-works/pi-roam/v1";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { groupWith } from "../board.ts";
import { collapse, readCell } from "../collapsed.ts";
import type { Point } from "../geometry.ts";
import type { Data } from "../kurowire.ts";
import { focused, writes } from "../writing.ts";
import type { Scene } from "./scene.ts";
import type { View } from "./view.ts";

type Pin = Data["pins"][number];

/** What one writes in: the note's id, and the note itself once it is off the grid. */
interface Written {
	readonly written: string | undefined;
	readonly off: Pin | undefined;
}

const noteAt = (): string | undefined =>
	writes() ? document.activeElement?.closest<HTMLElement>("[data-kurowire-note]")?.dataset.kurowireNote : undefined;

/** Follows in which note the caret is; one that is taken off the grid meanwhile stays where it was seen last. */
export function useWritten(data: Data, { bodies, live }: Scene): Written {
	const written = useSyncExternalStore(bodies.subscribe, bodies.written);
	const [last, setLast] = useState<{ readonly pin: Pin; readonly at: Point }>();
	const pin = data.pins.find(({ id }) => id === written);
	const at = groupWith(data, written ?? "") ?? pin;
	if (pin !== undefined && at !== undefined && (last?.pin !== pin || last.at !== at)) {
		setLast({ pin, at });
	}
	const off = pin === undefined && last?.pin.id === written ? last : undefined;
	const gone = useMemo(() => (off === undefined ? undefined : { ...off.pin, x: off.at.x, y: off.at.y }), [off]);
	// Before anything it is on is taken away: its card's effects run later.
	useLayoutEffect(() => live.hold(written), [live, written]);
	useEffect(() => {
		// A focus that moves tells both ends; the element has it only once the event is over.
		const look = () => queueMicrotask(() => bodies.write(noteAt()));
		const onPress = () => {
			bodies.forget();
			look();
		};
		document.addEventListener("focusin", look, true);
		document.addEventListener("focusout", look, true);
		document.addEventListener("pointerdown", onPress, true);
		return () => {
			document.removeEventListener("focusin", look, true);
			document.removeEventListener("focusout", look, true);
			document.removeEventListener("pointerdown", onPress, true);
		};
	}, [bodies]);
	return { written, off: gone };
}

/** Shows the note one writes in wherever somebody else has put it, and says so where it isn't plain to see. */
export function useFollowed(
	written: string | undefined,
	data: Data,
	scene: Scene,
	{ view, focused: large }: { readonly view: View; readonly focused: string | undefined },
): void {
	const pin = data.pins.find(({ id }) => id === written);
	const group = groupWith(data, written ?? "")?.id;
	const at = pin === undefined ? undefined : { id: pin.id, sector: pin.sector, group };
	const before = useRef(at);
	const show = (note: Pin, isFar: boolean) => {
		collapse([{ id: note.id, kind: "pin" }], false);
		if (group !== undefined) {
			readCell(group, note.id);
		}
		if (large !== note.id) {
			view.show(note.sector, note.id);
		}
		if (isFar) {
			const name = data.sectors.find(({ id }) => id === note.sector)?.name ?? "another sector";
			scene.say(`Somebody moved ${note.name} to ${name}. You are there with it, and can write on`);
		}
	};
	/** The note as it was last, until it was said that it is gone. */
	const last = useRef(pin);
	useEffect(() => {
		const lost = scene.bodies.lost();
		const id = written ?? lost;
		last.current = data.pins.find((each) => each.id === id) ?? last.current;
		if (id !== undefined && last.current?.id === id && !data.pins.includes(last.current)) {
			void sayOff(scene, last.current);
			last.current = undefined;
		}
	});
	useEffect(() => {
		const was = before.current;
		before.current = at;
		if (was === undefined || was.id !== written) {
			return;
		}
		if (pin !== undefined && (was.sector !== pin.sector || was.group !== group)) {
			show(pin, was.sector !== pin.sector);
		}
	});
}

/** Says that note `pin` was taken off, and what became of its text. */
async function sayOff({ now, say }: Scene, { name, thing }: Pin): Promise<void> {
	const home = await now()
		.host.root(
			async (ctx) => until((await ctx.get(ThingPlace, { thing })).workspace, () => true, ctx),
			BACKGROUND_CONTEXT,
		)
		.catch(() => null);
	say(
		home === null
			? `Somebody deleted ${name}, with all that is in it`
			: `Somebody took ${name} off the grid. Its text stays in the project, and you can write on here`,
		{ kept: true },
	);
}

/** The fields one writes long in. Any other is gone because one is through with it. */
const LONG = "[data-kurowire-note], [data-composer-field]";
/** Who pauses so long has seen that the field is gone. */
const PAUSE = 1500;
const WRITES = new Set(["Backspace", "Delete", "Enter", "Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);

/** Whether `event` writes something, or moves about in what is written. */
const isTyped = ({ key, metaKey, ctrlKey }: KeyboardEvent): boolean =>
	WRITES.has(key) || (key.length === 1 && !(metaKey || ctrlKey));

/** A field one writes in, and when one last did, or when it was found to be gone. */
interface LongField {
	readonly field: Element;
	readonly at: number;
}

/** Keeps from the grid what is typed on after the field it was meant for is gone, until one pauses or presses something. */
export function useLostField(): void {
	const last = useRef<LongField>(undefined);
	const isGone = useRef(false);
	// The grid is drawn as something on it goes: the time one has to see it starts then.
	useEffect(() => {
		if (last.current !== undefined && !last.current.field.isConnected && !isGone.current) {
			isGone.current = true;
			last.current = { ...last.current, at: performance.now() };
		}
	});
	useEffect(() => {
		const look = () => {
			const field = writes() && document.activeElement?.closest(LONG) !== null ? focused() : null;
			if (field !== null) {
				isGone.current = false;
				last.current = { field, at: performance.now() };
			}
			return field;
		};
		const forget = () => {
			last.current = undefined;
		};
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				// One is through with it: what goes by that is gone as one wanted.
				forget();
				return;
			}
			const { field, at } = last.current ?? {};
			if (writes() || look() !== null || field === undefined || at === undefined) {
				return;
			}
			if (field.isConnected || performance.now() - at > PAUSE) {
				forget();
			} else if (isTyped(event)) {
				last.current = { field, at: performance.now() };
				event.preventDefault();
				event.stopPropagation();
			}
		};
		const onFocus = () => queueMicrotask(look);
		const heard = [
			["keydown", onKey],
			["input", onFocus],
			["focusin", onFocus],
			["pointerdown", forget],
		] as const;
		for (const [kind, listener] of heard) {
			globalThis.addEventListener(kind, listener as EventListener, true);
		}
		return () => {
			for (const [kind, listener] of heard) {
				globalThis.removeEventListener(kind, listener as EventListener, true);
			}
		};
	}, []);
}
