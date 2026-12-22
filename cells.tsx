// The cells: a frame around each one's cards, moving with them. A card dropped in it joins; one dragged out leaves.

import { IconButton, Menu } from "@earendil-works/elanor-react";
import { MoreHorizIcon } from "@earendil-works/pi-roam/v1/web";
import { useMemo, useState } from "react";
import type { Agent, Cell } from "./contract.ts";
import { boundsOf, type Placed } from "./geometry.ts";
import styles from "./kurowire.module.css";
import { useKurowire } from "./kurowire.ts";
import { CellItems } from "./menus.tsx";
import { twiceIn } from "./press.ts";
import { useBoxes } from "./stores.ts";

/** How far a frame stands off its cards, and its head's height. */
const PAD = 24;
const HEAD = 44;

/** Each cell's frame, from where its cards are; `without`: cards that don't count (being dragged out). */
export function cellBoxes(
	cells: readonly Cell[],
	agents: readonly Agent[],
	boxes: readonly Placed[],
	without: ReadonlySet<string> = new Set(),
): Placed[] {
	const byId = new Map(boxes.map((box) => [box.id, box]));
	return cells.flatMap((cell) => {
		const members = agents.filter((agent) => agent.cell === cell.id);
		// The whole cell on the move takes its frame along.
		const staying = members.filter((agent) => !without.has(agent.id));
		const inside = (staying.length === 0 ? members : staying)
			.map((agent) => byId.get(agent.id))
			.filter((box) => box !== undefined);
		const bounds = boundsOf(inside);
		if (bounds === undefined) return [];
		return [
			{
				id: cell.id,
				x: bounds.x - PAD,
				y: bounds.y - PAD - HEAD,
				w: bounds.w + PAD * 2,
				h: bounds.h + PAD * 2 + HEAD,
			},
		];
	});
}

export function Cells({
	leaving,
	target,
}: {
	readonly leaving: ReadonlySet<string>;
	readonly target: string | undefined;
}) {
	const { data, boxes, sector, mayEdit } = useKurowire();
	const version = useBoxes(boxes);
	const cells = useMemo(() => data.cells.filter((cell) => cell.sector === sector), [data.cells, sector]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: `version` stands for what `boxes` holds.
	const frames = useMemo(
		() => cellBoxes(cells, data.agents, boxes.all(), leaving),
		[cells, data.agents, boxes, version, leaving],
	);
	return frames.map((frame) => {
		const cell = cells.find((each) => each.id === frame.id)!;
		const size = data.agents.filter((agent) => agent.cell === cell.id).length;
		return (
			<Frame frame={frame} key={cell.id} mayEdit={mayEdit} size={size} target={target === cell.id} cell={cell} />
		);
	});
}

function Frame({
	cell,
	frame,
	size,
	target,
	mayEdit,
}: {
	readonly cell: Cell;
	readonly frame: Placed;
	readonly size: number;
	readonly target: boolean;
	readonly mayEdit: boolean;
}) {
	const { acts } = useKurowire();
	const [naming, setNaming] = useState(false);
	return (
		<div
			className={styles.cell}
			data-hue={cell.hue}
			data-kurowire-cell={cell.id}
			data-target={target ? "" : undefined}
			style={{ transform: `translate(${frame.x}px, ${frame.y}px)`, width: frame.w, height: frame.h }}
		>
			<header className={styles.cellHead} onPointerDown={(event) => acts.grab({ kind: "cell", id: cell.id }, event)}>
				{naming ? (
					<input
						// biome-ignore lint/a11y/noAutofocus: the person asked to rename it.
						autoFocus
						className={styles.rename}
						defaultValue={cell.name}
						maxLength={60}
						onBlur={(event) => {
							setNaming(false);
							const name = event.target.value.trim();
							if (name !== "" && name !== cell.name)
								void acts.run((edit, ctx) => edit.updateCell({ id: cell.id, name }, ctx));
						}}
						onKeyDown={(event) => {
							event.stopPropagation();
							if (event.key === "Enter") event.currentTarget.blur();
							if (event.key === "Escape") setNaming(false);
						}}
						onPointerDown={(event) => event.stopPropagation()}
					/>
				) : (
					<button
						className={styles.cellName}
						disabled={!mayEdit}
						onDoubleClick={(event) => twiceIn(event.currentTarget) && setNaming(true)}
						title={mayEdit ? "Double-click to rename" : undefined}
						type="button"
					>
						{cell.name}
					</button>
				)}
				<span className={styles.count}>{size}</span>
				{mayEdit ? (
					<div className={styles.acts} onPointerDown={(event) => event.stopPropagation()}>
						<Menu.Root>
							<Menu.Trigger
								render={
									<IconButton aria-label={`${cell.name}'s menu`}>
										<MoreHorizIcon />
									</IconButton>
								}
							/>
							<Menu.Portal>
								<Menu.Positioner align="end">
									<Menu.Popup className={styles.menu} data-kurowire-look="">
										<Menu.Item onClick={() => setNaming(true)}>Rename</Menu.Item>
										<CellItems menu={Menu} cell={cell} />
									</Menu.Popup>
								</Menu.Positioner>
							</Menu.Portal>
						</Menu.Root>
					</div>
				) : null}
			</header>
		</div>
	);
}
