// The head of a cell: its name, who leads it, how it does as one, and its menu.

import { Menu } from "@earendil-works/elanor-react";
import { type PointerEvent, useState } from "react";
import { PillView } from "../glance/pill.tsx";
import { CellIcon } from "../icons.tsx";
import { useStill } from "../kurowire.ts";
import { CellItems } from "../menus.tsx";
import { DotsMenu } from "../parts/dots-menu.tsx";
import { Rename } from "../parts/rename.tsx";
import { twiceIn } from "../press.ts";
import type { Cell } from "../shapes.ts";
import { useNow } from "../stores/now.ts";
import { counted } from "../words.ts";
import { type CellDoing, cellPill } from "./cell-doing.ts";
import styles from "./cells.module.css";

export function Head({
	cell,
	size,
	does,
	onGrab,
}: {
	readonly cell: Cell;
	/** How many agents are in it. */
	readonly size: number;
	readonly does: CellDoing;
	readonly onGrab: (event: PointerEvent) => void;
}) {
	const { mayEdit, now } = useStill();
	const lead = useNow(now, ({ data }) => data.agents.find(({ id }) => id === cell.spawner)?.name ?? "");
	const pill = cellPill(does, size);
	return (
		<header className={styles.head} data-kurowire-cell-head="" onPointerDown={onGrab}>
			<span aria-hidden="true" className={styles.mark}>
				<CellIcon />
			</span>
			<div className={styles.who}>
				<Name cell={cell} />
				<span className={styles.under}>
					{counted(size, "agent")}
					{lead === "" ? "" : ` · led by ${lead}`}
				</span>
			</div>
			{size === 0 ? null : (
				<PillView fresh={does.tone === "answered"} pill={pill} title={`${cell.name}: ${pill.word.toLowerCase()}`} />
			)}
			{mayEdit ? (
				<div className={styles.acts} onPointerDown={(event) => event.stopPropagation()}>
					<DotsMenu handle="cell-menu" label={`${cell.name}'s menu`}>
						<CellItems cell={cell} menu={Menu} />
					</DotsMenu>
				</div>
			) : null}
		</header>
	);
}

/** Its name; pressed twice, it is written anew. */
function Name({ cell: { id, name } }: { readonly cell: Cell }) {
	const { acts, mayEdit } = useStill();
	const [naming, setNaming] = useState(false);
	return naming ? (
		<Rename
			className={styles.rename}
			name={name}
			onClose={() => setNaming(false)}
			onRename={(next) => void acts.run((edit, ctx) => edit.updateCell({ id, name: next }, ctx))}
		/>
	) : (
		<button
			className={styles.name}
			disabled={!mayEdit}
			onDoubleClick={({ currentTarget }) => {
				if (twiceIn(currentTarget)) {
					setNaming(true);
				}
			}}
			title={mayEdit ? "Double-click to rename" : undefined}
			type="button"
		>
			{name}
		</button>
	);
}
