// The grid on the page as everything that does something with it sees it: what is there now, the stores, and what can be
// set. It is one object for the grid's life. What uses it is made once and reads what is there as it runs, so nothing is
// drawn again only because something else changed.

import { BACKGROUND_CONTEXT, type Context } from "@earendil-works/pi-roam/v1";
import type { useHost } from "@earendil-works/pi-roam/v1/web";
import { type Dispatch, type RefObject, type SetStateAction, useLayoutEffect, useRef, useState } from "react";
import { inside, type Point, toGrid } from "../geometry.ts";
import type { Data, Dialog, Edit, Tool } from "../kurowire.ts";
import { BoxStore } from "../stores/boxes.ts";
import { CameraStore } from "../stores/camera.ts";
import { LiveStore } from "../stores/live.ts";
import { StatusStore } from "../stores/statuses.ts";
import { UndoStack } from "../stores/undo.ts";
import { sure } from "../sure.ts";
import { problemOf, worded } from "../words.ts";
import { type Intent, NO_INTENT } from "./focus.ts";
import type { Marks } from "./marks.tsx";
import type { Say } from "./toasts.tsx";

/** The stores of one grid on the page. */
interface Stores {
	readonly boxes: BoxStore;
	readonly camera: CameraStore;
	readonly statuses: StatusStore;
	readonly live: LiveStore;
	readonly history: UndoStack;
}

/** What the grid holds and shows, as it was last drawn. */
export interface Now {
	readonly data: Data;
	readonly edit: Edit | undefined;
	readonly host: ReturnType<typeof useHost>;
	/** The sector shown. */
	readonly sector: string;
	readonly selected: ReadonlySet<string>;
	/** Who leads others, with everyone below it. */
	readonly crews: ReadonlyMap<string, readonly string[]>;
	readonly tool: Tool;
}

type Setter<T> = Dispatch<SetStateAction<T>>;

/** What only shows how the grid is looked at and used: a person's own, and nobody else's. */
export interface Setters {
	readonly setSector: Setter<string>;
	readonly setSelected: Setter<ReadonlySet<string>>;
	/** The card shown large. */
	readonly setFocused: Setter<string | undefined>;
	/** The uplink whose card is open. */
	readonly setPicked: Setter<string | undefined>;
	readonly setTool: Setter<Tool>;
	readonly setDialog: Setter<Dialog | undefined>;
	/** The operator whose crew a press would fold away. */
	readonly setHinting: Setter<string | undefined>;
	/** What a drag shows; what is left out stays as it was. */
	readonly mark: (marks: Partial<Marks>) => void;
}

export interface Scene extends Stores, Setters {
	readonly now: () => Now;
	readonly say: Say;
	/** What the pointer is on, and where the keys are the grid's. */
	readonly stage: RefObject<HTMLDivElement | null>;
	/** What the person last pressed or typed in: a field focused without that did it itself. */
	readonly intent: RefObject<Intent>;
	/** Whether Space is held: a press moves the view then, whatever the tool. */
	readonly space: RefObject<boolean>;
}

export const NONE: ReadonlySet<string> = new Set();

/** The scene of one grid: `now` is what is drawn, told anew after each drawing. */
export function useScene(now: Now, say: Say, set: Setters): Scene {
	const latest = useRef(now);
	const stage = useRef<HTMLDivElement>(null);
	const intent = useRef<Intent>(NO_INTENT);
	const space = useRef(false);
	const [scene] = useState((): Scene => {
		const camera = new CameraStore();
		return {
			boxes: new BoxStore(),
			camera,
			statuses: new StatusStore(),
			live: new LiveStore(() => camera.moving),
			history: new UndoStack(),
			now: () => latest.current,
			say,
			stage,
			intent,
			space,
			...set,
		};
	});
	// Before anything else that is done after a drawing: all of that reads it.
	useLayoutEffect(() => {
		latest.current = now;
	});
	return scene;
}

/** Runs `call` on the grid, its refusal said; whether it was done. */
export async function run(
	{ now, say }: Scene,
	call: (edit: Edit, context: Context) => Promise<unknown>,
	done?: string,
): Promise<boolean> {
	const { edit } = now();
	if (edit === undefined) {
		return false;
	}
	try {
		await call(edit, BACKGROUND_CONTEXT);
	} catch (error) {
		say(worded(problemOf(error)), { bad: true });
		return false;
	}
	if (done !== undefined) {
		say(done);
	}
	return true;
}

interface Pointed {
	readonly clientX: number;
	readonly clientY: number;
}

/** Where on the grid the pointer is. */
export function pointAt({ stage, camera }: Scene, { clientX, clientY }: Pointed): Point {
	const view = sure(stage.current).getBoundingClientRect();
	return toGrid(camera.value, { x: clientX - view.left, y: clientY - view.top });
}

/** The sector whose row at the side the pointer is over. */
export const sectorUnder = ({ clientX, clientY }: Pointed): string | undefined =>
	document
		.elementsFromPoint(clientX, clientY)
		.map((element) => element.closest<HTMLElement>("[data-kurowire-to-sector]")?.dataset.kurowireToSector)
		.find((id) => id !== undefined);

/** The cell at `at` that agents and notes, all of what moves, may be dropped on. */
export function cellUnder({ now, boxes }: Scene, at: Point, moving: ReadonlySet<string>): string | undefined {
	const { cells } = now().data;
	if (cells.some(({ id }) => moving.has(id))) {
		return undefined;
	}
	return cells.find(({ id }) => {
		const box = boxes.of(id);
		return box !== undefined && inside(box, at);
	})?.id;
}

/** Gives the grid the keys: whatever had them lets go. */
export function takeKeys({ stage }: Scene): void {
	const had = document.activeElement;
	if (had instanceof HTMLElement || had instanceof SVGElement) {
		had.blur();
	}
	stage.current?.focus({ preventScroll: true });
}
