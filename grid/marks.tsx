// What a drag shows on the grid while it goes on: what it lines up with, what it takes in, where it would end.

import { type CSSProperties, useRef, useSyncExternalStore } from "react";
import type { Box, Guide, Point } from "../geometry.ts";
import { useKurowire } from "../kurowire.ts";
import { useDrawn } from "../stores/boxes.ts";
import type { CameraStore } from "../stores/camera.ts";
import { Signal } from "../stores/signal.ts";
import { useUnzoom } from "../stores/unzoom.ts";
import styles from "./grid.module.css";

export interface Marks {
	readonly guides: readonly Guide[];
	readonly marquee: Box | undefined;
	/** The uplink being drawn, and the card it would end at. */
	readonly loose: { readonly path: string; readonly target: string | undefined } | undefined;
	/** The cell, and the sector's row, that the drag is over. */
	readonly overCell: string | undefined;
	readonly overSector: string | undefined;
	/** The group, or the note, that notes let go now would join; before which of those in it. */
	readonly joins: Joins | undefined;
	/** Where a note would stand that is on its way out of its group. */
	readonly landing: Box | undefined;
	/** An agent on its way out of its cell. */
	readonly pulled: { readonly name: string; readonly at: Point } | undefined;
	/** Whether the view itself is moved. */
	readonly panning: boolean;
}

export interface Joins {
	readonly id: string;
	readonly before: string | undefined;
	/** What comes of it, in words, and where the pointer is; `""`: it only changes its place in the list. */
	readonly words: string;
	readonly at: Point;
	/** Whether it is a note with a card of its own. */
	readonly isNote: boolean;
	/** Whether a finger is there: what is said, and the ring, must be seen beside it. */
	readonly byFinger: boolean;
}

const NO_GUIDES: readonly Guide[] = [];
export const NO_MARKS: Marks = {
	guides: NO_GUIDES,
	marquee: undefined,
	loose: undefined,
	overCell: undefined,
	overSector: undefined,
	joins: undefined,
	landing: undefined,
	pulled: undefined,
	panning: false,
};

const isSameGuides = (a: readonly Guide[], b: readonly Guide[]): boolean =>
	a.length === b.length &&
	a.every(({ axis, at, from, to }, n) => {
		const other = b[n];
		return axis === other?.axis && at === other.at && from === other.from && to === other.to;
	});

/** The marks as they are now: what shows some of them is drawn as those change, and nothing else is. */
export class MarkStore extends Signal {
	value = NO_MARKS;

	/** Changes some of them; what is left out stays as it was. */
	readonly mark = (some: Partial<Marks>): void => {
		const guides = some.guides !== undefined && isSameGuides(some.guides, this.value.guides);
		const next = guides ? { ...some, guides: this.value.guides } : some;
		if (Object.entries(next).some(([key, value]) => this.value[key as keyof Marks] !== value)) {
			this.value = { ...this.value, ...next };
			this.tell();
		}
	};
}

export const useMark = <T,>(store: MarkStore, pick: (marks: Marks) => T): T =>
	useSyncExternalStore(store.subscribe, () => pick(store.value));

const all = (marks: Marks) => marks;

const AXES = ["x", "y"] as const;
function guideStyle(axis: Guide["axis"], guide: Guide | undefined): CSSProperties {
	if (guide === undefined) {
		return { visibility: "hidden" };
	}
	const { at, from, to } = guide;
	return axis === "x"
		? { left: at, top: from, height: to - from, width: 0 }
		: { top: at, left: from, width: to - from, height: 0 };
}

export function MarksView({ store }: { readonly store: MarkStore }) {
	const { guides, joins, landing, marquee, loose, pulled } = useMark(store, all);
	const { camera } = useKurowire();
	const marks = useRef<HTMLDivElement>(null);
	useUnzoom(camera.unzoom, marks);
	return (
		<div className={styles.marks} ref={marks}>
			{loose?.target === undefined ? null : <TargetRing id={loose.target} />}
			{joins !== undefined && (joins.isNote || joins.byFinger) ? (
				<TargetRing byFinger={joins.byFinger} id={joins.id} />
			) : null}
			{joins === undefined || joins.words === "" ? null : (
				<div
					className={styles.joins}
					data-finger={joins.byFinger ? "" : undefined}
					data-kurowire-joins=""
					style={placeOf(joins, camera)}
				>
					{joins.words}
				</div>
			)}
			{landing === undefined ? null : (
				<div
					className={styles.landing}
					data-kurowire-landing=""
					style={{ left: landing.x, top: landing.y, width: landing.w, height: landing.h }}
				/>
			)}
			{pulled === undefined ? null : (
				<div className={styles.pulled} data-kurowire-pulled="" style={{ left: pulled.at.x, top: pulled.at.y }}>
					{pulled.name}
				</div>
			)}
			{/* Always there, seen or not: putting one in has the browser look at all of the page's styles again. */}
			{AXES.map((axis) => (
				<div
					className={styles.guide}
					data-kurowire-guide={axis}
					key={axis}
					style={guideStyle(
						axis,
						guides.find((guide) => guide.axis === axis),
					)}
				/>
			))}
			{marquee === undefined ? null : (
				<div
					className={styles.marquee}
					style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }}
				/>
			)}
		</div>
	);
}

/** How far above a finger that is said which it does, how near the upper edge, and half as wide as it gets, on the screen. */
const SAID = { above: 64, top: 48, half: 130 };

/** Where it is said what comes of letting go: by the pointer, or above a finger and all of it on the screen. */
function placeOf({ at, byFinger }: Joins, { size, value }: CameraStore): CSSProperties {
	if (!byFinger) {
		return { left: at.x, top: at.y };
	}
	const on = { x: (at.x - value.x) * value.zoom, y: (at.y - value.y) * value.zoom };
	const x = Math.min(Math.max(on.x, SAID.half), Math.max(SAID.half, size.width - SAID.half));
	const y = Math.max(on.y - SAID.above, SAID.top);
	return { left: value.x + x / value.zoom, top: value.y + y / value.zoom };
}

/** How large a ring is at least that a finger is on: it is seen around that. */
const RING = 92;

/** Around the card an uplink let go now would end at, or a note would join. */
function TargetRing({ id, byFinger = false }: { readonly id: string; readonly byFinger?: boolean }) {
	const { boxes, camera } = useKurowire();
	const box = useDrawn(boxes).find((each) => each.id === id);
	if (box === undefined) {
		return null;
	}
	const least = byFinger ? RING / camera.value.zoom : 0;
	const [w, h] = [Math.max(box.w, least), Math.max(box.h, least)];
	const [x, y] = [box.x - (w - box.w) / 2, box.y - (h - box.h) / 2];
	return (
		<div
			className={styles.ring}
			data-kurowire-ring=""
			style={{ transform: `translate(${x}px, ${y}px)`, width: w, height: h }}
		/>
	);
}
