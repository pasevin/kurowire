// The stage with what stands on it: the uplinks, the cards of the sector shown, and what a drag shows. And its menu.

import { ContextMenu } from "@earendil-works/elanor-react";
import { type MouseEvent, memo, useRef } from "react";
import { CARD } from "../board/spots.ts";
import { AgentCard } from "../cards/agent-card.tsx";
import { Leaving } from "../cards/leaving.tsx";
import { PinCard } from "../cards/pin-card.tsx";
import { CellCard, type CellView } from "../cells/cell-card.tsx";
import { onCrossing } from "../geometry.ts";
import { GroupCard, type GroupView } from "../groups/group-card.tsx";
import shared from "../kurowire.module.css";
import { type Still, StillContext, type Tool, useKurowire } from "../kurowire.ts";
import { Links } from "../links.tsx";
import { NoteBodies } from "../parts/note-place.tsx";
import { twiceOn } from "../press.ts";
import type { Hands } from "./acts.ts";
import styles from "./grid.module.css";
import { useHeads } from "./heads.ts";
import { type Joins, type MarkStore, MarksView, useMark } from "./marks.tsx";
import { MenuItems, useMenu } from "./menu.tsx";
import { useFingers, useStillPage } from "./pinch.ts";
import { pointAt, type Scene } from "./scene.ts";
import { useSecondPress } from "./second.ts";
import type { Card } from "./shown.ts";
import { useMeasured, usePaintedWorld, useSight, useSpace, useWheel } from "./stage.ts";

/** How far below its upper edge a new card has the point that was pressed: its head. */
const HEAD = 40;

export function Stage({
	scene,
	hands,
	marks,
	picked,
	cards,
	cells,
	groups,
	off,
	still,
	tool,
}: {
	readonly scene: Scene;
	readonly hands: Hands;
	readonly marks: MarkStore;
	/** The uplink whose card is open. */
	readonly picked: string | undefined;
	readonly cards: readonly Card[];
	readonly cells: readonly CellView[];
	readonly groups: readonly GroupView[];
	readonly off: string | undefined;
	readonly still: Still;
	readonly tool: Tool;
}) {
	const { mayEdit, selected } = useKurowire();
	const { setDialog, setPicked, stage } = scene;
	const world = useRef<HTMLDivElement>(null);
	const { asked, ask } = useMenu(scene);
	useMeasured(scene);
	usePaintedWorld(world, scene);
	useSight(scene, selected);
	useSecondPress(scene);
	useHeads(scene, hands.pointer);
	useWheel(scene);
	useStillPage();
	useSpace(scene);
	const { layout, pointer, view } = hands;
	useFingers(scene, pointer);
	const panning = useMark(marks, (value) => value.panning);
	const joins = useMark(marks, (value) => value.joins);
	const loose = useMark(marks, (value) => value.loose);
	const overCell = useMark(marks, (value) => value.overCell);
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
				// Its own hold would open it for text too, and while a card is lifted: `finger.ts` says when.
				onTouchStart={(event) => event.preventBaseUIHandler()}
				render={
					// biome-ignore lint/a11y/noNoninteractiveElementInteractions: everything the pointer does here has keys (`commands.ts`).
					// biome-ignore lint/a11y/noStaticElementInteractions: everything the pointer does here has keys (`commands.ts`).
					<div
						className={styles.stage}
						data-kurowire-stage=""
						data-panning={panning ? "" : undefined}
						data-tool={tool}
						onClickCapture={pointer.takeClick}
						onContextMenuCapture={ask}
						onDoubleClick={onDoubleClick}
						onPointerCancel={pointer.cancel}
						onPointerDown={pointer.down}
						onPointerDownCapture={pointer.take}
						onPointerMove={pointer.move}
						onPointerUp={pointer.up}
						ref={stage}
						// biome-ignore lint/a11y/noNoninteractiveTabindex: it takes the grid's keys.
						tabIndex={0}
					/>
				}
			>
				<div
					className={styles.world}
					data-joining={joins === undefined ? undefined : ""}
					data-linking={loose === undefined ? undefined : ""}
					ref={world}
				>
					<Links loose={loose?.path} onPick={setPicked} picked={picked} />
					<StillContext.Provider value={still}>
						<Leaving />
						<Cards cards={cards} cells={cells} off={off} target={overCell} />
						<Groups groups={groups} joins={joins} />
						<NoteBodies />
					</StillContext.Provider>
					<MarksView store={marks} />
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
	off,
	target,
}: {
	readonly cards: readonly Card[];
	readonly cells: readonly CellView[];
	/** The note somebody took off the grid while one writes in it. */
	readonly off: string | undefined;
	/** The cell a drag is over. */
	readonly target: string | undefined;
}) {
	return (
		<>
			{cells.map((view) => (
				<CellCard {...view} key={view.cell.id} target={view.cell.id === target} />
			))}
			{cards.map((card) =>
				"thing" in card ? (
					<PinCard isOff={card.id === off} key={card.id} pin={card} />
				) : (
					<AgentCard agent={card} key={card.id} />
				),
			)}
		</>
	);
});

/** The groups of notes in it. */
const Groups = ({ groups, joins }: { readonly groups: readonly GroupView[]; readonly joins: Joins | undefined }) =>
	groups.map((view) => {
		const target = joins?.id === view.group.id;
		return <GroupCard {...view} before={target ? joins.before : undefined} key={view.group.id} target={target} />;
	});
