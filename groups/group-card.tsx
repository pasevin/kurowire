// Notes on one card: their names in a list, and beside it the one that is open. It is a cell's card, with notes for rows.
// Too narrow for both, it shows the list, and a note over it with a way back. A note in it has no card of its own: pulled
// out, it gets that again.

import { type CSSProperties, type MouseEvent, memo, type PointerEvent, useRef, useSyncExternalStore } from "react";
import { BOTH } from "../board/groups.ts";
import cards from "../cards/cards.module.css";
import { Rim } from "../cards/rim.tsx";
import { isPlainAt, useReached } from "../cards/shell.tsx";
import { Stand } from "../cards/stand.tsx";
import cells from "../cells/cells.module.css";
import { onCollapse, readIn } from "../collapsed.ts";
import { type Still, useLook, useStill } from "../kurowire.ts";
import { onPress } from "../press.ts";
import type { Group, Pin } from "../shapes.ts";
import { useSize } from "../stores/boxes.ts";
import { STACK } from "../stores/levels.ts";
import { useLive } from "../stores/live.ts";
import { useNow } from "../stores/now.ts";
import { useCardUnzoom } from "../stores/unzoom.ts";
import { counted } from "../words.ts";
import styles from "./groups.module.css";
import { FarGroup, Head } from "./head.tsx";
import { OpenNote } from "./open-note.tsx";
import { Rows } from "./rows.tsx";
import { Stack } from "./stack.tsx";

export interface GroupView {
	readonly group: Group;
	readonly notes: readonly Pin[];
}

interface Shown extends GroupView {
	/** Whether notes let go now would come into it, and before which of its own. */
	readonly target: boolean;
	readonly before: string | undefined;
}

const isSame = (one: Shown, other: Shown) =>
	one.group === other.group &&
	one.target === other.target &&
	one.before === other.before &&
	one.notes.length === other.notes.length &&
	one.notes.every((note, at) => note === other.notes[at]);

export const GroupCard = memo(function GroupCardView({ group, notes, target, before }: Shown) {
	const still = useStill();
	const { acts, boxes, now } = still;
	const { id, name } = group;
	const size = useSize(boxes, id);
	/** The note in it that one writes in. */
	const kept = useNow(now, (value) => (value.kept === id ? id : group.notes.find((note) => note === value.kept)));
	const { level, isBare } = useLook(id);
	const selected = useNow(now, (value) => value.selected.has(id));
	const both = size !== undefined && size.w >= BOTH;
	const { open, isNear, isSeen, isPlain, isHeld } = useOpened({ group, notes }, both, kept);
	const reached = useReached(id, isPlain || !isNear);
	const element = useRef<HTMLElement>(null);
	useCardUnzoom(still, { id, tint: group.tint, isBare, there: size !== undefined }, element);
	if (size === undefined) {
		return null;
	}
	const onGrab = (event: PointerEvent) => acts.grab({ kind: "move", id }, event);
	return (
		<Stand above={selected ? "selected" : "none"} id={id}>
			<section
				aria-label={`${name}, a group of ${counted(notes.length, "note")}`}
				className={`${cells.cell} ${styles.group}`}
				data-far={isNear ? undefined : level}
				data-kurowire-group={id}
				data-kurowire-group-name={name}
				data-narrow={both ? undefined : ""}
				data-selected={selected ? "" : undefined}
				data-target={target ? "" : undefined}
				data-tint={group.tint}
				{...onPress((event) => selectPressed(event, id, { acts, now }))}
				{...(isPlain ? { onPointerDown: onGrab } : {})}
				{...reached}
				ref={element}
				style={
					{
						width: size.w,
						height: size.h - STACK,
						marginBlockStart: STACK,
						"--w": size.w,
						"--h": size.h,
					} as CSSProperties
				}
			>
				<Stack onGrab={isPlain ? undefined : onGrab} />
				{/* Always in the same place here, so that what is open in it is the very same near and from afar. */}
				{isHeld ? (
					<Inside
						before={before}
						both={both}
						group={group}
						isSeen={isSeen}
						notes={notes}
						onGrab={onGrab}
						open={open}
						target={target}
					/>
				) : null}
				{isPlain ? null : (
					<>
						{isNear ? null : <FarGroup group={group} isBrief={level === "name"} notes={notes} onGrab={onGrab} />}
						<Edge id={id} name={name} />
					</>
				)}
			</section>
		</Stand>
	);
}, isSame);

/** The dots an uplink is drawn from, and the corner that sizes it. */
function Edge({ id, name }: Pick<Group, "id" | "name">) {
	const { acts, mayEdit } = useStill();
	return mayEdit ? (
		<Rim id={id} lower={STACK} name={name}>
			<div
				className={`${cards.corner} ${styles.corner}`}
				data-kurowire-group-corner=""
				onPointerDown={(event) => acts.grab({ kind: "size", id }, event)}
			/>
		</Rim>
	) : null;
}

/**
 * Which note of a group is open, and what is to be seen of the group. `both`: there is room for the list and a note; `kept`:
 * the one that somebody writes in, which is open whatever was before.
 */
function useOpened({ group: { id }, notes }: GroupView, both: boolean, kept: string | undefined) {
	const { live } = useStill();
	const { level, isBare } = useLook(id);
	const reads = useSyncExternalStore(onCollapse, () => readIn(id));
	const open =
		notes.find((note) => note.id === kept) ??
		notes.find((note) => note.id === reads) ??
		(both ? notes[0] : undefined);
	const isNear = level === "near" || kept !== undefined;
	const isSeen = kept !== undefined || !isBare;
	// It stays loaded for a while when it is out of sight or far away, as one on a card of its own does.
	const isKept = useLive(live, open?.id ?? "") !== "none";
	const isPlain = isPlainAt({ level: isNear ? "near" : level, isBare: !(isSeen || (isKept && isNear)) });
	return { open, isNear, isSeen: isSeen && isNear, isPlain, isHeld: isNear ? !isPlain : isKept };
}

/** A press anywhere in a group selects it, or the note whose row or text it is in. */
function selectPressed(event: MouseEvent, group: string, { acts, now }: Pick<Still, "acts" | "now">): void {
	const at = event.target as Element;
	if (!event.currentTarget.contains(at) || event.button !== 0 || event.shiftKey) {
		return;
	}
	const pressed = at.closest<HTMLElement>("[data-kurowire-note-id]")?.dataset.kurowireNoteId ?? group;
	if (!now.value.selected.has(pressed)) {
		acts.select([pressed]);
	}
}

/** Its list and the note that is open, or one of them where there isn't room for both. */
function Inside({
	group,
	notes,
	both,
	open,
	isSeen,
	target,
	before,
	onGrab,
}: Shown & {
	readonly open: Pin | undefined;
	readonly both: boolean;
	/** Whether what is open can be read now. */
	readonly isSeen: boolean;
	readonly onGrab: (event: PointerEvent) => void;
}) {
	const { acts } = useStill();
	const { id } = group;
	return (
		<>
			{both || open === undefined ? (
				<div className={`${cells.body} ${styles.list}`}>
					<Head group={group} onGrab={onGrab} size={notes.length} />
					<Rows before={before} group={id} notes={notes} open={open?.id} target={target} />
				</div>
			) : null}
			{open === undefined ? null : (
				<OpenNote
					back={both ? undefined : () => acts.read(id, undefined)}
					key={open.id}
					note={open}
					onGrab={onGrab}
					reads={isSeen}
				/>
			)}
		</>
	);
}
