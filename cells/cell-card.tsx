// A cell: agents who all reach each other and can be given a task as one, so one card. A row for each, strung along a line
// that sparks when they talk; what the cell is for, the notes it reads, and what all of it does and costs as one. A press
// on a row opens that agent's conversation in the cell, beside the rows. Its agents have no cards of their own: pulled out
// of it, one gets its own.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { type MouseEvent, memo, type PointerEvent, useMemo, useRef, useSyncExternalStore } from "react";
import { Rim } from "../cards/rim.tsx";
import { isPlainAt, useReached } from "../cards/shell.tsx";
import { Stand } from "../cards/stand.tsx";
import { Stubs } from "../cards/stubs.tsx";
import { onCollapse, readIn } from "../collapsed.ts";
import { GlanceFeed } from "../glance/feed.tsx";
import { useLook, useStill } from "../kurowire.ts";
import { flag } from "../parts/flag.ts";
import { onPress } from "../press.ts";
import type { Agent, Cell, Pin } from "../shapes.ts";
import { useSize } from "../stores/boxes.ts";
import type { Level } from "../stores/levels.ts";
import { useNow } from "../stores/now.ts";
import { useUnzoom } from "../stores/unzoom.ts";
import { counted, plainWords } from "../words.ts";
import { type CellDoing, useCellDoing } from "./cell-doing.ts";
import styles from "./cells.module.css";
import { FarCell } from "./far.tsx";
import { Foot } from "./foot.tsx";
import { Head } from "./head.tsx";
import { Reader } from "./reader.tsx";
import { Nobody, Rows } from "./rows.tsx";

export interface CellView {
	readonly cell: Cell;
	readonly members: readonly Agent[];
	readonly notes: readonly Pin[];
}

interface Shown extends CellView {
	/** Whether a drag is over it: an agent would join it, an uplink end at it. */
	readonly target: boolean;
}

const sameList = <T,>(a: readonly T[], b: readonly T[]) =>
	a.length === b.length && a.every((each, at) => each === b[at]);
const isSame = (before: Shown, after: Shown) =>
	before.cell === after.cell &&
	before.target === after.target &&
	sameList(before.members, after.members) &&
	sameList(before.notes, after.notes);

/** What a press on `target` selects: the agent whose row or conversation it is in, else the cell; nothing below it. */
function pressedIn(target: Element, cell: string, reading: string | undefined): string | undefined {
	if (target.closest("[data-kurowire-stubs]") !== null) {
		return undefined;
	}
	const row = target.closest<HTMLElement>("[data-kurowire-member-id]");
	if (row !== null) {
		return row.dataset.kurowireMemberId;
	}
	return target.closest("[data-kurowire-card]") === null ? cell : reading;
}

export const CellCard = memo(function CellCardView({ cell, members, notes, target }: Shown) {
	const { acts, boxes, camera, now } = useStill();
	const { id, name } = cell;
	const size = useSize(boxes, id);
	const { level, isBare } = useLook(id);
	const selected = useNow(now, (value) => value.selected.has(id));
	const hinted = useNow(now, (value) => value.hinted.has(id));
	const ids = useMemo(() => members.map((agent) => agent.id), [members]);
	const does = useCellDoing(ids);
	const reads = useSyncExternalStore(onCollapse, () => readIn(id));
	const reading = members.find((agent) => agent.id === reads);
	const reached = useReached(id, isBare || level !== "near");
	const element = useRef<HTMLElement>(null);
	useUnzoom(isBare ? camera.resting : camera.unzoom, element, size !== undefined);
	if (size === undefined) {
		return null;
	}
	const isNear = level === "near";
	// The conversation that is open in it stays while it is out of sight: one gone back to is there at once.
	const isPlain = isPlainAt({ level, isBare: isBare && !(isNear && reading !== undefined) });
	const onGrab = (event: PointerEvent) => acts.grab({ kind: "move", id }, event);
	const onDown = (event: MouseEvent) => {
		const at = event.target as Element;
		if (!event.currentTarget.contains(at) || event.button !== 0 || event.shiftKey) {
			return;
		}
		const pressed = pressedIn(at, id, reading?.id);
		if (pressed !== undefined && !now.value.selected.has(pressed)) {
			acts.select([pressed]);
		}
	};
	const above = selected ? "selected" : "none";
	return (
		<Stand above={reading === undefined ? above : "read"} id={id}>
			<section
				aria-label={`${name}, a cell of ${counted(members.length, "agent")}`}
				className={styles.cell}
				data-empty={flag(members.length === 0)}
				data-far={isNear ? undefined : level}
				data-hint={flag(hinted)}
				data-hue={cell.hue}
				data-kurowire-cell={id}
				data-kurowire-cell-name={name}
				data-reads={flag(reading !== undefined)}
				data-selected={flag(selected)}
				data-target={flag(target)}
				data-tone={does.tone}
				{...onPress(onDown)}
				{...(isPlain ? { onPointerDown: onGrab } : {})}
				{...reached}
				ref={element}
				style={{ width: size.w, height: size.h }}
			>
				{isPlain ? null : (
					<Inside
						cell={cell}
						does={does}
						ids={ids}
						isSeen={!isBare}
						level={level}
						members={members}
						notes={notes}
						onGrab={onGrab}
						reading={reading}
					/>
				)}
			</section>
		</Stand>
	);
}, isSame);

interface Held extends CellView {
	readonly ids: readonly SessionId[];
	readonly does: CellDoing;
	/** The one whose conversation is open in it. */
	readonly reading: Agent | undefined;
	readonly onGrab: (event: PointerEvent) => void;
}

/** What is on it: near enough to be read, or from afar. */
function Inside({ level, isSeen, ...held }: Held & { readonly level: Level; readonly isSeen: boolean }) {
	const { mayEdit } = useStill();
	const { cell, ids, members, onGrab, reading } = held;
	const isNear = level === "near";
	return (
		<>
			{isNear ? ids.map((each) => <GlanceFeed id={each} key={each} />) : null}
			<span aria-hidden="true" className={styles.membrane} />
			{isNear ? (
				<Body {...held} />
			) : (
				<FarCell cell={cell} isBrief={level === "name"} members={members} onGrab={onGrab} />
			)}
			{reading === undefined || !isNear ? null : <Reader agent={reading} cell={cell.id} reads={isSeen} />}
			{mayEdit ? <Rim id={cell.id} name={cell.name} /> : null}
			<Stubs of={cell.id} sector={cell.sector} />
		</>
	);
}

/** Its head, what it is for, who is in it, and what all of them do and cost. */
function Body({ cell, members, notes, ids, does, reading, onGrab }: Held) {
	return (
		<div className={styles.body}>
			<Head cell={cell} does={does} onGrab={onGrab} size={members.length} />
			{cell.goal === "" ? null : (
				<p className={styles.goal} data-kurowire-goal="" onPointerDown={onGrab} title={plainWords(cell.goal)}>
					<span>{plainWords(cell.goal)}</span>
				</p>
			)}
			{members.length === 0 ? (
				<Nobody cell={cell} onGrab={onGrab} />
			) : (
				<Rows cell={cell.id} members={members} reading={reading?.id} />
			)}
			<Foot cell={cell} ids={ids} notes={notes} onGrab={onGrab} running={does.running} />
		</div>
	);
}
