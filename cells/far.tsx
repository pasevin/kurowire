// A cell from far away: its name, how it does, and the faces of who is in it.

import { memo, type PointerEvent } from "react";
import { FaceOf } from "../glance/face.tsx";
import { PillView } from "../glance/pill.tsx";
import { CellIcon } from "../icons.tsx";
import { useDoing } from "../kurowire.ts";
import type { Agent, Cell } from "../shapes.ts";
import { counted } from "../words.ts";
import { type CellDoing, cellPill } from "./cell-doing.ts";
import styles from "./cells.module.css";

/** The most faces there is room for: with more, the last place says how many. */
const FACES = 5;

export function FarCell({
	cell,
	members,
	does,
	onGrab,
}: {
	readonly cell: Cell;
	readonly members: readonly Agent[];
	readonly does: CellDoing;
	readonly onGrab: (event: PointerEvent) => void;
}) {
	const pill = cellPill(does, members.length);
	const shown = members.slice(0, members.length > FACES ? FACES - 1 : FACES);
	const more = members.length - shown.length;
	return (
		<div className={styles.far} onPointerDown={onGrab}>
			<div className={styles.farIn}>
				<span aria-hidden="true" className={styles.mark}>
					<CellIcon />
				</span>
				<div className={styles.farWho}>
					<strong>{cell.name}</strong>
					<span>{counted(members.length, "agent")}</span>
				</div>
				{members.length === 0 ? null : (
					<>
						<PillView fresh={does.tone === "answered"} pill={pill} title={pill.word} />
						<div className={styles.faces}>
							{shown.map((agent) => (
								<FarFace agent={agent} key={agent.id} />
							))}
							{more > 0 ? <span>+{more}</span> : null}
						</div>
					</>
				)}
			</div>
		</div>
	);
}

const FarFace = memo(function FarFaceView({ agent }: { readonly agent: Agent }) {
	const { tone } = useDoing(agent.id);
	return (
		<span className={styles.farFace} title={agent.name}>
			<FaceOf id={agent.id} tone={tone} />
		</span>
	);
});
