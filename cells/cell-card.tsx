// A cell: agents who all reach each other and can be given a task as one, so one card. A row for each, strung along a line
// that sparks when they talk; what the cell is for, the notes it reads, and what all of it does and costs as one. A press
// on a row opens that agent's conversation in the cell, beside the rows. Its agents have no cards of their own: pulled out
// of it, one gets its own.

import { memo, type PointerEvent, useMemo, useRef, useSyncExternalStore } from "react";
import { Ports } from "../cards/ports.tsx";
import { Stubs } from "../cards/stubs.tsx";
import { onCollapse, readIn } from "../collapsed.ts";
import { GlanceFeed } from "../glance/feed.tsx";
import { useStill } from "../kurowire.ts";
import { useInView } from "../parts/in-view.ts";
import type { Agent, Cell, Pin } from "../shapes.ts";
import { useBox } from "../stores/boxes.ts";
import { useCamera } from "../stores/camera.ts";
import { useNow } from "../stores/now.ts";
import { counted } from "../words.ts";
import { useCellDoing } from "./cell-doing.ts";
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

/** What a press on `target` selects: the agent whose row or conversation it is in, else the cell. */
function pressedIn(target: Element, cell: string, reading: string | undefined): string | undefined {
	const row = target.closest<HTMLElement>("[data-kurowire-member-id]");
	if (row !== null) {
		return row.dataset.kurowireMemberId;
	}
	return target.closest("[data-kurowire-card]") === null ? cell : reading;
}

export const CellCard = memo(function CellCardView({ cell, members, notes, target }: Shown) {
	const { acts, boxes, camera, mayEdit, now } = useStill();
	const { id, name } = cell;
	const box = useBox(boxes, id);
	const isFar = useCamera(camera, ({ far }) => far);
	const selected = useNow(now, (value) => value.selected.has(id));
	const hinted = useNow(now, (value) => value.hinted.has(id));
	const ids = useMemo(() => members.map((agent) => agent.id), [members]);
	const does = useCellDoing(ids);
	const reads = useSyncExternalStore(onCollapse, () => readIn(id));
	const reading = members.find((agent) => agent.id === reads);
	const element = useRef<HTMLElement>(null);
	const inView = useInView(element, box !== undefined);
	if (box === undefined) {
		return null;
	}
	const isEmpty = members.length === 0;
	const onGrab = (event: PointerEvent) => acts.grab({ kind: "move", id }, event);
	const onDown = (event: PointerEvent) => {
		const at = event.target as Element;
		if (!event.currentTarget.contains(at) || event.button !== 0 || event.shiftKey) {
			return;
		}
		const pressed = pressedIn(at, id, reading?.id);
		if (pressed !== undefined && !now.value.selected.has(pressed)) {
			acts.select([pressed]);
		}
	};
	return (
		<section
			aria-label={`${name}, a cell of ${counted(members.length, "agent")}`}
			className={styles.cell}
			data-empty={isEmpty ? "" : undefined}
			data-far={isFar ? "" : undefined}
			data-hint={hinted ? "" : undefined}
			data-hue={cell.hue}
			data-kurowire-cell={id}
			data-kurowire-cell-name={name}
			data-reads={reading === undefined ? undefined : ""}
			data-selected={selected ? "" : undefined}
			data-target={target ? "" : undefined}
			data-tone={does.tone}
			onPointerDownCapture={onDown}
			ref={element}
			style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h }}
		>
			{inView ? ids.map((each) => <GlanceFeed id={each} key={each} />) : null}
			<span aria-hidden="true" className={styles.membrane} />
			<div className={styles.body} inert={isFar}>
				<Head cell={cell} does={does} onGrab={onGrab} size={members.length} />
				{cell.goal === "" ? null : (
					<p className={styles.goal} data-kurowire-goal="" onPointerDown={onGrab} title={cell.goal}>
						<span>{cell.goal}</span>
					</p>
				)}
				{isEmpty ? (
					<Nobody cell={cell} onGrab={onGrab} />
				) : (
					<Rows cell={id} members={members} reading={reading?.id} />
				)}
				<Foot cell={cell} ids={ids} notes={notes} onGrab={onGrab} running={does.running} />
			</div>
			{reading === undefined ? null : <Reader agent={reading} cell={id} isFar={isFar} reads={inView && !isFar} />}
			{isFar ? <FarCell cell={cell} does={does} members={members} onGrab={onGrab} /> : null}
			{mayEdit ? <Ports id={id} name={name} /> : null}
			<Stubs of={id} sector={cell.sector} />
		</section>
	);
}, isSame);
