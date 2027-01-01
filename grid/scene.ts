// The grid on the page as everything that does something with it sees it: what is there now, the stores, and what can be
// set. It is one object for the grid's life. What uses it is made once and reads what is there as it runs, so nothing is
// drawn again only because something else changed.

import { BACKGROUND_CONTEXT, type Context, type ThingId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { useHost } from "@earendil-works/pi-roam/v1/web";
import { type Dispatch, type RefObject, type SetStateAction, useLayoutEffect, useRef, useState } from "react";
import { inside, overlapping, type Point, toGrid } from "../geometry.ts";
import type { Data, Dialog, Edit, Tool } from "../kurowire.ts";
import { isStill } from "../phone/motion.ts";
import { AwakeStore } from "../stores/awake.ts";
import { BodyStore } from "../stores/bodies.ts";
import { BoxStore } from "../stores/boxes.ts";
import { CameraStore } from "../stores/camera.ts";
import { LiveStore } from "../stores/live.ts";
import { SightStore } from "../stores/sight.ts";
import { StatusStore } from "../stores/statuses.ts";
import { type Say, ToastStore } from "../stores/toasts.ts";
import { UndoStack } from "../stores/undo.ts";
import { sure } from "../sure.ts";
import { problemOf, worded } from "../words.ts";
import { type Intent, NO_INTENT } from "./focus.ts";
import type { Marks } from "./marks.tsx";

/** The stores of one grid on the page. */
interface Stores {
	readonly bodies: BodyStore;
	readonly boxes: BoxStore;
	readonly camera: CameraStore;
	readonly statuses: StatusStore;
	readonly live: LiveStore;
	readonly sight: SightStore;
	readonly awake: AwakeStore;
	readonly history: UndoStack;
	readonly toasts: ToastStore;
}

/** What the grid holds and shows, as it was last drawn. */
export interface Now {
	readonly data: Data;
	readonly edit: Edit | undefined;
	readonly host: ReturnType<typeof useHost>;
	readonly grid: ThingId;
	/** The project it is in. */
	readonly workspace: WorkspaceId;
	/** The sector shown. */
	readonly sector: string;
	readonly selected: ReadonlySet<string>;
	/** The uplink whose card is open. */
	readonly picked: string | undefined;
	/** Who leads others, with everyone below it. */
	readonly crews: ReadonlyMap<string, readonly string[]>;
	readonly tool: Tool;
	/** Whether the page has a phone's form, and whether one picks several cards there: a tap picks one then. */
	readonly isPhone: boolean;
	readonly isPicking: boolean;
}

type Setter<T> = Dispatch<SetStateAction<T>>;

/** What only shows how the grid is looked at and used: a person's own, and nobody else's. */
export interface Setters {
	readonly setSector: Setter<string>;
	readonly setSelected: Setter<ReadonlySet<string>>;
	readonly setPicking: Setter<boolean>;
	/** The card shown large; on a phone the one that one is inside of. */
	readonly setFocused: (id: string | undefined) => void;
	/** The uplink whose card is open. */
	readonly setPicked: Setter<string | undefined>;
	readonly setTool: Setter<Tool>;
	readonly setDialog: Setter<Dialog | undefined>;
	/** The operator whose crew a press would fold away. */
	readonly setHinting: Setter<string | undefined>;
	/** The card that is drawn on wherever the person looks: they write in it. */
	readonly setKept: Setter<string | undefined>;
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
	/** Whether two fingers have the grid: what else they do on it is nothing. */
	readonly pinching: RefObject<boolean>;
}

export const NONE: ReadonlySet<string> = new Set();

/** The scene of one grid: `now` is what is drawn, told anew after each drawing. */
export function useScene(now: Now, set: Setters): Scene {
	const latest = useRef(now);
	const stage = useRef<HTMLDivElement>(null);
	const intent = useRef<Intent>(NO_INTENT);
	const space = useRef(false);
	const pinching = useRef(false);
	const [scene] = useState((): Scene => {
		const boxes = new BoxStore((way) => !isStill() && overlapping(way, camera.view()));
		const camera = new CameraStore(() => boxes.all());
		const toasts = new ToastStore();
		return {
			bodies: new BodyStore(),
			boxes,
			camera,
			statuses: new StatusStore(),
			sight: new SightStore(camera, () => boxes.drawn()),
			live: new LiveStore(() => camera.moving),
			awake: new AwakeStore(),
			history: new UndoStack(),
			toasts,
			now: () => latest.current,
			say: toasts.say,
			stage,
			intent,
			space,
			pinching,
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

/**
 * The sector whose row at the side the pointer is over. A browser takes long to say what lies under a point, and this is
 * asked for each picture of a drag: so only where the rows are.
 */
export function sectorUnder({ clientX: x, clientY: y }: Pointed): string | undefined {
	const list = document.querySelector("[data-kurowire-rail]")?.getBoundingClientRect();
	if (list === undefined || x < list.left || x > list.right || y < list.top || y > list.bottom) {
		return undefined;
	}
	return document
		.elementsFromPoint(x, y)
		.map((element) => element.closest<HTMLElement>("[data-kurowire-to-sector]")?.dataset.kurowireToSector)
		.find((id) => id !== undefined);
}

/** The cell at `at` that agents and notes, all of what moves, may be dropped on. */
export function cellUnder({ now, boxes }: Scene, at: Point, moving: ReadonlySet<string>): string | undefined {
	const { cells } = now().data;
	if (cells.some(({ id }) => moving.has(id))) {
		return undefined;
	}
	return cells.find(({ id }) => {
		const box = boxes.drawnOf(id);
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
