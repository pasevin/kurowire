// The grid's commands (`commands.ts`), each with what it does while this grid is shown.

import { useCommand } from "@earendil-works/pi-roam/v1/web";
import { isCollapsed, readIn, useAllCollapsed } from "../collapsed.ts";
import { COMMANDS } from "../commands.ts";
import { type Placed, UNIT } from "../geometry.ts";
import type { Acts, Data, Dialog, Tool } from "../kurowire.ts";
import { setNeon, useNeon } from "../look.ts";
import { ZOOM_STEP } from "../stores/camera.ts";
import { sure } from "../sure.ts";
import { useWriting } from "../writing.ts";
import type { Hands } from "./acts.ts";
import { NONE, type Scene } from "./scene.ts";

/** What the keys are for now. */
export interface KeysNow {
	readonly data: Data;
	/** Whether the person may change the grid, with no dialog in front of it. */
	readonly may: boolean;
	readonly dialog: Dialog | undefined;
	readonly focused: string | undefined;
	readonly picked: string | undefined;
	readonly selected: ReadonlySet<string>;
	readonly sector: string;
	readonly tool: Tool;
	/** The cards of the sector shown. */
	readonly drawn: readonly Placed[];
	/** Shows or hides the activity. */
	readonly onActivity: () => void;
}

/** `run` where `is` holds: else the command isn't there. */
const when = (is: boolean, run: () => void): (() => void) | undefined => (is ? run : undefined);

/** A command of the grid's, there while nobody writes in a field: its keys are that field's then. */
function useKey(command: Parameters<typeof useCommand>[0], run: (() => void) | undefined): void {
	const writing = useWriting();
	useCommand(command, writing ? undefined : run);
}

export function useGridKeys(scene: Scene, hands: Hands, now: KeysNow): void {
	useDialogKeys(scene, now);
	useToolKeys(scene, hands, now);
	useSelectionKeys(scene, hands, now);
	useCellKeys(hands, now);
	useViewKeys(scene, hands, now);
	useNudgeKeys(hands, now);
	useLookKeys(hands, now);
}

/** Those that open something to fill in. */
function useDialogKeys({ setDialog }: Scene, { may, dialog, data }: KeysNow): void {
	useKey(
		COMMANDS.addAgent,
		when(may, () => setDialog({ kind: "agent" })),
	);
	useKey(
		COMMANDS.addNote,
		when(may, () => setDialog({ kind: "note" })),
	);
	useKey(
		COMMANDS.openSector,
		when(may, () => setDialog({ kind: "sector" })),
	);
	useKey(
		COMMANDS.protocols,
		when(may, () => setDialog({ kind: "protocols" })),
	);
	useKey(
		COMMANDS.daemons,
		when(may, () => setDialog({ kind: "daemons" })),
	);
	useKey(
		COMMANDS.findAgent,
		when(dialog === undefined && data.agents.length > 0, () => setDialog({ kind: "find" })),
	);
}

function useToolKeys({ setTool }: Scene, { acts, steps }: Hands, { may, data }: KeysNow): void {
	useKey(COMMANDS.select, () => setTool("select"));
	useKey(COMMANDS.hand, () => setTool("hand"));
	useKey(
		COMMANDS.undo,
		when(may, () => void steps.undo()),
	);
	useKey(
		COMMANDS.redo,
		when(may, () => void steps.redo()),
	);
	useKey(
		COMMANDS.freeze,
		when(may, () => void acts.run((edit, ctx) => edit.setSettings({ frozen: !data.settings.frozen }, ctx))),
	);
}

/** What is done with the cards that are selected. */
function useSelectionKeys(scene: Scene, { acts, steps }: Hands, now: KeysNow): void {
	const { setFocused, setPicked, setSelected, setTool } = scene;
	const { data, drawn, focused, may, picked, selected, tool } = now;
	const [only] = selected.size === 1 ? selected : [];
	// A cell isn't opened large: its agents are.
	const large = data.cells.some(({ id }) => id === only) ? undefined : only;
	useKey(COMMANDS.selectAll, () => setSelected(new Set(drawn.map(({ id }) => id))));
	useKey(
		COMMANDS.clear,
		when(focused !== undefined || selected.size > 0 || picked !== undefined || tool === "hand", () => {
			if (focused !== undefined) {
				setFocused(undefined);
				return;
			}
			setPicked(undefined);
			setTool("select");
			setSelected(NONE);
		}),
	);
	useKey(
		COMMANDS.remove,
		when(may && selected.size > 0 && focused === undefined, () => acts.remove([...selected])),
	);
	useKey(
		COMMANDS.focus,
		when(focused !== undefined || large !== undefined, () => setFocused(focused === undefined ? large : undefined)),
	);
	useKey(
		COMMANDS.write,
		when(focused === undefined && only !== undefined, () => acts.write(sure(only))),
	);
	useKey(
		COMMANDS.link,
		when(may && selected.size > 1, () => steps.linkAll([...selected])),
	);
}

