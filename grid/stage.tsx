// The stage with what stands on it: the uplinks, the cards of the sector shown, and what a drag shows. And its menu.

import { ContextMenu } from "@earendil-works/elanor-react";
import { type MouseEvent, memo, useRef } from "react";
import { CARD } from "../board/spots.ts";
import { AgentCard } from "../cards/agent-card.tsx";
import { PinCard } from "../cards/pin-card.tsx";
import { CellCard, type CellView } from "../cells/cell-card.tsx";
import { onCrossing } from "../geometry.ts";
import shared from "../kurowire.module.css";
import { type Still, StillContext, type Tool, useKurowire } from "../kurowire.ts";
import { Links } from "../links.tsx";
import { twiceOn } from "../press.ts";
import type { Hands } from "./acts.ts";
import styles from "./grid.module.css";
import { type Marks, MarksView } from "./marks.tsx";
import { MenuItems, useMenu } from "./menu.tsx";
import { pointAt, type Scene } from "./scene.ts";
import type { Card } from "./shown.ts";
import { usePaintedWorld, useSpace, useWheel } from "./stage.ts";

/** How far below its upper edge a new card has the point that was pressed: its head. */
const HEAD = 40;

export function Stage({
	scene,
	hands,
	marks,
	picked,
	cards,
	cells,
	still,
	tool,
}: {
	readonly scene: Scene;
	readonly hands: Hands;
	readonly marks: Marks;
	/** The uplink whose card is open. */
	readonly picked: string | undefined;
	readonly cards: readonly Card[];
	readonly cells: readonly CellView[];
	readonly still: Still;
	readonly tool: Tool;
}) {
	const { mayEdit } = useKurowire();
	const { setDialog, setPicked, stage } = scene;
	const world = useRef<HTMLDivElement>(null);
	const { asked, ask } = useMenu(scene);
	usePaintedWorld(world, scene);
	useWheel(scene);
	useSpace(scene);
	const { layout, pointer, view } = hands;
	/** On the bare grid, pressed twice: a new agent there. */
	const onDoubleClick = (event: MouseEvent) => {
		if (mayEdit && event.target === event.currentTarget && twiceOn(event.currentTarget)) {
			const { x, y } = pointAt(scene, event);
			setDialog({ kind: "agent", at: onCrossing({ x: x - CARD.w / 2, y: y - HEAD }) });
		}
	};
	return (
		<ContextMenu.Root disabled={!mayEdit}>
			<ContextMenu.Trigger
				render={
					// biome-ignore lint/a11y/noNoninteractiveElementInteractions: everything the pointer does here has keys (`commands.ts`).
					// biome-ignore lint/a11y/noStaticElementInteractions: everything the pointer does here has keys (`commands.ts`).
					<div
						className={styles.stage}
						data-kurowire-stage=""
						data-panning={marks.panning ? "" : undefined}
						data-tool={tool}
						onContextMenuCapture={ask}
						onDoubleClick={onDoubleClick}
						onPointerCancel={pointer.cancel}
						onPointerDown={pointer.down}
						onPointerMove={pointer.move}
						onPointerUp={pointer.up}
						ref={stage}
						// biome-ignore lint/a11y/noNoninteractiveTabindex: it takes the grid's keys.
						tabIndex={0}
					/>
				}
			>
				<div className={styles.world} data-linking={marks.loose === undefined ? undefined : ""} ref={world}>
					<Links loose={marks.loose?.path} onPick={setPicked} picked={picked} />
					<StillContext.Provider value={still}>
						<Cards cards={cards} cells={cells} target={marks.overCell} />
					</StillContext.Provider>
					<MarksView marks={marks} />
				</div>
			</ContextMenu.Trigger>
			<ContextMenu.Portal>
				<ContextMenu.Positioner>
					<ContextMenu.Popup className={shared.menu} data-kurowire-context-menu="" data-kurowire-look="">
						<MenuItems asked={asked} fit={() => view.showAll()} tidy={() => void layout.tidy()} />
					</ContextMenu.Popup>
				</ContextMenu.Positioner>
			</ContextMenu.Portal>
		</ContextMenu.Root>
	);
}

/** The shown sector's cards: rendered for the cards themselves, never for a pan or a drag. */
const Cards = memo(function CardsView({
	cards,
	cells,
	target,
}: {
	readonly cards: readonly Card[];
	readonly cells: readonly CellView[];
	/** The cell a drag is over. */
	readonly target: string | undefined;
}) {
	return (
		<>
			{cells.map((view) => (
				<CellCard {...view} key={view.cell.id} target={view.cell.id === target} />
			))}
			{cards.map((card) =>
				"thing" in card ? <PinCard key={card.id} pin={card} /> : <AgentCard agent={card} key={card.id} />,
			)}
		</>
	);
});