function useCellKeys({ acts }: Hands, { data, may, selected }: KeysNow): void {
	const agents = data.agents.filter(({ id }) => selected.has(id));
	const cell = data.cells.find(({ id }) => selected.has(id))?.id ?? agents[0]?.cell ?? null;
	useKey(
		COMMANDS.cell,
		when(may && agents.length > 0, () => acts.cell(agents.map(({ id }) => id))),
	);
	useKey(
		COMMANDS.ungroup,
		when(may && cell !== null, () => acts.ungroup(sure(cell))),
	);
}

/** Where the view is, and which sector it shows. */
function useViewKeys({ camera, setSector }: Scene, { layout, showNext, view }: Hands, now: KeysNow): void {
	const { data, drawn, may, onActivity, sector, selected } = now;
	const { sectors } = data;
	const stepSector = (by: number) => {
		const at = sectors.findIndex(({ id }) => id === sector);
		setSector(sure(sectors.at((at + by) % sectors.length)).id);
	};
	useKey(COMMANDS.activity, onActivity);
	useKey(COMMANDS.nextWaiting, showNext);
	useKey(COMMANDS.fit, () => view.showAll());
	useKey(
		COMMANDS.fitSelection,
		when(selected.size > 0, () => view.showAll([...selected])),
	);
	useKey(
		COMMANDS.tidy,
		when(may && drawn.length > 1, () => void layout.tidy()),
	);
	useKey(
		COMMANDS.nextSector,
		when(sectors.length > 1, () => stepSector(1)),
	);
	useKey(
		COMMANDS.previousSector,
		when(sectors.length > 1, () => stepSector(-1)),
	);
	useCommand(COMMANDS.zoomIn, () => camera.zoomBy(ZOOM_STEP));
	useCommand(COMMANDS.zoomOut, () => camera.zoomBy(1 / ZOOM_STEP));
	useCommand(COMMANDS.zoomReset, () => camera.zoomBy(1 / camera.value.zoom));
}

function useNudgeKeys({ layout: { nudge } }: Hands, { focused }: KeysNow): void {
	const may = focused === undefined;
	useKey(
		COMMANDS.nudgeLeft,
		when(may, () => nudge(-UNIT, 0)),
	);
	useKey(
		COMMANDS.nudgeRight,
		when(may, () => nudge(UNIT, 0)),
	);
	useKey(
		COMMANDS.nudgeUp,
		when(may, () => nudge(0, -UNIT)),
	);
	useKey(
		COMMANDS.nudgeDown,
		when(may, () => nudge(0, UNIT)),
	);
}

/** How the cards look: collapsed or open, in neon or not. */
function useLookKeys({ acts }: Hands, { data, focused, selected }: KeysNow): void {
	const collapsed = useAllCollapsed();
	const neon = useNeon();
	useKey(
		COMMANDS.collapse,
		when(focused === undefined && selected.size > 0, () => collapseSelected(acts, data, [...selected])),
	);
	useKey(
		COMMANDS.collapseAll,
		when(focused === undefined, () => acts.collapseAll(!collapsed)),
	);
	useKey(COMMANDS.neon, () => setNeon(!neon));
}

/** Collapses what is selected, or opens it where all of it is; a conversation read in a cell goes first. */
function collapseSelected(acts: Acts, { cells, pins }: Data, ids: readonly string[]): void {
	const read = cells.find(({ id }) => {
		const agent = readIn(id);
		return agent !== undefined && (ids.includes(id) || ids.includes(agent));
	});
	if (read !== undefined) {
		acts.read(read.id, undefined);
		return;
	}
	const kindOf = (id: string) => (pins.some((pin) => pin.id === id) ? "pin" : "agent");
	acts.collapse(ids, !ids.every((id) => isCollapsed({ id, kind: kindOf(id) })));
}
